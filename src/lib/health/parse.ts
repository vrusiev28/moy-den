import type { HealthDay, HealthWorkout } from '../../types.ts'

export type XmlEvent = {
  onRecord: (attrs: Record<string, string>) => void
  onWorkout: (attrs: Record<string, string>, inner: string) => void
}

export function decodeAttr(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

export function parseAttrs(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  const re = /([A-Za-z_][\w:.-]*)="([^"]*)"/g
  let match: RegExpExecArray | null
  while ((match = re.exec(tag))) attrs[match[1]] = decodeAttr(match[2])
  return attrs
}

export function createXmlFeeder(events: XmlEvent): { push: (chunk: string) => void; finish: () => void } {
  let buffer = ''
  return {
    push(chunk: string) {
      buffer = drain(buffer + chunk, events, false)
    },
    finish() {
      buffer = drain(buffer, events, true)
    },
  }
}

function drain(buffer: string, events: XmlEvent, final: boolean): string {
  while (buffer.length > 0) {
    const start = buffer.indexOf('<')
    if (start < 0) return ''
    if (start > 0) buffer = buffer.slice(start)
    if (buffer.startsWith('<?') || buffer.startsWith('<!')) {
      const gt = buffer.indexOf('>')
      if (gt < 0) return final ? '' : buffer
      buffer = buffer.slice(gt + 1)
      continue
    }
    const name = /^<([A-Za-z_][\w:.-]*)/.exec(buffer)?.[1]
    if (!name) return final ? '' : buffer
    if (name === 'Record') {
      const self = buffer.indexOf('/>')
      const close = buffer.indexOf('</Record>')
      if (self < 0 && close < 0) return buffer
      if (close >= 0 && (self < 0 || close < self)) {
        const tag = buffer.slice(0, close)
        events.onRecord(parseAttrs(tag))
        buffer = buffer.slice(close + '</Record>'.length)
        continue
      }
      events.onRecord(parseAttrs(buffer.slice(0, self)))
      buffer = buffer.slice(self + 2)
      continue
    }
    if (name === 'Workout') {
      const gt = buffer.indexOf('>')
      if (gt < 0) return buffer
      if (buffer[gt - 1] === '/') {
        events.onWorkout(parseAttrs(buffer.slice(0, gt)), '')
        buffer = buffer.slice(gt + 1)
        continue
      }
      const close = buffer.indexOf('</Workout>')
      if (close < 0) return buffer
      const block = buffer.slice(0, close)
      events.onWorkout(parseAttrs(block.slice(0, gt)), block)
      buffer = buffer.slice(close + '</Workout>'.length)
      continue
    }
    const gt = buffer.indexOf('>')
    if (gt < 0) return final ? '' : buffer
    buffer = buffer.slice(gt + 1)
  }
  return buffer
}

export function appleClock(value: string): { date: string; hhmm: string; ms: number } | null {
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?\s*([+-]\d{2})(\d{2})?/.exec(value.trim())
  if (!match) return null
  const iso = `${match[1]}T${match[2]}:${match[3]}:${match[4] ?? '00'}${match[5]}:${match[6] ?? '00'}`
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return null
  return { date: match[1], hhmm: `${match[2]}:${match[3]}`, ms }
}

const WORKOUT_NAMES: Record<string, string> = {
  running: 'Бег',
  walking: 'Ходьба',
  traditionalstrengthtraining: 'Силовая',
  functionalstrengthtraining: 'Функциональная',
  highintensityintervaltraining: 'Интервалы',
  cycling: 'Велосипед',
  swimming: 'Плавание',
  yoga: 'Йога',
  hiking: 'Поход',
  elliptical: 'Эллипс',
  rowing: 'Гребля',
  stairclimbing: 'Лестница',
  cooldown: 'Заминка',
  mixedcardio: 'Кардио',
}

export function workoutTitle(raw: string): string {
  const cleaned = raw.replace(/^HKWorkoutActivityType/, '').replace(/[_-]+/g, ' ').trim()
  const key = cleaned.toLowerCase().replace(/\s+/g, '')
  return WORKOUT_NAMES[key] ?? (cleaned || 'Тренировка')
}

type SleepAcc = {
  deep: number
  rem: number
  core: number
  awake: number
  asleep: number
  inBed: number
  bedAt?: number
  bedLabel?: string
  wakeAt?: number
  wakeLabel?: string
  summary?: Partial<HealthDay>
}

