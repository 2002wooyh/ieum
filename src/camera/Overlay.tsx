import {
  useLayoutEffect,
  useState,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import { ScanLine } from 'lucide-react'
import { clamp, type Hazard, type Segment, type Point } from '../core/types'
import type { Size } from './useFeed'
import { distance } from '../vision/geometry'

export function useStage(size: Size) {
  const stage = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState<Size>({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const el = stage.current!
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      if (width > 0 && height > 0) setSpace({ width, height })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const zoom = Math.min(space.width / size.width, space.height / size.height)
  return { stage, width: size.width * zoom, height: size.height * zoom }
}

const pct = (n: number) => n * 100 + '%'
export function HazardBoxes({ items, open }: { items: Hazard[]; open: (item: Hazard) => void }) {
  return items.map((item, index) => {
    const { x, y, w, h } = item.rect
    return (
      <button
        key={item.type + index}
        type="button"
        className={'hazard ' + item.type}
        onClick={() => open(item)}
        style={{ left: pct(x), top: pct(y), width: pct(w), height: pct(h) }}
      >
        <span
          style={{
            ...(x > 0.58 ? { right: '-3px' } : { left: '-3px' }),
            ...(y > 0.16 ? { bottom: 'calc(100% + 8px)' } : { top: 5 }),
          }}
        >
          {item.type === 'box' ? '종이 상자 추정' : '스프레이 캔 추정'}
        </span>
      </button>
    )
  })
}
export function FramingGuide() {
  return (
    <div className="framing" aria-hidden="true">
      <ScanLine size={44} />
      <i />
      <i />
      <i />
      <i />
    </div>
  )
}

interface LineProps extends Size {
  points: Point[]
  editing?: boolean
  change?: (value: Point[]) => void
}
export function GuideLine({ points, width, height, editing = false, change }: LineProps) {
  const drag = useRef<number | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const local = (event: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return {
      x: clamp((event.clientX - r.left) / r.width, 0.012, 0.988),
      y: clamp((event.clientY - r.top) / r.height, 0.012, 0.988),
    }
  }
  const position = (value: Point) => ({ x: value.x * width, y: value.y * height })
  const [a, b] = points.map(position)
  const angle = b ? (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI : 0
  const arrowTransform = b
    ? `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${angle})`
    : ''
  function move(index: number, p: Point) {
    const next = [...points]
    next[index] = p
    change?.(next)
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!editing || e.button !== 0 || !e.isPrimary) return
    const p = local(e)
    const i = points.findIndex((pt) => distance(position(pt), position(p)) < 25)
    const target =
      i >= 0
        ? i
        : points.length < 2
          ? points.length
          : distance(position(p), a) < distance(position(p), b)
            ? 0
            : 1
    drag.current = target
    e.currentTarget.setPointerCapture(e.pointerId)
    move(target, p)
  }
  function keyboard(e: KeyboardEvent, index: number) {
    const step = e.shiftKey ? 0.02 : 0.005
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowDown: [0, step],
      ArrowUp: [0, -step],
    }
    const vector = directions[e.key]
    if (!vector || !editing) return
    e.preventDefault()
    const point = points[index]
    move(index, {
      x: clamp(point.x + vector[0], 0.01, 0.99),
      y: clamp(point.y + vector[1], 0.01, 0.99),
    })
  }
  return (
    <div
      className={'guide-layer' + (editing ? ' editing' : '')}
      ref={ref}
      onPointerDown={down}
      onPointerMove={(e) => {
        if (editing && drag.current !== null && e.currentTarget.hasPointerCapture(e.pointerId))
          move(drag.current, local(e))
      }}
      onPointerUp={() => {
        drag.current = null
      }}
      onPointerCancel={() => {
        drag.current = null
      }}
    >
      {a && b && (
        <svg
          viewBox={`0 0 ${width || 1} ${height || 1}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {['border', 'line'].map((c) => (
            <g key={c} className={c}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              <path transform={arrowTransform} d="M-9 -9 L0 0 -9 9 M4 -9 L13 0 4 9" />
            </g>
          ))}
        </svg>
      )}
      {points.map((p, i) => {
        const x = p.x * width,
          y = p.y * height
        const label = i === 0 ? '시작' : '끝'
        const style: CSSProperties = { left: x, top: y }
        const right = x < 70 || (i === 0 && x < width - 74)
        return (
          <div key={i} className="line-point" style={style}>
            {editing ? (
              <button
                className="handle"
                aria-label={label + '점 위치'}
                onKeyDown={(e) => keyboard(e, i)}
              />
            ) : (
              <span className="pin" />
            )}
            <span
              className="pin-label"
              style={{
                ...(right ? { left: 41 } : { right: 41 }),
                top: clamp(y, 19, height - 19) - y + 9,
              }}
            >
              {label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

export const pointsOf = (line?: Segment | null) => (line ? [line.start, line.end] : [])
