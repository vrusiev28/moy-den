import { addDays, parts } from './dates.ts'

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function capFirst(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value
}

export function formatLong(value: string): string {
  const { y, m, d } = parts(value)
  return new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d, 12)))
}

export function formatShort(value: string): string {
  const { y, m, d } = parts(value)
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d, 12)))
}

export function formatMonth(value: string): string {
  const { y, m, d } = parts(value)
  return new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d, 12)))
}

export function formatWeekday(value: string): string {
  const { y, m, d } = parts(value)
  return new Intl.DateTimeFormat('ru-RU', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d, 12)))
}

export function relativeDay(value: string, today: string): string {
  if (value === today) return 'сегодня'
  if (value === addDays(today, -1)) return 'вчера'
  if (value === addDays(today, 1)) return 'завтра'
  return formatShort(value)
}

export function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.trunc(n)) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

export function parseNum(raw: string): number | null {
  const n = Number(raw.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export function formatMoney(value: number, hidden = false): string {
  if (hidden) return '•••••'
  const k = Math.round(value * 100)
  const hasCents = k % 100 !== 0
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(k / 100)
}

export function formatHours(hours?: number): string {
  if (hours == null || !Number.isFinite(hours)) return '—'
  const total = Math.max(0, Math.round(hours * 60))
  const whole = Math.floor(total / 60)
  const minutes = total % 60
  if (whole === 0) return `${minutes} мин`
  if (minutes === 0) return `${whole} ч`
  return `${whole} ч ${minutes} мин`
}

export function formatKg(value: number): string {
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value)} кг`
}

export function compactNumber(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1_000_000) {
    return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value / 1_000_000)} млн`
  }
  if (abs >= 1000) return `${Math.round(value / 1000)} тыс.`
  return String(Math.round(value))
}
