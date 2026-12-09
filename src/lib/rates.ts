import type { Rates } from '../types.ts'
import { COINS } from './wallets.ts'

const CBR_URL = 'https://www.cbr-xml-daily.ru/daily_json.js'
const GECKO_URL = 'https://api.coingecko.com/api/v3/simple/price'

/** Курсы старше этого срока обновляются сами при открытии приложения. */
export const STALE_MS = 3 * 60 * 60 * 1000

export type FetchOutcome = { usd: 'ok' | 'fail' | 'skip'; coins: 'ok' | 'fail' | 'skip' }

async function getJson(url: string, timeoutMs = 9000): Promise<unknown> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return JSON.parse(await response.text())
  } finally {
    window.clearTimeout(timer)
  }
}

export function parseCbr(data: unknown): number | null {
  const usd = (data as { Valute?: { USD?: { Value?: number; Nominal?: number } } })?.Valute?.USD
  if (!usd || typeof usd.Value !== 'number' || !(usd.Value > 0)) return null
  const nominal = typeof usd.Nominal === 'number' && usd.Nominal > 0 ? usd.Nominal : 1
  return Math.round((usd.Value / nominal) * 10000) / 10000
}

export function parseGecko(data: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  const obj = (data ?? {}) as Record<string, { usd?: number }>
  for (const coin of COINS) {
    const price = obj[coin.id]?.usd
    if (typeof price === 'number' && price > 0) out[coin.symbol] = price
  }
  return out
}

export function isStale(rates: Rates, now = Date.now()): boolean {
  const at = rates.usdRubAt ? Date.parse(rates.usdRubAt) : 0
  const coinsAt = rates.coinsAt ? Date.parse(rates.coinsAt) : 0
  return now - at > STALE_MS || now - coinsAt > STALE_MS
}

/**
 * Загрузить свежие курсы. Каждый источник независим: если один не ответил, второй всё равно обновится,
 * а старые значения остаются в кэше. Возвращает новые курсы и итог по каждому источнику.
 */
export async function fetchRates(current: Rates, now = new Date()): Promise<{ rates: Rates; outcome: FetchOutcome }> {
  const outcome: FetchOutcome = { usd: 'fail', coins: 'fail' }
  let rates = current
  const [cbr, gecko] = await Promise.allSettled([
    getJson(CBR_URL),
    getJson(`${GECKO_URL}?ids=${COINS.map((coin) => coin.id).join(',')}&vs_currencies=usd`),
  ])
  if (cbr.status === 'fulfilled') {
    const value = parseCbr(cbr.value)
    if (value) {
      rates = { ...rates, usdRub: value, usdRubAt: now.toISOString() }
      outcome.usd = 'ok'
    }
  }
  if (gecko.status === 'fulfilled') {
    const coins = parseGecko(gecko.value)
    if (Object.keys(coins).length > 0) {
      rates = { ...rates, coins: { ...rates.coins, ...coins }, coinsAt: now.toISOString() }
      outcome.coins = 'ok'
    }
  }
  return { rates, outcome }
}
