import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, addMonths, daysOfMonthGrid, parts, startOfWeek, weekdayMon1 } from '../lib/dates.ts'
import { capFirst, cx, formatLong, formatMonth, formatShort, formatWeekday } from '../lib/format.ts'
import { isDoneOn, tasksOnDate } from '../lib/tasks.ts'
import { useFab } from '../lib/fab.tsx'
import { useApp } from '../store.tsx'
import type { Task } from '../types.ts'
import { WEEKDAYS } from '../types.ts'
import { TaskForm } from '../components/TaskForm.tsx'
import { TaskRow } from '../components/TaskRow.tsx'
import { Empty, Segmented, Sheet } from '../components/ui.tsx'

type View = 'day' | 'week' | 'month'

export function CalendarPage() {
  const { state, today, toggleTask } = useApp()
  const [cursor, setCursor] = useState(today)
  const [view, setView] = useState<View>('week')
  const [editing, setEditing] = useState<Task | 'new' | null>(null)
  useFab('Добавить задачу', () => openNew(cursor))
  const [createDate, setCreateDate] = useState(today)

  const shift = (direction: number) => {
    if (view === 'day') setCursor(addDays(cursor, direction))
    else if (view === 'week') setCursor(addDays(cursor, 7 * direction))
    else setCursor(addMonths(cursor, direction))
  }

  const week = Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(cursor), index))
  const openNew = (date: string) => {
    setCreateDate(date)
    setCursor(date)
    setEditing('new')
  }

  return (
    <div data-screen="calendar">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="t-title">Календарь</h1>
        <button type="button" className="min-h-11 text-sm font-semibold text-accent" onClick={() => setCursor(today)}>
          Сегодня
        </button>
      </div>
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { id: 'day', label: 'День' },
          { id: 'week', label: 'Неделя' },
          { id: 'month', label: 'Месяц' },
        ]}
      />
      <div className="mt-3 flex items-center justify-between">
        <button type="button" aria-label="Назад" className="grid size-11 place-items-center rounded-full border border-line" onClick={() => shift(-1)}>
          <ChevronLeft size={18} />
        </button>
        <div className="text-sm font-semibold">{capFirst(view === 'month' ? formatMonth(cursor) : formatLong(cursor))}</div>
        <button type="button" aria-label="Вперёд" className="grid size-11 place-items-center rounded-full border border-line" onClick={() => shift(1)}>
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1">
        {week.map((day) => {
          const count = tasksOnDate(state, day).length
          const selected = day === cursor
          return (
            <button
              key={day}
              type="button"
              onClick={() => {
                setCursor(day)
                document.getElementById(`day-${day}`)?.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' })
              }}
              className={cx('min-h-11 rounded-2xl px-1 py-2.5 text-center', selected ? 'bg-ink text-bg' : 'bg-surface', day === today && !selected && 'ring-1 ring-accent')}
            >
              <div className="text-[10px] uppercase">{WEEKDAYS[weekdayMon1(day) - 1]}</div>
              <div className="font-semibold">{Number(day.slice(8))}</div>
              <div className="mt-1 flex justify-center gap-0.5">
                {Array.from({ length: Math.min(3, count) }, (_, index) => (
                  <span key={index} className={cx('size-1 rounded-full', selected ? 'bg-paper' : 'bg-accent')} />
                ))}
              </div>
            </button>
          )
        })}
      </div>

      {view === 'day' ? <DayList date={cursor} onOpen={setEditing} onToggle={(task) => toggleTask(task.id, cursor)} /> : null}
      {view === 'week' ? (
        <div className="mt-4 -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
          {week.map((day) => (
            <section key={day} id={`day-${day}`} className="w-[78vw] max-w-sm shrink-0 snap-start rounded-card bg-surface shadow-card p-3">
              <div className="mb-2 flex items-center justify-between">
                <button type="button" className="text-left" onClick={() => setCursor(day)}>
                  <div className="text-xs text-muted">{capFirst(formatWeekday(day))}</div>
                  <div className="font-semibold">{formatShort(day)}</div>
                </button>
                <button type="button" className="min-h-11 text-sm font-semibold text-accent" onClick={() => openNew(day)}>
                  Добавить
                </button>
              </div>
              <DayTasks date={day} onOpen={setEditing} onToggle={(task) => toggleTask(task.id, day)} />
            </section>
          ))}
        </div>
      ) : null}
      {view === 'month' ? (
        <MonthGrid
          cursor={cursor}
          onPick={(day) => {
            setCursor(day)
          }}
        />
      ) : null}
      {view === 'month' ? <DayList date={cursor} onOpen={setEditing} onToggle={(task) => toggleTask(task.id, cursor)} /> : null}

      <Sheet open={editing !== null} title={editing && editing !== 'new' ? 'Задача' : 'Новая задача'} onClose={() => setEditing(null)}>
        {editing ? (
          <TaskForm task={editing === 'new' ? undefined : editing} presetDate={createDate} onClose={() => setEditing(null)} />
        ) : null}
      </Sheet>
    </div>
  )
}

function DayList({
  date,
  onOpen,
  onToggle,
}: {
  date: string
  onOpen: (task: Task) => void
  onToggle: (task: Task) => void
}) {
  return (
    <section className="mt-4">
      <h2 className="mb-2 text-sm font-semibold">{capFirst(formatLong(date))}</h2>
      <DayTasks date={date} onOpen={onOpen} onToggle={onToggle} />
    </section>
  )
}

function DayTasks({
  date,
  onOpen,
  onToggle,
}: {
  date: string
  onOpen: (task: Task) => void
  onToggle: (task: Task) => void
}) {
  const { state, today } = useApp()
  const tasks = tasksOnDate(state, date).sort(
    (a, b) => Number(isDoneOn(state.completions, a, date)) - Number(isDoneOn(state.completions, b, date)),
  )
  if (tasks.length === 0) return <Empty title="Нет задач" text="Нажмите «Добавить», чтобы поставить дело на этот день." />
  return (
    <div className="space-y-2">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          state={state}
          today={today}
          contextDate={date}
          onToggle={() => onToggle(task)}
          onOpen={() => onOpen(task)}
        />
      ))}
    </div>
  )
}

function MonthGrid({ cursor, onPick }: { cursor: string; onPick: (day: string) => void }) {
  const { state, today } = useApp()
  const days = daysOfMonthGrid(cursor)
  const month = parts(cursor).m
  return (
    <div className="mt-4">
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
        {WEEKDAYS.map((label) => (
          <div key={label}>{label}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((day) => {
          const tasks = tasksOnDate(state, day)
          const colors = [...new Set(tasks.map((task) => state.spheres.find((sphere) => sphere.id === task.sphereId)?.color).filter(Boolean))].slice(0, 3)
          const outside = parts(day).m !== month
          return (
            <button
              key={day}
              type="button"
              onClick={() => onPick(day)}
              className={cx(
                'min-h-12 rounded-xl py-1 text-sm',
                day === cursor ? 'bg-ink text-paper' : 'bg-surface',
                outside && day !== cursor && 'opacity-40',
                day === today && day !== cursor && 'ring-1 ring-accent',
              )}
            >
              {Number(day.slice(8))}
              <div className="mt-1 flex justify-center gap-0.5">
                {colors.map((color) => (
                  <span key={color} className="size-1.5 rounded-full" style={{ background: day === cursor ? 'var(--bg)' : color }} />
                ))}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
