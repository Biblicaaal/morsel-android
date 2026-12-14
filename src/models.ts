import { catalog, type Reference } from './food'
import { parseRequest, portion, ranked, similarities, tokenize } from './estimate'
import * as ort from 'onnxruntime-web/wasm'

ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = {
  mjs: new URL('/runtime/runtime.mjs', location.href).href,
  wasm: new URL('/runtime/runtime.wasm', location.href).href,
}
ort.env.logLevel = 'error'
export interface Suggestion {
  ref: Reference
  grams: number
}
export interface Match {
  query: string
  weak: boolean
  options: Suggestion[]
}

async function binary(path: string) {
  const result = await fetch('/models/' + path)
  if (!result.ok) throw new Error('Cannot open local model')
  return result.arrayBuffer()
}
async function load(kind: 'clip' | 'mini') {
  const [db, bytes, index] = await Promise.all([
    catalog(),
    binary(kind + '.onnx'),
    binary(kind + '.bin'),
  ])
  const model = await ort.InferenceSession.create(new Uint8Array(bytes), {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  })
  return { db, model, index: new Int8Array(index) }
}
export async function describe(query: string): Promise<Match[]> {
  const parts = parseRequest(query)
  if (!parts.length) throw new Error('Enter a food name, for example “one apple”.')
  if (parts.length > 12) throw new Error('Try up to 12 foods at a time.')
  const vocab = new Map(
    (await (await fetch('/models/vocab.txt')).text()).split(/\r?\n/).map((w, i) => [w, i]),
  )
  const { db, model, index } = await load('mini')
  try {
    const results = []
    for (const p of parts) {
      const ids = tokenize(p.food, vocab)
      const tensor = (array: number[]) =>
        new ort.Tensor('int64', BigInt64Array.from(array.map(BigInt)), [1, array.length])
      const out = await model.run({
        input_ids: tensor(ids),
        attention_mask: tensor(ids.map(() => 1)),
        token_type_ids: tensor(ids.map(() => 0)),
      })
      const raw = out.last_hidden_state.data as Float32Array
      const embedding = new Float32Array(384)
      for (let i = 0; i < raw.length; i++) embedding[i % 384] += raw[i]
      const hits = ranked(p.food, similarities(embedding, index), db)
      results.push({
        query: p.food,
        weak: hits[0].score < 0.61,
        options: hits.slice(0, 6).map(({ r }) => ({ ref: r, grams: portion(r, p) })),
      })
    }
    return results
  } finally {
    await model.release()
  }
}
export async function decode(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}
export async function recognize(src: string): Promise<Match[]> {
  const image = await decode(src)
  const canvas = document.createElement('canvas')
  canvas.height = canvas.width = 224
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  const w = image.naturalWidth,
    h = image.naturalHeight,
    side = Math.min(w, h)
  ctx.drawImage(image, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 224, 224)
  const pixels = ctx.getImageData(0, 0, 224, 224).data
  const area = 224 * 224,
    rgb = new Float32Array(area * 3)
  const means = [0.48145466, 0.4578275, 0.40821073],
    sd = [0.26862954, 0.26130258, 0.27577711]
  for (let i = 0; i < area; i++)
    for (let c = 0; c < 3; c++) rgb[c * area + i] = (pixels[i * 4 + c] / 255 - means[c]) / sd[c]
  const ids: number[] = await (await fetch('/models/photos.json')).json()
  const { db, model, index } = await load('clip')
  try {
    const out = await model.run({ pixel_values: new ort.Tensor('float32', rgb, [1, 3, 224, 224]) })
    const scores = similarities(out.image_embeds.data as Float32Array, index)
      .map((score, i) => ({ id: ids[i], score }))
      .sort((a, b) => b.score - a.score)
    if (scores[0].id < 0)
      throw new Error('No clear food found. Center one dish in the photo or describe it in words.')
    const options = [...new Set(scores.map((s) => s.id).filter((i) => i >= 0))]
      .slice(0, 8)
      .map((i) => ({ ref: db[i], grams: db[i].grams }))
    return [
      {
        query: 'Photo',
        weak: scores[0].score < 0.23 || scores[0].score - scores[1].score < 0.008,
        options,
      },
    ]
  } finally {
    await model.release()
  }
}
