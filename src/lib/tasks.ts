import type { AppState, Column, Completion, Recurrence, Task } from '../types.ts'
import { addDays, endOfWeek, weekdayMon1 } from './dates.ts'

export function recurrenceLabel(recurrence?: Recurrence): string | null {
  if (!recurrence) return null
  if (recurrence.type === 'daily') return 'каждый день'
  const names = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']
  return [...recurrence.weekdays]
    .sort((a, b) => a - b)
    .map((day) => names[day - 1] ?? '')
    .filter(Boolean)
    .join(', ')
}

export function occursOn(task: Task, iso: string): boolean {
  if (!task.recurring) return task.date === iso
  if (task.date && iso < task.date) return false
  if (task.recurring.type === 'daily') return true
  return task.recurring.weekdays.includes(weekdayMon1(iso))
}

export function isDoneOn(completions: Completion[], task: Task, iso: string): boolean {
  if (task.recurring) return completions.some((item) => item.taskId === task.id && item.date === iso)
  if (!task.done) return false
  return (task.doneOn ?? task.date) === iso
}

export function columnOf(task: Task, today: string, completions: Completion[]): Column {
  if (task.recurring) {
    if (occursOn(task, today) && isDoneOn(completions, task, today)) return 'done'
    if (occursOn(task, today)) return 'today'
    const end = endOfWeek(today)
    for (let cursor = addDays(today, 1); cursor <= end; cursor = addDays(cursor, 1)) {
      if (occursOn(task, cursor)) return 'week'
    }
    return 'inbox'
  }
  if (task.done) return 'done'
  if (!task.date) return 'inbox'
  if (task.date <= today) return 'today'
  if (task.date <= endOfWeek(today)) return 'week'
  return 'inbox'
}

export function tasksInColumn(state: Pick<AppState, 'tasks' | 'completions'>, today: string, column: Column): Task[] {
  return state.tasks
    .filter((task) => columnOf(task, today, state.completions) === column)
    .sort((a, b) => compareTasks(a, b))
}

export function compareTasks(a: Task, b: Task): number {
  const rank = { high: 0, medium: 1, low: 2 }
  const ad = a.done ? 1 : 0
  const bd = b.done ? 1 : 0
  if (ad !== bd) return ad - bd
  const at = a.time ?? '99:99'
  const bt = b.time ?? '99:99'
  if (at !== bt) return at < bt ? -1 : 1
  return rank[a.priority] - rank[b.priority]
}

export function tasksOnDate(state: Pick<AppState, 'tasks'>, iso: string): Task[] {
  return state.tasks.filter((task) => (task.recurring ? occursOn(task, iso) : task.date === iso)).sort(compareTasks)
}

export function todayPlan(state: Pick<AppState, 'tasks'>, today: string): Task[] {
  return state.tasks
    .filter((task) => (task.recurring ? occursOn(task, today) : task.date === today))
    .sort(compareTasks)
}

export function overdueTasks(state: Pick<AppState, 'tasks'>, today: string): Task[] {
  return state.tasks
    .filter((task) => !task.recurring && !task.done && !!task.date && task.date < today)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1))
}

export function applyToggle(state: AppState, taskId: string, date: string): AppState {
  const task = state.tasks.find((item) => item.id === taskId)
  if (!task) return state
  if (task.recurring) {
    const has = state.completions.some((item) => item.taskId === taskId && item.date === date)
    return {
      ...state,
      completions: has
        ? state.completions.filter((item) => !(item.taskId === taskId && item.date === date))
        : [...state.completions, { taskId, date }],
    }
  }
  return {
    ...state,
    tasks: state.tasks.map((item) =>
      item.id !== taskId
        ? item
        : item.done
          ? { ...item, done: false, doneOn: undefined }
          : { ...item, done: true, doneOn: date },
    ),
  }
}

export function moveTask(task: Task, column: Column, today: string): Task {
  if (task.recurring) return task
  if (columnOf(task, today, []) === column && column !== 'done') return task
  if (column === 'done') return { ...task, done: true, doneOn: task.doneOn ?? today }
  if (column === 'inbox') return { ...task, done: false, doneOn: undefined, date: undefined, time: task.time }
  if (column === 'today') return { ...task, done: false, doneOn: undefined, date: today }
  const end = endOfWeek(today)
  let date = task.date
  if (!date || date <= today || date > end) {
    const tomorrow = addDays(today, 1)
    date = tomorrow <= end ? tomorrow : today
  }
  return { ...task, done: false, doneOn: undefined, date }
}

export function clampRating(value: number): number {
  return Math.max(1, Math.min(10, Math.round(value)))
}

export function averageRating(ratings: number[]): number {
  if (ratings.length === 0) return 0
  return ratings.reduce((sum, value) => sum + value, 0) / ratings.length
}
