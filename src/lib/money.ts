import type { Allocation, Fund, MoneyTx, SplitPart } from '../types.ts'
import { monthStart, parts } from './dates.ts'

export function kopeks(value: number): number {
  return Math.round(value * 100)
}

export function fromKopeks(value: number): number {
  return value / 100
}

export function splitByPercent(amount: number, partsIn: SplitPart[]): Allocation[] {
  if (partsIn.length === 0) return []
  const total = kopeks(amount)
  const pct = partsIn.reduce((sum, part) => sum + part.percent, 0)
  if (pct <= 0) {
    return partsIn.map((part, index) => ({
      fundId: part.fundId,
      amount: index === 0 ? fromKopeks(total) : 0,
    }))
  }
  let used = 0
  return partsIn.map((part, index) => {
    if (index === partsIn.length - 1) {
      return { fundId: part.fundId, amount: fromKopeks(total - used) }
    }
    const share = Math.round((total * part.percent) / pct)
    used += share
    return { fundId: part.fundId, amount: fromKopeks(share) }
  })
}

export function fundBalance(txs: MoneyTx[], fundId: string, until?: string): number {
  let k = 0
  for (const tx of txs) {
    if (until && tx.date > until) continue
    if (tx.kind === 'income') {
      for (const part of tx.allocations ?? []) {
        if (part.fundId === fundId) k += kopeks(part.amount)
      }
    } else if (tx.kind === 'expense' && tx.fundId === fundId) {
      k -= kopeks(tx.amount)
    } else if (tx.kind === 'transfer') {
      if (tx.fromFundId === fundId) k -= kopeks(tx.amount)
      if (tx.toFundId === fundId) k += kopeks(tx.amount)
    }
  }
  return fromKopeks(k)
}

export function totalCapital(txs: MoneyTx[], funds: Fund[], until?: string): number {
  return fromKopeks(funds.reduce((sum, fund) => sum + kopeks(fundBalance(txs, fund.id, until)), 0))
}

export function netFlow(txs: MoneyTx[], until?: string): number {
  let k = 0
  for (const tx of txs) {
    if (until && tx.date > until) continue
    if (tx.kind === 'income') k += kopeks(tx.amount)
    else if (tx.kind === 'expense') k -= kopeks(tx.amount)
  }
  return fromKopeks(k)
}

export type MonthSummary = { income: number; expense: number; saved: number }

export function monthSummary(txs: MoneyTx[], cursor: string): MonthSummary {
  const prefix = cursor.slice(0, 7)
  let income = 0
  let expense = 0
  for (const tx of txs) {
    if (!tx.date.startsWith(prefix)) continue
    if (tx.kind === 'income') income += kopeks(tx.amount)
    else if (tx.kind === 'expense') expense += kopeks(tx.amount)
  }
  return { income: fromKopeks(income), expense: fromKopeks(expense), saved: fromKopeks(income - expense) }
}

export function capitalSeries(txs: MoneyTx[], funds: Fund[], today: string): { date: string; value: number }[] {
  const dates = [...new Set(txs.map((tx) => tx.date))].filter((date) => date <= today).sort()
  if (!dates.includes(today)) dates.push(today)
  dates.sort()
  return dates.map((date) => ({ date, value: totalCapital(txs, funds, date) }))
}

export function monthBars(
  txs: MoneyTx[],
  today: string,
  count = 6,
): { key: string; label: string; income: number; expense: number }[] {
  const start = monthStart(today)
  const rows: { key: string; label: string; income: number; expense: number }[] = []
  for (let i = count - 1; i >= 0; i--) {
    const cursor = shiftMonth(start, -i)
    const summary = monthSummary(txs, cursor)
    const { m } = parts(cursor)
    const label = new Intl.DateTimeFormat('ru-RU', { month: 'short', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2000, m - 1, 1, 12)),
    )
    rows.push({ key: cursor.slice(0, 7), label: label.replace('.', ''), income: summary.income, expense: summary.expense })
  }
  return rows
}

function shiftMonth(monthFirst: string, delta: number): string {
  const { y, m } = parts(monthFirst)
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-01`
}

export function fundIsUsed(txs: MoneyTx[], fundId: string): boolean {
  return txs.some(
    (tx) =>
      tx.fundId === fundId ||
      tx.fromFundId === fundId ||
      tx.toFundId === fundId ||
      (tx.allocations ?? []).some((part) => part.fundId === fundId),
  )
}

export function allocationsMatch(amount: number, allocations: Allocation[]): boolean {
  const sum = allocations.reduce((total, part) => total + kopeks(part.amount), 0)
  return sum === kopeks(amount)
}
