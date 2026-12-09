import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Delete, Eye, EyeOff, Lock } from 'lucide-react'
import { worth } from '../lib/capital.ts'
import { allocationsMatch, capitalSeries, fundBalance, fundIsUsed, monthBars, monthSummary, splitByPercent } from '../lib/money.ts'
import { categoryTotals, MONEY_PIE_COLORS } from '../lib/spending.ts'
import { moneyTotals, usdRub } from '../lib/wallets.ts'
import { formatMoney, formatShort, parseNum } from '../lib/format.ts'
import { useFab } from '../lib/fab.tsx'
import { useApp } from '../store.tsx'
import type { Fund, MoneyTx, Wallet } from '../types.ts'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SPHERE_COLORS } from '../types.ts'
import { CapitalPanel } from '../components/CapitalPanel.tsx'
import { CapitalChart, MonthMoneyChart, StructurePie } from '../components/Charts.tsx'
import { GoalsPanel } from '../components/GoalsPanel.tsx'
import { WalletsPanel } from '../components/WalletsPanel.tsx'
import { Button, Field, Segmented, Sheet } from '../components/ui.tsx'

export function FinancePage() {
  const app = useApp()
  const [changing, setChanging] = useState(false)
  if (!app.financeUnlocked || changing) {
    return (
      <PinGate
        setup={!app.state.pin || changing}
        onCancel={changing ? () => setChanging(false) : undefined}
        onReady={() => setChanging(false)}
      />
    )
  }
  return <Dashboard onChangePin={() => setChanging(true)} />
}

