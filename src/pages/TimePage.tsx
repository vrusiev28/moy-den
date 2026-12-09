import { Minus } from 'lucide-react'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { SphereIcon } from '../components/ui.tsx'
import { formatMinutes, newId, weekOf, weekTotals } from '../lib/growth.ts'
import { addDays } from '../lib/dates.ts'
import { formatShort } from '../lib/format.ts'
import { sphereKey } from '../lib/sphereKey.ts'
import { useApp } from '../store.tsx'

export function TimePage() {
  const { state, today, mutate } = useApp()
  const totals = weekTotals(state.timeLog, today)
  const week = weekOf(today)
  const todayTotals = weekTotalsFor(state.timeLog, today)
  const max = Math.max(60, ...Object.values(totals))
  const sum = Object.values(totals).reduce((a, b) => a + b, 0)
  const add = (sphereId: string, minutes: number) => mutate((s) => ({ ...s, timeLog: [...s.timeLog, { id: newId('t'), date: today, sphereId, minutes }] }))
  const undo = (sphereId: string) =>
    mutate((s) => {
      const last = [...s.timeLog].reverse().find((item) => item.date === today && item.sphereId === sphereId)
      return last ? { ...s, timeLog: s.timeLog.filter((item) => item.id !== last.id) } : s
    })

  return (
    <div data-screen="time">
      <h1 className="t-title mb-4">Рост</h1>
      <GrowthTabs />
      <h2 className="t-h2">Время по сферам</h2>
      <p className="t-small mt-1 text-ink2">Неделя {formatShort(week)} — {formatShort(addDays(week, 6))}: всего {formatMinutes(sum)}. Записывайте вручную одним касанием.</p>
      <div className="mt-3 space-y-3">
        {state.spheres.map((sphere) => {
          const key = sphereKey(sphere.id)
          const minutes = totals[sphere.id] ?? 0
          const today_ = todayTotals[sphere.id] ?? 0
          return (
            <article key={sphere.id} data-sphere={key} data-time={sphere.id} className="rounded-card bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <span className="t-card flex items-center gap-2 text-s-ink"><SphereIcon id={sphere.id} emoji={sphere.icon} size={16} />{sphere.name}</span>
                <span className="t-small text-ink2">
                  <span className="num font-extrabold text-ink">{formatMinutes(minutes)}</span> за неделю
                </span>
              </div>
              <div className="mt-2 h-2.5 rounded-full bg-s-tint">
                <div className="ease-out-expo h-full rounded-full bg-s transition-[width] duration-700" style={{ width: `${(minutes / max) * 100}%`, minWidth: minutes > 0 ? 8 : 0 }} />
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button type="button" aria-label={`${sphere.name}: +30 минут`} onClick={() => add(sphere.id, 30)} className="t-cap h-11 rounded-full bg-s-tint px-4 font-bold text-s-ink active:scale-95">+30м</button>
                <button type="button" aria-label={`${sphere.name}: +1 час`} onClick={() => add(sphere.id, 60)} className="t-cap h-11 rounded-full bg-s-tint px-4 font-bold text-s-ink active:scale-95">+1ч</button>
                <span className="t-cap flex-1 text-ink2">сегодня {formatMinutes(today_)}</span>
                {today_ > 0 ? (
                  <button type="button" aria-label={`${sphere.name}: убрать последнюю запись`} onClick={() => undo(sphere.id)} className="grid size-11 place-items-center rounded-full bg-bg2 text-ink2">
                    <Minus size={16} />
                  </button>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

function weekTotalsFor(log: { date: string; sphereId: string; minutes: number }[], date: string): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const entry of log) if (entry.date === date) totals[entry.sphereId] = (totals[entry.sphereId] ?? 0) + entry.minutes
  return totals
}
