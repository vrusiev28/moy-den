import { addDays, startOfWeek } from './dates.ts'
import type { AppState, Habit, Plan, Reflection, Task, TimeEntry, WeeklyReview, Why } from '../types.ts'

export const QUARTER_START = '2026-11-30'
export const QUARTER_END = '2027-02-27'

/** Шесть сфер воскресного разбора и их стартовые оценки. Соответствуют сферам колеса жизни. */
export const REVIEW_SPHERES: { id: string; label: string; start: number }[] = [
  { id: 'career', label: 'Бизнес', start: 6 },
  { id: 'money', label: 'Финансы', start: 6 },
  { id: 'health', label: 'Здоровье', start: 3 },
  { id: 'family', label: 'Семья', start: 5 },
  { id: 'growth', label: 'Рост', start: 3 },
  { id: 'spirit', label: 'Духовность', start: 1 },
]

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

export function defaultHabits(): Habit[] {
  const base = { periodStart: QUARTER_START, periodEnd: QUARTER_END, days: [] as string[] }
  return [
    { id: 'habit-exercise', name: 'Зарядка 10 минут', goalDays: 80, sphereId: 'health', ...base },
    { id: 'habit-morning', name: 'Утренняя практика: тишина и благодарность', goalDays: 75, sphereId: 'spirit', ...base },
    { id: 'habit-video', name: 'Видео для Instagram каждый день', goalDays: 90, sphereId: 'career', ...base },
    { id: 'habit-bedtime', name: 'Отбой вовремя', goalDays: 90, sphereId: 'health', ...base },
  ]
}

export function defaultPlan(): Plan {
  return {
    nine: 'Капитал $1 000 000 через 9 лет',
    year: '',
    quarterTitle: 'Квартал: 30.11.2026 — 27.02.2027',
    quarterStart: QUARTER_START,
    quarterEnd: QUARTER_END,
    quarterGoals: [],
    weeks: [],
  }
}

export function defaultWhy(): Why {
  return { text: '', values: ['', '', '', '', ''], seenOn: '' }
}

/** Старт: оценки сфер из первого разбора (6/6/3/5/3/1) — только если их ещё никто не менял. */
export function startRatings(): Record<string, number> {
  return Object.fromEntries(REVIEW_SPHERES.map((item) => [item.id, item.start]))
}

export function periodLength(habit: Pick<Habit, 'periodStart' | 'periodEnd'>): number {
  return Math.max(1, daysBetween(habit.periodStart, habit.periodEnd) + 1)
}

/** Сколько отметок попадает в период привычки. */
export function habitCount(habit: Habit): number {
  return new Set(habit.days.filter((day) => day >= habit.periodStart && day <= habit.periodEnd)).size
}

/** Серия: подряд выполненные дни, считая от сегодня (или от вчера, если сегодня ещё не отмечено). */
export function habitStreak(habit: Pick<Habit, 'days'>, today: string): number {
  const set = new Set(habit.days)
  let cursor = set.has(today) ? today : addDays(today, -1)
  let count = 0
  while (set.has(cursor)) {
    count += 1
    cursor = addDays(cursor, -1)
  }
  return count
}

export function toggleDay(days: string[], date: string): string[] {
  return days.includes(date) ? days.filter((day) => day !== date) : [...days, date].sort()
}

export function weekOf(date: string): string {
  return startOfWeek(date)
}

/** Минуты по сферам за неделю, в которую попадает date. */
export function weekTotals(log: TimeEntry[], date: string): Record<string, number> {
  const from = weekOf(date)
  const to = addDays(from, 6)
  const totals: Record<string, number> = {}
  for (const entry of log) {
    if (entry.date >= from && entry.date <= to) totals[entry.sphereId] = (totals[entry.sphereId] ?? 0) + entry.minutes
  }
  return totals
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} мин`
  return m === 0 ? `${h} ч` : `${h} ч ${m} мин`
}

/** Прогресс квартальной цели: доля закрытых задач, привязанных к ней. null — задач нет. */
export function goalProgress(state: Pick<AppState, 'tasks'>, goalId: string): { done: number; total: number; pct: number | null } {
  const linked = state.tasks.filter((task) => task.goalId === goalId)
  const done = linked.filter((task) => task.done || Boolean(task.doneOn)).length
  return { done, total: linked.length, pct: linked.length === 0 ? null : Math.round((done / linked.length) * 100) }
}

export function isTaskClosed(task: Task): boolean {
  return task.done
}

export function reflectionFor(list: Reflection[], date: string): Reflection | undefined {
  return list.find((item) => item.date === date)
}

/** Серия вечерних итогов подряд. */
export function reflectionStreak(list: Reflection[], today: string): number {
  const set = new Set(list.map((item) => item.date))
  let cursor = set.has(today) ? today : addDays(today, -1)
  let count = 0
  while (set.has(cursor)) {
    count += 1
    cursor = addDays(cursor, -1)
  }
  return count
}

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`
}

/** Первая запись воскресного разбора: стартовые оценки, от которых считаются изменения. */
export function baselineReview(): WeeklyReview {
  return { weekStart: QUARTER_START, date: QUARTER_START, ratings: startRatings(), note: 'Стартовые оценки', focus: [] }
}

// Оценки сфер по умолчанию у новой установки (до первого разбора).
const UNTOUCHED: Record<string, number> = { career: 7, money: 6, health: 7, family: 8, growth: 8, spirit: 5 }

/** Стартовые оценки 6/6/3/5/3/1 ставятся только если пользователь ещё не менял оценки шести сфер. */
export function applyStartRatings<T extends { id: string; rating: number }>(spheres: T[]): T[] {
  const six = spheres.filter((sphere) => sphere.id in UNTOUCHED)
  const untouched = six.length === 6 && six.every((sphere) => sphere.rating === UNTOUCHED[sphere.id])
  if (!untouched) return spheres
  const start = startRatings()
  return spheres.map((sphere) => (sphere.id in start ? { ...sphere, rating: start[sphere.id] } : sphere))
}
