import { formatShort } from '../lib/format.ts'
import { countOnDay, dayStreak, heatmap, sphereCompletion, weekDoneSeries, weekPace } from '../lib/stats.ts'
import { workoutStreak } from '../lib/workouts.ts'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { useApp } from '../store.tsx'
import { TaskWeekChart } from '../components/Charts.tsx'

export function StatsPage() {
  const { state, today } = useApp()
  const streak = dayStreak(state, today)
  const sport = workoutStreak(state.plans, state.sessions, today)
  const showSport = state.settings.showSport
  const pace = weekPace(state, today)
  const weeks = weekDoneSeries(state, today)
  const days = heatmap(today)
  const levels = days.map((day) => ({ day, count: day > today ? 0 : countOnDay(state, day) }))

  return (
    <div data-screen="stats">
      <h1 className="t-title mb-4">Прогресс</h1>
      <GrowthTabs />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <article className="rounded-card bg-surface shadow-card p-4">
          <div className="text-xs text-muted">Серия дней</div>
          <div className="mt-1 font-extrabold tracking-tight text-3xl">{streak}</div>
          <p className="mt-1 text-xs text-muted">Хотя бы одна задача. Сегодняшний пропуск не обнуляет серию до полуночи.</p>
        </article>
        {showSport ? (
        <article className="rounded-card bg-surface shadow-card p-4">
          <div className="text-xs text-muted">Тренировки подряд</div>
          <div className="mt-1 font-extrabold tracking-tight text-3xl">{sport}</div>
          <p className="mt-1 text-xs text-muted">По плановым дням: пн, ср, пт. Пропущенный плановый день обрывает серию.</p>
        </article>
        ) : null}
      </div>
      <article className="mt-3 rounded-card bg-surface shadow-card p-4">
        <div className="text-sm font-semibold">На этой неделе</div>
        <p className="mt-1 text-sm text-muted">
          Закрыто {pace.done} из {pace.total} с понедельника по сегодня.
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-accent" style={{ width: `${pace.total ? (pace.done / pace.total) * 100 : 0}%` }} />
        </div>
      </article>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">Закрытые задачи по неделям</h2>
        <TaskWeekChart data={weeks} />
      </section>

      <section className="mt-6">
        <h2 className="t-h2">Сферы за 30 дней</h2>
        <ul className="mt-3 space-y-3">
          {state.spheres.map((sphere) => {
            const progress = sphereCompletion(state, sphere, today)
            return (
              <li key={sphere.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{sphere.icon} {sphere.name}</span>
                  <span className="text-muted">{progress.pct}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full" style={{ width: `${progress.pct}%`, background: sphere.color }} />
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mt-6">
        <h2 className="t-h2">Последние 16 недель</h2>
        <div className="mt-3 overflow-x-auto">
          <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
            {levels.map((item) => (
              <div
                key={item.day}
                title={`${formatShort(item.day)}: ${item.count}`}
                className="size-3.5 rounded-[4px]"
                style={{ background: heatColor(item.day > today ? -1 : item.count) }}
              />
            ))}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1 text-[11px] text-muted">
          меньше
          {[0, 1, 2, 3, 4].map((level) => (
            <span key={level} className="size-3 rounded-[3px]" style={{ background: heatColor(level) }} />
          ))}
          больше
        </div>
      </section>
    </div>
  )
}

function heatColor(count: number): string {
  if (count < 0) return 'transparent'
  if (count === 0) return 'var(--line)'
  if (count === 1) return '#f0c2a8'
  if (count === 2) return '#e08a5a'
  if (count === 3) return '#c4552a'
  return '#8a3418'
}
