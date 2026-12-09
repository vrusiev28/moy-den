import type { HealthDay, HealthWorkout } from '../../types.ts'
import { HealthAccumulator, appleClock } from './parse.ts'

type Row = Record<string, unknown>

export function parseAutoExportJson(raw: unknown, cutoff: string | null = null): { days: HealthDay[]; workouts: HealthWorkout[] } {
  const acc = new HealthAccumulator(cutoff)
  const root = (raw && typeof raw === 'object' ? raw : {}) as Row
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Row
  const metrics = Array.isArray(data.metrics) ? data.metrics : Array.isArray(root.metrics) ? root.metrics : []
  for (const metric of metrics) applyMetric(acc, metric as Row)
  const workouts = Array.isArray(data.workouts) ? data.workouts : Array.isArray(root.workouts) ? root.workouts : []
  for (const workout of workouts) applyWorkout(acc, workout as Row)
  return acc.finish()
}

function applyMetric(acc: HealthAccumulator, metric: Row): void {
  const name = String(metric.name ?? '').toLowerCase()
  const rows = Array.isArray(metric.data) ? (metric.data as Row[]) : []
  for (const row of rows) {
    const when = appleClock(String(row.date ?? row.start ?? row.sleepEnd ?? ''))
    if (!when) continue
    if (name === 'sleep_analysis') applySleep(acc, when.date, row)
    else if (name === 'heart_rate') {
      const avg = num(row.Avg ?? row.avg ?? row.qty)
      if (avg == null) continue
      acc.addSummary(when.date, { hrAvg: avg, hrMin: num(row.Min ?? row.min) ?? avg, hrMax: num(row.Max ?? row.max) ?? avg })
    } else {
      const qty = num(row.qty ?? row.value)
      if (qty == null && name !== 'heart_rate_variability') continue
      const patch = metricPatch(name, qty ?? 0, String(metric.units ?? row.units ?? ''))
      if (patch) acc.addSummary(when.date, patch)
    }
  }
}

function applySleep(acc: HealthAccumulator, date: string, row: Row): void {
  if (row.totalSleep != null || row.core != null || row.deep != null || row.rem != null || row.inBed != null) {
    const end = appleClock(String(row.sleepEnd ?? row.inBedEnd ?? ''))
    const start = appleClock(String(row.sleepStart ?? row.inBedStart ?? ''))
    const day = end?.date ?? date
    acc.addSummary(day, {
      sleepHours: num(row.totalSleep) ?? undefined,
      inBedHours: num(row.inBed) ?? undefined,
      deepHours: num(row.deep) ?? undefined,
      remHours: num(row.rem) ?? undefined,
      coreHours: num(row.core) ?? undefined,
      awakeHours: num(row.awake) ?? undefined,
      bedTime: start?.hhmm,
      wakeTime: end?.hhmm,
    })
    return
  }
  const value = String(row.value ?? '')
  const start = appleClock(String(row.startDate ?? row.start ?? row.date ?? ''))
  const end = appleClock(String(row.endDate ?? row.end ?? ''))
  if (!start || !end) return
  const kind = sleepKind(value)
  acc.addRecord({
    type: 'HKCategoryTypeIdentifierSleepAnalysis',
    startDate: String(row.startDate ?? row.start ?? row.date),
    endDate: String(row.endDate ?? row.end),
    value: kind,
    sourceName: 'Health Auto Export',
  })
}

function sleepKind(value: string): string {
  const key = value.toLowerCase()
  if (key.includes('deep')) return 'HKCategoryValueSleepAnalysisAsleepDeep'
  if (key.includes('rem')) return 'HKCategoryValueSleepAnalysisAsleepREM'
  if (key.includes('core')) return 'HKCategoryValueSleepAnalysisAsleepCore'
  if (key.includes('awake')) return 'HKCategoryValueSleepAnalysisAwake'
  if (key.includes('bed')) return 'HKCategoryValueSleepAnalysisInBed'
  return 'HKCategoryValueSleepAnalysisAsleepUnspecified'
}

