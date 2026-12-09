import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalize } from '../src/db.ts'
import { BUILT_IN } from '../src/lib/affirmationsData.ts'
import { PER_DAY, affirmStreak, emptyAffirm, pickForDay } from '../src/lib/affirmations.ts'
import { parseCbr, parseGecko } from '../src/lib/rates.ts'
import { sphereBattery } from '../src/lib/spheres.ts'
import { COINS, defaultGoals, defaultWallets, emptyRates, goalPercent, moneyTotals, walletBalance, walletRub } from '../src/lib/wallets.ts'
import { buildSeed, stripSeed } from '../src/seed.ts'
import type { AffirmationState, AppState, MoneyTx, Rates, Wallet } from '../src/types.ts'

const rates: Rates = { ...emptyRates(), usdRub: 80, coins: { BTC: 50_000 } }

test('кошельки: рубли, доллары и монеты пересчитываются в рубли', () => {
  const usd: Wallet = { id: 'u', kind: 'bank', name: 'USD', currency: 'USD', balance: 100 }
  const rub: Wallet = { id: 'r', kind: 'cash', name: 'RUB', currency: 'RUB', balance: 1000 }
  const btc: Wallet = { id: 'b', kind: 'crypto', name: 'BTC', currency: 'USD', coin: 'BTC', balance: 0.1 }
  const noPrice: Wallet = { id: 'x', kind: 'crypto', name: 'SOL', currency: 'USD', coin: 'SOL', balance: 5 }
  assert.equal(walletRub(usd, [], rates), 8000)
  assert.equal(walletRub(rub, [], rates), 1000)
  assert.equal(walletRub(btc, [], rates), 0.1 * 50_000 * 80)
  assert.equal(walletRub(noPrice, [], rates), 0)
  assert.equal(walletRub({ ...btc, coin: 'USDT', balance: 10 }, [], rates), 800)
})

test('ручной курс главнее курса ЦБ, нет данных — запасной курс', () => {
  const usd: Wallet = { id: 'u', kind: 'bank', name: 'USD', currency: 'USD', balance: 10 }
  assert.equal(walletRub(usd, [], { ...rates, manualUsdRub: 100 }), 1000)
  assert.equal(walletRub(usd, [], emptyRates()), 900)
})

test('операции меняют остаток кошелька и не дублируются в фондах', () => {
  const usd: Wallet = { id: 'u', kind: 'cash', name: 'USD', currency: 'USD', balance: 100 }
  const txs: MoneyTx[] = [
    { id: '1', kind: 'expense', date: '2026-12-01', amount: 4000, walletId: 'u', walletAmount: 50, category: 'Путешествия', comment: '' },
    { id: '2', kind: 'income', date: '2026-12-02', amount: 800, walletId: 'u', walletAmount: 10, category: 'Подарки', comment: '', allocations: [] },
  ]
  assert.equal(walletBalance(usd, txs), 60)
  assert.equal(walletBalance(usd, txs, '2026-12-01'), 50)
  const totals = moneyTotals({ txs, funds: [], wallets: [usd], rates }, undefined)
  assert.equal(totals.funds, 0)
  assert.equal(totals.total, 60 * 80)
})

test('цели: процент по источникам, лимит суммы и весь капитал', () => {
  const state = buildSeed('2026-12-09')
  const base = { txs: [], funds: [], wallets: defaultWallets().map((w) => (w.id === 'w-bank-rub' ? { ...w, balance: 500_000 } : w)), rates, capital: [] }
  const goal = { id: 'g', name: 'Машина', target: 1_000_000, sources: [{ kind: 'wallet' as const, id: 'w-bank-rub', amount: 300_000 }] }
  assert.equal(goalPercent(goal, base), 30)
  assert.equal(goalPercent({ ...goal, sources: [{ kind: 'wallet', id: 'w-bank-rub', amount: null }] }, base), 50)
  assert.equal(goalPercent({ ...goal, target: 400_000, sources: [{ kind: 'wallet', id: 'w-bank-rub', amount: null }] }, base), 100)
  assert.equal(goalPercent({ ...goal, total: true, sources: [] }, base), 50)
  assert.equal(goalPercent({ ...goal, target: 0 }, base), 0)
  assert.equal(state.goals.length, 4)
})

test('курсы: разбор ответов ЦБ и CoinGecko', () => {
  assert.equal(parseCbr({ Valute: { USD: { Value: 82.5, Nominal: 1 } } }), 82.5)
  assert.equal(parseCbr({ Valute: { USD: { Value: 825, Nominal: 10 } } }), 82.5)
  assert.equal(parseCbr({}), null)
  assert.equal(parseCbr(null), null)
  const parsed = parseGecko({ bitcoin: { usd: 100 }, ethereum: { usd: 0 }, nonsense: { usd: 5 } })
  assert.deepEqual(parsed, { BTC: 100 })
  assert.ok(COINS.length >= 30)
  for (const symbol of ['BTC', 'ETH', 'USDT', 'USDC', 'BNB', 'SOL', 'XRP', 'TON', 'DOGE', 'ADA', 'TRX', 'LTC']) assert.ok(COINS.some((c) => c.symbol === symbol))
})

