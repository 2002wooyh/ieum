import { clamp, type Detection, type Point, type Rect } from '../core/types'
import { frameRect, GRAY, iou, principalAxis, PROTO, refine, SIDE, type Frame } from './geometry'

export interface Candidate {
  kind: number
  score: number
  rect: Rect
  at: number
}
const SAMPLES = (SIDE / 8) ** 2 + (SIDE / 16) ** 2 + (SIDE / 32) ** 2
const COLORS = SIDE * SIDE
const THRESHOLDS = [0.4, 0.38, 0.38]

export function candidates(tensor: Float32Array) {
  if (tensor.length !== 39 * SAMPLES) throw new Error('Unsupported detection tensor')
  const boxes: Candidate[] = []
  for (let j = 0; j < SAMPLES; j++) {
    const s0 = tensor[4 * SAMPLES + j],
      s1 = tensor[5 * SAMPLES + j],
      s2 = tensor[6 * SAMPLES + j]
    const score = Math.max(s0, s1, s2)
    const kind = score === s2 ? 2 : score === s0 ? 0 : 1
    if (!Number.isFinite(score) || score < THRESHOLDS[kind]) continue
    const w = tensor[2 * SAMPLES + j],
      h = tensor[3 * SAMPLES + j]
    if (w < 3 || h < 3) continue
    boxes.push({
      kind,
      score,
      at: j,
      rect: { x: tensor[j] - w / 2, y: tensor[SAMPLES + j] - h / 2, w, h },
    })
  }
  boxes.sort((a, b) => b.score - a.score)
  const kept: Candidate[] = []
  for (const box of boxes) {
    if (kept.length >= 16) break
    if (!kept.some((other) => other.kind === box.kind && iou(box.rect, other.rect) > 0.43))
      kept.push(box)
  }
  return kept
}

function decodeMask(output: Float32Array, proto: Float32Array, box: Candidate) {
  if (proto.length !== 32 * PROTO * PROTO) throw new Error('Unsupported prototype tensor')
  const { rect: r, at } = box
  const x0 = clamp(Math.floor(r.x / 4), 0, PROTO),
    x1 = clamp(Math.ceil((r.x + r.w) / 4), 0, PROTO)
  const y0 = clamp(Math.floor(r.y / 4), 0, PROTO),
    y1 = clamp(Math.ceil((r.y + r.h) / 4), 0, PROTO)
  const points: Point[] = []
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      let value = 0
      for (let c = 0; c < 32; c++)
        value += output[(7 + c) * SAMPLES + at] * proto[c * PROTO * PROTO + y * PROTO + x]
      if (value > 0) points.push({ x: x * 4 + 2, y: y * 4 + 2 })
    }
  return principalAxis(points)
}

export function preprocess(pixels: Uint8ClampedArray, f: Frame) {
  const rgb = new Float32Array(COLORS * 3),
    gray = new Uint8Array(GRAY * GRAY)
  let sum = 0,
    saturated = 0
  for (let i = 0; i < gray.length; i++) {
    const offset = i * 4
    gray[i] = (77 * pixels[offset] + 150 * pixels[offset + 1] + 29 * pixels[offset + 2]) >> 8
  }
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const from = (y * GRAY + x) * 2,
        to = y * SIDE + x
      for (let c = 0; c < 3; c++) {
        const i = from * 4 + c
        rgb[to + c * COLORS] =
          (pixels[i] + pixels[i + 4] + pixels[i + GRAY * 4] + pixels[i + GRAY * 4 + 4]) / 1020
      }
      if (x >= f.x && x < f.x + f.w && y >= f.y && y < f.y + f.h) {
        sum += gray[from]
        if (gray[from] > 246) saturated++
      }
    }
  const area = f.w * f.h
  const issue: Detection['issue'] =
    sum / area < 24 ? 'dark' : saturated / area > 0.27 ? 'glare' : null
  return { rgb, gray, issue }
}

export function analyze(
  output: Float32Array,
  proto: Float32Array,
  gray: Uint8Array,
  f: Frame,
): Detection {
  const boxes = candidates(output)
  const hazards = boxes
    .filter((b) => b.kind !== 2)
    .map(({ rect, score, kind }) => ({
      type: kind === 0 ? ('box' as const) : ('can' as const),
      score,
      rect: frameRect(rect, f),
    }))
    .filter((h) => h.rect.w > 0.018 && h.rect.h > 0.022)
  const lines = boxes.filter((b) => b.kind === 2)
  if (lines.length !== 1) {
    return { hazards, score: 0, seam: null, issue: lines.length > 1 ? 'ambiguous' : 'weak' }
  }
  const axis = decodeMask(output, proto, lines[0])
  const seam = axis && refine(gray, axis, f)
  return { hazards, score: lines[0].score, seam, issue: seam ? null : 'weak' }
}
