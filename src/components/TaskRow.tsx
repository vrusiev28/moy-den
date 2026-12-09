import { Flag, Star } from 'lucide-react'
import { relativeDay } from '../lib/format.ts'
import { isDoneOn, recurrenceLabel } from '../lib/tasks.ts'
import type { AppState, Task } from '../types.ts'
import { sphereKey } from '../lib/sphereKey.ts'
import { CheckBox } from './ui.tsx'

export function TaskRow({
  task,
  state,
  today,
  contextDate,
  onToggle,
  onOpen,
  pinned,
  onPin,
}: {
  task: Task
  state: AppState
  today: string
  contextDate: string
  onToggle: () => void
  onOpen: () => void
  /** Звёздочка «главная задача дня». Если onPin не передан, звёздочки нет. */
  pinned?: boolean
  onPin?: () => void
}) {
  const sphere = state.spheres.find((item) => item.id === task.sphereId)
  const done = task.recurring ? isDoneOn(state.completions, task, contextDate) : task.done
  const repeat = recurrenceLabel(task.recurring)
  const bits = [
    task.time,
    task.recurring ? null : task.date ? relativeDay(task.date, today) : null,
    repeat,
  ].filter(Boolean)

  return (
    <div
      data-sphere={sphereKey(task.sphereId)}
      data-done={done}
      className="task flex min-h-14 items-center gap-3 border-t border-line/70 py-2 first:border-t-0"
    >
      <CheckBox
        sphere={sphereKey(task.sphereId)}
        checked={done}
        onClick={onToggle}
        label={done ? `Вернуть: ${task.title}` : `Готово: ${task.title}`}
      />
      <button type="button" onClick={onOpen} className="min-h-11 min-w-0 flex-1 py-1 text-left">
        <div className="flex items-start gap-2">
          <span className="task-title t-card">{task.title}</span>
          {task.priority === 'high' ? <Flag size={14} className="mt-1 shrink-0 text-bad" aria-label="Высокий приоритет" /> : null}
        </div>
        <div className="t-cap mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-s-ink">
          {sphere ? <span className="font-semibold">{sphere.name}</span> : null}
          {bits.length ? <span className="text-ink2">· {bits.join(' · ')}</span> : null}
          {task.tag === 'short' ? <span className="rounded-full bg-bg2 px-2 py-0.5 text-ink2">короткая</span> : null}
          {task.tag === 'long' ? <span className="rounded-full bg-bg2 px-2 py-0.5 text-ink2">на вечер</span> : null}
          {task.family && task.sphereId !== 'family' ? <span className="rounded-full bg-fam-tint px-2 py-0.5 text-fam-ink">Семья</span> : null}
          {task.priority === 'medium' ? <span className="text-ink2">средний</span> : null}
        </div>
      </button>
      {onPin ? (
        <button
          type="button"
          aria-label={pinned ? `Убрать из главных: ${task.title}` : `Сделать главной: ${task.title}`}
          aria-pressed={pinned}
          onClick={onPin}
          className="grid size-11 shrink-0 place-items-center rounded-full text-ink3"
        >
          <Star size={18} className={pinned ? 'fill-accent text-accent' : ''} />
        </button>
      ) : null}
    </div>
  )
}

/** Карточка-контейнер для строк задач. */
export function TaskList({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-card bg-surface px-5 py-2 shadow-card ${className ?? ''}`}>{children}</div>
}
