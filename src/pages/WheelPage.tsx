import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { averageRating, clampRating } from '../lib/tasks.ts'
import { sphereCompletion } from '../lib/stats.ts'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { useApp } from '../store.tsx'
import type { Sphere } from '../types.ts'
import { SPHERE_COLORS } from '../types.ts'
import { Button, Field, Sheet } from '../components/ui.tsx'

export function WheelPage() {
  const { state, today, setRating, saveSphere, deleteSphere, reorderSphere } = useApp()
  const [params] = useSearchParams()
  const fromUrl = params.get('sphere')
  const [active, setActive] = useState(state.spheres.some((sphere) => sphere.id === fromUrl) ? (fromUrl as string) : (state.spheres[0]?.id ?? ''))
  useEffect(() => {
    if (fromUrl) document.getElementById(`sphere-${fromUrl}`)?.scrollIntoView({ block: 'center' })
  }, [fromUrl])
  const [editing, setEditing] = useState(false)
  const [creating, setCreating] = useState(false)
  const average = averageRating(state.spheres.map((sphere) => sphere.rating))
  const ranked = [...state.spheres].sort((a, b) => b.rating - a.rating)
  const best = ranked[0]
  const low = ranked[ranked.length - 1]

  return (
    <div data-screen="wheel">
      <h1 className="t-title mb-4">Колесо жизни</h1>
      <GrowthTabs />
      <p className="mt-1 text-sm text-muted">Радиус сектора — ваша оценка от 1 до 10. Процент ниже — закрытые задачи этой сферы за 30 дней.</p>
      <Wheel spheres={state.spheres} active={active} onPick={setActive} average={average} />
      {best && low && best.id !== low.id ? (
        <p className="text-center text-sm text-muted">
          Выше всего — {best.name} ({best.rating}). Ниже — {low.name} ({low.rating}).
        </p>
      ) : null}
      <div className="mt-4 flex justify-end gap-3 text-sm">
        <button type="button" className="font-semibold text-accent" onClick={() => setEditing((value) => !value)}>
          {editing ? 'Готово' : 'Править сферы'}
        </button>
        <button type="button" className="font-semibold" onClick={() => setCreating(true)} disabled={state.spheres.length >= 12}>
          Добавить
        </button>
      </div>
      <ul className="mt-3 space-y-3">
        {state.spheres.map((sphere) => {
          const progress = sphereCompletion(state, sphere, today)
          return (
            <li key={sphere.id} id={`sphere-${sphere.id}`} className={`rounded-card border bg-surface p-4 ${active === sphere.id ? 'border-ink' : 'border-line'}`}>
              <div className="flex items-start justify-between gap-3">
                <button type="button" className="text-left" onClick={() => setActive(sphere.id)}>
                  <div className="font-semibold">
                    <span className="mr-2">{sphere.icon}</span>
                    {sphere.name}
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    Оценка {sphere.rating} из 10 · задачи {progress.pct}% ({progress.done} из {progress.total})
                  </div>
                </button>
                {editing ? (
                  <div className="flex gap-1">
                    <button type="button" aria-label="Выше" onClick={() => reorderSphere(sphere.id, -1)}><ChevronUp size={18} /></button>
                    <button type="button" aria-label="Ниже" onClick={() => reorderSphere(sphere.id, 1)}><ChevronDown size={18} /></button>
                  </div>
                ) : null}
              </div>
              <input
                className="mt-3"
                type="range"
                min={1}
                max={10}
                step={1}
                value={sphere.rating}
                aria-label={`Оценка: ${sphere.name}`}
                onChange={(event) => setRating(sphere.id, clampRating(Number(event.target.value)))}
              />
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full" style={{ width: `${progress.pct}%`, background: sphere.color }} />
              </div>
              {editing ? <SphereEditor sphere={sphere} onSave={saveSphere} onDelete={() => deleteSphere(sphere.id, state.spheres.find((item) => item.id !== sphere.id)?.id ?? sphere.id)} canDelete={state.spheres.length > 1} /> : null}
            </li>
          )
        })}
      </ul>
      <Sheet open={creating} title="Новая сфера" onClose={() => setCreating(false)}>
        <NewSphere
          onClose={() => setCreating(false)}
          onSave={(sphere) => {
            saveSphere(sphere)
            setCreating(false)
          }}
        />
      </Sheet>
    </div>
  )
}

