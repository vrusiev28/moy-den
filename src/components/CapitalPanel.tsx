import { useState } from 'react'
import { assetSlices, worth, worthSeries } from '../lib/capital.ts'
import { formatMoney } from '../lib/format.ts'
import { totalCapital } from '../lib/money.ts'
import { useApp } from '../store.tsx'
import type { CapitalCategory, CapitalItem, CapitalSide } from '../types.ts'
import { CAPITAL_LABELS } from '../types.ts'
import { NetWorthChart, StructurePie } from './Charts.tsx'
import { Button, Field } from './ui.tsx'

const ASSET_CATEGORIES: CapitalCategory[] = ['property', 'car', 'business', 'receivable', 'deposit', 'brokerage', 'other']
const DEBT_CATEGORIES: CapitalCategory[] = ['mortgage', 'loan', 'debt']

export function CapitalPanel({ hidden }: { hidden: boolean }) {
  const { state, today, saveCapital, deleteCapital } = useApp()
  const funds = totalCapital(state.txs, state.funds, today)
  const picture = worth(funds, state.capital)
  const [editing, setEditing] = useState<CapitalItem | 'asset' | 'debt' | null>(null)

  return (
    <section className="mt-6" data-block="capital">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">Капитал</h2>
        <button id="capital-add" type="button" className="text-sm font-semibold text-accent" onClick={() => setEditing('asset')}>
          Добавить
        </button>
      </div>
      <p className="mb-3 text-xs text-muted">
        Деньги в фондах уже входят в общий капитал. Квартиру, машину и долги добавьте отдельно — не дублируйте счета, которые лежат в фондах.
      </p>
      <div className="rounded-3xl border border-line bg-paper2 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium">Деньги в фондах</span>
          <span>{formatMoney(funds, hidden)}</span>
        </div>
        <p className="mt-1 text-xs text-muted">Считается само из конвертов.</p>
      </div>
      <div className="mt-2 space-y-2">
        {state.capital.map((item) => (
          <button key={item.id} type="button" onClick={() => setEditing(item)} className="block w-full rounded-3xl border border-line bg-paper2 p-4 text-left">
            <div className="flex items-center justify-between gap-3">
              <span>
                <span className="mr-2 text-xs text-muted">{item.side === 'asset' ? 'Имущество' : 'Долг'}</span>
                <span className="font-medium">{item.name}</span>
              </span>
              <span className={item.side === 'liability' ? 'text-bad' : ''}>{item.side === 'liability' ? '−' : ''}{formatMoney(item.amount, hidden)}</span>
            </div>
            <div className="mt-1 text-xs text-muted">{CAPITAL_LABELS[item.category]}{item.seed ? ' · пример' : ''}</div>
          </button>
        ))}
      </div>
      {!hidden && assetSlices(funds, state.capital).length > 0 ? (
        <div className="mt-4">
          <h3 className="mb-1 text-sm font-semibold">Из чего состоит имущество</h3>
          <StructurePie slices={assetSlices(funds, state.capital)} />
          <ul className="space-y-1 text-sm">
            {assetSlices(funds, state.capital).map((slice) => (
              <li key={slice.name} className="flex items-center justify-between gap-3">
                <span><span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: slice.color }} />{slice.name}</span>
                <span className="text-muted">{formatMoney(slice.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {!hidden ? (
        <div className="mt-4">
          <h3 className="mb-1 text-sm font-semibold">Как менялся общий капитал</h3>
          <NetWorthChart data={worthSeries(state.capitalSnapshots, picture, today)} />
        </div>
      ) : null}
      {editing ? (
        <CapitalForm
          item={editing === 'asset' || editing === 'debt' ? null : editing}
          side={editing === 'debt' ? 'liability' : editing === 'asset' ? 'asset' : editing.side}
          onClose={() => setEditing(null)}
          onSave={saveCapital}
          onDelete={deleteCapital}
        />
      ) : null}
    </section>
  )
}

function CapitalForm({
  item,
  side,
  onClose,
  onSave,
  onDelete,
}: {
  item: CapitalItem | null
  side: CapitalSide
  onClose: () => void
  onSave: (item: CapitalItem) => void
  onDelete: (id: string) => void
}) {
  const [kind, setKind] = useState<CapitalSide>(item?.side ?? side)
  const [category, setCategory] = useState<CapitalCategory>(item?.category ?? (kind === 'asset' ? 'property' : 'mortgage'))
  const [name, setName] = useState(item?.name ?? '')
  const [amount, setAmount] = useState(item ? String(item.amount) : '')
  const [note, setNote] = useState(item?.note ?? '')
  const options = kind === 'asset' ? ASSET_CATEGORIES : DEBT_CATEGORIES
  return (
    <div className="mt-3 rounded-3xl border border-line p-3">
      <div className="mb-3 flex gap-2">
        <Button tone={kind === 'asset' ? 'primary' : 'ghost'} onClick={() => { setKind('asset'); setCategory('property') }}>Имущество</Button>
        <Button tone={kind === 'liability' ? 'primary' : 'ghost'} onClick={() => { setKind('liability'); setCategory('mortgage') }}>Долг</Button>
      </div>
      <Field label="Что это">
        <select className="field" value={category} onChange={(event) => setCategory(event.target.value as CapitalCategory)}>
          {options.map((option) => <option key={option} value={option}>{CAPITAL_LABELS[option]}</option>)}
        </select>
      </Field>
      <Field label="Название"><input className="field" value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, квартира на Бауманской" /></Field>
      <Field label="Сколько сейчас, ₽"><input className="field" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></Field>
      <Field label="Заметка"><input className="field" value={note} onChange={(event) => setNote(event.target.value)} /></Field>
      <div className="flex gap-2">
        <Button
          disabled={!name.trim() || !(Number(amount.replace(',', '.')) > 0)}
          onClick={() => {
            const value = Number(amount.replace(',', '.'))
            if (!name.trim() || !(value > 0)) return
            onSave({ id: item?.id ?? crypto.randomUUID(), side: kind, category, name: name.trim(), amount: value, note: note.trim() })
            onClose()
          }}
        >
          Сохранить
        </Button>
        {item ? <Button tone="danger" onClick={() => { onDelete(item.id); onClose() }}>Удалить</Button> : null}
        <Button tone="ghost" onClick={onClose}>Закрыть</Button>
      </div>
    </div>
  )
}
