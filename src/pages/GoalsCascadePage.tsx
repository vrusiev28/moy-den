import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Target } from 'lucide-react'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { Battery, Button, CheckBox, Field, Sheet, SpherePicker } from '../components/ui.tsx'
import { daysBetween, goalProgress, newId, weekOf } from '../lib/growth.ts'
import { addDays } from '../lib/dates.ts'
import { formatShort } from '../lib/format.ts'
import { sphereKey } from '../lib/sphereKey.ts'
import { useAutosave } from '../lib/useAutosave.ts'
import { isDoneOn } from '../lib/tasks.ts'
import { goalPercent } from '../lib/wallets.ts'
import { useApp } from '../store.tsx'
import type { QuarterGoal } from '../types.ts'

function LevelText({ label, value, placeholder, onSave, hint }: { label: string; value: string; placeholder: string; onSave: (value: string) => void; hint?: string }) {
  const [text, setText] = useState(value)
  useAutosave(text, value, onSave)
  return (
    <div className="rounded-card bg-surface p-5 shadow-card">
      <div className="t-eyebrow text-ink2">{label}</div>
      <textarea className="field mt-2 min-h-16" aria-label={label} placeholder={placeholder} value={text} onChange={(event) => setText(event.target.value)} />
      {hint ? <p className="t-cap mt-2 text-ink2">{hint}</p> : null}
    </div>
  )
}