function metricPatch(name: string, qty: number, units: string): Partial<HealthDay> | null {
  const key = name.replace(/[^a-z0-9]+/g, '_')
  if (key.includes('step')) return { steps: qty }
  if (key.includes('distance')) return { distanceKm: units.toLowerCase().includes('mi') ? qty * 1.60934 : units === 'm' ? qty / 1000 : qty }
  if (key.includes('basal')) return { basalKcal: qty }
  if (key.includes('active_energy') || key === 'active_energy') return { activeKcal: qty }
  if (key.includes('exercise')) return { exerciseMin: qty }
  if (key.includes('stand')) return { standHours: qty }
  if (key.includes('flight')) return { flights: qty }
  if (key.includes('resting')) return { restingHr: qty }
  if (key.includes('variability') || key === 'hrv') return { hrv: qty }
  if (key.includes('body_mass_index') || key === 'bmi') return { bmi: qty }
  if (key.includes('body_fat') || key.includes('fat_percentage')) return { bodyFatPct: qty <= 1 ? qty * 100 : qty }
  if (key.includes('body_mass') || key === 'weight' || key === 'weight_body_mass') return { weightKg: qty }
  if (key.includes('vo2')) return { vo2: qty }
  if (key.includes('respiratory')) return { respiratory: qty }
  if (key.includes('oxygen') || key.includes('spo2') || key.includes('blood_oxygen')) return { spo2: qty <= 1 ? qty * 100 : qty }
  return null
}

function applyWorkout(acc: HealthAccumulator, row: Row): void {
  const start = String(row.start ?? row.startDate ?? '')
  const end = String(row.end ?? row.endDate ?? '')
  const name = String(row.name ?? row.activityType ?? 'Тренировка')
  const kcal = sumSeries(row.activeEnergy) ?? num(row.totalEnergy ?? row.calories ?? row.activeEnergyBurned)
  const avg = avgSeries(row.heartRateData) ?? num((row.heartRate as Row | undefined)?.avg ?? row.avgHeartRate)
  acc.addWorkout(
    {
      id: String(row.id ?? ''),
      name,
      startDate: start,
      endDate: end,
      duration: row.duration != null ? String(row.duration) : '',
      durationUnit: String(row.durationUnit ?? ''),
      totalEnergyBurned: kcal != null ? String(kcal) : '',
      averageHeartRate: avg != null ? String(avg) : '',
    },
    '',
  )
}

function sumSeries(value: unknown): number | undefined {
  if (!Array.isArray(value)) return undefined
  const total = value.reduce<number>((sum, item) => sum + (num((item as Row).qty) ?? 0), 0)
  return total > 0 ? Math.round(total) : undefined
}

function avgSeries(value: unknown): number | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined
  const nums = value.map((item) => num((item as Row).qty)).filter((item): item is number => item != null)
  if (nums.length === 0) return undefined
  return Math.round(nums.reduce((sum, item) => sum + item, 0) / nums.length)
}

export function parseAutoExportCsv(text: string, filename: string, cutoff: string | null = null): { days: HealthDay[]; workouts: HealthWorkout[] } {
  const acc = new HealthAccumulator(cutoff)
  const rows = parseCsv(text)
  if (rows.length === 0) return acc.finish()
  const header = rows[0].map((cell) => cell.trim())
  const lower = header.map((cell) => cell.toLowerCase())
  const metric = filename.replace(/^.*[/\\]/, '').replace(/\.csv$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '_')
  for (const cells of rows.slice(1)) {
    if (cells.every((cell) => cell.trim() === '')) continue
    const row: Row = {}
    header.forEach((key, index) => {
      row[key] = cells[index] ?? ''
    })
    const date = String(row.Date ?? row.date ?? row.SleepEnd ?? cells[0] ?? '')
    const when = appleClock(date)
    if (!when) continue
    if (lower.includes('totalsleep') || lower.includes('sleepstart') || lower.includes('core')) {
      applySleep(acc, when.date, normalizeSleepRow(row))
      continue
    }
    if (lower.includes('avg') || lower.includes('min') && lower.includes('max')) {
      acc.addSummary(when.date, {
        hrAvg: num(row.Avg ?? row.avg) ?? undefined,
        hrMin: num(row.Min ?? row.min) ?? undefined,
        hrMax: num(row.Max ?? row.max) ?? undefined,
      })
      continue
    }
    const qty = num(row.Qty ?? row.qty ?? row.Value ?? row.value ?? cells[1])
    if (qty == null) continue
    const patch = metricPatch(metric, qty, String(row.Units ?? row.units ?? ''))
    if (patch) acc.addSummary(when.date, patch)
  }
  return acc.finish()
}

function normalizeSleepRow(row: Row): Row {
  const out: Row = {}
  for (const [key, value] of Object.entries(row)) out[key.charAt(0).toLowerCase() + key.slice(1)] = value
  if (out.totalSleep == null && out.TotalSleep != null) out.totalSleep = out.TotalSleep
  return out
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string' || value.trim() === '') return null
  const n = Number(value.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 1
        } else quoted = false
      } else cell += char
      continue
    }
    if (char === '"') quoted = true
    else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      row.push(cell.replace(/\r$/, ''))
      rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ''))
    rows.push(row)
  }
  return rows.filter((item) => item.some((value) => value.trim() !== ''))
}