function PinGate({ setup, onCancel, onReady }: { setup: boolean; onCancel?: () => void; onReady: () => void }) {
  const { unlockFinance, setupPin, resetFinance, state } = useApp()
  const [stage, setStage] = useState<'create' | 'confirm' | 'enter'>(setup ? 'create' : 'enter')
  const [first, setFirst] = useState('')
  const [digits, setDigits] = useState('')
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const [, setFails] = useState(0)
  const [wait, setWait] = useState(0)
  const [askReset, setAskReset] = useState(false)

  useEffect(() => {
    if (wait <= 0) return
    const timer = window.setTimeout(() => setWait((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [wait])

  const submit = (pin: string) => {
    if (stage === 'create') {
      setFirst(pin)
      setDigits('')
      setStage('confirm')
      return
    }
    if (stage === 'confirm') {
      setDigits('')
      if (pin !== first) {
        setError('Не совпало. Придумайте PIN ещё раз.')
        setFirst('')
        setStage('create')
        setShake(true)
        return
      }
      void setupPin(pin).then(() => onReady())
      return
    }
    setDigits('')
    void unlockFinance(pin).then((ok) => {
      if (ok) {
        onReady()
        return
      }
      setFails((count) => {
        const next = count + 1
        if (next >= 5) {
          setWait(30)
          setError('Слишком много попыток. Подождите полминуты.')
          return 0
        }
        setError('Неверный PIN')
        return next
      })
      setShake(true)
    })
  }

  const title = stage === 'confirm' ? 'Повторите PIN' : stage === 'create' ? 'Придумайте PIN из 4 цифр' : 'Введите PIN'
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

  return (
    <div data-screen="finance" className="mx-auto max-w-sm pt-4">
      <Link to="/more" className="text-sm text-muted">← Ещё</Link>
      <div className="mt-8 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-inner bg-surface shadow-card">
          <Lock />
        </div>
        <h1 className="t-title mt-4">Финансы</h1>
        <p className="mt-1 text-sm text-muted">{title}</p>
      </div>
      <div className={`mt-6 flex justify-center gap-3 ${shake ? 'shake' : ''}`} onAnimationEnd={() => setShake(false)}>
        {Array.from({ length: 4 }, (_, index) => (
          <span key={index} className={`size-3 rounded-full ${index < digits.length ? 'bg-ink' : 'bg-line'}`} />
        ))}
      </div>
      {error ? <p className="mt-3 text-center text-sm text-bad">{error}</p> : null}
      {wait > 0 ? <p className="mt-2 text-center text-sm text-muted">Подождите {wait} с</p> : null}
      <div className="mx-auto mt-6 grid max-w-xs grid-cols-3 gap-3">
        {keys.map((key) =>
          key === '' ? (
            <span key="gap" />
          ) : (
            <button
              key={key}
              type="button"
              disabled={wait > 0}
              className="num mx-auto grid size-[72px] place-items-center rounded-full bg-surface2 text-[28px] leading-8 font-extrabold shadow-card transition-transform duration-100 active:scale-95 disabled:opacity-40"
              onClick={() => {
                if (wait > 0) return
                setError('')
                if (key === 'del') {
                  setDigits((value) => value.slice(0, -1))
                  return
                }
                const next = `${digits}${key}`.slice(0, 4)
                setDigits(next)
                if (next.length === 4) submit(next)
              }}
            >
              {key === 'del' ? '⌫' : key}
            </button>
          ),
        )}
      </div>
      {stage === 'enter' && state.pin ? (
        <button type="button" className="mt-6 block w-full text-center text-sm text-muted" onClick={() => setAskReset(true)}>
          Забыли PIN?
        </button>
      ) : (
        <p className="mt-6 text-center text-xs text-muted">PIN хранится только как хеш на этом устройстве. Запишите его.</p>
      )}
      {onCancel ? (
        <button type="button" className="mt-3 block w-full text-center text-sm" onClick={onCancel}>
          Отмена
        </button>
      ) : null}
      <Sheet open={askReset} title="Сбросить финансы?" onClose={() => setAskReset(false)}>
        <p className="mb-4 text-sm text-muted">PIN и денежные операции удалятся. Задачи, тренировки и фонды останутся, но история денег пропадёт.</p>
        <Button
          onClick={() => {
            resetFinance()
            setAskReset(false)
            setStage('create')
            setDigits('')
            setError('')
          }}
        >
          Удалить деньги и PIN
        </Button>
      </Sheet>
    </div>
  )
}

function Dashboard({ onChangePin }: { onChangePin: () => void }) {
  const app = useApp()
  const { state, today, amountsVisible, toggleAmounts, lockFinance, deleteTx, deleteFund } = app
  const hidden = !amountsVisible
  const money = moneyTotals(state)
  const total = money.total
  const summary = monthSummary(state.txs, today)
  const [sheet, setSheet] = useState<'income' | 'expense' | 'transfer' | 'fund' | null>(null)
  const [menu, setMenu] = useState(false)
  useFab('Добавить операцию', () => setMenu(true))
  const [fundEdit, setFundEdit] = useState<Fund | null>(null)
  const [showAll, setShowAll] = useState(false)
  const txs = [...state.txs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1))
  const visibleTx = showAll ? txs : txs.slice(0, 12)

  return (
    <div data-screen="finance">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link to="/more" className="text-sm text-muted">← Ещё</Link>
          <h1 className="t-title mt-2">Финансы</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" aria-label={hidden ? 'Показать суммы' : 'Скрыть суммы'} className="grid size-11 place-items-center rounded-full border border-line bg-surface" onClick={toggleAmounts}>
            {hidden ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>
          <button type="button" aria-label="Закрыть раздел" className="grid size-11 place-items-center rounded-full border border-line bg-surface" onClick={lockFinance}>
            <Lock size={18} />
          </button>
        </div>
      </div>
      <p className="mt-1 text-sm text-muted">{hidden ? 'Суммы скрыты. Нажмите глаз, чтобы показать.' : 'Суммы видны только вам, пока раздел открыт.'}</p>

      <section className="mt-4 rounded-card bg-surface shadow-card p-4" data-block="net-worth">
        <div className="text-sm text-muted">Общий капитал</div>
        <div className="mt-1 font-extrabold tracking-tight text-3xl">{formatMoney(worth(total, state.capital).net, hidden)}</div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <Stat label="Фонды" value={formatMoney(money.funds, hidden)} />
          <Stat label="Кошельки" value={formatMoney(money.wallets, hidden)} />
          <Stat label="Имущество" value={formatMoney(worth(total, state.capital).otherAssets, hidden)} />
          <Stat label="Долги" value={formatMoney(worth(total, state.capital).liabilities, hidden)} />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
          <Stat label="Доходы" value={formatMoney(summary.income, hidden)} />
          <Stat label="Расходы" value={formatMoney(summary.expense, hidden)} />
          <Stat label="Сбережено" value={formatMoney(summary.saved, hidden)} warn={!hidden && summary.saved < 0} />
        </div>
        {!hidden && summary.saved < 0 ? <p className="mt-2 text-xs text-bad">В этом месяце расходы выше доходов.</p> : null}
      </section>

      <GoalsPanel hidden={hidden} />
      <WalletsPanel hidden={hidden} />

      <section className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="t-h2">Фонды</h2>
          <button type="button" className="text-sm font-semibold text-accent" onClick={() => { setFundEdit(null); setSheet('fund') }}>
            Добавить
          </button>
        </div>
        {state.funds.length === 0 ? <p className="text-sm text-muted">Добавьте конверты: подушка, отпуск, текущие расходы.</p> : null}
        <div className="space-y-2">
          {state.funds.map((fund) => {
            const balance = fundBalance(state.txs, fund.id)
            const ratio = fund.goal && fund.goal > 0 ? Math.max(0, Math.min(1, balance / fund.goal)) : null
            return (
              <button key={fund.id} type="button" onClick={() => { setFundEdit(fund); setSheet('fund') }} className="block w-full rounded-card bg-surface shadow-card p-4 text-left">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium"><span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: fund.color }} />{fund.name}</span>
                  <span>{formatMoney(balance, hidden)}</span>
                </div>
                {!hidden && fund.goal ? (
                  <>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full" style={{ width: `${(ratio ?? 0) * 100}%`, background: fund.color }} />
                    </div>
                    <div className="mt-1 text-xs text-muted">Цель {formatMoney(fund.goal)} · {Math.round((ratio ?? 0) * 100)}%</div>
                  </>
                ) : null}
                {!hidden && balance < 0 ? <div className="mt-1 text-xs text-bad">Фонд в минусе</div> : null}
              </button>
            )
          })}
        </div>
      </section>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Button onClick={() => setSheet('income')}>Доход</Button>
        <Button tone="ghost" onClick={() => setSheet('expense')}>Расход</Button>
        <Button tone="ghost" onClick={() => setSheet('transfer')}>Перевод</Button>
      </div>

      {!hidden && state.txs.length > 0 ? (
        <>
          <section className="mt-6">
            <h2 className="mb-2 font-semibold">Деньги в фондах</h2>
            <CapitalChart data={capitalSeries(state.txs, state.funds, today)} />
            <p className="text-xs text-muted">Переводы между фондами не меняют общую сумму.</p>
          </section>
          <section className="mt-6">
            <h2 className="mb-2 font-semibold">Доходы и расходы по месяцам</h2>
            <MonthMoneyChart data={monthBars(state.txs, today)} />
          </section>
        </>
      ) : null}

      {!hidden ? <MonthCategories /> : null}

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">Операции</h2>
        <div className="space-y-2">
          {visibleTx.map((tx) => (
            <TxRow key={tx.id} tx={tx} hidden={hidden} funds={state.funds} wallets={state.wallets} onDelete={() => deleteTx(tx.id)} />
          ))}
          {txs.length === 0 ? <p className="text-sm text-muted">Пока нет операций.</p> : null}
        </div>
        {txs.length > 12 && !showAll ? (
          <button type="button" className="mt-3 text-sm font-semibold text-accent" onClick={() => setShowAll(true)}>
            Показать все
          </button>
        ) : null}
      </section>

      <CapitalPanel hidden={hidden} />

      <button type="button" className="mt-6 text-sm text-muted" onClick={onChangePin}>
        Сменить PIN
      </button>

      <Sheet open={menu} title="Что добавить" onClose={() => setMenu(false)}>
        <div className="grid gap-2">
          <Button onClick={() => { setMenu(false); setSheet('income') }}>Доход</Button>
          <Button tone="ghost" onClick={() => { setMenu(false); setSheet('expense') }}>Расход</Button>
          <Button tone="ghost" onClick={() => { setMenu(false); setSheet('transfer') }}>Перевод между фондами</Button>
          <Button tone="ghost" onClick={() => { setMenu(false); document.getElementById('capital-add')?.click() }}>Имущество или долг</Button>
        </div>
      </Sheet>

      <MoneySheet open={sheet === 'income'} title="Доход" onClose={() => setSheet(null)}>
        <IncomeForm onClose={() => setSheet(null)} />
      </MoneySheet>
      <MoneySheet open={sheet === 'expense'} title="Расход" onClose={() => setSheet(null)}>
        <ExpenseForm onClose={() => setSheet(null)} />
      </MoneySheet>
      <MoneySheet open={sheet === 'transfer'} title="Перевод" onClose={() => setSheet(null)}>
        <TransferForm onClose={() => setSheet(null)} />
      </MoneySheet>
      <MoneySheet open={sheet === 'fund'} title={fundEdit ? 'Фонд' : 'Новый фонд'} onClose={() => setSheet(null)}>
        <FundForm
          fund={fundEdit}
          onClose={() => setSheet(null)}
          onDelete={(id) => {
            if (fundIsUsed(state.txs, id)) return false
            deleteFund(id)
            return true
          }}
        />
      </MoneySheet>
    </div>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className={warn ? 'font-semibold text-bad' : 'font-semibold'}>{value}</div>
    </div>
  )
}

function TxRow({ tx, hidden, funds, wallets, onDelete }: { tx: MoneyTx; hidden: boolean; funds: Fund[]; wallets: Wallet[]; onDelete: () => void }) {
  const name = (id?: string) => funds.find((fund) => fund.id === id)?.name ?? 'фонд'
  const walletName = wallets.find((wallet) => wallet.id === tx.walletId)?.name
  const sign = tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '−' : ''
  const detail =
    tx.kind === 'transfer'
      ? `${name(tx.fromFundId)} → ${name(tx.toFundId)}`
      : tx.kind === 'expense'
        ? `${tx.category} · ${walletName ?? name(tx.fundId)}`
        : walletName ? `${tx.category} · ${walletName}` : tx.category
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-line px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{formatShort(tx.date)} · {sign}{formatMoney(tx.amount, hidden)}</div>
        <div className="truncate text-xs text-muted">{detail}{tx.comment ? ` · ${tx.comment}` : ''}{tx.seed ? ' · пример' : ''}</div>
      </div>
      <button type="button" aria-label="Удалить операцию" onClick={onDelete} className="text-muted">
        <Delete size={16} />
      </button>
    </div>
  )
}

function MoneySheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {children}
    </Sheet>
  )
}

function IncomeForm({ onClose }: { onClose: () => void }) {
  const { state, today, saveTx, setSplit, amountsVisible } = useApp()
  const [date, setDate] = useState(today)
  const [amountRaw, setAmountRaw] = useState('')
  const [category, setCategory] = useState(INCOME_CATEGORIES[0])
  const [comment, setComment] = useState('')
  const [mode, setMode] = useState<'percent' | 'manual'>('percent')
  const [percents, setPercents] = useState<Record<string, string>>(() =>
    Object.fromEntries(state.funds.map((fund) => [fund.id, String(state.split.find((part) => part.fundId === fund.id)?.percent ?? 0)])),
  )
  const [manual, setManual] = useState<Record<string, string>>({})
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [target, setTarget] = useState<Target>(() => (state.funds.length > 0 ? 'split' : fiatWallets(state.wallets)[0] ? `wallet:${fiatWallets(state.wallets)[0].id}` : 'split'))
  const amount = parseNum(amountRaw) ?? 0

  const save = () => {
    if (target !== 'split') {
      if (amount <= 0) {
        setError('Укажите сумму.')
        return
      }
      const parts = walletParts(state.wallets, state.rates, target, amount)
      saveTx({
        id: crypto.randomUUID(),
        kind: 'income',
        date,
        category,
        comment: comment.trim(),
        ...parts,
        allocations: target.startsWith('fund:') ? [{ fundId: target.slice(5), amount }] : [],
      })
      onClose()
      return
    }
    if (amount <= 0 || state.funds.length === 0) {
      setError(state.funds.length === 0 ? 'Сначала добавьте фонд.' : 'Укажите сумму.')
      return
    }
    if (mode === 'percent') {
      const parts = state.funds.map((fund) => ({ fundId: fund.id, percent: parseNum(percents[fund.id] ?? '') ?? 0 }))
      const sum = parts.reduce((total, part) => total + part.percent, 0)
      if (Math.abs(sum - 100) > 0.05) {
        setError(`Сумма процентов: ${sum}. Нужно 100.`)
        return
      }
      const allocations = splitByPercent(amount, parts)
      if (remember) setSplit(parts)
      saveTx({
        id: crypto.randomUUID(),
        kind: 'income',
        date,
        amount,
        category,
        comment: comment.trim(),
        allocations,
      })
      onClose()
      return
    }
    const allocations = state.funds
      .map((fund) => ({ fundId: fund.id, amount: parseNum(manual[fund.id] ?? '') ?? 0 }))
      .filter((part) => part.amount > 0)
    if (!allocationsMatch(amount, allocations)) {
      setError('Сумма по фондам должна совпасть с доходом.')
      return
    }
    saveTx({ id: crypto.randomUUID(), kind: 'income', date, amount, category, comment: comment.trim(), allocations })
    onClose()
  }

  return (
    <div>
      <Field label="Дата"><input className="field" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      <Field label={target === 'split' ? 'Сумма, ₽' : amountLabel(state.wallets, target)}><input className="field" inputMode="decimal" value={amountRaw} onChange={(event) => setAmountRaw(event.target.value)} autoFocus /></Field>
      <Field label="Категория"><CategoryChips list={INCOME_CATEGORIES} value={category} onChange={setCategory} /></Field>
      <Field label="Куда зачислить"><TargetSelect value={target} onChange={setTarget} allowSplit /></Field>
      <Field label="Комментарий"><input className="field" value={comment} onChange={(event) => setComment(event.target.value)} /></Field>
      {target === 'split' ? (
      <>
      <div className="mb-3">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { id: 'percent', label: 'Проценты' },
            { id: 'manual', label: 'Вручную' },
          ]}
        />
      </div>
      <div className="space-y-2">
        {state.funds.map((fund) => (
          <label key={fund.id} className="flex items-center justify-between gap-3 text-sm">
            <span>{fund.name}</span>
            <input
              className="field w-24 px-2 py-2 text-right"
              inputMode="decimal"
              value={mode === 'percent' ? (percents[fund.id] ?? '') : (manual[fund.id] ?? '')}
              onChange={(event) => {
                const value = event.target.value
                if (mode === 'percent') setPercents((current) => ({ ...current, [fund.id]: value }))
                else setManual((current) => ({ ...current, [fund.id]: value }))
              }}
            />
          </label>
        ))}
      </div>
      {mode === 'percent' ? (
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
          Запомнить проценты
        </label>
      ) : null}
      {mode === 'manual' && amountsVisible ? (
        <p className="mt-2 text-xs text-muted">
          Осталось разложить:{' '}
          {formatMoney(amount - state.funds.reduce((sum, fund) => sum + (parseNum(manual[fund.id] ?? '') ?? 0), 0))}
        </p>
      ) : null}
      </>
      ) : null}
      {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
      <div className="mt-3"><Button onClick={save}>Сохранить доход</Button></div>
    </div>
  )
}

