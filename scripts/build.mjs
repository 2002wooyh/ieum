import { build } from 'esbuild'
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const file = (path) => readFile(resolve(path))
const b64 = (buffer) => Buffer.from(buffer).toString('base64')
const common = {
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'none',
  platform: 'browser',
  charset: 'utf8',
  target: ['chrome113', 'safari17', 'firefox117'],
  define: { 'import.meta.url': 'self.location.href', 'process.env.NODE_ENV': '"production"' },
}

async function compile(entry, format = 'iife') {
  const { outputFiles } = await build({ ...common, entryPoints: ['src/' + entry], format })
  if (outputFiles.length !== 1) throw new Error('Unexpected output for ' + entry)
  return outputFiles[0].contents
}

async function licenseText() {
  const entries = ['LICENSE', ...(await readdir('notices')).sort().map((n) => 'notices/' + n)]
  const texts = await Promise.all(
    entries.map(async (path) => path + '\n\n' + (await file(path)).toString()),
  )
  return Buffer.from(texts.join('\n\n─────────────────────────\n\n'))
}

function resource(id, bytes) {
  const zipped = gzipSync(bytes, { level: 9 })
  const useZip = zipped.length < bytes.length * 0.88
  return `<script type="application/octet-stream" id="ieum-${id}" data-format="${useZip ? 'gzip' : 'raw'}">${b64(useZip ? zipped : bytes)}</script>`
}

const ort = 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded'
const bundles = {
  vision: compile('vision/worker.ts'),
  ortModule: file(ort + '.mjs'),
  wasm: file(ort + '.wasm'),
  model: file('assets/ieum.onnx'),
  processor: compile('sound/processor.ts'),
  audioWorker: compile('sound/file-worker.ts'),
  audio: file('assets/welding.wav'),
  licenses: licenseText(),
  ...Object.fromEntries(
    ['joint', 'scene', 'can', 'rescan', 'lock'].map((k) => [k, file(`assets/${k}.webp`)]),
  ),
}
const [css, main, font, artwork, data] = await Promise.all([
  compile('styles/index.css'),
  compile('main.tsx'),
  file('assets/pretendard.woff2'),
  file('assets/round.webp'),
  Promise.all(Object.entries(bundles).map(async ([id, source]) => resource(id, await source))),
])
const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">
<meta name="theme-color" content="#ffffff">
<meta name="color-scheme" content="light">
<meta name="referrer" content="no-referrer">
<meta name="description" content="주변을 확인하고 맞대기 이음의 방향과 용접음을 살펴보세요.">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; font-src data:; media-src blob:; worker-src blob:; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob: data:; style-src 'unsafe-inline'; connect-src blob: data:; object-src 'none'; base-uri 'none'; form-action 'none'">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Cpath fill='%2388c5ff' d='M19 10L39 5 33 32 14 37Z'/%3E%3Cpath fill='%231c55eb' d='M7 7L27 2 21 29 1 34Z'/%3E%3C/svg%3E">
<title>이음 · 용접선 가이드</title>
<style>@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,${b64(font)}) format("woff2");font-weight:100 900;font-display:swap}
:root{--artwork:url(data:image/webp;base64,${b64(artwork)})}
${Buffer.from(css).toString()}</style>
</head><body><div id="root"></div>
<noscript>이음을 사용하려면 브라우저에서 자바스크립트를 켜 주세요.</noscript>
<script>${Buffer.from(main)
  .toString()
  .replace(/<\/script/gi, '<\\/script')}</script>
${data.join('\n')}
</body></html>`
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', html)
console.log('dist/index.html  ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
console.log('SHA-256  ' + createHash('sha256').update(html).digest('hex'))