test('аффирмации: не меньше 150, без дубликатов, выбор зависит только от даты', () => {
  assert.ok(BUILT_IN.length >= 150)
  assert.equal(new Set(BUILT_IN.map((item) => item.text)).size, BUILT_IN.length)
  assert.equal(new Set(BUILT_IN.map((item) => item.theme)).size, 6)
  const a = pickForDay(emptyAffirm(), '2026-12-10')
  const b = pickForDay(emptyAffirm(), '2026-12-10')
  assert.deepEqual(a, b)
  assert.equal(a.length, PER_DAY)
  assert.equal(new Set(a).size, PER_DAY)
})

test('аффирмации: без повторов, пока не закончится пул', () => {
  let state: AffirmationState = emptyAffirm()
  const seen = new Set<string>()
  let date = '2026-01-01'
  const days = Math.floor(BUILT_IN.length / PER_DAY)
  for (let i = 0; i < days; i++) {
    const ids = pickForDay(state, date)
    for (const id of ids) {
      assert.ok(!seen.has(id), `повтор ${id} на день ${i}`)
      seen.add(id)
    }
    state = { ...state, history: [...state.history, { date, ids }] }
    const next = new Date(`${date}T12:00:00Z`)
    next.setUTCDate(next.getUTCDate() + 1)
    date = next.toISOString().slice(0, 10)
  }
  assert.equal(seen.size, days * PER_DAY)
  // После круга выбор продолжается без ошибок и без повторов внутри дня.
  const more = pickForDay(state, date)
  assert.equal(new Set(more).size, PER_DAY)
})

test('аффирмации: свои фразы попадают в пул, серия считается по дням подряд', () => {
  const custom = { custom: [{ id: 'c-1', text: 'Моя фраза' }], history: [], done: [] }
  const ids = new Set<string>()
  let state: AffirmationState = custom
  state = { ...custom, history: BUILT_IN.map((item, index) => ({ date: `2020-01-${String(index).padStart(3, '0')}`, ids: [item.id] })) }
  for (const id of pickForDay(state, '2026-12-09')) ids.add(id)
  assert.ok(ids.has('c-1'), 'после полного круга первой идёт единственная нетронутая фраза')
  assert.equal(affirmStreak(['2026-12-07', '2026-12-08'], '2026-12-09'), 2)
  assert.equal(affirmStreak(['2026-12-07', '2026-12-08', '2026-12-09'], '2026-12-09'), 3)
  assert.equal(affirmStreak(['2026-12-05'], '2026-12-09'), 0)
})

test('миграция: старое сохранение получает кошельки и цели, ничего не теряя', () => {
  const full = buildSeed('2026-12-09')
  const old: Record<string, unknown> = { ...full }
  for (const key of ['wallets', 'goals', 'rates', 'affirm', 'mainPins', 'settings']) delete old[key]
  const migrated = normalize(old) as AppState
  assert.ok(migrated)
  assert.equal(migrated.tasks.length, full.tasks.length)
  assert.equal(migrated.txs.length, full.txs.length)
  assert.equal(migrated.capital.length, full.capital.length)
  assert.equal(migrated.wallets.length, 6)
  assert.ok(migrated.wallets.every((w) => w.balance === 0))
  assert.deepEqual(migrated.goals.map((g) => g.id), ['goal-capital', 'goal-car', 'goal-flat', 'goal-trip'])
  assert.equal(migrated.settings.showSport, false)
  assert.equal(migrated.sessions.length, full.sessions.length)
  const again = normalize(JSON.parse(JSON.stringify(migrated))) as AppState
  assert.deepEqual(again.wallets, migrated.wallets)
})

test('«Убрать примеры» обнуляет примерные кошельки и убирает примерные монеты', () => {
  const stripped = stripSeed(buildSeed('2026-12-09'))
  assert.equal(stripped.wallets.length, 6)
  assert.ok(stripped.wallets.every((w) => w.balance === 0 && !w.seed))
  assert.equal(defaultGoals([]).length, 4)
})

test('заряд сферы: оценка ×10, а при задачах за неделю смешивается с их выполнением', () => {
  const sphere = { id: 's', name: 'С', color: '#000', icon: 'x', rating: 6 }
  const none = sphereBattery({ tasks: [], completions: [] }, sphere, '2026-12-09')
  assert.equal(none.pct, 60)
  const task = { id: 't', title: 'a', notes: '', date: '2026-12-08', sphereId: 's', family: false, priority: 'low' as const, done: true, doneOn: '2026-12-08', createdAt: '2026-12-01' }
  const blended = sphereBattery({ tasks: [task], completions: [] }, sphere, '2026-12-09')
  assert.equal(blended.pct, Math.round(60 * 0.7 + 100 * 0.3))
})
