import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Briefcase, Coins, Flower2, HeartPulse, House, Plus, TrendingUp, X } from 'lucide-react'
import { sphereKey } from '../lib/sphereKey.ts'
import type { SphereKey } from '../lib/sphereKey.ts'
import { cx } from '../lib/format.ts'

export function IconButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full text-ink hover:bg-paper"
    >
      {children}
    </button>
  )
}

export function Button({
  children,
  onClick,
  type = 'button',
  tone = 'primary',
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  type?: 'button' | 'submit'
  tone?: 'primary' | 'ghost' | 'danger'
  disabled?: boolean
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'rounded-2xl px-4 py-3 text-sm font-semibold disabled:opacity-40',
        tone === 'primary' && 'bg-accent text-accentink',
        tone === 'ghost' && 'border border-line bg-paper text-ink',
        tone === 'danger' && 'text-bad',
      )}
    >
      {children}
    </button>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose, open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50">
      <button type="button" className="fade-in absolute inset-0 bg-black/30" aria-label="Закрыть" onClick={onClose} />
      <div className="sheet-up glass absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-auto rounded-t-[32px] px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]" style={{ background: 'color-mix(in srgb, var(--surface) 88%, transparent)' }}>
        <div className="mx-auto mb-3 h-[5px] w-9 rounded-full bg-ink/20" />
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="t-h2">{title}</h2>
          <IconButton label="Закрыть" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  )
}

export function CheckBox({
  checked,
  onClick,
  label,
  sphere,
}: {
  checked: boolean
  onClick: () => void
  label: string
  sphere?: SphereKey
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      data-sphere={sphere ?? 'oth'}
      data-done={checked}
      onClick={(event) => {
        event.stopPropagation()
        navigator.vibrate?.(10)
        onClick()
      }}
      className="cb -m-2 grid size-11 shrink-0 place-items-center"
    >
      <span
        className={cx(
          'cb-bg grid size-6 place-items-center rounded-full border-2 border-s transition-colors duration-150',
          checked ? 'bg-s' : 'bg-transparent',
        )}
      >
        <svg viewBox="0 0 24 24" className="cb-mark size-3.5 text-surface" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </span>
    </button>
  )
}

export function Fab({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="shadow-glass fixed right-4 bottom-[calc(6.4rem+env(safe-area-inset-bottom))] z-20 grid size-14 place-items-center rounded-full bg-accent text-on-accent transition-transform duration-150 active:scale-90"
    >
      <Plus />
    </button>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { id: T; label: string }[]
  onChange: (id: T) => void
}) {
  return (
    <div className="grid rounded-2xl bg-surface p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          className={cx(
            'min-h-11 rounded-full px-2 py-2 text-sm font-semibold transition-colors duration-200',
            value === option.id ? 'bg-surface text-ink shadow-card' : 'text-ink2',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function ProgressRing({
  value,
  caption,
  sub,
  size = 112,
  stroke = 10,
  pulse,
}: {
  value: number
  caption: string
  sub?: string
  size?: number
  stroke?: number
  pulse?: boolean
}) {
  const radius = (size - stroke) / 2
  const circ = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(1, value))
  return (
    <div className={cx('relative shrink-0', pulse && 'pulse')} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - clamped)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className={cx('num font-extrabold leading-none', size < 70 ? 'text-[13px]' : 'text-[1.35rem]')}>{caption}</div>
          {sub && size >= 70 ? <div className="mt-1 text-[11px] text-muted">{sub}</div> : null}
        </div>
      </div>
    </div>
  )
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-card border border-dashed border-line px-4 py-6 text-center">
      <div className="font-semibold">{title}</div>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </div>
  )
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'min-h-11 rounded-full px-4 py-2 text-sm font-semibold transition-colors',
        active ? 'bg-ink text-bg' : 'bg-bg2 text-ink2',
      )}
    >
      {children}
    </button>
  )
}

