import { useCallback, useEffect, useRef, useState } from 'react'
import { Vision } from '../vision/client'
import type { Detection, Segment } from '../core/types'
import { difference } from '../vision/geometry'
import type { Feed } from './useFeed'

export type Observation = {
  result: Detection
  image: HTMLCanvasElement
  at: number
  matched: number
}
export const STALE_MS = 720

export function capture(
  target: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  canvas = document.createElement('canvas'),
) {
  const width =
    target instanceof HTMLVideoElement
      ? target.videoWidth
      : target instanceof HTMLImageElement
        ? target.naturalWidth
        : target.width
  const height =
    target instanceof HTMLVideoElement
      ? target.videoHeight
      : target instanceof HTMLImageElement
        ? target.naturalHeight
        : target.height
  if (!width || !height) throw new Error('Empty frame')
  const scale = Math.min(1, 1280 / Math.max(width, height))
  const w = Math.round(scale * width),
    h = Math.round(scale * height)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.drawImage(target, 0, 0, w, h)
  return canvas
}

export function savePhoto(frame: HTMLCanvasElement, label: string, segment?: Segment) {
  const canvas = capture(frame)
  if (segment) {
    const ctx = canvas.getContext('2d')!
    const w = canvas.width,
      h = canvas.height
    const dx = segment.start.x * w,
      dy = segment.start.y * h
    const tx = segment.end.x * w,
      ty = segment.end.y * h
    const angle = Math.atan2(ty - dy, tx - dx)
    const unit = Math.max(w, h) / 320
    const center = [(dx + tx) / 2, (dy + ty) / 2]
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const [color, size] of [
      ['#fff', 4.2],
      ['#1c55eb', 2.5],
    ] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = unit * size
      ctx.beginPath()
      ctx.moveTo(dx, dy)
      ctx.lineTo(tx, ty)
      for (const s of [-1, 1]) {
        ctx.moveTo(center[0], center[1])
        ctx.lineTo(
          center[0] - Math.cos(angle + 0.68 * s) * unit * 11,
          center[1] - Math.sin(angle + 0.68 * s) * unit * 11,
        )
      }
      ctx.stroke()
    }
    ctx.fillStyle = '#1c55eb'
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = unit * 1.5
    for (const [x, y] of [
      [dx, dy],
      [tx, ty],
    ]) {
      ctx.beginPath()
      ctx.arc(x, y, unit * 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }
  return { label, url: canvas.toDataURL('image/jpeg', 0.88) }
}

export function useVision(feed: Feed, enabled: boolean) {
  const { isCamera, state, video, image, size } = feed
  const model = useRef<Vision | null>(null)
  const [sample, setSample] = useState<Observation>()
  const [error, setError] = useState(false)
  const [stale, setStale] = useState(false)
  const [run, setRun] = useState(0)
  const [ready, setReady] = useState(false)
  const refresh = useCallback(() => {
    setSample(undefined)
    setError(false)
    setStale(false)
    setRun((v) => v + 1)
  }, [])
  useEffect(
    () => () => {
      model.current?.close()
      model.current = null
    },
    [],
  )

  useEffect(() => {
    if (!enabled || state !== 'active') return
    const instance = (model.current ??= new Vision())
    let done = false,
      timer = 0,
      ttl = 0
    const frames = [document.createElement('canvas'), document.createElement('canvas')]
    let frameNo = 0,
      last: Observation | undefined
    setSample(undefined)
    setStale(false)
    setError(false)
    async function processFrame() {
      try {
        await instance.ready()
        if (done) return
        setReady(true)
        const target = isCamera ? video.current : image.current
        if (!target) return
        if (target instanceof HTMLVideoElement && target.readyState < 2) {
          timer = window.setTimeout(processFrame, 100)
          return
        }
        const at = performance.now()
        const frame = capture(target, frames[frameNo++ % 2])
        const result = await instance.detect(frame)
        if (done) return
        const elapsed = performance.now() - at
        const stable = !!(
          last?.result.seam &&
          result.seam &&
          difference(result.seam, last.result.seam) < 0.037
        )
        const current = { at, result, image: frame, matched: stable ? (last?.matched ?? 0) + 1 : 1 }
        last = current
        setSample(current)
        setStale(isCamera && elapsed > STALE_MS)
        if (isCamera) {
          window.clearTimeout(ttl)
          ttl = window.setTimeout(() => setStale(true), Math.max(0, STALE_MS - elapsed))
          timer = window.setTimeout(processFrame, Math.max(25, 200 - elapsed))
        }
      } catch {
        if (done) return
        setError(true)
        instance.close()
        if (model.current === instance) model.current = null
        setReady(false)
        setSample(undefined)
      }
    }
    void processFrame()
    return () => {
      done = true
      window.clearTimeout(timer)
      window.clearTimeout(ttl)
    }
  }, [enabled, run, isCamera, state, video, image, size])
  return { sample, error, ready, stale, refresh }
}
