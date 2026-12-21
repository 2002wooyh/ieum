import { assetUrl, readBytes } from '../core/assets'
import { GRAY, fitFrame } from './geometry'
import type { WorkerRequest, WorkerResponse } from './protocol'
import type { Detection } from '../core/types'

type Pending = {
  resolve: (response: WorkerResponse) => void
  reject: (reason: Error) => void
  timer: number
}

export class Vision {
  private worker?: Worker
  private readonly pending = new Map<number, Pending>()
  private init?: Promise<void>
  private sequence = 0
  private closed = false
  private readonly canvas = document.createElement('canvas')
  private readonly ctx = this.canvas.getContext('2d', { willReadFrequently: true, alpha: false })!

  constructor() {
    this.canvas.width = GRAY
    this.canvas.height = GRAY
  }

  private async send(payload: WorkerRequest, transfer: Transferable[]): Promise<WorkerResponse> {
    const worker = this.worker
    if (this.closed || !worker) throw new Error('Camera closed')
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(
        () => this.fail(new Error('Inference timeout')),
        payload.type === 'load' ? 25000 : 10000,
      )
      this.pending.set(payload.id, { resolve, reject, timer })
      worker.postMessage(payload, transfer)
    })
  }

  private fail(error: Error) {
    for (const waiter of this.pending.values()) {
      window.clearTimeout(waiter.timer)
      waiter.reject(error)
    }
    this.pending.clear()
    this.worker?.terminate()
    this.worker = undefined
  }

  private async load() {
    const [url, wasm, moduleData, model] = await Promise.all([
      assetUrl('vision'),
      readBytes('wasm'),
      readBytes('ortModule'),
      readBytes('model'),
    ])
    if (this.closed) throw new Error('Camera closed')
    const worker = new Worker(url, { name: 'ieum-vision' })
    this.worker = worker
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      const waiter = this.pending.get(data.id)
      if (!waiter) return
      this.pending.delete(data.id)
      window.clearTimeout(waiter.timer)
      if (data.type === 'error') waiter.reject(new Error(data.error))
      else waiter.resolve(data)
    }
    worker.onerror = (event) => this.fail(new Error(event.message || 'Vision worker failed'))
    await this.send({ id: ++this.sequence, type: 'load', model, wasm, moduleData }, [
      wasm,
      model,
      moduleData,
    ])
  }

  ready() {
    this.init ??= this.load()
    return this.init
  }

  async detect(input: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement): Promise<Detection> {
    await this.ready()
    const width =
      input instanceof HTMLVideoElement
        ? input.videoWidth
        : input instanceof HTMLImageElement
          ? input.naturalWidth
          : input.width
    const height =
      input instanceof HTMLVideoElement
        ? input.videoHeight
        : input instanceof HTMLImageElement
          ? input.naturalHeight
          : input.height
    const frame = fitFrame(width, height)
    const c = this.ctx
    c.fillStyle = '#727272'
    c.fillRect(0, 0, GRAY, GRAY)
    c.imageSmoothingQuality = 'high'
    c.drawImage(input, frame.x * 2, frame.y * 2, frame.w * 2, frame.h * 2)
    const pixels = c.getImageData(0, 0, GRAY, GRAY).data
    const response = await this.send({ type: 'detect', id: ++this.sequence, pixels, frame }, [
      pixels.buffer,
    ])
    if (response.type !== 'result') throw new Error('Missing output')
    return response.result
  }

  close() {
    this.closed = true
    this.fail(new Error('Camera closed'))
    this.canvas.width = 0
  }
}
