import { addDays } from './lib/dates.ts'
import { totalCapital } from './lib/money.ts'
import { syncHealthWeights } from './lib/health/merge.ts'
import type { CapitalItem, CapitalSnapshot, Fund, HealthDay, HealthWorkout, MoneyTx, WeightEntry } from './types.ts'

export function buildHealthSeed(today: string): { days: HealthDay[]; workouts: HealthWorkout[]; weights: WeightEntry[] } {
  const days: HealthDay[] = []
  for (let ago = 41; ago >= 0; ago--) {
    const date = addDays(today, -ago)
    const wave = Math.sin(ago / 3)
    const kg = ago === 41 ? 85 : Math.round((85 - ((41 - ago) / 41) * 1.4 + wave * 0.12) * 10) / 10
    const steps = 6500 + ((ago * 37) % 5000) + (ago % 6 === 0 ? 2000 : 0)
    days.push({
      date,
      sleepHours: round(7.1 + wave * 0.6, 2),
      inBedHours: round(7.8 + wave * 0.5, 2),
      deepHours: round(1.3 + (ago % 3) * 0.15, 2),
      remHours: round(1.5 + (ago % 4) * 0.1, 2),
      coreHours: round(3.8 + wave * 0.2, 2),
      awakeHours: round(0.25 + (ago % 5) * 0.05, 2),
      bedTime: ago % 2 === 0 ? '23:15' : '23:40',
      wakeTime: ago % 2 === 0 ? '06:50' : '07:10',
      restingHr: 56 + (ago % 5),
      hrAvg: 72 + (ago % 4),
      hrMin: 52 + (ago % 3),
      hrMax: 118 + (ago % 6) * 3,
      hrv: 38 + (ago % 8),
      steps,
      distanceKm: round(steps / 1400, 2),
      activeKcal: 280 + (ago % 7) * 25,
      basalKcal: 1680 + (ago % 4) * 10,
      exerciseMin: ago % 6 === 0 ? 48 : 22 + (ago % 5) * 4,
      standHours: 8 + (ago % 6),
      flights: ago % 4,
      weightKg: kg,
      bodyFatPct: round(19.2 - ((41 - ago) / 41) * 0.8, 1),
      bmi: round(25.1 - ((41 - ago) / 41) * 0.4, 1),
      vo2: round(42 + ((41 - ago) / 41) * 2.5, 1),
      respiratory: round(14 + (ago % 3) * 0.3, 1),
      spo2: round(96.5 + (ago % 4) * 0.4, 1),
      seed: true,
    })
  }
  const workouts: HealthWorkout[] = []
  for (let ago = 40; ago >= 1; ago -= 1) {
    const date = addDays(today, -ago)
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay()
    const mon = weekday === 0 ? 7 : weekday
    if (mon === 1 || mon === 3 || mon === 5) {
      workouts.push({
        id: `seed-watch-${date}`,
        date,
        start: '08:05',
        type: 'Силовая',
        durationMin: 52,
        kcal: 310 + (ago % 5) * 12,
        avgHr: 124 + (ago % 4),
        seed: true,
      })
    } else if (mon === 6) {
      workouts.push({
        id: `seed-run-${date}`,
        date,
        start: '09:30',
        type: 'Бег',
        durationMin: 34,
        kcal: 280,
        avgHr: 148,
        seed: true,
      })
    }
  }
  const weights = syncHealthWeights([], days).map((entry) => ({ ...entry, seed: true }))
  return { days, workouts, weights }
}

export function buildCapitalSeed(today: string, txs: MoneyTx[], funds: Fund[]): { items: CapitalItem[]; snapshots: CapitalSnapshot[] } {
  const items: CapitalItem[] = [
    { id: 'seed-flat', side: 'asset', category: 'property', name: 'Квартира', amount: 8_400_000, note: 'пример', seed: true },
    { id: 'seed-car', side: 'asset', category: 'car', name: 'Авто', amount: 920_000, note: '', seed: true },
    { id: 'seed-biz', side: 'asset', category: 'business', name: 'Доля в небольшом деле', amount: 400_000, note: '', seed: true },
    { id: 'seed-owe', side: 'asset', category: 'receivable', name: 'Должен Сергей', amount: 20_000, note: '', seed: true },
    { id: 'seed-mortgage', side: 'liability', category: 'mortgage', name: 'Ипотека', amount: 3_150_000, note: '', seed: true },
    { id: 'seed-loan', side: 'liability', category: 'loan', name: 'Кредит', amount: 80_000, note: '', seed: true },
  ]
  const snapshots: CapitalSnapshot[] = []
  for (let shift = 5; shift >= 0; shift--) {
    const monthDate = addMonthsIso(today, -shift)
    const end = shift === 0 ? today : monthEnd(monthDate)
    const fundsTotal = totalCapital(txs, funds, end)
    const other = 8_400_000 + 920_000 + 400_000 + 20_000
    const debts = 3_150_000 + shift * 25_000 + 80_000
    snapshots.push({ date: end, funds: fundsTotal, otherAssets: other, liabilities: debts, seed: true })
  }
  return { items, snapshots }
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function addMonthsIso(iso: string, delta: number): string {
  const [year, month] = iso.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`
}

function monthEnd(monthStart: string): string {
  const [year, month] = monthStart.split('-').map(Number)
  const date = new Date(Date.UTC(year, month, 0))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}
