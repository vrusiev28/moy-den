import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronRight, Compass, Flame, Heart, Moon } from 'lucide-react'
import { newId, reflectionFor, habitStreak, toggleDay } from '../lib/growth.ts'
import { weekdayMon1 } from '../lib/dates.ts'
import { sphereKey } from '../lib/sphereKey.ts'
import { useApp } from '../store.tsx'
import { ReflectionForm } from '../pages/ReflectionPage.tsx'
import { Sheet } from './ui.tsx'

/** Вечерний итог: раскрытая карточка после 19:00, до этого — одна строка. */
export function ReflectionCard({ position }: { position: 'top' | 'bottom' }) {
  const { state, today, hour } = useApp()
  const [open, setOpen] = useState(false)
  const done = reflectionFor(state.reflections, today)
  const evening = hour >= 19
  if (position === 'top' && !(evening && !done)) return null
  if (position === 'bottom' && evening && !done) return null
  return (
    <>
      {evening && !done ? (
        <section data-block="reflection" className="rounded-card bg-surface p-5 shadow-card">
          <div className="t-eyebrow flex items-center gap-1.5 text-accent"><Moon className="size-3.5" strokeWidth={2.5} /> Вечер</div>
          <h2 className="t-h2 mt-1">Вечерний итог</h2>
          <p className="t-small mt-1 text-ink2">Две минуты: что получилось, чему научился, за что благодарен — и оценка дня.</p>
          <button type="button" onClick={() => setOpen(true)} className="t-small mt-3 h-11 rounded-full bg-accent px-5 font-bold text-on-accent active:scale-95">
            Подвести итог дня
          </button>
        </section>
      ) : (
        <button
          type="button"
          data-block="reflection"
          onClick={() => setOpen(true)}
          className={`flex min-h-14 w-full items-center gap-3 rounded-inner px-4 text-left ${done ? 'bg-accent-soft' : 'bg-surface shadow-card'}`}
        >
          {done ? <Check size={18} className="text-accent" strokeWidth={3} /> : <Moon size={18} className="text-ink2" />}
          <span className="t-small flex-1 text-ink2">{done ? `Итог дня записан · оценка ${done.score}` : 'Вечерний итог'}</span>
          <ChevronRight size={16} className="text-ink3" />
        </button>
      )}
      <Sheet open={open} title="Вечерний итог" onClose={() => setOpen(false)}>
        {open ? <ReflectionForm date={today} onSaved={() => setOpen(false)} /> : null}
      </Sheet>
    </>
  )
}

/** Раз в день: зачем мне $1M и пять ценностей. */
export function WhyCard() {
  const { state, today, mutate } = useApp()
  const { why } = state
  if (why.seenOn === today) return null
  const values = why.values.filter(Boolean)
  return (
    <section data-block="why" className="rounded-card bg-surface p-5 shadow-card">
      <div className="t-eyebrow text-ink2">Зачем</div>
      {why.text.trim() ? (
        <p className="t-card mt-1 line-clamp-3">{why.text}</p>
      ) : (
        <p className="t-small mt-1 text-ink2">Напишите, зачем вам $1 000 000 и какие у вас пять ценностей, — эта карточка будет напоминать раз в день.</p>
      )}
      {values.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((value, i) => (
            <span key={i} className="t-cap rounded-full bg-accent-soft px-3 py-1 font-bold text-accent">{value}</span>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex items-center gap-4">
        <button type="button" onClick={() => mutate((s) => ({ ...s, why: { ...s.why, seenOn: today } }))} className="t-cap h-11 rounded-full bg-ink px-4 font-bold text-bg active:scale-95">
          Помню
        </button>
        <Link to="/growth/why" className="t-cap flex min-h-11 items-center font-bold text-accent">
          {why.text.trim() ? 'Открыть' : 'Написать'}
        </Link>
      </div>
    </section>
  )
}

/** Среда — семейный вечер. */
export function FamilyEveningCard() {
  const { state, today, mutate } = useApp()
  if (weekdayMon1(today) !== 3) return null
  const done = state.familyEvenings.includes(today)
  return (
    <section data-block="family-evening" data-sphere="fam" className={`flex items-center gap-3 rounded-card p-5 ${done ? 'bg-fam-tint' : 'bg-surface shadow-card'}`}>
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-fam-tint text-fam-ink"><Heart size={22} /></span>
      <div className="min-w-0 flex-1">
        <div className="t-card">Семейный вечер</div>
        <div className="t-small text-ink2">{done ? 'Провели — записано 2 часа в «Семью»' : 'Сегодня среда: телефон в сторону, время семье.'}</div>
      </div>
      {!done ? (
        <button
          type="button"
          onClick={() =>
            mutate((s) => ({
              ...s,
              familyEvenings: [...new Set([...s.familyEvenings, today])].sort(),
              timeLog: [...s.timeLog, { id: newId('t'), date: today, sphereId: 'family', minutes: 120 }],
            }))
          }
          className="t-cap h-11 shrink-0 rounded-full bg-accent px-4 font-bold text-on-accent active:scale-95"
        >
          Провели
        </button>
      ) : null}
    </section>
  )
}

/** Воскресенье — разбор недели. */
export function ReviewPrompt() {
  const { today, state } = useApp()
  if (weekdayMon1(today) !== 7) return null
  const done = state.reviews.some((review) => review.date === today)
  return (
    <Link to="/growth/review" data-block="review-prompt" className="flex min-h-12 items-center gap-2 rounded-inner bg-accent-soft px-4 py-3 text-accent">
      <Compass size={18} />
      <span className="t-small flex-1 font-bold">{done ? 'Разбор недели сделан' : 'Воскресенье: пора сделать разбор недели'}</span>
      <ChevronRight size={16} />
    </Link>
  )
}

/** Компактные отметки привычек на «Сегодня». */
export function HabitsCompact() {
  const { state, today, mutate } = useApp()
  if (state.habits.length === 0) return null
  const done = state.habits.filter((habit) => habit.days.includes(today)).length
  return (
    <section data-block="habits" className="rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-baseline justify-between">
        <h2 className="t-h2">Привычки</h2>
        <Link to="/growth" className="t-small flex min-h-11 items-center gap-1 font-semibold text-ink2">
          {done} из {state.habits.length} <ChevronRight size={14} />
        </Link>
      </div>
      <ul className="mt-2">
        {state.habits.map((habit) => {
          const on = habit.days.includes(today)
          const streak = habitStreak(habit, today)
          return (
            <li key={habit.id} data-sphere={sphereKey(habit.sphereId)} className="border-t border-line/70 first:border-t-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-label={`Привычка: ${habit.name}`}
                onClick={() => {
                  navigator.vibrate?.(10)
                  mutate((s) => ({ ...s, habits: s.habits.map((item) => (item.id === habit.id ? { ...item, days: toggleDay(item.days, today) } : item)) }))
                }}
                className="flex min-h-12 w-full items-center gap-3 text-left"
              >
                <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 border-s transition-colors ${on ? 'bg-s' : ''}`}>
                  {on ? <Check size={14} strokeWidth={3.5} className="text-surface" /> : null}
                </span>
                <span className={`t-card min-w-0 flex-1 truncate ${on ? 'text-ink3' : ''}`}>{habit.name}</span>
                {streak > 0 ? (
                  <span className="t-cap flex items-center gap-0.5 text-ink2">
                    <Flame size={14} className="fill-accent text-accent" /> {streak}
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

