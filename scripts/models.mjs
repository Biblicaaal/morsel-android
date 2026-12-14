// Models stay on the device. Fetch and verify them once at build time.
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'

const models = [
  [
    'mini',
    'all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/onnx/model_quantized.onnx',
    'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1',
  ],
  [
    'clip',
    'clip-vit-base-patch32/resolve/6b7c523703ae26e39be4b03774966f8571c7f523/onnx/vision_model_quantized.onnx',
    '583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299',
  ],
]
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
for (const [name, path, digest] of models) {
  const target = 'public/models/' + name + '.onnx'
  const current = await readFile(target).catch(() => null)
  if (current && hash(current) === digest) continue
  console.log('Downloading ' + name + ' model…')
  const data = execFileSync('curl', ['-fsSL', '--retry', '2', 'https://huggingface.co/Xenova/' + path], {
    maxBuffer: 128 * 1024 * 1024,
  })
  if (hash(data) !== digest) throw new Error('Unexpected SHA-256 for ' + name)
  await writeFile(target, data)
}