type SourceAcc = {
  steps: number
  distanceKm: number
  active: number
  basal: number
  exercise: number
  flights: number
  stand: number
  sleep: SleepAcc
}

type NumAcc = { sum: number; count: number; min: number; max: number }

type DayAcc = {
  sources: Map<string, SourceAcc>
  hr: NumAcc
  hrv: NumAcc
  resp: NumAcc
  spo2: NumAcc
  resting?: number
  weight?: number
  weightAt?: number
  fat?: number
  bmi?: number
  vo2?: number
}

function emptySleep(): SleepAcc {
  return { deep: 0, rem: 0, core: 0, awake: 0, asleep: 0, inBed: 0 }
}

function emptySource(): SourceAcc {
  return { steps: 0, distanceKm: 0, active: 0, basal: 0, exercise: 0, flights: 0, stand: 0, sleep: emptySleep() }
}

function emptyNum(): NumAcc {
  return { sum: 0, count: 0, min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY }
}

function emptyDay(): DayAcc {
  return { sources: new Map(), hr: emptyNum(), hrv: emptyNum(), resp: emptyNum(), spo2: emptyNum() }
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits
  return Math.round(value * factor) / factor
}

function toKm(value: number, unit: string): number {
  const u = unit.toLowerCase()
  if (u === 'mi' || u === 'mile') return value * 1.60934
  if (u === 'm') return value / 1000
  return value
}

function toPercent(value: number, unit: string): number {
  if (unit === '%' || unit.toLowerCase() === 'percent') return value <= 1 ? value * 100 : value
  return value <= 1 ? value * 100 : value
}

export class HealthAccumulator {
  readonly workouts: HealthWorkout[] = []
  records = 0
  private readonly days = new Map<string, DayAcc>()
  private readonly seenWorkouts = new Set<string>()

 private readonly cutoff: string | null

  constructor(cutoff: string | null) {
    this.cutoff = cutoff
  }

  private day(date: string): DayAcc | null {
    if (this.cutoff && date < this.cutoff) return null
    let acc = this.days.get(date)
    if (!acc) {
      acc = emptyDay()
      this.days.set(date, acc)
    }
    return acc
  }

  private source(day: DayAcc, name: string): SourceAcc {
    const key = name || 'unknown'
    let acc = day.sources.get(key)
    if (!acc) {
      acc = emptySource()
      day.sources.set(key, acc)
    }
    return acc
  }

