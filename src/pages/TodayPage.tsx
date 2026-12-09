import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { weekdayMon1 } from '../lib/dates.ts'
import { capFirst, formatLong, plural } from '../lib/format.ts'
import { isDoneOn, overdueTasks, todayPlan } from '../lib/tasks.ts'
import { plansOnWeekday, tonnage } from '../lib/workouts.ts'
import { useFab } from '../lib/fab.tsx'
import { useApp } from '../store.tsx'
import type { Task } from '../types.ts'
import { TaskForm } from '../components/TaskForm.tsx'
import { TaskList, TaskRow } from '../components/TaskRow.tsx'
import { FamilyEveningCard, HabitsCompact, ReflectionCard, ReviewPrompt, WhyCard } from '../components/GrowthCards.tsx'
import { AffirmationsCard, Batteries, MainTasks, QuickAdd } from '../components/TodayBlocks.tsx'
import { ChevronDown } from 'lucide-react'
import { sphereKey } from '../lib/sphereKey.ts'
import { Chip, Empty, ProgressRing, Sheet, SphereIcon } from '../components/ui.tsx'

type Filter = 'all' | 'family' | 'personal'

function familyMatch(task: Task, filter: Filter): boolean {
  const family = task.family || task.sphereId === 'family'
  if (filter === 'family') return family
  if (filter === 'personal') return !family
  return true
}

