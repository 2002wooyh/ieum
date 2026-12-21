import {
  useEffect,
  useRef,
  useState,
  useId,
  useLayoutEffect,
  useCallback,
  type ReactNode,
  type ButtonHTMLAttributes,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CheckCircle2,
  LoaderCircle,
  X,
  type LucideIcon,
} from 'lucide-react'
import { assetUrl, type Picture } from '../core/assets'
import type { ToastAction } from '../core/types'

type Children = { children: ReactNode }
export const cx = (...args: (string | undefined | null | false)[]) => args.filter(Boolean).join(' ')
export const order = (i: number) => ({ '--order': i }) as CSSProperties
export const Mark = () => <span className="brand-mark" aria-hidden="true" />
export function Brand() {
  return (
    <span className="brand">
      <Mark />
      이음
    </span>
  )
}

export function Art({
  name,
  alt = '',
  className,
}: {
  name: Picture
  alt?: string
  className?: string
}) {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let mounted = true
    void assetUrl(name).then((url) => {
      if (mounted) setSrc(url)
    })
    return () => {
      mounted = false
    }
  }, [name])
  return src ? (
    <img src={src} alt={alt} className={className} draggable="false" />
  ) : (
    <div className={cx('skeleton', className)} aria-hidden="true" />
  )
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  icon: LucideIcon
  size?: number
}
export function IconButton({ label, icon: Icon, className, size = 23, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx('icon-button', className)}
      {...props}
    >
      <Icon size={size} aria-hidden="true" />
    </button>
  )
}
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'blue' | 'soft' | 'plain' | 'danger' | 'quiet'
  loading?: boolean
  icon?: LucideIcon
}
export function Button({
  tone = 'blue',
  icon: Icon,
  loading,
  children,
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={cx('btn', tone, className)}
      disabled={loading || props.disabled}
      aria-busy={loading || undefined}
    >
      {loading ? <LoaderCircle className="spin" size={21} /> : Icon ? <Icon size={21} /> : null}
      {children}
    </button>
  )
}
export function Row({
  icon: Icon,
  title,
  detail,
  onClick,
  tone = 'blue',
  end,
  disabled,
  className,
}: {
  icon: LucideIcon
  title: string
  detail?: string
  onClick?: () => void
  tone?: 'blue' | 'teal' | 'warn' | 'ink' | 'red'
  end?: ReactNode
  disabled?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      className={cx('action-row', className)}
      onClick={onClick}
      disabled={disabled}
    >
      <span className={cx('row-icon', tone)}>
        <Icon size={21} />
      </span>
      <span className="row-info">
        <b>{title}</b>
        {detail && <small>{detail}</small>}
      </span>
      {end ?? <ChevronRight size={19} />}
    </button>
  )
}
export function Badge({
  icon: Icon,
  children,
  tone = 'blue',
}: Children & {
  icon?: LucideIcon
  tone?: 'blue' | 'teal' | 'warn' | 'red' | 'ink'
}) {
  return (
    <span className={cx('badge', tone)}>
      {Icon && <Icon size={15} />}
      {children}
    </span>
  )
}
export function Switch({ checked }: { checked: boolean }) {
  return (
    <span className={cx('switch', checked && 'on')} aria-hidden="true">
      <span />
    </span>
  )
}
export function CheckRow({
  checked,
  onToggle,
  children,
}: Children & { checked: boolean; onToggle: () => void }) {
  return (
    <button
      className={cx('check-row', checked && 'checked')}
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
    >
      <span className="check-circle">
        <Check size={15} strokeWidth={3} />
      </span>
      <span>{children}</span>
    </button>
  )
}
export function PageBar({
  title,
  onBack,
  onClose,
  right,
}: {
  title: string
  onBack?: () => void
  onClose?: () => void
  right?: ReactNode
}) {
  return (
    <header className="page-bar">
      <div>
        {onBack ? (
          <IconButton icon={ArrowLeft} label="뒤로" onClick={onBack} />
        ) : (
          <span className="desktop-mark">
            <Brand />
          </span>
        )}
      </div>
      <h1>{title}</h1>
      <div>
        {right}
        {onClose && <IconButton icon={X} label="닫기" onClick={onClose} />}
      </div>
    </header>
  )
}
export function Skeleton({ count = 3, compact = false }: { count?: number; compact?: boolean }) {
  return (
    <div
      className={cx('skeleton-list', compact && 'compact')}
      role="status"
      aria-label="불러오는 중"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ width: i === count - 1 ? '68%' : '100%' }} />
      ))}
    </div>
  )
}
export function Toast({
  text,
  action,
  onClose,
}: {
  text: string
  action?: ToastAction
  onClose: () => void
}) {
  useEffect(() => {
    const id = setTimeout(onClose, action ? 5500 : 2900)
    return () => clearTimeout(id)
  }, [onClose, action])
  return (
    <aside className="toast" role="status">
      <CheckCircle2 size={20} />
      <span>{text}</span>
      {action && (
        <button
          onClick={() => {
            onClose()
            action.run()
          }}
        >
          {action.label}
        </button>
      )}
    </aside>
  )
}

export function useEscape(exit: (() => void) | undefined) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]'))
        exit?.()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [exit])
}

interface SheetProps extends Children {
  title: string
  onClose: () => void
  className?: string
  actions?: ReactNode
}
export function Sheet({ title, onClose, className, children, actions }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef<{ y: number; t: number } | undefined>(undefined)
  const closing = useRef(false)
  const label = useId()
  useLayoutEffect(() => {
    const el = dialog.current!
    const prior = document.activeElement
    el.showModal()
    return () => {
      el.close()
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus({ preventScroll: true })
    }
  }, [])
  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    const el = dialog.current!
    el.classList.add('exiting')
    const moving = el.getAnimations()
    if (moving.length)
      void Promise.allSettled(moving.map((a) => a.finished)).then(() => {
        if (el.isConnected) onClose()
      })
    else onClose()
  }, [onClose])

  function start(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as Element).closest('button') || e.button !== 0) return
    drag.current = { y: e.clientY, t: e.timeStamp }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return
    dialog.current!.style.translate = '0 ' + Math.max(0, e.clientY - drag.current.y) + 'px'
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return
    const dy = e.clientY - drag.current.y
    const velocity = dy / Math.max(1, e.timeStamp - drag.current.t)
    drag.current = undefined
    if (e.type !== 'pointercancel' && (dy > 92 || (dy > 24 && velocity > 0.65))) close()
    else {
      const el = dialog.current!
      el.style.transition = 'translate .22s var(--ease)'
      el.style.translate = '0 0'
      window.setTimeout(() => {
        el.style.transition = ''
      }, 240)
    }
  }
  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={label}
      className={cx('sheet', className)}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onPointerDown={(e) => {
        if (e.target !== e.currentTarget) return
        const r = e.currentTarget.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          close()
      }}
    >
      <div
        className="sheet-title"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span className="grip" />
        <h2 id={label}>{title}</h2>
        <IconButton label="창 닫기" icon={X} size={21} onClick={close} />
      </div>
      <div className="sheet-content">{children}</div>
      {actions && <footer className="sheet-actions">{actions}</footer>}
    </dialog>,
    document.body,
  )
}