/** Куда относится операция: фонд (рублёвый конверт) или кошелёк. Крипта сюда не входит: операции ведутся в рублях и долларах. */
type Target = `fund:${string}` | `wallet:${string}` | 'split'

function CategoryChips({ list, value, onChange }: { list: string[]; value: string; onChange: (value: string) => void }) {
  const options = list.includes(value) ? list : [...list, value]
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Категория">
      {options.map((item) => (
        <button
          key={item}
          type="button"
          role="radio"
          aria-checked={value === item}
          onClick={() => onChange(item)}
          className={`min-h-11 rounded-full border px-3.5 py-1.5 text-sm ${value === item ? 'border-ink bg-ink text-paper' : 'border-line'}`}
        >
          {item}
        </button>
      ))}
    </div>
  )
}

function fiatWallets(wallets: Wallet[]): Wallet[] {
  return wallets.filter((wallet) => wallet.kind !== 'crypto')
}

function TargetSelect({ value, onChange, allowSplit }: { value: Target; onChange: (value: Target) => void; allowSplit?: boolean }) {
  const { state } = useApp()
  return (
    <select className="field" value={value} onChange={(event) => onChange(event.target.value as Target)} aria-label="Кошелёк">
      {allowSplit ? <option value="split">По фондам (проценты)</option> : null}
      <optgroup label="Кошельки">
        {fiatWallets(state.wallets).map((wallet) => (
          <option key={wallet.id} value={`wallet:${wallet.id}`}>{wallet.name}</option>
        ))}
      </optgroup>
      <optgroup label="Фонды">
        {state.funds.map((fund) => (
          <option key={fund.id} value={`fund:${fund.id}`}>{fund.name}</option>
        ))}
      </optgroup>
    </select>
  )
}