function Wheel({
  spheres,
  active,
  average,
  onPick,
}: {
  spheres: Sphere[]
  active: string
  average: number
  onPick: (id: string) => void
}) {
  const size = 340
  const cx = 170
  const cy = 170
  const maxR = 112
  const inner = 48
  const count = Math.max(spheres.length, 1)
  const sweep = (Math.PI * 2) / count
  const gap = Math.min(0.09, sweep / 3)
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto my-2 w-full max-w-[360px]">
      {spheres.map((sphere, index) => {
        const a0 = -Math.PI / 2 + index * sweep + gap / 2
        const a1 = -Math.PI / 2 + (index + 1) * sweep - gap / 2
        const radius = inner + (maxR - inner) * (sphere.rating / 10)
        const mid = (a0 + a1) / 2
        const [x, y] = polar(cx, cy, maxR + 22, mid)
        return (
          <g key={sphere.id} onClick={() => onPick(sphere.id)} className="cursor-pointer">
            <path d={slice(cx, cy, inner - 4, radius, a0, a1)} fill={sphere.color} opacity={active === sphere.id ? 1 : 0.82} />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="16">
              {sphere.icon}
            </text>
          </g>
        )
      })}
      <circle cx={cx} cy={cy} r={inner - 10} fill="var(--bg)" />
      <text x={cx} y={cy - 4} textAnchor="middle" fill="var(--ink)" fontSize="28" fontFamily="Manrope Variable, Manrope, sans-serif" fontWeight="800">
        {average.toLocaleString('ru-RU', { maximumFractionDigits: 1 })}
      </text>
      <text x={cx} y={cy + 18} textAnchor="middle" fill="var(--ink-2)" fontSize="11">
        средняя
      </text>
    </svg>
  )
}

function polar(cx: number, cy: number, radius: number, angle: number): [number, number] {
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]
}

function slice(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const large = a1 - a0 > Math.PI ? 1 : 0
  const [x0, y0] = polar(cx, cy, r1, a0)
  const [x1, y1] = polar(cx, cy, r1, a1)
  const [x2, y2] = polar(cx, cy, r0, a1)
  const [x3, y3] = polar(cx, cy, r0, a0)
  return `M ${x0} ${y0} A ${r1} ${r1} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${r0} ${r0} 0 ${large} 0 ${x3} ${y3} Z`
}

function SphereEditor({
  sphere,
  canDelete,
  onSave,
  onDelete,
}: {
  sphere: Sphere
  canDelete: boolean
  onSave: (sphere: Sphere) => void
  onDelete: () => void
}) {
  const [name, setName] = useState(sphere.name)
  const [icon, setIcon] = useState(sphere.icon)
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="grid grid-cols-[4rem_1fr] gap-2">
        <input className="field px-2 text-center" value={icon} maxLength={2} onChange={(event) => setIcon(event.target.value)} />
        <input className="field" value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {SPHERE_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            className="size-7 rounded-full"
            style={{ background: color, outline: sphere.color === color ? '2px solid var(--ink)' : 'none', outlineOffset: 2 }}
            onClick={() => onSave({ ...sphere, color, name: name.trim() || sphere.name, icon: icon || sphere.icon })}
          />
        ))}
      </div>
      <div className="mt-2 flex gap-3">
        <button type="button" className="text-sm font-semibold text-accent" onClick={() => onSave({ ...sphere, name: name.trim() || sphere.name, icon: icon || '•' })}>
          Сохранить название
        </button>
        {canDelete ? (
          <button
            type="button"
            className="text-sm text-bad"
            onClick={() => {
              if (!confirm) {
                setConfirm(true)
                return
              }
              onDelete()
            }}
          >
            {confirm ? 'Задачи перейдут в другую сферу. Удалить' : 'Удалить сферу'}
          </button>
        ) : null}
      </div>
    </div>
  )
}

function NewSphere({ onSave, onClose }: { onSave: (sphere: Sphere) => void; onClose: () => void }) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('✦')
  const [color, setColor] = useState(SPHERE_COLORS[0])
  return (
    <div>
      <Field label="Название">
        <input className="field" value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="Значок">
        <input className="field" value={icon} maxLength={2} onChange={(event) => setIcon(event.target.value)} />
      </Field>
      <div className="mb-3 flex flex-wrap gap-2">
        {SPHERE_COLORS.map((item) => (
          <button key={item} type="button" className="size-11 rounded-full" style={{ background: item, outline: color === item ? '2px solid var(--ink)' : 'none' }} onClick={() => setColor(item)} />
        ))}
      </div>
      <div className="flex gap-2">
        <Button
          disabled={!name.trim()}
          onClick={() => onSave({ id: crypto.randomUUID(), name: name.trim(), icon: icon || '•', color, rating: 5 })}
        >
          Добавить
        </Button>
        <Button tone="ghost" onClick={onClose}>Отмена</Button>
      </div>
    </div>
  )
}
