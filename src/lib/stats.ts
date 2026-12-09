import type { AppState, Sphere } from '../types.ts'
import { addDays, endOfWeek, inRange, startOfWeek } from './dates.ts'
import { isDoneOn, occursOn } from './tasks.ts'

export function isProductiveDay(state: Pick<AppState, 'tasks' | 'completions' | 'sessions'>, iso: string): boolean {
  for (const task of state.tasks) {
    if (task.recurring) {
      if (state.completions.some((item) => item.taskId === task.id && item.date === iso)) return true
    } else if (task.done && (task.doneOn ?? task.date) === iso) {
      return true
    }
  }
  return state.sessions.some((session) => session.date === iso && session.finished)
}

export function dayStreak(state: Pick<AppState, 'tasks' | 'completions' | 'sessions'>, today: string): number {
  let cursor = isProductiveDay(state, today) ? today : addDays(today, -1)
  let streak = 0
  while (isProductiveDay(state, cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
    if (streak > 800) break
  }
  return streak
}

export function countOnDay(state: Pick<AppState, 'tasks' | 'completions' | 'sessions'>, iso: string): number {
  let count = 0
  for (const task of state.tasks) {
    if (isDoneOn(state.completions, task, iso)) count += 1
  }
  if (state.sessions.some((session) => session.date === iso && session.finished)) count += 1
  return count
}

export function heatmap(today: string, weeks = 16): string[] {
  const start = startOfWeek(addDays(today, -7 * (weeks - 1)))
  const days: string[] = []
  for (let i = 0; i < weeks * 7; i++) days.push(addDays(start, i))
  return days
}

export function weekDoneSeries(
  state: Pick<AppState, 'tasks' | 'completions'>,
  today: string,
  weeks = 8,
): { label: string; done: number }[] {
  const rows: { label: string; done: number }[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const cursor = addDays(today, -7 * i)
    const from = startOfWeek(cursor)
    const to = endOfWeek(cursor)
    let done = 0
    for (const task of state.tasks) {
      if (task.recurring) {
        done += state.completions.filter((item) => item.taskId === task.id && inRange(item.date, from, to)).length
      } else if (task.done && task.doneOn && inRange(task.doneOn, from, to)) {
        done += 1
      }
    }
    const [, m, d] = from.split('-')
    rows.push({ label: `${Number(d)}.${m}`, done })
  }
  return rows
}

export function sphereCompletion(
  state: Pick<AppState, 'tasks' | 'completions'>,
  sphere: Sphere,
  today: string,
  days = 30,
): { done: number; total: number; pct: number } {
  const from = addDays(today, -(days - 1))
  let done = 0
  let total = 0
  for (const task of state.tasks) {
    if (task.sphereId !== sphere.id) continue
    if (task.recurring) {
      for (let cursor = from; cursor <= today; cursor = addDays(cursor, 1)) {
        if (!occursOn(task, cursor)) continue
        total += 1
        if (isDoneOn(state.completions, task, cursor)) done += 1
      }
    } else if (task.date && inRange(task.date, from, today)) {
      total += 1
      if (task.done) done += 1
    }
  }
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) }
}

export function weekPace(state: Pick<AppState, 'tasks' | 'completions'>, today: string): { done: number; total: number } {
  const from = startOfWeek(today)
  let done = 0
  let total = 0
  for (let cursor = from; cursor <= today; cursor = addDays(cursor, 1)) {
    for (const task of state.tasks) {
      const hit = task.recurring ? occursOn(task, cursor) : task.date === cursor
      if (!hit) continue
      total += 1
      if (isDoneOn(state.completions, task, cursor)) done += 1
    }
  }
  return { done, total }
}
