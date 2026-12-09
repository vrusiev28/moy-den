import type { SessionExercise, WorkoutPlan, WorkoutSession } from '../types.ts'
import { addDays, weekdayMon1 } from './dates.ts'

export function tonnage(exercises: SessionExercise[], onlyDone = true): number {
  let total = 0
  for (const exercise of exercises) {
    for (const set of exercise.sets) {
      if (onlyDone && !set.done) continue
      total += set.reps * set.weight
    }
  }
  return Math.round(total)
}

export function exerciseNames(sessions: WorkoutSession[]): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const session of [...sessions].sort((a, b) => (a.date < b.date ? 1 : -1))) {
    for (const exercise of session.exercises) {
      const name = exercise.name.trim()
      if (!name || seen.has(name)) continue
      seen.add(name)
      names.push(name)
    }
  }
  return names.sort((a, b) => a.localeCompare(b, 'ru'))
}

export function exerciseSeries(
  sessions: WorkoutSession[],
  name: string,
): { date: string; max: number; volume: number }[] {
  const rows: { date: string; max: number; volume: number }[] = []
  for (const session of [...sessions].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const matches = session.exercises.filter((exercise) => exercise.name.trim() === name)
    if (matches.length === 0) continue
    let max = 0
    let volume = 0
    let any = false
    for (const exercise of matches) {
      for (const set of exercise.sets) {
        if (!set.done) continue
        any = true
        max = Math.max(max, set.weight)
        volume += set.reps * set.weight
      }
    }
    if (!any) continue
    rows.push({ date: session.date, max, volume: Math.round(volume) })
  }
  return rows
}

export function previousPerformance(
  sessions: WorkoutSession[],
  name: string,
  before: string,
): { reps: number; weight: number } | null {
  const older = sessions
    .filter((session) => session.date < before && session.finished)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
  for (const session of older) {
    for (const exercise of session.exercises) {
      if (exercise.name.trim() !== name) continue
      const done = exercise.sets.filter((set) => set.done && set.weight > 0)
      const pick = done[done.length - 1]
      if (pick) return { reps: pick.reps, weight: pick.weight }
    }
  }
  return null
}

export function bestWeight(sessions: WorkoutSession[], name: string, before?: string): number {
  let best = 0
  for (const session of sessions) {
    if (before && session.date >= before) continue
    for (const exercise of session.exercises) {
      if (exercise.name.trim() !== name) continue
      for (const set of exercise.sets) {
        if (set.done) best = Math.max(best, set.weight)
      }
    }
  }
  return best
}

export function sessionOnDate(sessions: WorkoutSession[], date: string, planId?: string): WorkoutSession | undefined {
  return sessions.find((session) => session.date === date && (planId ? session.planId === planId : true))
}

export function plansOnWeekday(plans: WorkoutPlan[], weekday: number): WorkoutPlan[] {
  return plans.filter((plan) => plan.weekday === weekday).sort((a, b) => a.time.localeCompare(b.time))
}

export function workoutStreak(plans: WorkoutPlan[], sessions: WorkoutSession[], today: string): number {
  const days = new Set(plans.map((plan) => plan.weekday))
  if (days.size === 0) return 0
  const finished = (iso: string) => sessions.some((session) => session.date === iso && session.finished)
  let cursor = today
  if (days.has(weekdayMon1(today)) && !finished(today)) cursor = addDays(today, -1)
  let streak = 0
  for (let i = 0; i < 500; i++) {
    if (days.has(weekdayMon1(cursor))) {
      if (!finished(cursor)) break
      streak += 1
    }
    cursor = addDays(cursor, -1)
  }
  return streak
}
