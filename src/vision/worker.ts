import * as ort from 'onnxruntime-web/wasm'
import type { WorkerRequest, WorkerResponse } from './protocol'
import { analyze, preprocess } from './inference'
import { SIDE } from './geometry'

let session: ort.InferenceSession | undefined

async function handle(request: WorkerRequest): Promise<WorkerResponse> {
  const { id } = request
  if (request.type === 'load') {
    ort.env.logLevel = 'error'
    ort.env.wasm.numThreads = 1
    ort.env.wasm.proxy = false
    const wasm = URL.createObjectURL(new Blob([request.wasm], { type: 'application/wasm' }))
    const url = URL.createObjectURL(new Blob([request.moduleData], { type: 'text/javascript' }))
    ort.env.wasm.wasmPaths = { mjs: url, wasm }
    try {
      session = await ort.InferenceSession.create(new Uint8Array(request.model), {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
        logSeverityLevel: 3,
      })
      return { id, type: 'ready' }
    } finally {
      URL.revokeObjectURL(url)
      URL.revokeObjectURL(wasm)
    }
  }
  if (!session) throw new Error('Model not initialized')
  const { rgb, gray, issue } = preprocess(request.pixels, request.frame)
  if (issue) return { id, type: 'result', result: { hazards: [], score: 0, seam: null, issue } }
  const input = new ort.Tensor('float32', rgb, [1, 3, SIDE, SIDE])
  const result = await session.run({ [session.inputNames[0]]: input })
  try {
    const [pred, proto] = session.outputNames.map((k) => result[k].data as Float32Array)
    return { id, type: 'result', result: analyze(pred, proto, gray, request.frame) }
  } finally {
    input.dispose()
    Object.values(result).forEach((t) => t.dispose())
  }
}
self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  void handle(data)
    .then((response) => self.postMessage(response))
    .catch((err) => self.postMessage({ id: data.id, type: 'error', error: String(err) }))
}
