import { Spectrum } from './spectrum'

declare const sampleRate: number
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void

class MeterProcessor extends AudioWorkletProcessor {
  private readonly meter = new Spectrum(sampleRate, (bin) => this.port.postMessage(bin))
  private running = true
  constructor() {
    super()
    this.port.onmessage = (event) => {
      if (event.data === 'stop') {
        this.running = false
        return
      }
      if (typeof event.data === 'number') this.meter.ignore(event.data)
    }
  }
  process(inputs: Float32Array[][]) {
    const channel = inputs[0]?.[0]
    if (channel?.length && this.running) this.meter.push(channel)
    return this.running
  }
}

registerProcessor('ieum-meter', MeterProcessor)
