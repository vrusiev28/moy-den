import { useState } from 'react'
import { GrowthTabs } from '../components/GrowthTabs.tsx'
import { useAutosave } from '../lib/useAutosave.ts'
import { useApp } from '../store.tsx'

/** Экран «Зачем»: личная причина цели и пять ценностей. Сохраняется сам. */
export function WhyPage() {
  const { state, mutate } = useApp()
  const [text, setText] = useState(state.why.text)
  const [values, setValues] = useState<string[]>(state.why.values)
  useAutosave({ text, values }, { text: state.why.text, values: state.why.values }, (next) => mutate((current) => ({ ...current, why: { ...current.why, ...next } })))

  return (
    <div data-screen="why">
      <h1 className="t-title mb-4">Рост</h1>
      <GrowthTabs />
      <h2 className="t-h2">Зачем мне $1 000 000</h2>
      <p className="t-small mt-1 text-ink2">Напишите своими словами. Эта карточка раз в день напомнит вам о главном.</p>
      <textarea
        className="field mt-3 min-h-40"
        aria-label="Зачем мне $1M"
        placeholder="Чтобы… Для кого… Что изменится в жизни…"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <h2 className="t-h2 mt-6">Мои 5 ценностей</h2>
      <p className="t-small mt-1 text-ink2">Например: семья, честность, здоровье, свобода, мастерство. Впишите свои.</p>
      <ol className="mt-3 space-y-2">
        {values.map((value, index) => (
          <li key={index} className="flex items-center gap-3">
            <span className="num t-num-xl w-7 text-center text-accent">{index + 1}</span>
            <input
              className="field"
              aria-label={`Ценность ${index + 1}`}
              placeholder="Ценность"
              value={value}
              onChange={(event) => setValues(values.map((item, i) => (i === index ? event.target.value : item)))}
            />
          </li>
        ))}
      </ol>
    </div>
  )
}
