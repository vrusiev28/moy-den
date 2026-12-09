import { useState } from 'react'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { MoodChart } from '../components/Charts.tsx'
import { Button, Field } from '../components/ui.tsx'
import { addDays } from '../lib/dates.ts'
import { formatShort } from '../lib/format.ts'
import { reflectionFor, reflectionStreak } from '../lib/growth.ts'
import { useApp } from '../store.tsx'
import type { Reflection } from '../types.ts'

/** Форма вечерней рефлексии: что получилось, чему научился, 3 благодарности, оценка дня. */
export function ReflectionForm({ date, onSaved }: { date: string; onSaved?: () => void }) {
  const { state, mutate } = useApp()
  const existing = reflectionFor(state.reflections, date)
  const [win, setWin] = useState(existing?.win ?? '')
  const [learned, setLearned] = useState(existing?.learned ?? '')
  const [thanks, setThanks] = useState<string[]>([...(existing?.thanks ?? []), '', '', ''].slice(0, 3))
  const [score, setScore] = useState(existing?.score ?? 7)
  const save = () => {
    const entry: Reflection = { date, win: win.trim(), learned: learned.trim(), thanks: thanks.map((item) => item.trim()), score }
    mutate((current) => ({
      ...current,
      reflections: current.reflections.some((item) => item.date === date)
        ? current.reflections.map((item) => (item.date === date ? entry : item))
        : [...current.reflections, entry].sort((a, b) => a.date.localeCompare(b.date)),
    }))
    onSaved?.()
  }
  return (
    <form
      data-form="reflection"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <Field label="Что получилось сегодня?">
        <textarea className="field min-h-16" value={win} onChange={(event) => setWin(event.target.value)} />
      </Field>
      <Field label="Чему научился?">
        <textarea className="field min-h-16" value={learned} onChange={(event) => setLearned(event.target.value)} />
      </Field>
      <div className="mb-3">
        <span className="mb-1.5 block text-xs font-medium text-ink2">Три благодарности</span>
        <div className="space-y-2">
          {thanks.map((value, index) => (
            <input
              key={index}
              className="field"
              aria-label={`Благодарность ${index + 1}`}
              placeholder={`${index + 1}.`}
              value={value}
              onChange={(event) => setThanks(thanks.map((item, i) => (i === index ? event.target.value : item)))}
            />
          ))}
        </div>
      </div>
      <div className="mb-4">
        <span className="mb-1.5 block text-xs font-medium text-ink2">Оценка дня</span>
        <div role="radiogroup" aria-label="Оценка дня" className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={score === n}
              onClick={() => setScore(n)}
              className={`num grid h-11 place-items-center rounded-xl text-sm font-extrabold ${score === n ? 'bg-accent text-on-accent' : 'bg-bg2 text-ink2'}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <Button type="submit">{existing ? 'Обновить итог' : 'Сохранить итог'}</Button>
    </form>
  )
}

export function ReflectionPage() {
  const { state, today } = useApp()
  const streak = reflectionStreak(state.reflections, today)
  const sorted = [...state.reflections].sort((a, b) => b.date.localeCompare(a.date))
  const from = addDays(today, -29)
  const chart = state.reflections.filter((item) => item.date >= from).map((item) => ({ label: formatShort(item.date), score: item.score }))
  const avg = sorted.length ? Math.round((sorted.slice(0, 7).reduce((sum, item) => sum + item.score, 0) / Math.min(7, sorted.length)) * 10) / 10 : null

  return (
    <div data-screen="reflection">
      <h1 className="t-title mb-4">Рост</h1>
      <GrowthTabs />
      <h2 className="t-h2">Вечерний итог</h2>
      <p className="t-small mt-1 text-ink2">Две минуты: что получилось, чему научился, за что благодарен, как прошёл день.</p>
      <div className="mt-3 rounded-card bg-surface p-5 shadow-card">
        <div className="t-eyebrow mb-3 text-ink2">Сегодня · {formatShort(today)}</div>
        <ReflectionForm key={today} date={today} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-card bg-surface p-5 shadow-card">
          <div className="t-cap text-ink2">Итогов подряд</div>
          <div className="t-num-xl mt-1">{streak}</div>
        </div>
        <div className="rounded-card bg-surface p-5 shadow-card">
          <div className="t-cap text-ink2">Средняя оценка, 7 дн.</div>
          <div className="t-num-xl mt-1">{avg ?? '—'}</div>
        </div>
      </div>
      <section className="mt-5">
        <h2 className="t-h2 mb-2">Настроение по дням</h2>
        <div className="rounded-card bg-surface p-4 shadow-card">
          {chart.length >= 2 ? <MoodChart data={chart} /> : <p className="t-small py-6 text-center text-ink2">График появится после двух итогов.</p>}
        </div>
      </section>
      <section className="mt-5">
        <h2 className="t-h2 mb-2">История</h2>
        {sorted.length === 0 ? <p className="t-small text-ink2">Пока нет записей.</p> : null}
        <div className="space-y-3">
          {sorted.map((item) => (
            <article key={item.date} className="rounded-card bg-surface p-5 shadow-card">
              <div className="flex items-baseline justify-between">
                <span className="t-card">{formatShort(item.date)}</span>
                <span className="t-num-xl text-accent">{item.score}</span>
              </div>
              {item.win ? <p className="t-small mt-1"><span className="text-ink2">Получилось: </span>{item.win}</p> : null}
              {item.learned ? <p className="t-small mt-1"><span className="text-ink2">Урок: </span>{item.learned}</p> : null}
              {item.thanks.some(Boolean) ? <p className="t-small mt-1"><span className="text-ink2">Благодарен: </span>{item.thanks.filter(Boolean).join(' · ')}</p> : null}
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