/** Из введённой суммы получаем рубли для отчётов и сумму в единицах кошелька. */
function walletParts(wallets: Wallet[], rates: Parameters<typeof usdRub>[0], target: Target, value: number) {
  if (!target.startsWith('wallet:')) return { amount: value }
  const wallet = wallets.find((item) => item.id === target.slice(7))
  if (!wallet) return { amount: value }
  const rub = wallet.currency === 'USD' ? Math.round(value * usdRub(rates).value * 100) / 100 : value
  return { amount: rub, walletId: wallet.id, walletAmount: value }
}

function amountLabel(wallets: Wallet[], target: Target): string {
  const wallet = target.startsWith('wallet:') ? wallets.find((item) => item.id === target.slice(7)) : undefined
  return wallet?.currency === 'USD' ? 'Сумма, $' : 'Сумма, ₽'
}

function ExpenseForm({ onClose }: { onClose: () => void }) {
  const { state, today, saveTx, amountsVisible } = useApp()
  const [date, setDate] = useState(today)
  const [amountRaw, setAmountRaw] = useState('')
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0])
  const [comment, setComment] = useState('')
  const [target, setTarget] = useState<Target>(() => (fiatWallets(state.wallets)[0] ? `wallet:${fiatWallets(state.wallets)[0].id}` : `fund:${state.funds[0]?.id ?? ''}`))
  const [error, setError] = useState('')
  const amount = parseNum(amountRaw) ?? 0
  const fundId = target.startsWith('fund:') ? target.slice(5) : ''
  const balance = fundId ? fundBalance(state.txs, fundId) : 0

  return (
    <div>
      <Field label="Дата"><input className="field" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      <Field label={amountLabel(state.wallets, target)}><input className="field" inputMode="decimal" value={amountRaw} onChange={(event) => setAmountRaw(event.target.value)} autoFocus /></Field>
      <Field label="Категория"><CategoryChips list={EXPENSE_CATEGORIES} value={category} onChange={setCategory} /></Field>
      <Field label="Из кошелька или фонда"><TargetSelect value={target} onChange={setTarget} /></Field>
      <Field label="Комментарий"><input className="field" value={comment} onChange={(event) => setComment(event.target.value)} /></Field>
      {amountsVisible && fundId && amount > balance ? <p className="mb-2 text-sm text-warn">Сумма больше остатка фонда. Сохранить всё равно можно.</p> : null}
      {error ? <p className="mb-2 text-sm text-bad">{error}</p> : null}
      <Button
        onClick={() => {
          if (amount <= 0 || target === 'fund:' || target === 'split') {
            setError('Укажите сумму и кошелёк.')
            return
          }
          const parts = walletParts(state.wallets, state.rates, target, amount)
          saveTx({
            id: crypto.randomUUID(),
            kind: 'expense',
            date,
            category,
            comment: comment.trim(),
            ...parts,
            ...(fundId ? { fundId } : {}),
          })
          onClose()
        }}
      >
        Сохранить расход
      </Button>
    </div>
  )
}

