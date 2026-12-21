import type { SoundBin, SoundReport } from '../core/types'

export const SIZE = 2048
const HALF = SIZE / 2
const WEIGHT = 2 / (SIZE * SIZE * 0.375)
const TAU = Math.PI * 2
const windowHann = Float64Array.from(
  { length: SIZE },
  (_, i) => 0.5 - 0.5 * Math.cos((TAU * i) / SIZE),
)
const cos = Float64Array.from({ length: HALF }, (_, i) => Math.cos((-TAU * i) / SIZE))
const sin = Float64Array.from({ length: HALF }, (_, i) => Math.sin((-TAU * i) / SIZE))
const reversed = Uint16Array.from({ length: SIZE }, (_, i) => {
  let j = 0
  for (let m = SIZE; m > 1; m >>= 1) {
    j = j * 2 + (i & 1)
    i >>= 1
  }
  return j
})

function fft(re: Float64Array, im: Float64Array) {
  for (let step = 2; step <= SIZE; step <<= 1) {
    const stride = SIZE / step
    for (let base = 0; base < SIZE; base += step) {
      for (let j = base, k = 0; j < base + step / 2; j++, k += stride) {
        const m = j + step / 2
        const u = re[m] * cos[k] - im[m] * sin[k],
          v = re[m] * sin[k] + im[m] * cos[k]
        re[m] = re[j] - u
        im[m] = im[j] - v
        re[j] += u
        im[j] += v
      }
    }
  }
}

export class Spectrum {
  private readonly input = new Float32Array(SIZE)
  private readonly re = new Float64Array(SIZE)
  private readonly im = new Float64Array(SIZE)
  private readonly power = new Float64Array(HALF + 1)
  private readonly group: Uint8Array
  private count = 0
  private slot = -1
  private frames = 0
  private clipping = 0
  private excluded = false
  private ignoreUntil = -1

  constructor(
    readonly rate: number,
    private readonly emit: (bin: SoundBin) => void,
  ) {
    if (!Number.isFinite(rate) || rate < 12000) throw new Error('Unsupported sample rate')
    this.group = Uint8Array.from(this.power, (_, i) => {
      const freq = (rate * i) / SIZE
      return freq < 500 ? 0 : freq < 2000 ? 1 : freq < 5000 ? 2 : freq < 10000 ? 3 : 4
    })
  }

  ignore(seconds: number) {
    this.ignoreUntil = this.count + Math.round(this.rate * seconds) + SIZE
  }

  push(samples: Float32Array) {
    for (let i = 0; i < samples.length; i++) {
      this.input[this.count & (SIZE - 1)] = samples[i]
      this.count++
      if (this.count >= SIZE && !(this.count & (HALF - 1))) this.frame()
    }
  }

  private frame() {
    const slot = Math.floor(((this.count - HALF) * 2) / this.rate)
    if (slot !== this.slot) {
      this.finish()
      this.slot = slot
    }
    this.frames++
    if (this.count <= this.ignoreUntil) this.excluded = true
    this.im.fill(0)
    for (let i = 0; i < SIZE; i++) {
      const x = this.input[(this.count + i) & (SIZE - 1)]
      if (Math.abs(x) >= 0.995) this.clipping++
      this.re[reversed[i]] = x * windowHann[i]
    }
    fft(this.re, this.im)
    for (let k = 0; k <= HALF; k++) {
      const magnitude = this.re[k] * this.re[k] + this.im[k] * this.im[k]
      this.power[k] += magnitude * WEIGHT * (k === 0 || k === HALF ? 0.5 : 1)
    }
  }

  finish() {
    if (!this.frames) return
    const set = [0, 0, 0, 0, 0]
    let peak = 1,
      total = 0
    for (let k = 0; k < this.power.length; k++) {
      const p = this.power[k]
      if (p > this.power[peak]) peak = k
      set[this.group[k]] += p
      total += p
    }
    const db = 10 * Math.log10(Math.max(1e-12, total / this.frames))
    const bands = set.map((n) => (total > 1e-12 ? (100 * n) / total : 0))
    this.emit({
      time: this.slot * 0.5,
      db,
      ratio: bands[2],
      bands,
      frames: this.frames,
      valid:
        !this.excluded &&
        this.clipping / (SIZE * this.frames) < 0.01 &&
        db > -62 &&
        this.frames >= 3,
      peakHz: db > -62 ? Math.round((peak * this.rate) / SIZE) : 0,
    })
    this.frames = 0
    this.power.fill(0)
    this.clipping = 0
    this.excluded = false
  }
}

export function median(values: number[]) {
  if (!values.length) return 0
  const sorted = values.toSorted((a, b) => a - b)
  const hi = Math.floor(sorted.length / 2)
  return (sorted[hi] + sorted[(sorted.length - 1) >> 1]) / 2
}

export function peakIndex(series: SoundBin[]) {
  return series.reduce(
    (peak, b, i) => (b.valid && (peak === -1 || b.ratio > series[peak].ratio) ? i : peak),
    -1,
  )
}

export class Changes {
  private recent: SoundBin[] = []
  private settled = 0
  private active = false
  inspect(bin: SoundBin) {
    const ref = this.recent.filter((b) => b.valid)
    this.recent.push(bin)
    if (this.recent.length > 10) this.recent.shift()
    if (!bin.valid || ref.length < 6) return false
    const center = median(ref.map((b) => b.ratio))
    const dev = median(ref.map((b) => Math.abs(b.ratio - center)))
    const db = median(ref.map((b) => b.db))
    const changed =
      Math.abs(bin.ratio - center) > Math.max(3.2, 3.5 * dev) || Math.abs(bin.db - db) > 8
    if (!changed) {
      if (++this.settled >= 3) this.active = false
      return false
    }
    this.settled = 0
    if (this.active) return false
    this.active = true
    return true
  }
}

export function summarize(
  samples: Float32Array,
  rate: number,
  source: 'file' | 'library',
): SoundReport {
  const series: SoundBin[] = []
  const meter = new Spectrum(rate, (bin) => series.push(bin))
  meter.push(samples)
  meter.finish()
  const valid = series.filter((bin) => bin.valid)
  const typical = median(valid.map((bin) => bin.ratio))
  const dev = median(valid.map((bin) => Math.abs(bin.ratio - typical)))
  const events: number[] = []
  if (valid.length >= 6) {
    series.forEach((bin, i) => {
      if (!bin.valid || bin.ratio - typical <= Math.max(3.2, 3.5 * dev)) return
      const last = events.at(-1)
      if (last === undefined || i - last > 2) events.push(i)
      else if (bin.ratio > series[last].ratio) events[events.length - 1] = i
    })
  }
  return { seconds: samples.length / rate, rate, series, events, source }
}