  addRecord(attrs: Record<string, string>): void {
    this.records += 1
    const type = attrs.type ?? ''
    const when = appleClock(attrs.startDate || attrs.endDate || attrs.creationDate || '')
    if (!when) return
    const day = this.day(when.date)
    if (!day) return
    const src = this.source(day, attrs.sourceName ?? '')
    const value = Number(attrs.value)
    const unit = attrs.unit ?? ''
    if (type === 'HKQuantityTypeIdentifierStepCount' && Number.isFinite(value)) src.steps += value
    else if (type === 'HKQuantityTypeIdentifierDistanceWalkingRunning' && Number.isFinite(value)) src.distanceKm += toKm(value, unit)
    else if (type === 'HKQuantityTypeIdentifierActiveEnergyBurned' && Number.isFinite(value)) src.active += value
    else if (type === 'HKQuantityTypeIdentifierBasalEnergyBurned' && Number.isFinite(value)) src.basal += value
    else if (type === 'HKQuantityTypeIdentifierAppleExerciseTime' && Number.isFinite(value)) src.exercise += value
    else if (type === 'HKQuantityTypeIdentifierFlightsClimbed' && Number.isFinite(value)) src.flights += value
    else if (type === 'HKCategoryTypeIdentifierAppleStandHour' && attrs.value === 'HKCategoryValueAppleStandHourStood') src.stand += 1
    else if (type === 'HKQuantityTypeIdentifierHeartRate' && Number.isFinite(value)) pushNum(day.hr, value)
    else if (type === 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN' && Number.isFinite(value)) pushNum(day.hrv, value)
    else if (type === 'HKQuantityTypeIdentifierRespiratoryRate' && Number.isFinite(value)) pushNum(day.resp, value)
    else if (type === 'HKQuantityTypeIdentifierOxygenSaturation' && Number.isFinite(value)) pushNum(day.spo2, toPercent(value, unit))
    else if (type === 'HKQuantityTypeIdentifierRestingHeartRate' && Number.isFinite(value)) day.resting = value
    else if (type === 'HKQuantityTypeIdentifierBodyMass' && Number.isFinite(value)) {
      const at = appleClock(attrs.endDate || attrs.startDate || '')?.ms ?? 0
      if (day.weightAt == null || at >= day.weightAt) {
        day.weight = value
        day.weightAt = at
      }
    } else if (type === 'HKQuantityTypeIdentifierBodyFatPercentage' && Number.isFinite(value)) day.fat = toPercent(value, unit || '%')
    else if (type === 'HKQuantityTypeIdentifierBodyMassIndex' && Number.isFinite(value)) day.bmi = value
    else if (type === 'HKQuantityTypeIdentifierVO2Max' && Number.isFinite(value)) day.vo2 = value
    else if (type === 'HKCategoryTypeIdentifierSleepAnalysis') this.addSleep(attrs)
  }

  private addSleep(attrs: Record<string, string>): void {
    const start = appleClock(attrs.startDate ?? '')
    const end = appleClock(attrs.endDate ?? '')
    if (!start || !end) return
    const day = this.day(end.date)
    if (!day) return
    const src = this.source(day, attrs.sourceName ?? '')
    const ms = Math.max(0, end.ms - start.ms)
    const kind = attrs.value ?? ''
    if (kind === 'HKCategoryValueSleepAnalysisInBed') {
      src.sleep.inBed += ms
      markBed(src.sleep, start.ms, start.hhmm, end.ms, end.hhmm, true)
    } else if (kind === 'HKCategoryValueSleepAnalysisAwake') {
      src.sleep.awake += ms
      markBed(src.sleep, start.ms, start.hhmm, end.ms, end.hhmm, false)
    } else if (kind === 'HKCategoryValueSleepAnalysisAsleepDeep') {
      src.sleep.deep += ms
      markBed(src.sleep, start.ms, start.hhmm, end.ms, end.hhmm, false)
    } else if (kind === 'HKCategoryValueSleepAnalysisAsleepREM') {
      src.sleep.rem += ms
      markBed(src.sleep, start.ms, start.hhmm, end.ms, end.hhmm, false)
    } else if (kind === 'HKCategoryValueSleepAnalysisAsleepCore') {
      src.sleep.core += ms
      markBed(src.sleep, start.ms, start.hhmm, end.ms, end.hhmm, false)
    } else if (kind.includes('Asleep')) {
      src.sleep.asleep += ms
      markBed(src.sleep, start.ms, start.hhmm, end.ms, end.hhmm, false)
    }
  }

  addSummary(date: string, patch: Partial<HealthDay>, source = 'summary'): void {
    const day = this.day(date)
    if (!day) return
    const src = this.source(day, source)
    src.sleep.summary = { ...src.sleep.summary, ...patch, date }
    if (patch.steps != null) src.steps += patch.steps
    if (patch.distanceKm != null) src.distanceKm += patch.distanceKm
    if (patch.activeKcal != null) src.active += patch.activeKcal
    if (patch.basalKcal != null) src.basal += patch.basalKcal
    if (patch.exerciseMin != null) src.exercise += patch.exerciseMin
    if (patch.flights != null) src.flights += patch.flights
    if (patch.standHours != null) src.stand += patch.standHours
    if (patch.hrAvg != null) pushNum(day.hr, patch.hrAvg, patch.hrMin, patch.hrMax)
    if (patch.hrv != null) pushNum(day.hrv, patch.hrv)
    if (patch.respiratory != null) pushNum(day.resp, patch.respiratory)
    if (patch.spo2 != null) pushNum(day.spo2, patch.spo2)
    if (patch.restingHr != null) day.resting = patch.restingHr
    if (patch.weightKg != null) day.weight = patch.weightKg
    if (patch.bodyFatPct != null) day.fat = patch.bodyFatPct
    if (patch.bmi != null) day.bmi = patch.bmi
    if (patch.vo2 != null) day.vo2 = patch.vo2
  }

  addWorkout(attrs: Record<string, string>, inner: string): void {
    const start = appleClock(attrs.startDate || attrs.start || '')
    const end = appleClock(attrs.endDate || attrs.end || '')
    if (!start) return
    if (this.cutoff && start.date < this.cutoff) return
    const rawType = attrs.workoutActivityType || attrs.name || attrs.activityType || 'Workout'
    const id = attrs.id || `${start.ms}|${rawType}`
    if (this.seenWorkouts.has(id)) return
    this.seenWorkouts.add(id)
    let durationMin = 0
    if (start && end) durationMin = Math.max(1, Math.round((end.ms - start.ms) / 60000))
    else if (attrs.duration) {
      const duration = Number(attrs.duration)
      const unit = (attrs.durationUnit || '').toLowerCase()
      durationMin = unit.startsWith('sec') || duration > 300 ? Math.round(duration / 60) : Math.round(duration)
    }
    const kcal = numberOrUndefined(attrs.totalEnergyBurned ?? attrs.kcal ?? attrs.calories)
    const hr = heartFromWorkout(inner, attrs)
    this.workouts.push({
      id,
      date: start.date,
      start: start.hhmm,
      type: workoutTitle(rawType),
      durationMin,
      kcal,
      avgHr: hr,
    })
  }

  finish(): { days: HealthDay[]; workouts: HealthWorkout[] } {
    const days: HealthDay[] = []
    for (const [date, acc] of this.days) {
      const day = collapse(date, acc)
      if (hasMetric(day)) days.push(day)
    }
    days.sort((a, b) => (a.date < b.date ? -1 : 1))
    this.workouts.sort((a, b) => (a.date === b.date ? (a.start < b.start ? -1 : 1) : a.date < b.date ? -1 : 1))
    return { days, workouts: this.workouts }
  }
}

function pushNum(acc: NumAcc, value: number, min?: number, max?: number): void {
  acc.sum += value
  acc.count += 1
  acc.min = Math.min(acc.min, min ?? value)
  acc.max = Math.max(acc.max, max ?? value)
}

function markBed(sleep: SleepAcc, startMs: number, startLabel: string, endMs: number, endLabel: string, inBed: boolean): void {
  if (inBed) {
    if (sleep.bedAt == null || startMs < sleep.bedAt) {
      sleep.bedAt = startMs
      sleep.bedLabel = startLabel
    }
    if (sleep.wakeAt == null || endMs > sleep.wakeAt) {
      sleep.wakeAt = endMs
      sleep.wakeLabel = endLabel
    }
    return
  }
  if (sleep.bedAt == null || startMs < sleep.bedAt) {
    sleep.bedAt = startMs
    sleep.bedLabel = startLabel
  }
  if (sleep.wakeAt == null || endMs > sleep.wakeAt) {
    sleep.wakeAt = endMs
    sleep.wakeLabel = endLabel
  }
}

function maxSource(day: DayAcc, pick: (src: SourceAcc) => number): number {
  let best = 0
  for (const src of day.sources.values()) best = Math.max(best, pick(src))
  return best
}

function sleepScore(sleep: SleepAcc): number {
  const summary = sleep.summary
  if (summary) {
    return (
      summary.sleepHours ??
      (summary.deepHours ?? 0) + (summary.remHours ?? 0) + (summary.coreHours ?? 0) + (summary.inBedHours ?? 0)
    )
  }
  return (sleep.deep + sleep.rem + sleep.core + sleep.asleep + sleep.inBed) / 3_600_000
}

function bestSleep(day: DayAcc): SleepAcc | undefined {
  let best: SleepAcc | undefined
  let score = 0
  for (const src of day.sources.values()) {
    const rank = sleepScore(src.sleep)
    if (rank > score) {
      score = rank
      best = src.sleep
    }
  }
  return best
}

function collapse(date: string, acc: DayAcc): HealthDay {
  const sleep = bestSleep(acc)
  const summary = sleep?.summary
  const hours = (ms: number) => (ms > 0 ? round(ms / 3_600_000, 2) : undefined)
  const asleep = sleep ? sleep.deep + sleep.rem + sleep.core + sleep.asleep : 0
  const staged = (summary?.deepHours ?? 0) + (summary?.remHours ?? 0) + (summary?.coreHours ?? 0)
  const day: HealthDay = { date }
  if (summary?.sleepHours != null || asleep > 0 || staged > 0) {
    day.sleepHours = summary?.sleepHours ?? (asleep > 0 ? hours(asleep) : round(staged, 2))
  }
  if (summary?.inBedHours != null || (sleep && sleep.inBed > 0)) day.inBedHours = summary?.inBedHours ?? hours(sleep?.inBed ?? 0)
  if (summary?.deepHours != null || (sleep && sleep.deep > 0)) day.deepHours = summary?.deepHours ?? hours(sleep?.deep ?? 0)
  if (summary?.remHours != null || (sleep && sleep.rem > 0)) day.remHours = summary?.remHours ?? hours(sleep?.rem ?? 0)
  if (summary?.coreHours != null || (sleep && sleep.core > 0)) day.coreHours = summary?.coreHours ?? hours(sleep?.core ?? 0)
  if (summary?.awakeHours != null || (sleep && sleep.awake > 0)) day.awakeHours = summary?.awakeHours ?? hours(sleep?.awake ?? 0)
  day.bedTime = summary?.bedTime ?? sleep?.bedLabel
  day.wakeTime = summary?.wakeTime ?? sleep?.wakeLabel
  if (acc.resting != null) day.restingHr = Math.round(acc.resting)
  if (acc.hr.count > 0) {
    day.hrAvg = Math.round(acc.hr.sum / acc.hr.count)
    day.hrMin = Math.round(acc.hr.min)
    day.hrMax = Math.round(acc.hr.max)
  }
  if (acc.hrv.count > 0) day.hrv = Math.round(acc.hrv.sum / acc.hrv.count)
  if (acc.resp.count > 0) day.respiratory = round(acc.resp.sum / acc.resp.count, 1)
  if (acc.spo2.count > 0) day.spo2 = round(acc.spo2.sum / acc.spo2.count, 1)
  const steps = maxSource(acc, (src) => src.steps)
  if (steps > 0) day.steps = Math.round(steps)
  const distance = maxSource(acc, (src) => src.distanceKm)
  if (distance > 0) day.distanceKm = round(distance, 2)
  const active = maxSource(acc, (src) => src.active)
  if (active > 0) day.activeKcal = Math.round(active)
  const basal = maxSource(acc, (src) => src.basal)
  if (basal > 0) day.basalKcal = Math.round(basal)
  const exercise = maxSource(acc, (src) => src.exercise)
  if (exercise > 0) day.exerciseMin = Math.round(exercise)
  const stand = maxSource(acc, (src) => src.stand)
  if (stand > 0) day.standHours = Math.round(stand)
  const flights = maxSource(acc, (src) => src.flights)
  if (flights > 0) day.flights = Math.round(flights)
  if (acc.weight != null) day.weightKg = round(acc.weight, 1)
  if (acc.fat != null) day.bodyFatPct = round(acc.fat, 1)
  if (acc.bmi != null) day.bmi = round(acc.bmi, 1)
  if (acc.vo2 != null) day.vo2 = round(acc.vo2, 1)
  return day
}

function hasMetric(day: HealthDay): boolean {
  return Object.entries(day).some(([key, value]) => key !== 'date' && key !== 'seed' && value != null && value !== '')
}

function numberOrUndefined(value: string | undefined): number | undefined {
  if (value == null || value === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n) : undefined
}

function heartFromWorkout(inner: string, attrs: Record<string, string>): number | undefined {
  const direct = numberOrUndefined(attrs.averageHeartRate ?? attrs.avgHr)
  if (direct) return direct
  const match = /type="HKQuantityTypeIdentifierHeartRate"[^>]*average="([\d.]+)"/.exec(inner)
    ?? /average="([\d.]+)"[^>]*type="HKQuantityTypeIdentifierHeartRate"/.exec(inner)
  return match ? Math.round(Number(match[1])) : undefined
}

export function parseHealthXml(xml: string, cutoff: string | null = null): { days: HealthDay[]; workouts: HealthWorkout[] } {
  const acc = new HealthAccumulator(cutoff)
  const feeder = createXmlFeeder({
    onRecord: (attrs) => acc.addRecord(attrs),
    onWorkout: (attrs, inner) => acc.addWorkout(attrs, inner),
  })
  feeder.push(xml)
  feeder.finish()
  return acc.finish()
}
