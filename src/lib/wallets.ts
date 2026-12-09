import type { AppState, Currency, Fund, Goal, MoneyTx, Rates, Wallet, WalletKind } from '../types.ts'
import { fundBalance, fromKopeks, kopeks } from './money.ts'

export type Coin = { symbol: string; name: string; id: string }

/** Основные монеты. id — идентификатор в CoinGecko (бесплатный публичный API, ключ не нужен). */
export const COINS: Coin[] = [
  { symbol: 'BTC', name: 'Bitcoin', id: 'bitcoin' },
  { symbol: 'ETH', name: 'Ethereum', id: 'ethereum' },
  { symbol: 'USDT', name: 'Tether', id: 'tether' },
  { symbol: 'USDC', name: 'USD Coin', id: 'usd-coin' },
  { symbol: 'BNB', name: 'BNB', id: 'binancecoin' },
  { symbol: 'SOL', name: 'Solana', id: 'solana' },
  { symbol: 'XRP', name: 'XRP', id: 'ripple' },
  { symbol: 'TON', name: 'Toncoin', id: 'the-open-network' },
  { symbol: 'DOGE', name: 'Dogecoin', id: 'dogecoin' },
  { symbol: 'ADA', name: 'Cardano', id: 'cardano' },
  { symbol: 'TRX', name: 'TRON', id: 'tron' },
  { symbol: 'LTC', name: 'Litecoin', id: 'litecoin' },
  { symbol: 'AVAX', name: 'Avalanche', id: 'avalanche-2' },
  { symbol: 'DOT', name: 'Polkadot', id: 'polkadot' },
  { symbol: 'LINK', name: 'Chainlink', id: 'chainlink' },
  { symbol: 'POL', name: 'Polygon', id: 'polygon-ecosystem-token' },
  { symbol: 'SHIB', name: 'Shiba Inu', id: 'shiba-inu' },
  { symbol: 'BCH', name: 'Bitcoin Cash', id: 'bitcoin-cash' },
  { symbol: 'XLM', name: 'Stellar', id: 'stellar' },
  { symbol: 'ATOM', name: 'Cosmos', id: 'cosmos' },
  { symbol: 'NEAR', name: 'NEAR Protocol', id: 'near' },
  { symbol: 'ETC', name: 'Ethereum Classic', id: 'ethereum-classic' },
  { symbol: 'XMR', name: 'Monero', id: 'monero' },
  { symbol: 'UNI', name: 'Uniswap', id: 'uniswap' },
  { symbol: 'APT', name: 'Aptos', id: 'aptos' },
  { symbol: 'ARB', name: 'Arbitrum', id: 'arbitrum' },
  { symbol: 'OP', name: 'Optimism', id: 'optimism' },
  { symbol: 'FIL', name: 'Filecoin', id: 'filecoin' },
  { symbol: 'ICP', name: 'Internet Computer', id: 'internet-computer' },
  { symbol: 'HBAR', name: 'Hedera', id: 'hedera-hashgraph' },
  { symbol: 'DAI', name: 'Dai', id: 'dai' },
]

export const STABLE_COINS = ['USDT', 'USDC', 'DAI']

/** Курс, если интернета не было ни разу и руками ничего не задано. Только ориентир. */
export const FALLBACK_USD_RUB = 90

export const KIND_LABELS: Record<WalletKind, string> = {
  crypto: 'Крипта',
  forex: 'Форекс',
  cash: 'Наличные',
  bank: 'Счета',
  stocks: 'Акции и облигации',
}

export const KIND_ORDER: WalletKind[] = ['cash', 'bank', 'crypto', 'forex', 'stocks']

export const KIND_COLORS: Record<WalletKind, string> = {
  cash: '#3d9a6a',
  bank: '#3d7ea6',
  crypto: '#e8a838',
  forex: '#7c5cbf',
  stocks: '#c4552a',
}

export function emptyRates(): Rates {
  return { usdRub: null, usdRubAt: null, coins: {}, coinsAt: null, manualUsdRub: null, manualCoins: {} }
}

export function defaultWallets(): Wallet[] {
  const base = (id: string, kind: WalletKind, name: string, currency: Currency): Wallet => ({ id, kind, name, currency, balance: 0, base: true })
  return [
    base('w-cash-rub', 'cash', 'Наличные ₽', 'RUB'),
    base('w-cash-usd', 'cash', 'Наличные $', 'USD'),
    base('w-bank-rub', 'bank', 'Рубли на счетах', 'RUB'),
    base('w-bank-usd', 'bank', 'Доллары на счетах', 'USD'),
    base('w-forex', 'forex', 'Форекс', 'USD'),
    base('w-stocks', 'stocks', 'Акции и облигации', 'RUB'),
  ]
}

export function usdRub(rates: Rates): { value: number; source: 'manual' | 'cbr' | 'fallback' } {
  if (rates.manualUsdRub && rates.manualUsdRub > 0) return { value: rates.manualUsdRub, source: 'manual' }
  if (rates.usdRub && rates.usdRub > 0) return { value: rates.usdRub, source: 'cbr' }
  return { value: FALLBACK_USD_RUB, source: 'fallback' }
}

/** Цена монеты в долларах: ручная, потом из кэша, потом 1 для стейблкоинов. null — цены нет. */
export function coinUsd(rates: Rates, symbol: string): { value: number; source: 'manual' | 'cache' | 'stable' } | null {
  const manual = rates.manualCoins[symbol]
  if (manual && manual > 0) return { value: manual, source: 'manual' }
  const cached = rates.coins[symbol]
  if (cached && cached > 0) return { value: cached, source: 'cache' }
  if (STABLE_COINS.includes(symbol)) return { value: 1, source: 'stable' }
  return null
}

