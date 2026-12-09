import type { HealthDay, HealthWorkout, WeightEntry } from '../../types.ts'

const FIELDS = [
  'sleepHours',
  'inBedHours',
  'deepHours',
  'remHours',
  'coreHours',
  'awakeHours',
  'bedTime',
  'wakeTime',
  'restingHr',
  'hrAvg',
  'hrMin',
  'hrMax',
  'hrv',
  'steps',
  'distanceKm',
  'activeKcal',
  'basalKcal',
  'exerciseMin',
  'standHours',
  'flights',
  'weightKg',
  'bodyFatPct',
  'bmi',
  'vo2',
  'respiratory',
  'spo2',
] as const

export function mergeHealthDays(base: HealthDay[], incoming: HealthDay[]): HealthDay[] {
  const map = new Map(base.map((day) => [day.date, { ...day }]))
  for (const day of incoming) {
    const prev = map.get(day.date) ?? { date: day.date }
    const next: HealthDay = { ...prev, date: day.date }
    for (const field of FIELDS) {
      const value = day[field]
      if (value != null && value !== '') next[field] = value as never
    }
    if (day.seed) next.seed = prev.seed ?? true
    else delete next.seed
    map.set(day.date, next)
  }
  return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : 1))
}

export function mergeHealthWorkouts(base: HealthWorkout[], incoming: HealthWorkout[]): HealthWorkout[] {
  const map = new Map(base.map((item) => [item.id, item]))
  for (const item of incoming) map.set(item.id, item.seed ? (map.get(item.id) ?? item) : { ...item, seed: undefined })
  return [...map.values()].sort((a, b) => (a.date === b.date ? (a.start < b.start ? -1 : 1) : a.date < b.date ? -1 : 1))
}

export function syncHealthWeights(weights: WeightEntry[], days: HealthDay[]): WeightEntry[] {
  const manual = weights.filter((entry) => entry.source !== 'health')
  const taken = new Set(manual.map((entry) => entry.date))
  const fromHealth: WeightEntry[] = []
  for (const day of days) {
    if (day.weightKg == null || taken.has(day.date)) continue
    fromHealth.push({
      id: `health-weight-${day.date}`,
      date: day.date,
      kg: Math.round(day.weightKg * 10) / 10,
      source: 'health',
      seed: day.seed,
    })
    taken.add(day.date)
  }
  return [...manual, ...fromHealth].sort((a, b) => (a.date < b.date ? -1 : 1))
}

export function healthLine(days: HealthDay[], today: string): { date: string; sleep?: number; hr?: number; steps?: number } | null {
  const todayDay = days.find((day) => day.date === today)
  const previous = [...days].reverse().find((day) => day.date < today && (day.sleepHours != null || day.restingHr != null || day.steps != null))
  const day = todayDay && (todayDay.sleepHours != null || todayDay.restingHr != null || todayDay.steps != null) ? todayDay : previous
  if (!day) return null
  return { date: day.date, sleep: day.sleepHours, hr: day.restingHr, steps: day.steps }
}

export function weekCompare(
  days: HealthDay[],
  date: string,
  pick: (day: HealthDay) => number | undefined,
): { value?: number; avg?: number; delta?: number } {
  const current = days.find((day) => day.date === date)
  const value = current ? pick(current) : undefined
  const prior = days.filter((day) => day.date < date).slice(-7)
  const nums = prior.map(pick).filter((item): item is number => item != null)
  const avg = nums.length ? nums.reduce((sum, item) => sum + item, 0) / nums.length : undefined
  return { value, avg, delta: value != null && avg != null ? value - avg : undefined }
}
