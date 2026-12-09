import { useState } from 'react'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { ReviewChart } from '../components/Charts.tsx'
import { Button, Field, SphereIcon } from '../components/ui.tsx'
import { addDays } from '../lib/dates.ts'
import { formatShort } from '../lib/format.ts'
import { newId, REVIEW_SPHERES, weekOf } from '../lib/growth.ts'
import { sphereKey } from '../lib/sphereKey.ts'
import { useApp } from '../store.tsx'
import type { WeeklyReview } from '../types.ts'

export function ReviewForm({ onSaved }: { onSaved?: () => void }) {
  const { state, today, mutate } = useApp()
  const week = weekOf(today)
  const current = state.reviews.find((item) => item.weekStart === week)
  const nextWeek = addDays(week, 7)
  const plan = state.plan.weeks.find((item) => item.weekStart === nextWeek)
  const [ratings, setRatings] = useState<Record<string, number>>(() =>
    Object.fromEntries(REVIEW_SPHERES.map((item) => [item.id, current?.ratings[item.id] ?? state.spheres.find((sphere) => sphere.id === item.id)?.rating ?? item.start])),
  )
  const [note, setNote] = useState(current?.note ?? '')
  const [focus, setFocus] = useState<string[]>([...(plan?.items.map((item) => item.text) ?? current?.focus ?? []), '', '', ''].slice(0, 3))

  const save = () => {
    const review: WeeklyReview = { weekStart: week, date: today, ratings, note: note.trim(), focus: focus.map((item) => item.trim()).filter(Boolean) }
    mutate((s) => ({
      ...s,
      reviews: s.reviews.some((item) => item.weekStart === week) ? s.reviews.map((item) => (item.weekStart === week ? review : item)) : [...s.reviews, review].sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
      spheres: s.spheres.map((sphere) => (sphere.id in ratings ? { ...sphere, rating: ratings[sphere.id] } : sphere)),
      plan: {
        ...s.plan,
        weeks: [
          ...s.plan.weeks.filter((item) => item.weekStart !== nextWeek),
          { weekStart: nextWeek, items: review.focus.map((text, i) => ({ id: s.plan.weeks.find((w) => w.weekStart === nextWeek)?.items[i]?.id ?? newId('wk'), text, done: s.plan.weeks.find((w) => w.weekStart === nextWeek)?.items[i]?.done ?? false })) },
        ].sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
      },
    }))
    onSaved?.()
  }

  return (
    <form
      data-form="review"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <div className="space-y-4">
        {REVIEW_SPHERES.map((item) => {
          const key = sphereKey(item.id)
          const prev = state.reviews.filter((review) => review.weekStart < week).slice(-1)[0]?.ratings[item.id]
          return (
            <div key={item.id} data-sphere={key}>
              <div className="mb-1 flex items-center justify-between">
                <span className="t-card flex items-center gap-2 text-s-ink"><SphereIcon id={item.id} size={16} />{item.label}</span>
                <span className="t-num-xl">
                  {ratings[item.id]}
                  {prev !== undefined && prev !== ratings[item.id] ? (
                    <span className="t-cap ml-1 text-ink2">({ratings[item.id] > prev ? '+' : ''}{ratings[item.id] - prev})</span>
                  ) : null}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                aria-label={`Оценка: ${item.label}`}
                value={ratings[item.id]}
                onChange={(event) => setRatings({ ...ratings, [item.id]: Number(event.target.value) })}
                style={{ accentColor: 'var(--s)' }}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-4">
        <Field label="Итог недели: что главное, что поменять?">
          <textarea className="field min-h-16" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <div className="mb-3">
          <span className="mb-1.5 block text-xs font-medium text-ink2">3 главных дела на следующую неделю ({formatShort(nextWeek)} — {formatShort(addDays(nextWeek, 6))})</span>
          <div className="space-y-2">
            {focus.map((value, index) => (
              <input key={index} className="field" aria-label={`Дело недели ${index + 1}`} placeholder={`${index + 1}.`} value={value} onChange={(event) => setFocus(focus.map((item, i) => (i === index ? event.target.value : item)))} />
            ))}
          </div>
        </div>
      </div>
      <Button type="submit">{current ? 'Обновить разбор' : 'Сохранить разбор'}</Button>
    </form>
  )
}

export function ReviewPage() {
  const { state, today } = useApp()
  const week = weekOf(today)
  const reviews = [...state.reviews].sort((a, b) => a.weekStart.localeCompare(b.weekStart))
  const data = reviews.map((review) => ({ label: review.note === 'Стартовые оценки' ? 'старт' : formatShort(review.weekStart), ...review.ratings }))
  const weekPlan = state.plan.weeks.find((item) => item.weekStart === week)
  const isSunday = new Date(`${today}T00:00:00Z`).getUTCDay() === 0

  return (
    <div data-screen="review">
      <h1 className="t-title mb-4">Рост</h1>
      <GrowthTabs />
      <h2 className="t-h2">Воскресный разбор</h2>
      <p className="t-small mt-1 text-ink2">
        {isSunday ? 'Сегодня воскресенье — самое время.' : 'Лучше делать в воскресенье, но можно в любой день недели.'} Оценки шести сфер двигают батарейки сфер на «Сегодня».
      </p>
      {weekPlan && weekPlan.items.length > 0 ? (
        <div className="mt-3 rounded-card bg-surface p-5 shadow-card" data-block="week-focus">
          <div className="t-eyebrow mb-1 text-ink2">3 главных дела этой недели</div>
          <ul>
            {weekPlan.items.map((item) => (
              <li key={item.id} className="t-card border-t border-line/70 py-2 first:border-t-0">{item.text}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="mt-3 rounded-card bg-surface p-5 shadow-card">
        <ReviewForm key={state.reviews.length} />
      </div>
      <section className="mt-5">
        <h2 className="t-h2 mb-2">Как менялись сферы</h2>
        <div className="rounded-card bg-surface p-4 shadow-card">
          {data.length >= 2 ? (
            <ReviewChart data={data} />
          ) : (
            <p className="t-small py-6 text-center text-ink2">Старт: бизнес 6, финансы 6, здоровье 3, семья 5, рост 3, духовность 1. После первого разбора появится график.</p>
          )}
        </div>
      </section>
      <section className="mt-5">
        <h2 className="t-h2 mb-2">Прошлые разборы</h2>
        <div className="space-y-3">
          {[...reviews].reverse().map((review) => (
            <article key={review.weekStart} className="rounded-card bg-surface p-5 shadow-card">
              <div className="t-card">{review.note === 'Стартовые оценки' ? 'Старт' : `Неделя с ${formatShort(review.weekStart)}`}</div>
              <div className="t-cap mt-1 text-ink2">{REVIEW_SPHERES.map((item) => `${item.label} ${review.ratings[item.id] ?? '—'}`).join(' · ')}</div>
              {review.note && review.note !== 'Стартовые оценки' ? <p className="t-small mt-1">{review.note}</p> : null}
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
