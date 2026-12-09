import { useState } from 'react'
import { Check, Pencil, Plus } from 'lucide-react'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { StreakRing } from '../components/StreakRing.tsx'
import { Button, Field, Sheet, SpherePicker } from '../components/ui.tsx'
import { useFab } from '../lib/fab.tsx'
import { addDays } from '../lib/dates.ts'
import { habitCount, habitStreak, newId, periodLength, QUARTER_END, QUARTER_START, toggleDay } from '../lib/growth.ts'
import { sphereKey } from '../lib/sphereKey.ts'
import { useApp } from '../store.tsx'
import type { Habit } from '../types.ts'

const WEEKDAY_SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']

export function HabitsPage() {
  const { state, today, mutate } = useApp()
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)
  useFab('Добавить привычку', () => setEditing('new'))
  const toggle = (id: string, date: string) =>
    mutate((current) => ({ ...current, habits: current.habits.map((habit) => (habit.id === id ? { ...habit, days: toggleDay(habit.days, date) } : habit)) }))
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const doneToday = state.habits.filter((habit) => habit.days.includes(today)).length

  return (
    <div data-screen="habits">
      <h1 className="t-title mb-4">Рост</h1>
      <GrowthTabs />
      <div className="flex items-baseline justify-between">
        <h2 className="t-h2">Привычки</h2>
        <span className="t-cap text-ink2">сегодня {doneToday} из {state.habits.length}</span>
      </div>
      <p className="t-small mt-1 text-ink2">Период 30.11.2026 — 27.02.2027, 90 дней. Нажмите на день, чтобы отметить или снять.</p>
      <div className="mt-3 space-y-3">
        {state.habits.map((habit) => {
          const count = habitCount(habit)
          const streak = habitStreak(habit, today)
          const doneNow = habit.days.includes(today)
          const key = sphereKey(habit.sphereId)
          return (
            <article key={habit.id} data-habit={habit.id} data-sphere={key} className="rounded-card bg-surface p-5 shadow-card">
              <div className="flex items-center gap-3">
                <StreakRing days={count} goal={periodLength(habit)} sphere={key} lit={streak > 0} hop={doneNow} />
                <div className="min-w-0 flex-1">
                  <div className="t-card">{habit.name}</div>
                  <div className="t-cap text-ink2">
                    <span className="num font-extrabold text-ink">{count}</span> из {periodLength(habit)} дней · цель {habit.goalDays}
                  </div>
                  <div className="t-cap text-s-ink">Серия: {streak}</div>
                </div>
                <button type="button" aria-label={`Править: ${habit.name}`} onClick={() => setEditing(habit)} className="-mr-2 grid size-11 place-items-center text-ink3">
                  <Pencil size={16} />
                </button>
              </div>
              <div className="mt-3">
                <div className="grid grid-cols-7 gap-1.5">
                  {last7.map((date) => {
                    const on = habit.days.includes(date)
                    const wd = WEEKDAY_SHORT[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7]
                    return (
                      <button
                        key={date}
                        type="button"
                        aria-pressed={on}
                        aria-label={`${habit.name}: ${date}`}
                        onClick={() => toggle(habit.id, date)}
                        className={`t-cap mx-auto grid size-11 place-items-center rounded-full ${on ? 'bg-s text-surface' : 'bg-s-tint text-s-ink'} ${date === today ? 'ring-2 ring-s' : ''}`}
                      >
                        {on ? <Check size={14} strokeWidth={3.5} /> : wd}
                      </button>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => toggle(habit.id, today)}
                  aria-pressed={doneNow}
                  className={`t-small mt-3 flex h-11 w-full items-center justify-center gap-1.5 rounded-full font-bold transition-transform active:scale-[.97] ${doneNow ? 'bg-bg2 text-ink2' : 'bg-accent text-on-accent'}`}
                >
                  {doneNow ? <><Check size={16} strokeWidth={3} /> Сегодня отмечено</> : 'Сегодня сделал'}
                </button>
              </div>
            </article>
          )
        })}
        {state.habits.length === 0 ? <p className="t-small text-ink2">Привычек пока нет.</p> : null}
      </div>
      <button type="button" onClick={() => setEditing('new')} className="t-small mt-3 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-inner border border-dashed border-line font-semibold text-ink3">
        <Plus size={16} /> Добавить привычку
      </button>
      <Sheet open={editing !== null} title={editing === 'new' ? 'Новая привычка' : 'Привычка'} onClose={() => setEditing(null)}>
        {editing ? <HabitForm habit={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
      </Sheet>
    </div>
  )
}

function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const { state, mutate } = useApp()
  const [name, setName] = useState(habit?.name ?? '')
  const [goal, setGoal] = useState(String(habit?.goalDays ?? 90))
  const [from, setFrom] = useState(habit?.periodStart ?? QUARTER_START)
  const [to, setTo] = useState(habit?.periodEnd ?? QUARTER_END)
  const [sphere, setSphere] = useState(habit?.sphereId ?? 'health')
  const [askDelete, setAskDelete] = useState(false)
  const valid = name.trim().length > 0 && Number(goal) > 0 && from <= to
  const save = () => {
    const next: Habit = { id: habit?.id ?? newId('habit'), name: name.trim(), goalDays: Math.round(Number(goal)), periodStart: from, periodEnd: to, days: habit?.days ?? [], sphereId: sphere }
    mutate((current) => ({ ...current, habits: habit ? current.habits.map((item) => (item.id === next.id ? next : item)) : [...current.habits, next] }))
    onClose()
  }
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (valid) save() }}>
      <Field label="Название">
        <input className="field" value={name} placeholder="Например, прогулка 30 минут" onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="Сфера">
        <SpherePicker spheres={state.spheres} value={sphere} onChange={setSphere} compact />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Начало периода"><input type="date" className="field" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
        <Field label="Конец периода"><input type="date" className="field" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
      </div>
      <Field label="Цель: сколько дней из периода">
        <input className="field" inputMode="numeric" value={goal} onChange={(event) => setGoal(event.target.value.replace(/\D/g, ''))} />
      </Field>
      <div className="mt-2 flex items-center gap-3">
        <Button type="submit" disabled={!valid}>Сохранить</Button>
        {habit ? <Button tone="danger" onClick={() => setAskDelete(true)}>Удалить</Button> : null}
      </div>
      {askDelete && habit ? (
        <div className="mt-3 rounded-inner bg-accent-soft p-4">
          <p className="t-small">Удалить «{habit.name}» вместе с отметками ({habit.days.length})?</p>
          <div className="mt-2 flex gap-3">
            <Button tone="danger" onClick={() => { mutate((current) => ({ ...current, habits: current.habits.filter((item) => item.id !== habit.id) })); onClose() }}>Да, удалить</Button>
            <Button tone="ghost" onClick={() => setAskDelete(false)}>Отмена</Button>
          </div>
        </div>
      ) : null}
    </form>
  )
}
