import { useState } from 'react'
import { fundBalance } from '../lib/money.ts'
import { formatMoney, parseNum } from '../lib/format.ts'
import { goalPercent, goalValue, walletRub } from '../lib/wallets.ts'
import { goalKey } from '../lib/sphereKey.ts'
import { useApp } from '../store.tsx'
import type { Goal, GoalSource } from '../types.ts'
import { Battery, Button, Field, Sheet } from './ui.tsx'

export function GoalsPanel({ hidden }: { hidden: boolean }) {
  const { state } = useApp()
  const [editing, setEditing] = useState<Goal | 'new' | null>(null)
  return (
    <section className="mt-6" data-block="goals">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="t-h2">Цели-накопления</h2>
        <button type="button" className="text-sm font-semibold text-accent" onClick={() => setEditing('new')}>
          Добавить
        </button>
      </div>
      <p className="mb-3 text-xs text-muted">На главном экране показаны только проценты. Нажмите цель, чтобы изменить название, сумму и источники.</p>
      <div className="space-y-2">
        {state.goals.length === 0 ? <p className="text-sm text-muted">Целей пока нет.</p> : null}
        {state.goals.map((goal, index) => {
          const pct = goalPercent(goal, state)
          return (
            <button key={goal.id} type="button" data-goal-edit={goal.id} onClick={() => setEditing(goal)} className="block w-full rounded-inner bg-surface shadow-card px-4 py-3 text-left">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{goal.name}</span>
                <span className="font-extrabold tracking-tight text-lg">{pct}%</span>
              </div>
              <div className="mt-2"><Battery pct={pct} sphere={goalKey(goal.id, index)} label={goal.name} /></div>
              <div className="mt-1 text-xs text-muted">
                {formatMoney(goalValue(goal, state), hidden)} из {formatMoney(goal.target, hidden)}
                {goal.total ? ' · весь капитал' : goal.sources.length === 0 ? ' · источники не выбраны' : ''}
              </div>
            </button>
          )
        })}
      </div>
      <Sheet open={editing !== null} title={editing === 'new' ? 'Новая цель' : 'Цель'} onClose={() => setEditing(null)}>
        {editing ? <GoalForm key={editing === 'new' ? 'new' : editing.id} goal={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
      </Sheet>
    </section>
  )
}

type Candidate = { key: string; kind: GoalSource['kind']; id: string; name: string; value: number }

function GoalForm({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const { state, saveGoal, deleteGoal } = useApp()
  const [name, setName] = useState(goal?.name ?? '')
  const [target, setTarget] = useState(goal ? String(goal.target) : '')
  const [total, setTotal] = useState(goal?.total ?? false)
  const [chosen, setChosen] = useState<Record<string, string | null>>(() =>
    Object.fromEntries((goal?.sources ?? []).map((source) => [`${source.kind}:${source.id}`, source.amount != null ? String(source.amount) : ''])),
  )
  const [error, setError] = useState('')

  const candidates: Candidate[] = [
    ...state.funds.map((fund) => ({ key: `fund:${fund.id}`, kind: 'fund' as const, id: fund.id, name: `Фонд: ${fund.name}`, value: fundBalance(state.txs, fund.id) })),
    ...state.wallets.map((wallet) => ({ key: `wallet:${wallet.id}`, kind: 'wallet' as const, id: wallet.id, name: wallet.name, value: walletRub(wallet, state.txs, state.rates) })),
    ...state.capital.filter((item) => item.side === 'asset').map((item) => ({ key: `asset:${item.id}`, kind: 'asset' as const, id: item.id, name: `Имущество: ${item.name}`, value: item.amount })),
  ]

  const save = () => {
    const sum = parseNum(target)
    if (!name.trim() || sum === null || sum <= 0) {
      setError('Введите название и сумму цели.')
      return
    }
    const sources: GoalSource[] = candidates
      .filter((item) => item.key in chosen)
      .map((item) => {
        const raw = chosen[item.key]
        const amount = raw && raw.trim() ? parseNum(raw) : null
        return { kind: item.kind, id: item.id, amount: amount && amount > 0 ? amount : null }
      })
    saveGoal({ id: goal?.id ?? crypto.randomUUID(), name: name.trim(), target: sum, total: total || undefined, sources: total ? [] : sources })
    onClose()
  }

  return (
    <div>
      <Field label="Название"><input className="field" value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, на дом" /></Field>
      <Field label="Сколько нужно, ₽"><input className="field" inputMode="decimal" value={target} onChange={(event) => setTarget(event.target.value)} /></Field>
      <label className="mb-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={total} onChange={(event) => setTotal(event.target.checked)} />
        Считать по всему капиталу (чистая стоимость)
      </label>
      {!total ? (
        <div className="mb-3">
          <div className="mb-1 text-xs font-medium text-muted">Что идёт в эту цель. Сумма справа — сколько рублей учитывать (пусто — весь остаток).</div>
          <div className="space-y-2">
            {candidates.map((item) => {
              const on = item.key in chosen
              return (
                <div key={item.key} className="flex items-center gap-2 text-sm">
                  <label className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={(event) =>
                        setChosen((current) => {
                          const next = { ...current }
                          if (event.target.checked) next[item.key] = ''
                          else delete next[item.key]
                          return next
                        })
                      }
                    />
                    <span className="truncate">{item.name}</span>
                  </label>
                  {on ? (
                    <input
                      className="field px-2 py-1.5 text-right" style={{ width: "7.5rem" }}
                      inputMode="decimal"
                      placeholder="весь"
                      aria-label={`Сумма из «${item.name}»`}
                      value={chosen[item.key] ?? ''}
                      onChange={(event) => setChosen((current) => ({ ...current, [item.key]: event.target.value }))}
                    />
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
      {error ? <p className="mb-2 text-sm text-bad">{error}</p> : null}
      <div className="flex gap-2">
        <Button onClick={save}>Сохранить</Button>
        {goal ? <Button tone="danger" onClick={() => { deleteGoal(goal.id); onClose() }}>Удалить</Button> : null}
      </div>
    </div>
  )
}
