import { clamp, type Point, type Rect, type Segment } from '../core/types'

export const SIDE = 320
export const PROTO = SIDE / 4
export const GRAY = SIDE * 2
export type Frame = { w: number; h: number; x: number; y: number }

export function fitFrame(width: number, height: number): Frame {
  if (width <= 0 || height <= 0) throw new RangeError('Empty frame')
  const scale = SIDE / Math.max(width, height)
  const w = Math.max(1, Math.round(width * scale)),
    h = Math.max(1, Math.round(height * scale))
  return { w, h, x: Math.floor((SIDE - w) / 2), y: Math.floor((SIDE - h) / 2) }
}
export function unpad(p: Point, f: Frame): Point {
  return { x: clamp((p.x - f.x) / f.w), y: clamp((p.y - f.y) / f.h) }
}
export function frameRect(r: Rect, f: Frame): Rect {
  const a = unpad(r, f),
    b = unpad({ x: r.x + r.w, y: r.y + r.h }, f)
  return { ...a, w: b.x - a.x, h: b.y - a.y }
}
export function iou(a: Rect, b: Rect) {
  const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  const overlap = Math.max(0, dx) * Math.max(0, dy)
  return overlap / Math.max(1e-8, a.w * a.h + b.w * b.h - overlap)
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function along(line: Segment, t: number): Point {
  const { start: a, end: b } = line
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}
export function directed(line: Segment): Segment {
  const { start, end } = line
  const vertical = Math.abs(end.y - start.y) > Math.abs(end.x - start.x)
  return (vertical ? start.y < end.y : start.x > end.x) ? { start: end, end: start } : line
}
export function flipped({ start, end }: Segment): Segment {
  return { start: end, end: start }
}
export function asReference(line: Segment, reference: Segment) {
  return distance(line.start, reference.start) > distance(line.end, reference.start)
    ? flipped(line)
    : line
}
export function difference(line: Segment, reference: Segment) {
  const { start, end } = asReference(line, reference)
  return Math.max(distance(start, reference.start), distance(end, reference.end))
}
export function directionName(line: Segment) {
  const from = Math.atan2(line.start.y - line.end.y, line.start.x - line.end.x)
  const sectors = [
    '오른쪽',
    '오른쪽 아래',
    '아래쪽',
    '왼쪽 아래',
    '왼쪽',
    '왼쪽 위',
    '위쪽',
    '오른쪽 위',
  ]
  const a = (Math.round(from / (Math.PI / 4)) + 8) % 8
  return [sectors[a], sectors[(a + 4) % 8]]
}

export function principalAxis(points: Point[]): Segment | null {
  if (points.length < 10) return null
  let cx = 0,
    cy = 0
  for (const p of points) {
    cx += p.x
    cy += p.y
  }
  cx /= points.length
  cy /= points.length
  let xx = 0,
    xy = 0,
    yy = 0
  for (const p of points) {
    const x = p.x - cx,
      y = p.y - cy
    xx += x * x
    yy += y * y
    xy += x * y
  }
  const trace = xx + yy,
    delta = Math.hypot(xx - yy, 2 * xy)
  if (trace < 1 || delta / trace < 0.8) return null
  const theta = Math.atan2(2 * xy, xx - yy) / 2
  const dx = Math.cos(theta),
    dy = Math.sin(theta)
  const ts = points.map((p) => (p.x - cx) * dx + (p.y - cy) * dy).sort((a, b) => a - b)
  const at = (q: number) => ({ x: cx + q * dx, y: cy + q * dy })
  const k = Math.floor(points.length * 0.018)
  const start = at(ts[k]),
    end = at(ts[ts.length - k - 1])
  return distance(start, end) >= 40 ? { start, end } : null
}

function regression(samples: { t: number; shift: number }[]) {
  let sx = 0,
    sy = 0,
    sxx = 0,
    sxy = 0
  for (const { t, shift } of samples) {
    sx += t
    sy += shift
    sxx += t * t
    sxy += t * shift
  }
  const n = samples.length
  const slope = (sxy * n - sx * sy) / Math.max(1e-6, sxx * n - sx * sx)
  return (t: number) => (sy - slope * sx) / n + slope * t
}

export function refine(gray: Uint8Array, line: Segment, frame: Frame): Segment | null {
  const length = distance(line.start, line.end)
  const nx = (line.start.y - line.end.y) / length
  const ny = (line.end.x - line.start.x) / length
  const at = (t: number, shift: number) => {
    const p = along(line, t)
    return { x: p.x + nx * shift, y: p.y + ny * shift }
  }
  const light = (t: number, shift: number) => {
    const p = at(t, shift)
    return gray[
      clamp(Math.floor(p.y * 2), 0, GRAY - 1) * GRAY + clamp(Math.floor(p.x * 2), 0, GRAY - 1)
    ]
  }
  const n = clamp(Math.round(length / 2), 32, 112)
  const samples = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    let best = 10,
      shift = 0
    for (let k = -10; k <= 10; k += 0.5) {
      const left = light(t, k - 4),
        right = light(t, k + 4),
        v = light(t, k)
      const score = Math.min(left, right) - v - 0.65 * Math.abs(k)
      if (score > best) {
        shift = k
        best = score
      }
    }
    if (best > 10) samples.push({ t, shift })
  }
  if (samples.length < n * 0.61) return null
  const firstFit = regression(samples)
  const good = samples.filter((p) => Math.abs(p.shift - firstFit(p.t)) < 2.35)
  if (good.length < n * 0.57) return null
  for (let i = 1; i < good.length; i++) if (good[i].t - good[i - 1].t > 0.17) return null
  const fit = regression(good)
  const t0 = good[0].t,
    t1 = good[good.length - 1].t
  if (t1 - t0 < 0.78) return null
  const p = unpad(at(t0, fit(t0)), frame),
    q = unpad(at(t1, fit(t1)), frame)
  if (distance(p, q) < 0.14) return null
  return directed({ start: p, end: q })
}
