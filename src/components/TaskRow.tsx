import { Flag } from 'lucide-react'
import { relativeDay } from '../lib/format.ts'
import { isDoneOn, recurrenceLabel } from '../lib/tasks.ts'
import type { AppState, Task } from '../types.ts'
import { CheckBox } from './ui.tsx'

export function TaskRow({
  task,
  state,
  today,
  contextDate,
  onToggle,
  onOpen,
}: {
  task: Task
  state: AppState
  today: string
  contextDate: string
  onToggle: () => void
  onOpen: () => void
}) {
  const sphere = state.spheres.find((item) => item.id === task.sphereId)
  const done = task.recurring ? isDoneOn(state.completions, task, contextDate) : task.done
  const repeat = recurrenceLabel(task.recurring)
  const bits = [
    task.time,
    task.recurring ? null : task.date ? relativeDay(task.date, today) : null,
    repeat,
    sphere?.name,
  ].filter(Boolean)

  return (
    <div
      className="flex items-start gap-3 rounded-2xl border border-line bg-paper2 px-3 py-3"
      style={{ borderLeft: `4px solid ${sphere?.color ?? 'var(--line)'}` }}
    >
      <CheckBox checked={done} onClick={onToggle} label={done ? `Вернуть: ${task.title}` : `Готово: ${task.title}`} />
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="flex items-start gap-2">
          <span className={done ? 'text-muted line-through' : 'font-medium'}>{task.title}</span>
          {task.priority === 'high' ? <Flag size={14} className="mt-1 shrink-0 text-bad" aria-label="Высокий приоритет" /> : null}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <span>{bits.join(' · ')}</span>
          {task.family ? <span className="rounded-full bg-paper px-2 py-0.5 text-ink">Семья</span> : null}
          {task.priority === 'medium' ? <span>средний</span> : null}
        </div>
      </button>
    </div>
  )
}