/** Изменение остатка кошелька от операций, в единицах кошелька. */
export function walletDelta(txs: MoneyTx[], walletId: string, until?: string): number {
  let k = 0
  for (const tx of txs) {
    if (tx.walletId !== walletId) continue
    if (until && tx.date > until) continue
    const value = kopeks(tx.walletAmount ?? tx.amount)
    if (tx.kind === 'income') k += value
    else if (tx.kind === 'expense') k -= value
  }
  return fromKopeks(k)
}

export function walletBalance(wallet: Wallet, txs: MoneyTx[], until?: string): number {
  return Math.round((wallet.balance + walletDelta(txs, wallet.id, until)) * 1e8) / 1e8
}

/** Стоимость кошелька в рублях. null для монеты без цены. */
export function walletRub(wallet: Wallet, txs: MoneyTx[], rates: Rates, until?: string): number {
  const amount = walletBalance(wallet, txs, until)
  if (wallet.kind === 'crypto') {
    const price = coinUsd(rates, wallet.coin ?? '')
    if (!price) return 0
    return amount * price.value * usdRub(rates).value
  }
  return wallet.currency === 'USD' ? amount * usdRub(rates).value : amount
}

export function walletHasPrice(wallet: Wallet, rates: Rates): boolean {
  return wallet.kind !== 'crypto' || coinUsd(rates, wallet.coin ?? '') !== null
}

export type MoneyTotals = { funds: number; wallets: number; total: number }

export function moneyTotals(
  state: Pick<AppState, 'txs' | 'funds' | 'wallets' | 'rates'>,
  until?: string,
): MoneyTotals {
  const funds = state.funds.reduce((sum, fund) => sum + fundBalance(state.txs, fund.id, until), 0)
  const wallets = state.wallets.reduce((sum, wallet) => sum + walletRub(wallet, state.txs, state.rates, until), 0)
  const f = Math.round(funds * 100) / 100
  const w = Math.round(wallets * 100) / 100
  return { funds: f, wallets: w, total: Math.round((f + w) * 100) / 100 }
}

export function walletIsUsed(txs: MoneyTx[], walletId: string): boolean {
  return txs.some((tx) => tx.walletId === walletId)
}

export function walletsByKind(wallets: Wallet[]): { kind: WalletKind; items: Wallet[] }[] {
  return KIND_ORDER.map((kind) => ({ kind, items: wallets.filter((wallet) => wallet.kind === kind) })).filter((group) => group.items.length > 0)
}

export function formatWalletAmount(wallet: Wallet, amount: number): string {
  if (wallet.kind === 'crypto') {
    return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 8 }).format(amount)} ${wallet.coin ?? ''}`.trim()
  }
  const digits = Math.abs(amount) < 1000 && Math.round(amount * 100) % 100 !== 0 ? 2 : 0
  const value = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(amount)
  return wallet.currency === 'USD' ? `$${value}` : `${value} ₽`
}

// ---------- цели ----------

export function defaultGoals(funds: Fund[], withExamples = false): Goal[] {
  const vacation = funds.find((fund) => fund.id === 'fund-vacation')
  return [
    { id: 'goal-capital', name: 'Капитал', target: 10_000_000, total: true, sources: [] },
    {
      id: 'goal-car',
      name: 'На машину',
      target: 2_000_000,
      sources: withExamples ? [{ kind: 'wallet', id: 'w-bank-rub', amount: 600_000 }] : [],
    },
    {
      id: 'goal-flat',
      name: 'На квартиру',
      target: 8_000_000,
      sources: withExamples ? [{ kind: 'wallet', id: 'w-stocks', amount: null }] : [],
    },
    {
      id: 'goal-trip',
      name: 'На отпуск',
      target: 300_000,
      sources: vacation ? [{ kind: 'fund', id: vacation.id, amount: null }] : [],
    },
  ]
}

export function goalValue(
  goal: Goal,
  state: Pick<AppState, 'txs' | 'funds' | 'wallets' | 'rates' | 'capital'>,
): number {
  const money = moneyTotals(state)
  if (goal.total) {
    const assets = state.capital.filter((item) => item.side === 'asset').reduce((sum, item) => sum + item.amount, 0)
    const debts = state.capital.filter((item) => item.side === 'liability').reduce((sum, item) => sum + item.amount, 0)
    return money.total + assets - debts
  }
  let sum = 0
  for (const source of goal.sources) {
    let available = 0
    if (source.kind === 'fund') available = fundBalance(state.txs, source.id)
    else if (source.kind === 'wallet') {
      const wallet = state.wallets.find((item) => item.id === source.id)
      available = wallet ? walletRub(wallet, state.txs, state.rates) : 0
    } else {
      const item = state.capital.find((entry) => entry.id === source.id)
      available = item ? (item.side === 'asset' ? item.amount : 0) : 0
    }
    sum += source.amount != null && source.amount > 0 ? Math.min(source.amount, Math.max(available, 0)) : Math.max(available, 0)
  }
  return sum
}

/** Процент выполнения цели, 0..100 (без округления вверх за 100). */
export function goalPercent(goal: Goal, state: Pick<AppState, 'txs' | 'funds' | 'wallets' | 'rates' | 'capital'>): number {
  if (!(goal.target > 0)) return 0
  const value = goalValue(goal, state)
  return Math.max(0, Math.min(100, Math.floor((value / goal.target) * 100)))
}
