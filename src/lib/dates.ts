export function todayIso(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function moscowHour(now = new Date()): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Moscow',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(now)
  return Number(hour)
}

export function pad(n: number): string {
  return String(n).padStart(2, '0')
}

export function iso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`
}

export function parts(value: string): { y: number; m: number; d: number } {
  const [y, m, d] = value.split('-').map(Number)
  return { y, m, d }
}

export function addDays(value: string, days: number): string {
  const { y, m, d } = parts(value)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

export function addMonths(value: string, months: number): string {
  const { y, m, d } = parts(value)
  const first = new Date(Date.UTC(y, m - 1 + months, 1))
  const dim = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return iso(first.getUTCFullYear(), first.getUTCMonth() + 1, Math.min(d, dim))
}

export function monthStart(value: string): string {
  return `${value.slice(0, 7)}-01`
}

/** Monday = 1 … Sunday = 7 */
export function weekdayMon1(value: string): number {
  const { y, m, d } = parts(value)
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return js === 0 ? 7 : js
}

export function startOfWeek(value: string): string {
  return addDays(value, 1 - weekdayMon1(value))
}

export function endOfWeek(value: string): string {
  return addDays(startOfWeek(value), 6)
}

export function dateOnWeekday(today: string, weeksAgo: number, weekday: number): string {
  const thisWeek = addDays(startOfWeek(today), weekday - 1)
  return addDays(thisWeek, -7 * weeksAgo)
}

export function compareIso(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function inRange(value: string, from: string, to: string): boolean {
  return value >= from && value <= to
}

export function daysOfMonthGrid(cursor: string): string[] {
  const { y, m } = parts(cursor)
  const first = iso(y, m, 1)
  const start = startOfWeek(first)
  const days: string[] = []
  for (let i = 0; i < 42; i++) days.push(addDays(start, i))
  const lastRow = days.slice(35)
  if (lastRow.every((day) => parts(day).m !== m)) return days.slice(0, 35)
  return days
}

export function greeting(hour: number, name: string): string {
  const hello =
    hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер'
  return `${hello}, ${name}`
}
