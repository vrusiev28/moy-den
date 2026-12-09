import type { AffirmationDay, AffirmationState } from '../types.ts'
import { addDays } from './dates.ts'
import { BUILT_IN } from './affirmationsData.ts'

export const PER_DAY = 3

export type PoolItem = { id: string; text: string; custom: boolean }

export function emptyAffirm(): AffirmationState {
  return { custom: [], history: [], done: [] }
}

export function buildPool(state: AffirmationState): PoolItem[] {
  return [
    ...BUILT_IN.map((item) => ({ id: item.id, text: item.text, custom: false })),
    ...state.custom.map((item) => ({ id: item.id, text: item.text, custom: true })),
  ]
}

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

/** Какие фразы уже показаны в текущем круге (круг сбрасывается, когда пул закончился). */
export function usedInCycle(history: AffirmationDay[], poolIds: Set<string>): Set<string> {
  const used = new Set<string>()
  for (const day of [...history].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    for (const id of day.ids) {
      if (!poolIds.has(id)) continue
      if (used.size >= poolIds.size) used.clear()
      used.add(id)
    }
  }
  return used
}

/**
 * Выбрать 3 фразы на дату. Результат зависит только от даты, пула и истории прошлых дней,
 * поэтому на любом устройстве выйдет одно и то же. Фразы не повторяются, пока не закончится весь пул.
 */
export function pickForDay(state: AffirmationState, date: string): string[] {
  const existing = state.history.find((day) => day.date === date)
  if (existing) return existing.ids
  const pool = buildPool(state)
  const poolIds = new Set(pool.map((item) => item.id))
  const before = state.history.filter((day) => day.date < date)
  const used = usedInCycle(before, poolIds)
  const random = rng(hash(date))
  let fresh = shuffle(pool.filter((item) => !used.has(item.id)), random).map((item) => item.id)
  if (fresh.length >= PER_DAY) return fresh.slice(0, PER_DAY)
  // Круг закончился: берём остаток и добираем из нового круга, не повторяя фразы внутри дня.
  const picks = [...fresh]
  const restart = shuffle(pool.filter((item) => !picks.includes(item.id)), random).map((item) => item.id)
  fresh = [...picks, ...restart]
  return fresh.slice(0, Math.min(PER_DAY, pool.length))
}

export function textOf(state: AffirmationState, id: string): string | null {
  const built = BUILT_IN.find((item) => item.id === id)
  if (built) return built.text
  return state.custom.find((item) => item.id === id)?.text ?? null
}

/** Серия дней подряд с отметкой «Записал и прочитал». Если сегодня ещё не отмечено, серия считается от вчера. */
export function affirmStreak(done: string[], today: string): number {
  const set = new Set(done)
  let cursor = set.has(today) ? today : addDays(today, -1)
  let count = 0
  while (set.has(cursor)) {
    count += 1
    cursor = addDays(cursor, -1)
  }
  return count
}

/** Хранить историю только за последние ~400 дней, чтобы не раздувать данные. */
export function trimHistory(history: AffirmationDay[], today: string): AffirmationDay[] {
  const from = addDays(today, -400)
  return history.filter((day) => day.date >= from)
}