export function GoalsCascadePage() {
  const { state, today, mutate } = useApp()
  const [editing, setEditing] = useState<QuarterGoal | 'new' | null>(null)
  const plan = state.plan
  const week = weekOf(today)
  const weekPlan = plan.weeks.find((item) => item.weekStart === week)
  const left = Math.max(0, daysBetween(today, plan.quarterEnd))
  const total = daysBetween(plan.quarterStart, plan.quarterEnd) + 1
  const elapsed = Math.min(total, Math.max(0, daysBetween(plan.quarterStart, today) + 1))
  const capital = state.goals.find((goal) => goal.id === 'goal-capital')
  const mains = state.mainPins.filter((pin) => pin.date === today).map((pin) => state.tasks.find((task) => task.id === pin.taskId)).filter((task) => task !== undefined)
  const setPlan = (patch: Partial<typeof plan>) => mutate((s) => ({ ...s, plan: { ...s.plan, ...patch } }))

  return (
    <div data-screen="goals">
      <h1 className="t-title mb-4">Рост</h1>
      <GrowthTabs />
      <h2 className="t-h2">Каскад целей</h2>
      <p className="t-small mt-1 text-ink2">От большой цели к делам дня: 9 лет → год → квартал → неделя → главные задачи.</p>
      <div className="mt-3 space-y-3">
        <LevelText label="9 лет" value={plan.nine} placeholder="Главная цель на 9 лет" onSave={(value) => setPlan({ nine: value })} hint={capital ? `Капитал: ${goalPercent(capital, state)}% пути (суммы — в разделе «Финансы»).` : undefined} />
        <LevelText label="Год" value={plan.year} placeholder="Что должно случиться за этот год?" onSave={(value) => setPlan({ year: value })} />

        <section className="rounded-card bg-surface p-5 shadow-card" data-block="quarter">
          <div className="flex items-baseline justify-between gap-2">
            <div className="t-eyebrow text-ink2">Квартал</div>
            <span className="t-cap text-ink2">{formatShort(plan.quarterStart)} — {formatShort(plan.quarterEnd)} · осталось {left} дн.</span>
          </div>
          <div className="mt-2"><Battery pct={(elapsed / total) * 100} sphere="grw" label="Прошло времени квартала" compact /></div>
          <ul className="mt-3">
            {plan.quarterGoals.map((goal, index) => {
              const progress = goalProgress(state, goal.id)
              return (
                <li key={goal.id} data-qgoal={goal.id} data-sphere={sphereKey(goal.sphereId)} className="border-t border-line/70 py-3 first:border-t-0">
                  <button type="button" className="block w-full text-left" onClick={() => setEditing(goal)}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`t-card ${goal.done ? 'text-ink3 line-through' : ''}`}>{index + 1}. {goal.title}</span>
                      <span className="t-num">{goal.done ? '100' : (progress.pct ?? 0)}%</span>
                    </div>
                    <div className="mt-1.5"><Battery pct={goal.done ? 100 : (progress.pct ?? 0)} sphere={sphereKey(goal.sphereId)} label={goal.title} compact /></div>
                    <div className="t-cap mt-1 text-ink2">{progress.total === 0 ? 'Задач пока нет — привяжите задачу к цели в её карточке' : `Задачи: ${progress.done} из ${progress.total}`}</div>
                  </button>
                </li>
              )
            })}
            {plan.quarterGoals.length === 0 ? <li className="t-small py-2 text-ink2">Добавьте 1–3 цели на квартал.</li> : null}
          </ul>
          <button type="button" onClick={() => setEditing('new')} className="t-small mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-inner border border-dashed border-line font-semibold text-ink3">
            <Plus size={16} /> Цель квартала
          </button>
        </section>

        <section className="rounded-card bg-surface p-5 shadow-card" data-block="week-goals">
          <div className="t-eyebrow text-ink2">Неделя · {formatShort(week)} — {formatShort(addDays(week, 6))}</div>
          {weekPlan && weekPlan.items.length > 0 ? (
            <ul className="mt-2">
              {weekPlan.items.map((item) => (
                <li key={item.id} className="flex min-h-12 items-center gap-3 border-t border-line/70 first:border-t-0" data-sphere="grw">
                  <CheckBox
                    sphere="grw"
                    checked={item.done}
                    label={`Дело недели: ${item.text}`}
                    onClick={() => mutate((s) => ({ ...s, plan: { ...s.plan, weeks: s.plan.weeks.map((w) => (w.weekStart === week ? { ...w, items: w.items.map((it) => (it.id === item.id ? { ...it, done: !it.done } : it)) } : w)) } }))}
                  />
                  <span className={`task-title t-card ${item.done ? 'text-ink3 line-through' : ''}`}>{item.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="t-small mt-2 text-ink2">Три главных дела недели задаются в <Link to="/growth/review" className="font-bold text-accent">воскресном разборе</Link>.</p>
          )}
        </section>

        <section className="rounded-card bg-surface p-5 shadow-card" data-block="day-goals">
          <div className="t-eyebrow text-ink2">Сегодня · главные задачи</div>
          {mains.length === 0 ? <p className="t-small mt-2 text-ink2">Главные задачи дня выбираются на экране «Сегодня».</p> : null}
          <ul className="mt-2">
            {mains.map((task) => {
              const goal = plan.quarterGoals.find((item) => item.id === task.goalId)
              return (
                <li key={task.id} data-sphere={sphereKey(task.sphereId)} className="border-t border-line/70 py-2 first:border-t-0">
                  <div className={`t-card ${isDoneOn(state.completions, task, today) ? 'text-ink3 line-through' : ''}`}>{task.title}</div>
                  <div className="t-cap flex items-center gap-1 text-ink2">
                    <Target size={12} /> {goal ? `Цель: ${goal.title}` : 'Не привязана к цели квартала'}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
      <Sheet open={editing !== null} title={editing === 'new' ? 'Цель квартала' : 'Цель квартала'} onClose={() => setEditing(null)}>
        {editing ? <QuarterGoalForm goal={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
      </Sheet>
    </div>
  )
}

function QuarterGoalForm({ goal, onClose }: { goal?: QuarterGoal; onClose: () => void }) {
  const { state, mutate } = useApp()
  const [title, setTitle] = useState(goal?.title ?? '')
  const [sphere, setSphere] = useState(goal?.sphereId ?? 'career')
  const [done, setDone] = useState(goal?.done ?? false)
  const [askDelete, setAskDelete] = useState(false)
  const linked = goal ? state.tasks.filter((task) => task.goalId === goal.id).length : 0
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!title.trim()) return
        const next: QuarterGoal = { id: goal?.id ?? newId('qg'), title: title.trim(), sphereId: sphere, done }
        mutate((s) => ({ ...s, plan: { ...s.plan, quarterGoals: goal ? s.plan.quarterGoals.map((item) => (item.id === next.id ? next : item)) : [...s.plan.quarterGoals, next] } }))
        onClose()
      }}
    >
      <Field label="Цель на квартал">
        <input className="field" value={title} placeholder="Например, 20 новых объектов в портфеле" onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <Field label="Сфера">
        <SpherePicker spheres={state.spheres} value={sphere} onChange={setSphere} compact />
      </Field>
      {goal ? (
        <label className="t-small mb-3 flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={done} onChange={(event) => setDone(event.target.checked)} /> Цель достигнута
        </label>
      ) : null}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={!title.trim()}>Сохранить</Button>
        {goal ? <Button tone="danger" onClick={() => setAskDelete(true)}>Удалить</Button> : null}
      </div>
      {askDelete && goal ? (
        <div className="mt-3 rounded-inner bg-accent-soft p-4">
          <p className="t-small">Удалить цель «{goal.title}»? Привязанные задачи ({linked}) останутся, связь с целью снимется.</p>
          <div className="mt-2 flex gap-3">
            <Button
              tone="danger"
              onClick={() => {
                mutate((s) => ({ ...s, plan: { ...s.plan, quarterGoals: s.plan.quarterGoals.filter((item) => item.id !== goal.id) }, tasks: s.tasks.map((task) => (task.goalId === goal.id ? { ...task, goalId: undefined } : task)) }))
                onClose()
              }}
            >
              Да, удалить
            </Button>
            <Button tone="ghost" onClick={() => setAskDelete(false)}>Отмена</Button>
          </div>
        </div>
      ) : null}
    </form>
  )
}
