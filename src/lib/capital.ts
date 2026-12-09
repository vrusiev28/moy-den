import type { AppState, CapitalItem, CapitalSnapshot } from '../types.ts'
import { monthStart } from './dates.ts'
import { KIND_COLORS, KIND_LABELS, KIND_ORDER, moneyTotals, walletRub } from './wallets.ts'

export type Worth = {
  funds: number
  otherAssets: number
  liabilities: number
  assets: number
  net: number
}

export function otherAssets(items: CapitalItem[]): number {
  return items.filter((item) => item.side === 'asset').reduce((sum, item) => sum + item.amount, 0)
}

export function liabilitiesOf(items: CapitalItem[]): number {
  return items.filter((item) => item.side === 'liability').reduce((sum, item) => sum + item.amount, 0)
}

export function worth(funds: number, items: CapitalItem[]): Worth {
  const extra = otherAssets(items)
  const debts = liabilitiesOf(items)
  return {
    funds,
    otherAssets: extra,
    liabilities: debts,
    assets: funds + extra,
    net: funds + extra - debts,
  }
}

export type WorthPoint = { date: string; net: number; assets: number; liabilities: number }

export function worthSeries(snapshots: CapitalSnapshot[], live: Worth, today: string): WorthPoint[] {
  const byMonth = new Map<string, CapitalSnapshot>()
  for (const snapshot of [...snapshots].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    byMonth.set(snapshot.date.slice(0, 7), snapshot)
  }
  const current = today.slice(0, 7)
  byMonth.set(current, {
    date: today,
    funds: live.funds,
    otherAssets: live.otherAssets,
    liabilities: live.liabilities,
  })
  return [...byMonth.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, snapshot]) => ({
      date: snapshot.date.slice(0, 7) === current ? today : monthStart(snapshot.date),
      net: snapshot.funds + snapshot.otherAssets - snapshot.liabilities,
      assets: snapshot.funds + snapshot.otherAssets,
      liabilities: snapshot.liabilities,
    }))
}

export type PieSlice = { name: string; value: number; color: string }

const SLICE_COLORS = ['#3d9a6a', '#c4552a', '#3d7ea6', '#e8a838', '#7c5cbf', '#2aa9a1', '#d46a9a', '#8b7355', '#5b8def']

export function stampSnapshot(state: AppState, today: string): AppState {
  const live = worth(moneyTotals(state, today).total, state.capital)
  const existing = state.capitalSnapshots.find((item) => item.date === today)
  if (
    existing &&
    !existing.seed &&
    existing.funds === live.funds &&
    existing.otherAssets === live.otherAssets &&
    existing.liabilities === live.liabilities
  ) {
    return state
  }
  const capitalSnapshots = state.capitalSnapshots.filter((item) => item.date !== today || item.seed)
  const withoutToday = capitalSnapshots.filter((item) => item.date !== today)
  withoutToday.push({ date: today, funds: live.funds, otherAssets: live.otherAssets, liabilities: live.liabilities })
  return { ...state, capitalSnapshots: withoutToday }
}

export function assetSlices(state: AppState, items: CapitalItem[]): PieSlice[] {
  const slices: PieSlice[] = []
  const money = moneyTotals(state)
  if (money.funds > 0) slices.push({ name: 'Фонды', value: money.funds, color: SLICE_COLORS[0] })
  for (const kind of KIND_ORDER) {
    const value = state.wallets
      .filter((wallet) => wallet.kind === kind)
      .reduce((sum, wallet) => sum + walletRub(wallet, state.txs, state.rates), 0)
    if (value > 0) slices.push({ name: KIND_LABELS[kind], value: Math.round(value * 100) / 100, color: KIND_COLORS[kind] })
  }
  items
    .filter((item) => item.side === 'asset' && item.amount > 0)
    .forEach((item, index) => {
      slices.push({ name: item.name, value: item.amount, color: SLICE_COLORS[(index + 3) % SLICE_COLORS.length] })
    })
  return slices
}
