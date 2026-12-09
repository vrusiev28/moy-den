import { useState } from 'react'
import { weekdayMon1 } from '../lib/dates.ts'
import { useApp } from '../store.tsx'
import type { Priority, Task } from '../types.ts'
import { WEEKDAYS } from '../types.ts'
import { Button, Chip, Field } from './ui.tsx'

export function TaskForm({
  task,
  presetDate,
  onClose,
}: {
  task?: Task
  presetDate?: string
  onClose: () => void
}) {
  const { state, today, saveTask, deleteTask } = useApp()
  const [title, setTitle] = useState(task?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [date, setDate] = useState(task?.date ?? presetDate ?? '')
  const [time, setTime] = useState(task?.time ?? '')
  const [sphereId, setSphereId] = useState(task?.sphereId ?? state.spheres[0]?.id ?? '')
  const [family, setFamily] = useState(task?.family ?? false)
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium')
  const [repeat, setRepeat] = useState<'none' | 'daily' | 'weekly'>(
    task?.recurring?.type === 'daily' ? 'daily' : task?.recurring?.type === 'weekly' ? 'weekly' : 'none',
  )
  const [weekdays, setWeekdays] = useState<number[]>(
    task?.recurring?.type === 'weekly' ? task.recurring.weekdays : [weekdayMon1(presetDate || today)],
  )
  const [confirmDelete, setConfirmDelete] = useState(false)

  const save = () => {
    const trimmed = title.trim()
    if (!trimmed || !sphereId) return
    const next: Task = {
      id: task?.id ?? crypto.randomUUID(),
      title: trimmed,
      notes: notes.trim(),
      date: date || undefined,
      time: time || undefined,
      sphereId,
      family,
      priority,
      done: task?.done ?? false,
      doneOn: task?.doneOn,
      createdAt: task?.createdAt ?? today,
      recurring:
        repeat === 'daily'
          ? { type: 'daily' }
          : repeat === 'weekly'
            ? { type: 'weekly', weekdays: [...weekdays].sort((a, b) => a - b) }
            : undefined,
    }
    if (next.recurring && !next.date) next.date = today
    if (next.recurring?.type === 'weekly' && next.recurring.weekdays.length === 0) return
    saveTask(next)
    onClose()
  }

  return (
    <div>
      <Field label="Что сделать">
        <input className="field" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Например, позвонить маме" autoFocus />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Дата">
          <input className="field" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label="Время">
          <input className="field" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </Field>
      </div>
      <button type="button" className="mb-3 text-sm text-muted" onClick={() => setDate('')}>
        Без даты — попадёт во входящие
      </button>
      <Field label="Сфера">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {state.spheres.map((sphere) => (
            <button
              key={sphere.id}
              type="button"
              onClick={() => setSphereId(sphere.id)}
              className="shrink-0 rounded-full border px-3 py-1.5 text-sm"
              style={{
                borderColor: sphereId === sphere.id ? sphere.color : 'var(--line)',
                background: sphereId === sphere.id ? sphere.color : 'transparent',
                color: sphereId === sphere.id ? '#fff' : 'inherit',
              }}
            >
              {sphere.icon} {sphere.name}
            </button>
          ))}
        </div>
      </Field>
      <div className="mb-3 flex items-center justify-between rounded-2xl border border-line px-3 py-3">
        <span className="text-sm">Семейная задача</span>
        <button
          type="button"
          role="switch"
          aria-checked={family}
          onClick={() => setFamily((value) => !value)}
          className={`relative h-7 w-12 rounded-full ${family ? 'bg-accent' : 'bg-line'}`}
        >
          <span className={`absolute top-0.5 size-6 rounded-full bg-white transition ${family ? 'left-5' : 'left-0.5'}`} />
        </button>
      </div>
      <div className="mb-3">
        <div className="mb-1.5 text-xs font-medium text-muted">Приоритет</div>
        <div className="flex gap-2">
          {(
            [
              ['low', 'Низкий'],
              ['medium', 'Средний'],
              ['high', 'Высокий'],
            ] as const
          ).map(([id, label]) => (
            <Chip key={id} active={priority === id} onClick={() => setPriority(id)}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
      <Field label="Повтор">
        <select className="field" value={repeat} onChange={(event) => setRepeat(event.target.value as 'none' | 'daily' | 'weekly')}>
          <option value="none">Не повторять</option>
          <option value="daily">Каждый день</option>
          <option value="weekly">По дням недели</option>
        </select>
      </Field>
      {repeat === 'weekly' ? (
        <div className="mb-3 flex flex-wrap gap-2">
          {WEEKDAYS.map((label, index) => {
            const day = index + 1
            const on = weekdays.includes(day)
            return (
              <button
                key={label}
                type="button"
                onClick={() => setWeekdays((current) => (on ? current.filter((item) => item !== day) : [...current, day]))}
                className={`grid size-10 place-items-center rounded-full text-sm ${on ? 'bg-ink text-paper' : 'border border-line'}`}
              >
                {label}
              </button>
            )
          })}
        </div>
      ) : null}
      <Field label="Заметка">
        <textarea className="field min-h-20" value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
      <div className="mt-2 flex items-center gap-2">
        <Button onClick={save} disabled={!title.trim() || (repeat === 'weekly' && weekdays.length === 0)}>
          Сохранить
        </Button>
        {task ? (
          <Button
            tone="danger"
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true)
                return
              }
              deleteTask(task.id)
              onClose()
            }}
          >
            {confirmDelete ? 'Точно удалить' : 'Удалить'}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