export function TodayPage() {
  const app = useApp()
  const { state, today, hour, hasSeed, toggleTask, removeExamples, pinMain, saveTask } = app
  const showSport = state.settings.showSport
  const [filter, setFilter] = useState<Filter>('all')
  const [sphereFilter, setSphereFilter] = useState('')
  const [editing, setEditing] = useState<Task | null | 'new'>(null)
  useFab('Добавить задачу', () => setEditing('new'))
  const [askWipe, setAskWipe] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const note = state.notes.find((item) => item.date === today)?.text ?? ''

  const weekday = weekdayMon1(today)
  const plans = plansOnWeekday(state.plans, weekday)
  const pinnedToday = new Set(state.mainPins.filter((pin) => pin.date === today).map((pin) => pin.taskId))
  const sphereMatch = (task: Task) => !sphereFilter || task.sphereId === sphereFilter
  const plannedAll = todayPlan(state, today)
  const planned = plannedAll
    .filter((task) => familyMatch(task, filter) && sphereMatch(task) && !pinnedToday.has(task.id))
    .sort((a, b) => Number(isDoneOn(state.completions, a, today)) - Number(isDoneOn(state.completions, b, today)))
  const overdue = overdueTasks(state, today).filter((task) => familyMatch(task, filter) && sphereMatch(task) && !pinnedToday.has(task.id))
  const workoutDone = showSport && plans.length > 0 && plans.every((plan) => state.sessions.some((session) => session.date === today && session.planId === plan.id && session.finished))
  const session = showSport && plans.length ? state.sessions.find((item) => item.date === today && item.planId === plans[0].id) : undefined

  const mainPins = state.mainPins.filter((pin) => pin.date === today)
  const mainDone = mainPins.filter((pin) => {
    const task = state.tasks.find((item) => item.id === pin.taskId)
    return task ? isDoneOn(state.completions, task, today) : false
  }).length
  const workHours = weekday <= 5 && hour >= 9 && hour < 18
  const rank = (task: Task) => (workHours ? (task.tag === 'short' ? 0 : task.tag === 'long' ? 2 : 1) : task.tag === 'long' ? 0 : 1)
  const openTasks = [...overdue, ...planned.filter((task) => !isDoneOn(state.completions, task, today))].sort((a, b) => rank(a) - rank(b))
  const doneTasks = planned.filter((task) => isDoneOn(state.completions, task, today))
  const visibleOpen = showAll ? openTasks : openTasks.slice(0, 5)
  const row = (task: Task) => (
    <TaskRow
      key={task.id}
      task={task}
      state={state}
      today={today}
      contextDate={today}
      onToggle={() => toggleTask(task.id, today)}
      onOpen={() => setEditing(task)}
      pinned={false}
      onPin={() => pinMain(task.id, today)}
    />
  )

  return (
    <div data-screen="today" className="space-y-3">
      {hasSeed ? (
        <div className="t-small flex items-center justify-between gap-3 rounded-inner bg-accent-soft px-4 py-2.5">
          <span>Показаны примеры. Свои записи не трогаются.</span>
          <button type="button" className="min-h-11 shrink-0 font-bold text-accent" onClick={() => setAskWipe(true)}>
            Убрать
          </button>
        </div>
      ) : null}

      <header className="flex items-end justify-between pb-1">
        <div>
          <p className="t-eyebrow text-ink2">{capFirst(formatLong(today))}</p>
          <h1 className="t-title mt-1">Сегодня</h1>
        </div>
        <ProgressRing
          size={48}
          stroke={5}
          value={mainDone / 3}
          caption={`${mainDone}/3`}
          pulse={mainDone >= 3}
        />
      </header>

      <ReviewPrompt />
      <ReflectionCard position="top" />
      <div className="rise" style={{ ['--i' as string]: 0 }}>
        <MainTasks onOpen={(task) => setEditing(task)} />
      </div>
      <div className="rise" style={{ ['--i' as string]: 1 }}>
        <AffirmationsCard />
      </div>
      <FamilyEveningCard />
      <WhyCard />
      <div className="rise" style={{ ['--i' as string]: 2 }}>
        <Batteries />
      </div>
      <HabitsCompact />

      <section className="pt-3">
        <h2 className="t-h2 mb-2">Задачи</h2>
        <div className="no-scrollbar -mx-5 mb-3 flex gap-1.5 overflow-x-auto px-5" data-block="sphere-filter">
          <Chip active={filter === 'all'} onClick={() => setFilter('all')}>Все</Chip>
          <Chip active={filter === 'family'} onClick={() => setFilter('family')}>Семья</Chip>
          <Chip active={filter === 'personal'} onClick={() => setFilter('personal')}>Личное</Chip>
          <span className="mx-1 w-px shrink-0 self-stretch bg-line" />
          {state.spheres.map((sphere) => (
            <button
              key={sphere.id}
              type="button"
              data-sphere={sphereKey(sphere.id)}
              aria-pressed={sphereFilter === sphere.id}
              onClick={() => setSphereFilter(sphereFilter === sphere.id ? '' : sphere.id)}
              className={`min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold ${sphereFilter === sphere.id ? 'bg-s-tint text-s-ink ring-2 ring-s' : 'bg-bg2 text-ink2'}`}
            >
              <span className="inline-flex items-center gap-1.5"><SphereIcon id={sphere.id} emoji={sphere.icon} size={14} />{sphere.name}</span>
            </button>
          ))}
        </div>

        {showSport && plans[0] ? (
          <Link to="/workouts" className="mb-3 block rounded-card bg-surface p-5 shadow-card">
            <div className="t-cap text-ink2">Тренировка сегодня · {plans[0].time} · {plans[0].place}</div>
            <div className="t-card mt-1">{plans[0].title}{workoutDone ? ' · готово' : ''}</div>
            <div className="t-cap mt-0.5 text-ink2">
              {session?.finished
                ? `Закрыта · тоннаж ${tonnage(session.exercises).toLocaleString('ru-RU')} кг`
                : session
                  ? 'Начата — можно дописать подходы'
                  : `${plans[0].exercises.length} ${plural(plans[0].exercises.length, 'упражнение', 'упражнения', 'упражнений')}`}
            </div>
          </Link>
        ) : null}

        {openTasks.length === 0 && doneTasks.length === 0 ? (
          <Empty title="Пока пусто" text="Добавьте задачу — или оставьте день свободным." />
        ) : (
          <TaskList>
            {overdue.length > 0 ? <div className="t-eyebrow pt-2 pb-1 text-bad">Просрочено · {overdue.length}</div> : null}
            {visibleOpen.map(row)}
            {openTasks.length === 0 ? <p className="t-small py-3 text-ink2">Всё сделано на сегодня.</p> : null}
            {openTasks.length > 5 ? (
              <button type="button" className="t-small flex min-h-11 w-full items-center justify-center border-t border-line/70 font-bold text-accent" onClick={() => setShowAll((value) => !value)}>
                {showAll ? 'Свернуть' : `Ещё ${openTasks.length - 5}`}
              </button>
            ) : null}
          </TaskList>
        )}
        {doneTasks.length > 0 ? (
          <div className="mt-3">
            <button type="button" aria-expanded={showDone} onClick={() => setShowDone((value) => !value)} className="t-small flex min-h-11 w-full items-center justify-between rounded-inner bg-bg2 px-4 font-semibold text-ink2">
              Выполнено · {doneTasks.length}
              <ChevronDown size={16} className={`ease-ios transition-transform duration-300 ${showDone ? 'rotate-180' : ''}`} />
            </button>
            {showDone ? <TaskList className="mt-2">{doneTasks.map(row)}</TaskList> : null}
          </div>
        ) : null}
        <QuickAdd
          placeholder="Быстро добавить задачу"
          onAdd={(title, sphereId) =>
            saveTask({ id: crypto.randomUUID(), title: title.trim(), notes: '', date: today, sphereId, family: sphereId === 'family', priority: 'medium', done: false, createdAt: today })
          }
        />
      </section>

      <ReflectionCard position="bottom" />

      <section className="pt-3">
        <button type="button" aria-expanded={noteOpen || note.length > 0} onClick={() => setNoteOpen((value) => !value)} className="t-card flex min-h-11 w-full items-center justify-between text-left">
          Заметка дня
          <ChevronDown size={16} className={`ease-ios text-ink3 transition-transform duration-300 ${noteOpen || note ? 'rotate-180' : ''}`} />
        </button>
        {noteOpen || note ? <DayNoteBox key={today} date={today} initial={note} onSave={app.setNote} /> : null}
      </section>

      <Sheet open={editing !== null} title={editing && editing !== 'new' ? 'Задача' : 'Новая задача'} onClose={() => setEditing(null)}>
        {editing ? (
          <TaskForm task={editing === 'new' ? undefined : editing} presetDate={today} onClose={() => setEditing(null)} />
        ) : null}
      </Sheet>
      <Sheet open={askWipe} title="Убрать примеры?" onClose={() => setAskWipe(false)}>
        <p className="t-small mb-4 text-ink2">
          Удалятся примерные задачи, тренировки, вес, здоровье, заметки, имущество и денежные операции. Расписание зала, фонды и сферы останутся.
        </p>
        <button
          type="button"
          className="t-small min-h-11 rounded-2xl bg-accent px-4 py-3 font-bold text-on-accent"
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
