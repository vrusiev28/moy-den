import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Delete, Eye, EyeOff, Lock } from 'lucide-react'
import { worth } from '../lib/capital.ts'
import { allocationsMatch, capitalSeries, fundBalance, fundIsUsed, monthBars, monthSummary, splitByPercent, totalCapital } from '../lib/money.ts'
import { formatMoney, formatShort, parseNum } from '../lib/format.ts'
import { useApp } from '../store.tsx'
import type { Fund, MoneyTx } from '../types.ts'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SPHERE_COLORS } from '../types.ts'
import { CapitalPanel } from '../components/CapitalPanel.tsx'
import { CapitalChart, MonthMoneyChart } from '../components/Charts.tsx'
import { Button, Fab, Field, Segmented, Sheet } from '../components/ui.tsx'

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
      <Link to="/settings" className="text-sm text-muted">← Настройки</Link>
      <div className="mt-8 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-line bg-paper2">
          <Lock />
        </div>
        <h1 className="mt-4 font-display text-2xl">Финансы</h1>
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
              className="grid h-16 place-items-center rounded-2xl bg-paper2 text-xl font-semibold disabled:opacity-40"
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
  const total = totalCapital(state.txs, state.funds)
  const summary = monthSummary(state.txs, today)
  const [sheet, setSheet] = useState<'income' | 'expense' | 'transfer' | 'fund' | null>(null)
  const [menu, setMenu] = useState(false)
  const [fundEdit, setFundEdit] = useState<Fund | null>(null)
  const [showAll, setShowAll] = useState(false)
  const txs = [...state.txs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1))
  const visibleTx = showAll ? txs : txs.slice(0, 12)

  return (
    <div data-screen="finance">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link to="/more" className="text-sm text-muted">← Ещё</Link>
          <h1 className="mt-2 font-display text-2xl">Финансы</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" aria-label={hidden ? 'Показать суммы' : 'Скрыть суммы'} className="grid size-10 place-items-center rounded-full border border-line bg-paper2" onClick={toggleAmounts}>
            {hidden ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>
          <button type="button" aria-label="Закрыть раздел" className="grid size-10 place-items-center rounded-full border border-line bg-paper2" onClick={lockFinance}>
            <Lock size={18} />
          </button>
        </div>
      </div>
      <p className="mt-1 text-sm text-muted">{hidden ? 'Суммы скрыты. Нажмите глаз, чтобы показать.' : 'Суммы видны только вам, пока раздел открыт.'}</p>

      <section className="mt-4 rounded-3xl border border-line bg-paper2 p-4" data-block="net-worth">
        <div className="text-sm text-muted">Общий капитал</div>
        <div className="mt-1 font-display text-3xl">{formatMoney(worth(total, state.capital).net, hidden)}</div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <Stat label="В фондах" value={formatMoney(total, hidden)} />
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

      <section className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Фонды</h2>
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
              <button key={fund.id} type="button" onClick={() => { setFundEdit(fund); setSheet('fund') }} className="block w-full rounded-3xl border border-line bg-paper2 p-4 text-left">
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

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">Операции</h2>
        <div className="space-y-2">
          {visibleTx.map((tx) => (
            <TxRow key={tx.id} tx={tx} hidden={hidden} funds={state.funds} onDelete={() => deleteTx(tx.id)} />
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

      <Fab label="Добавить операцию" onClick={() => setMenu(true)} />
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

function TxRow({ tx, hidden, funds, onDelete }: { tx: MoneyTx; hidden: boolean; funds: Fund[]; onDelete: () => void }) {
  const name = (id?: string) => funds.find((fund) => fund.id === id)?.name ?? 'фонд'
  const sign = tx.kind === 'income' ? '+' : tx.kind === 'expense' ? '−' : ''
  const detail =
    tx.kind === 'transfer'
      ? `${name(tx.fromFundId)} → ${name(tx.toFundId)}`
      : tx.kind === 'expense'
        ? `${tx.category} · ${name(tx.fundId)}`
        : tx.category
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
  const amount = parseNum(amountRaw) ?? 0

  const save = () => {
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
      <Field label="Сумма, ₽"><input className="field" inputMode="decimal" value={amountRaw} onChange={(event) => setAmountRaw(event.target.value)} /></Field>
      <Field label="Категория">
        <input className="field" list="income-cats" value={category} onChange={(event) => setCategory(event.target.value)} />
        <datalist id="income-cats">{INCOME_CATEGORIES.map((item) => <option key={item} value={item} />)}</datalist>
      </Field>
      <Field label="Комментарий"><input className="field" value={comment} onChange={(event) => setComment(event.target.value)} /></Field>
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
      {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
      <div className="mt-3"><Button onClick={save}>Сохранить доход</Button></div>
    </div>
  )
}

function ExpenseForm({ onClose }: { onClose: () => void }) {
  const { state, today, saveTx, amountsVisible } = useApp()
  const [date, setDate] = useState(today)
  const [amountRaw, setAmountRaw] = useState('')
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0])
  const [comment, setComment] = useState('')
  const [fundId, setFundId] = useState(state.funds[0]?.id ?? '')
  const [error, setError] = useState('')
  const amount = parseNum(amountRaw) ?? 0
  const balance = fundId ? fundBalance(state.txs, fundId) : 0

  return (
    <div>
      <Field label="Дата"><input className="field" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      <Field label="Сумма, ₽"><input className="field" inputMode="decimal" value={amountRaw} onChange={(event) => setAmountRaw(event.target.value)} /></Field>
      <Field label="Категория">
        <input className="field" list="expense-cats" value={category} onChange={(event) => setCategory(event.target.value)} />
        <datalist id="expense-cats">{EXPENSE_CATEGORIES.map((item) => <option key={item} value={item} />)}</datalist>
      </Field>
      <Field label="Из фонда">
        <select className="field" value={fundId} onChange={(event) => setFundId(event.target.value)}>
          {state.funds.map((fund) => <option key={fund.id} value={fund.id}>{fund.name}</option>)}
        </select>
      </Field>
      <Field label="Комментарий"><input className="field" value={comment} onChange={(event) => setComment(event.target.value)} /></Field>
      {amountsVisible && amount > balance ? <p className="mb-2 text-sm text-warn">Сумма больше остатка фонда. Сохранить всё равно можно.</p> : null}
      {error ? <p className="mb-2 text-sm text-bad">{error}</p> : null}
      <Button
        onClick={() => {
          if (amount <= 0 || !fundId) {
            setError('Укажите сумму и фонд.')
            return
          }
          saveTx({ id: crypto.randomUUID(), kind: 'expense', date, amount, category, comment: comment.trim(), fundId })
          onClose()
        }}
      >
        Сохранить расход
      </Button>
    </div>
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
          <button key={item} type="button" className="size-8 rounded-full" style={{ background: item, outline: color === item ? '2px solid var(--ink)' : 'none' }} onClick={() => setColor(item)} />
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
