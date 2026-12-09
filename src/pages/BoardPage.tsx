import { useState } from 'react'
import { DndContext, DragOverlay, PointerSensor, closestCorners, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import type { CollisionDetection, DragEndEvent, DragStartEvent } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { addDays } from '../lib/dates.ts'
import { cx, relativeDay } from '../lib/format.ts'
import { columnOf, recurrenceLabel, tasksInColumn } from '../lib/tasks.ts'
import { useFab } from '../lib/fab.tsx'
import { useApp } from '../store.tsx'
import type { Column, Task } from '../types.ts'
import { COLUMNS } from '../types.ts'
import { TaskForm } from '../components/TaskForm.tsx'
import { Sheet } from '../components/ui.tsx'

const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : closestCorners(args)
}

export function BoardPage() {
  const { state, today, moveTaskTo, toggleTask } = useApp()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [editing, setEditing] = useState<Task | 'new' | null>(null)
  useFab('Добавить во входящие', () => setEditing('new'))
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))
  const active = state.tasks.find((task) => task.id === activeId) ?? null

  const onDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id))
  const onDragEnd = (event: DragEndEvent) => {
    setActiveId(null)
    const over = event.over?.id
    if (!over || !String(over).startsWith('col:')) return
    const column = String(over).slice(4) as Column
    const result = moveTaskTo(String(event.active.id), column)
    if (result === 'recurring-skip') {
      setToast('Повтор живёт в своём расписании. Отметьте его галочкой в нужный день.')
      window.setTimeout(() => setToast(null), 2800)
    }
  }

  return (
    <div data-screen="board">
      <h1 className="t-title">Доска</h1>
      <p className="mt-1 text-sm text-muted">Перетащите карточку за полоску. Дата и колонка связаны: «Сегодня» ставит задачу на этот день.</p>
      {toast ? <div className="mt-3 rounded-2xl bg-ink px-3 py-2 text-sm text-paper">{toast}</div> : null}
      <DndContext sensors={sensors} collisionDetection={collision} onDragStart={onDragStart} onDragEnd={onDragEnd}>
        <div className="-mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
          {COLUMNS.map((column) => (
            <ColumnLane
              key={column.id}
              id={column.id}
              title={column.title}
              tasks={tasksInColumn(state, today, column.id).filter((task) => {
              if (column.id !== 'done' || task.recurring) return true
              const when = task.doneOn ?? task.date
              return !!when && when >= addDays(today, -6)
            })}
              onOpen={setEditing}
              onToggle={(task) => toggleTask(task.id, today)}
            />
          ))}
        </div>
        <DragOverlay>
          {active ? (
            <div className="w-64 rounded-inner bg-surface shadow-card px-3 py-3 shadow-xl">
              <div className="font-medium">{active.title}</div>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      <Sheet open={editing !== null} title={editing && editing !== 'new' ? 'Задача' : 'Новая задача'} onClose={() => setEditing(null)}>
        {editing ? <TaskForm task={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
      </Sheet>
    </div>
  )
}

function ColumnLane({
  id,
  title,
  tasks,
  onOpen,
  onToggle,
}: {
  id: Column
  title: string
  tasks: Task[]
  onOpen: (task: Task) => void
  onToggle: (task: Task) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${id}` })
  return (
    <section className={cx('w-[78vw] max-w-xs shrink-0 snap-start rounded-card border bg-surface p-3', isOver ? 'border-accent' : 'border-line')}>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="t-h2">{title}</h2>
        <span className="text-sm text-muted">{tasks.length}</span>
      </div>
      <div ref={setNodeRef} className="min-h-[52vh] space-y-2">
        {tasks.length === 0 ? <p className="px-1 py-6 text-center text-sm text-muted">Пусто</p> : null}
        {tasks.map((task) => (
          <Card key={task.id} task={task} onOpen={() => onOpen(task)} onToggle={() => onToggle(task)} />
        ))}
      </div>
    </section>
  )
}

function Card({ task, onOpen, onToggle }: { task: Task; onOpen: () => void; onToggle: () => void }) {
  const { state, today } = useApp()
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id })
  const sphere = state.spheres.find((item) => item.id === task.sphereId)
  const column = columnOf(task, today, state.completions)
  const done = column === 'done'
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.35 : 1,
        borderTop: `3px solid ${sphere?.color ?? 'var(--line)'}`,
      }}
      className="rounded-2xl border border-line bg-paper px-2 py-2"
    >
      <div className="flex items-start gap-1">
        <button
          type="button"
          aria-label="Перетащить"
          className="grid size-11 shrink-0 place-items-center text-ink2"
          style={{ touchAction: 'none' }}
          {...listeners}
          {...attributes}
        >
          <GripVertical size={16} />
        </button>
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
          <div className={done ? 'text-muted line-through' : 'font-medium'}>{task.title}</div>
          <div className="mt-1 text-xs text-muted">
            {[
              task.time,
              task.recurring ? null : task.date ? relativeDay(task.date, today) : 'без даты',
              recurrenceLabel(task.recurring),
              task.family ? 'Семья' : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
        </button>
        <button type="button" aria-label={done ? 'Вернуть' : 'Готово'} onClick={onToggle} className="min-h-11 min-w-11 px-1 text-xs font-semibold text-accent">
          {done ? '↺' : '✓'}
        </button>
      </div>
    </div>
  )
}
