import { summarize } from './spectrum'

self.onmessage = ({
  data,
}: MessageEvent<{ samples: Float32Array; rate: number; source: 'file' | 'library' }>) => {
  self.postMessage(summarize(data.samples, data.rate, data.source))
}
