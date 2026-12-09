import type { AppState, Sphere } from '../types.ts'
import { sphereCompletion } from './stats.ts'

export type SphereBattery = { pct: number; rating: number; done: number; total: number }

/**
 * Заряд сферы на главном экране.
 * Основа — оценка из колеса жизни (1–10, ×10 = %). Её двигает воскресный разбор.
 * Если за последние 7 дней в сфере были задачи, процент смешивается: 70% оценка + 30% доля закрытых задач.
 * Так батарейка отражает и то, как человек сам оценивает сферу, и то, что он реально делает.
 */
export function sphereBattery(state: Pick<AppState, 'tasks' | 'completions'>, sphere: Sphere, today: string): SphereBattery {
  const rating = Math.max(0, Math.min(10, sphere.rating))
  const week = sphereCompletion(state, sphere, today, 7)
  const base = rating * 10
  const pct = week.total > 0 ? Math.round(base * 0.7 + week.pct * 0.3) : base
  return { pct, rating, done: week.done, total: week.total }
}
