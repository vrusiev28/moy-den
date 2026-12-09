import { useState } from 'react'
import { formatKg, formatShort, parseNum } from '../lib/format.ts'
import { useApp } from '../store.tsx'
import { WeightChart } from './Charts.tsx'

/** Журнал веса тела: ввод, график и последние записи. */
export function WeightLog() {
  const { state, today, addWeight, deleteWeight } = useApp()
  const [kg, setKg] = useState('')
  const [weightDate, setWeightDate] = useState(today)
  const weights = [...state.weights].sort((a, b) => (a.date < b.date ? 1 : -1))
  return (
    <section className="mt-6" data-block="weight-log">
      <h2 className="t-h2">Вес тела</h2>
      <p className="text-xs text-muted">Старт {formatKg(state.profile.startWeight)}. Пунктир на графике — эта отметка.</p>
      <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
        <input className="field" type="date" value={weightDate} onChange={(event) => setWeightDate(event.target.value)} />
        <input className="field" inputMode="decimal" placeholder="85" value={kg} onChange={(event) => setKg(event.target.value)} />
        <button
          type="button"
          className="rounded-2xl bg-accent px-3 font-semibold text-accentink"
          onClick={() => {
            const value = parseNum(kg)
            if (value === null || value <= 0 || !weightDate) return
            addWeight({ id: crypto.randomUUID(), date: weightDate, kg: Math.round(value * 10) / 10 })
            setKg('')
          }}
        >
          Ок
        </button>
      </div>
      {weights.length > 0 ? <div className="mt-3"><WeightChart data={weights} start={state.profile.startWeight} /></div> : null}
      <ul className="mt-2 space-y-1 text-sm">
        {weights.slice(0, 6).map((entry) => (
          <li key={entry.id} className="flex items-center justify-between text-muted">
            <span>{formatShort(entry.date)} · {formatKg(entry.kg)}{entry.seed ? ' · пример' : ''}</span>
            <button type="button" className="text-bad" onClick={() => deleteWeight(entry.id)}>убрать</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
