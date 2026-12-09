import type { MoneyTx } from '../types.ts'
import { fromKopeks, kopeks } from './money.ts'

export const MONEY_PIE_COLORS = ['#c4552a', '#3d7ea6', '#e8a838', '#3d9a6a', '#7c5cbf', '#2aa9a1', '#d46a9a', '#8b7355', '#5b8def', '#6b8f71', '#c47b9b', '#d46b3a', '#9aa0a6']

/** Суммы по категориям за месяц даты cursor (расходы или доходы), по убыванию. */
export function categoryTotals(txs: MoneyTx[], cursor: string, kind: 'income' | 'expense'): { category: string; total: number }[] {
  const prefix = cursor.slice(0, 7)
  const map = new Map<string, number>()
  for (const tx of txs) {
    if (tx.kind !== kind || !tx.date.startsWith(prefix)) continue
    map.set(tx.category, (map.get(tx.category) ?? 0) + kopeks(tx.amount))
  }
  return [...map.entries()].map(([category, k]) => ({ category, total: fromKopeks(k) })).sort((a, b) => b.total - a.total)
}