/** Батарейка по дизайн-системе: цвет сферы или произвольный цвет, подпись и процент задаёт вызывающий. */
export function Battery({
  pct,
  color,
  sphere,
  label,
  compact,
  delay = 0,
}: {
  pct: number | null
  color?: string
  sphere?: SphereKey
  label: string
  compact?: boolean
  tall?: boolean
  delay?: number
}) {
  const v = pct === null ? 0 : Math.max(0, Math.min(100, Math.round(pct)))
  const [w, setW] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setW(v))
    return () => cancelAnimationFrame(id)
  }, [v])
  const style = color
    ? ({ '--s': color, '--s-tint': `color-mix(in srgb, ${color} 16%, transparent)` } as React.CSSProperties)
    : undefined
  return (
    <div
      data-sphere={color ? undefined : (sphere ?? 'oth')}
      style={style}
      className="flex items-center"
      role="meter"
      aria-label={`${label}: ${pct === null ? 'нет данных' : `${v}%`}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
    >
      <div className={cx('flex-1 rounded-full bg-s-tint p-0.5 ring-1 ring-s/20 ring-inset', compact ? 'h-2.5' : 'h-3.5')}>
        <div
          className="battery-fill ease-out-expo h-full rounded-full bg-s transition-[width] duration-700 motion-reduce:transition-none"
          style={{ width: `${w}%`, minWidth: v > 0 ? 10 : 0, transitionDelay: `${delay}ms` }}
        />
      </div>
      <i className="ml-0.5 h-1.5 w-[3px] rounded-r-[2px] bg-s/40" />
    </div>
  )
}

/** Подписанная батарейка: название слева, процент справа. */
export function LabeledBattery({
  sphere,
  label,
  value,
  delay,
  warnBelow,
  onClick,
}: {
  sphere: SphereKey
  label: string
  value: number
  delay?: number
  warnBelow?: number
  onClick?: () => void
}) {
  const body = (
    <>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="t-small truncate font-semibold text-ink2">{label}</span>
        <span className="t-num flex items-center gap-1 text-ink">
          {warnBelow !== undefined && value < warnBelow ? <i className="size-1.5 rounded-full bg-accent" /> : null}
          {Math.round(value)}%
        </span>
      </div>
      <Battery pct={value} sphere={sphere} label={label} delay={delay} />
    </>
  )
  return onClick ? (
    <button type="button" onClick={onClick} className="block min-h-11 w-full text-left active:scale-[.97]" style={{ transition: 'transform 120ms ease-out' }}>
      {body}
    </button>
  ) : (
    <div>{body}</div>
  )
}

export const SPHERE_ICONS: Record<string, typeof Briefcase> = {
  biz: Briefcase,
  fin: Coins,
  hlt: HeartPulse,
  fam: House,
  grw: TrendingUp,
  spi: Flower2,
}

export function SphereIcon({ id, emoji, size = 16 }: { id: string; emoji?: string; size?: number }) {
  const Icon = SPHERE_ICONS[sphereKey(id)]
  if (Icon) return <Icon size={size} strokeWidth={2.25} aria-hidden />
  return <span aria-hidden>{emoji ?? '•'}</span>
}

/** Выбор сферы одним касанием: видны все сферы, с цветом и иконкой. */
export function SpherePicker({
  spheres,
  value,
  onChange,
  compact,
}: {
  spheres: { id: string; name: string; color: string; icon: string }[]
  value: string
  onChange: (id: string) => void
  compact?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Сфера">
      {spheres.map((sphere) => {
        const on = value === sphere.id
        return (
          <button
            key={sphere.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(sphere.id)}
            data-sphere={sphereKey(sphere.id)}
            className={cx(
              'min-h-11 rounded-full px-3 font-semibold transition-colors',
              compact ? 'py-1 text-xs' : 'py-1.5 text-sm',
              on ? 'bg-s-tint text-s-ink ring-2 ring-s' : 'bg-bg2 text-ink2',
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              <SphereIcon id={sphere.id} emoji={sphere.icon} size={compact ? 13 : 15} />
              {sphere.name}
            </span>
          </button>
        )
      })}
    </div>
  )
}