function MonthCategories() {
  const { state, today } = useApp()
  const rows = categoryTotals(state.txs, today, 'expense')
  if (rows.length === 0) return null
  const slices = rows.map((row, index) => ({ name: row.category, value: row.total, color: MONEY_PIE_COLORS[index % MONEY_PIE_COLORS.length] }))
  return (
    <section className="mt-6" data-block="month-categories">
      <h2 className="mb-1 font-semibold">Расходы по категориям за месяц</h2>
      <StructurePie slices={slices} />
      <ul className="space-y-1 text-sm">
        {slices.map((slice) => (
          <li key={slice.name} className="flex items-center justify-between gap-3">
            <span><span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: slice.color }} />{slice.name}</span>
            <span className="text-muted">{formatMoney(slice.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function TransferForm({ onClose }: { onClose: () => void }) {
  const { state, today, saveTx } = useApp()
  const [date, setDate] = useState(today)
  const [amountRaw, setAmountRaw] = useState('')
  const [fromFundId, setFrom] = useState(state.funds[0]?.id ?? '')
  const [toFundId, setTo] = useState(state.funds[1]?.id ?? state.funds[0]?.id ?? '')
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')

  return (
    <div>
      <Field label="Дата"><input className="field" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      <Field label="Сумма, ₽"><input className="field" inputMode="decimal" value={amountRaw} onChange={(event) => setAmountRaw(event.target.value)} /></Field>
      <Field label="Откуда">
        <select className="field" value={fromFundId} onChange={(event) => setFrom(event.target.value)}>
          {state.funds.map((fund) => <option key={fund.id} value={fund.id}>{fund.name}</option>)}
        </select>
      </Field>
      <Field label="Куда">
        <select className="field" value={toFundId} onChange={(event) => setTo(event.target.value)}>
          {state.funds.map((fund) => <option key={fund.id} value={fund.id}>{fund.name}</option>)}
        </select>
      </Field>
      <Field label="Комментарий"><input className="field" value={comment} onChange={(event) => setComment(event.target.value)} /></Field>
      {error ? <p className="mb-2 text-sm text-bad">{error}</p> : null}
      <Button
        onClick={() => {
          const amount = parseNum(amountRaw) ?? 0
          if (amount <= 0 || !fromFundId || !toFundId || fromFundId === toFundId) {
            setError('Выберите два разных фонда и сумму.')
            return
          }
          saveTx({ id: crypto.randomUUID(), kind: 'transfer', date, amount, category: 'Перевод', comment: comment.trim(), fromFundId, toFundId })
          onClose()
        }}
      >
        Перевести
      </Button>
    </div>
  )
}

function FundForm({
  fund,
  onClose,
  onDelete,
}: {
  fund: Fund | null
  onClose: () => void
  onDelete: (id: string) => boolean
}) {
  const { saveFund } = useApp()
  const [name, setName] = useState(fund?.name ?? '')
  const [goal, setGoal] = useState(fund?.goal ? String(fund.goal) : '')
  const [color, setColor] = useState(fund?.color ?? SPHERE_COLORS[2])
  const [error, setError] = useState('')

  return (
    <div>
      <Field label="Название"><input className="field" value={name} onChange={(event) => setName(event.target.value)} /></Field>
      <Field label="Цель, ₽ (необязательно)"><input className="field" inputMode="decimal" value={goal} onChange={(event) => setGoal(event.target.value)} /></Field>
      <div className="mb-3 flex flex-wrap gap-2">
        {SPHERE_COLORS.map((item) => (
          <button key={item} type="button" className="size-11 rounded-full" style={{ background: item, outline: color === item ? '2px solid var(--ink)' : 'none' }} onClick={() => setColor(item)} />
        ))}
      </div>
      {error ? <p className="mb-2 text-sm text-bad">{error}</p> : null}
      <div className="flex gap-2">
        <Button
          disabled={!name.trim()}
          onClick={() => {
            const goalValue = goal.trim() ? parseNum(goal) : null
            saveFund({
              id: fund?.id ?? crypto.randomUUID(),
              name: name.trim(),
              color,
              goal: goalValue && goalValue > 0 ? goalValue : null,
            })
            onClose()
          }}
        >
          Сохранить
        </Button>
        {fund ? (
          <Button
            tone="danger"
            onClick={() => {
              const ok = onDelete(fund.id)
              if (!ok) {
                setError('В фонде есть операции. Сначала удалите их или переведите остаток.')
                return
              }
              onClose()
            }}
          >
            Удалить
          </Button>
        ) : null}
      </div>
    </div>
  )
}
