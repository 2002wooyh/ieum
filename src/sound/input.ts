import { assetUrl, readBytes } from '../core/assets'
import { canCapture, release } from '../core/media'
import type { SoundBin, SoundReport, SoundSource } from '../core/types'
import { Changes } from './spectrum'

type FileSource = Exclude<SoundSource, { kind: 'mic' }>

export async function inspectAudio(input: FileSource, signal: AbortSignal): Promise<SoundReport> {
  const data = input.kind === 'library' ? await readBytes('audio') : await input.file.arrayBuffer()
  signal.throwIfAborted()
  const context = new OfflineAudioContext(1, 1, 44100)
  const buffer = await context.decodeAudioData(data)
  signal.throwIfAborted()
  if (buffer.duration < 0.5 || buffer.duration > 180.1)
    throw new RangeError('0.5초에서 3분 사이의 녹음을 골라 주세요.')
  const mono = new Float32Array(buffer.length)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const channel = buffer.getChannelData(c)
    for (let i = 0; i < buffer.length; i++) mono[i] += channel[i] / buffer.numberOfChannels
  }
  const script = await assetUrl('audioWorker')
  signal.throwIfAborted()
  const worker = new Worker(script, { name: 'ieum-spectrum' })
  try {
    return await new Promise<SoundReport>((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      worker.onmessage = ({ data }) => resolve(data)
      worker.onerror = () => reject(new Error('Audio processing failed'))
      worker.postMessage({ samples: mono, rate: buffer.sampleRate, source: input.kind }, [
        mono.buffer,
      ])
    })
  } finally {
    worker.terminate()
  }
}

export class Microphone {
  private stream?: MediaStream
  private context?: AudioContext
  private node?: AudioWorkletNode
  private closed = false
  private bins: SoundBin[] = []
  private events: number[] = []
  private readonly changes = new Changes()

  async begin(onBin: (value: SoundBin, changed: boolean) => void, ended: () => void) {
    if (!canCapture() || !window.AudioWorkletNode) throw new DOMException('', 'NotSupportedError')
    const ctx = new AudioContext()
    this.context = ctx
    try {
      const resumed = ctx.resume()
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      })
      if (this.closed) {
        release(stream)
        return
      }
      this.stream = stream
      await Promise.all([resumed, ctx.audioWorklet.addModule(await assetUrl('processor'))])
      if (this.closed) return
      const source = ctx.createMediaStreamSource(stream)
      const worklet = new AudioWorkletNode(ctx, 'ieum-meter', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        channelCount: 1,
        channelCountMode: 'explicit',
      })
      this.node = worklet
      const silent = ctx.createGain()
      silent.gain.value = 0
      source.connect(worklet).connect(silent).connect(ctx.destination)
      const interrupt = () => {
        if (!this.closed) ended()
      }
      stream.getAudioTracks()[0]?.addEventListener('ended', interrupt, { once: true })
      worklet.onprocessorerror = interrupt
      worklet.port.onmessage = ({ data: bin }: MessageEvent<SoundBin>) => {
        if (this.closed) return
        const event = this.changes.inspect(bin)
        if (event) this.events.push(this.bins.length)
        this.bins.push(bin)
        onBin(bin, event)
        if (this.bins.length >= 3600) interrupt()
      }
    } catch (err) {
      this.stop()
      throw err
    }
  }
  excludeVoice() {
    this.node?.port.postMessage(3)
  }

  stop(): SoundReport | undefined {
    this.closed = true
    release(this.stream)
    this.node?.port.postMessage('stop')
    this.node?.port.close()
    this.node?.disconnect()
    const rate = this.context?.sampleRate ?? 0
    if (this.context && this.context.state !== 'closed')
      void this.context.close().catch(() => undefined)
    this.stream = undefined
    this.node = undefined
    this.context = undefined
    const last = this.bins.at(-1)
    return last
      ? { series: this.bins, seconds: last.time + 0.5, rate, source: 'mic', events: this.events }
      : undefined
  }
}
