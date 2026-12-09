import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { greeting, weekdayMon1 } from '../lib/dates.ts'
import { capFirst, formatHours, formatLong, plural } from '../lib/format.ts'
import { healthLine } from '../lib/health/merge.ts'
import { dayStreak } from '../lib/stats.ts'
import { isDoneOn, overdueTasks, tasksInColumn, todayPlan } from '../lib/tasks.ts'
import { plansOnWeekday, tonnage } from '../lib/workouts.ts'
import { useApp } from '../store.tsx'
import type { Task } from '../types.ts'
import { TaskForm } from '../components/TaskForm.tsx'
import { TaskRow } from '../components/TaskRow.tsx'
import { Chip, Empty, Fab, ProgressRing, Sheet } from '../components/ui.tsx'

type Filter = 'all' | 'family' | 'personal'

function familyMatch(task: Task, filter: Filter): boolean {
  const family = task.family || task.sphereId === 'family'
  if (filter === 'family') return family
  if (filter === 'personal') return !family
  return true
}

export function TodayPage() {
  const app = useApp()
  const { state, today, hour, hasSeed, toggleTask, removeExamples } = app
  const [filter, setFilter] = useState<Filter>('all')
  const [editing, setEditing] = useState<Task | null | 'new'>(null)
  const [askWipe, setAskWipe] = useState(false)
  const note = state.notes.find((item) => item.date === today)?.text ?? ''

  const weekday = weekdayMon1(today)
  const plans = plansOnWeekday(state.plans, weekday)
  const planned = todayPlan(state, today)
    .filter((task) => familyMatch(task, filter))
    .sort((a, b) => Number(isDoneOn(state.completions, a, today)) - Number(isDoneOn(state.completions, b, today)))
  const overdue = overdueTasks(state, today).filter((task) => familyMatch(task, filter))
  const workoutDone = plans.length > 0 && plans.every((plan) => state.sessions.some((session) => session.date === today && session.planId === plan.id && session.finished))
  const ringTotal = planned.length + (plans.length ? 1 : 0)
  const ringDone = planned.filter((task) => isDoneOn(state.completions, task, today)).length + (plans.length && workoutDone ? 1 : 0)
  const streak = dayStreak(state, today)
  const weekLeft = tasksInColumn(state, today, 'week').length
  const session = plans.length ? state.sessions.find((item) => item.date === today && item.planId === plans[0].id) : undefined

  return (
    <div data-screen="today">
      {hasSeed ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper2 px-3 py-2 text-sm">
          <span>Показаны примеры. Свои записи не трогаются.</span>
          <button type="button" className="shrink-0 font-semibold text-accent" onClick={() => setAskWipe(true)}>
            Убрать
          </button>
        </div>
      ) : null}
      <p className="text-sm text-muted">{capFirst(formatLong(today))}</p>
      <h1 className="mt-1 font-display text-[1.7rem] leading-tight">{greeting(hour, state.profile.name)}</h1>

      <section className="mt-4 flex items-center gap-4 rounded-3xl border border-line bg-paper2 p-4">
        <ProgressRing
          value={ringTotal === 0 ? 0 : ringDone / ringTotal}
          caption={ringTotal === 0 ? '—' : `${Math.round((ringDone / ringTotal) * 100)}%`}
          sub={ringTotal === 0 ? 'свободно' : `${ringDone} из ${ringTotal}`}
        />
        <div>
          <div className="text-sm text-muted">Кольцо дня</div>
          <div className="mt-1 text-lg font-semibold">
            {streak} {plural(streak, 'день', 'дня', 'дней')} подряд
          </div>
          <p className="mt-1 text-sm text-muted">Серия не сгорает, пока день не закончился. Считается задача или тренировка.</p>
          {weekLeft > 0 ? (
            <Link to="/calendar" className="mt-2 inline-block text-sm font-semibold text-accent">
              На неделе ещё {weekLeft} {plural(weekLeft, 'задача', 'задачи', 'задач')}
            </Link>
          ) : null}
        </div>
      </section>

      <HealthLine />

      <section className="mt-4">
        <div className="mb-2 text-sm font-semibold">Заметка дня</div>
        <DayNoteBox key={today} date={today} initial={note} onSave={app.setNote} />
      </section>

      <div className="mt-4 flex gap-2">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>Все</Chip>
        <Chip active={filter === 'family'} onClick={() => setFilter('family')}>Семья</Chip>
        <Chip active={filter === 'personal'} onClick={() => setFilter('personal')}>Личное</Chip>
      </div>

      {plans[0] ? (
        <Link to="/workouts" className="mt-4 block rounded-3xl border border-line bg-paper2 p-4">
          <div className="text-xs font-medium text-muted">Тренировка сегодня · {plans[0].time} · {plans[0].place}</div>
          <div className="mt-1 text-lg font-semibold">{plans[0].title}</div>
          <div className="mt-1 text-sm text-muted">
            {session?.finished
              ? `Закрыта · тоннаж ${tonnage(session.exercises).toLocaleString('ru-RU')} кг`
              : session
                ? 'Начата — можно дописать подходы'
                : `${plans[0].exercises.length} ${plural(plans[0].exercises.length, 'упражнение', 'упражнения', 'упражнений')}`}
          </div>
        </Link>
      ) : null}

      {overdue.length > 0 ? (
        <section className="mt-4">
          <h2 className="mb-2 text-sm font-semibold text-bad">Просрочено</h2>
          <div className="space-y-2">
            {overdue.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                state={state}
                today={today}
                contextDate={today}
                onToggle={() => toggleTask(task.id, today)}
                onOpen={() => setEditing(task)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-4">
        <h2 className="mb-2 text-sm font-semibold">На сегодня</h2>
        {planned.length === 0 ? (
          <Empty title="Пока пусто" text="Добавьте задачу — или оставьте день свободным." />
        ) : (
          <div className="space-y-2">
            {planned.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                state={state}
                today={today}
                contextDate={today}
                onToggle={() => toggleTask(task.id, today)}
                onOpen={() => setEditing(task)}
              />
            ))}
          </div>
        )}
      </section>

      <Fab label="Добавить задачу" onClick={() => setEditing('new')} />
      <Sheet open={editing !== null} title={editing && editing !== 'new' ? 'Задача' : 'Новая задача'} onClose={() => setEditing(null)}>
        {editing ? (
          <TaskForm task={editing === 'new' ? undefined : editing} presetDate={today} onClose={() => setEditing(null)} />
        ) : null}
      </Sheet>
      <Sheet open={askWipe} title="Убрать примеры?" onClose={() => setAskWipe(false)}>
        <p className="mb-4 text-sm text-muted">
          Удалятся примерные задачи, тренировки, вес, здоровье, заметки, имущество и денежные операции. Расписание зала, фонды и сферы останутся.
        </p>
        <button
          type="button"
          className="rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-accentink"
          onClick={() => {
            removeExamples()
            setAskWipe(false)
          }}
        >
          Убрать примеры
        </button>
      </Sheet>
    </div>
  )
}

function HealthLine() {
  const { state, today } = useApp()
  const line = healthLine(state.healthDays, today)
  if (!line) return null
  const when = line.date === today ? 'сегодня' : 'вчера'
  return (
    <Link to="/health" data-block="health-line" className="mt-4 block rounded-3xl border border-line bg-paper2 px-4 py-3 text-sm">
      <span className="text-muted">Здоровье · {when}</span>
      <span className="mt-1 block font-medium">
        {line.sleep != null ? `сон ${formatHours(line.sleep)}` : 'сон —'}
        {' · '}
        {line.hr != null ? `покой ${line.hr}` : 'покой —'}
        {' · '}
        {line.steps != null ? `${line.steps.toLocaleString('ru-RU')} шагов` : 'шаги —'}
      </span>
    </Link>
  )
}

function DayNoteBox({
  date,
  initial,
  onSave,
}: {
  date: string
  initial: string
  onSave: (date: string, text: string) => void
}) {
  const [draft, setDraft] = useState(initial)
  const latest = useRef({ draft, initial, date, onSave })
  useEffect(() => {
    latest.current = { draft, initial, date, onSave }
  })
  const flush = () => {
    const { draft: text, initial: saved, date: day, onSave: save } = latest.current
    if (text.trim() !== saved.trim()) save(day, text)
  }
  useEffect(() => {
    const timer = window.setTimeout(flush, 400)
    return () => window.clearTimeout(timer)
  }, [date, draft, initial, onSave])
  // Если страницу закрывают или сворачивают раньше, чем сработает задержка, сохраняем сразу.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      flush()
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [])
  return <textarea className="field min-h-20" placeholder="Как проходит день?" value={draft} onChange={(event) => setDraft(event.target.value)} />
}
