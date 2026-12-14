import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

import { gunzipSync } from 'node:zlib'

const copies = {
  'onnxruntime-web/dist/ort-wasm-simd-threaded.mjs': 'runtime.mjs',
  'onnxruntime-web/dist/ort-wasm-simd-threaded.wasm': 'runtime.wasm',
  'tesseract.js/dist/worker.min.js': 'worker.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js': 'tesseract-core-simd-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js': 'tesseract-core-lstm.wasm.js',
}
mkdirSync('public/runtime', { recursive: true })
for (const [from, to] of Object.entries(copies))
  copyFileSync('node_modules/' + from, 'public/runtime/' + to)
// Android packaging expands .gz assets automatically. Use one uncompressed path on all platforms.
writeFileSync(
  'public/runtime/eng.traineddata',
  gunzipSync(readFileSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')),
)
export default defineConfig({
  plugins: [react()],
  build: { target: 'chrome96' },
  server: { allowedHosts: ['.preview.chatgpt.site'] },
  preview: { allowedHosts: ['.preview.chatgpt.site'] },
})
