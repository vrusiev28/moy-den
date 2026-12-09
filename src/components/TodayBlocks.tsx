import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, ChevronDown, ChevronRight, Flame, Lock, Plus, Sparkles, Star, X } from 'lucide-react'
import { weekdayMon1 } from '../lib/dates.ts'
import { affirmStreak, textOf } from '../lib/affirmations.ts'
import { THEME_LABELS, BUILT_IN } from '../lib/affirmationsData.ts'
import { goalPercent } from '../lib/wallets.ts'
import { sphereBattery } from '../lib/spheres.ts'
import { isDoneOn, todayPlan } from '../lib/tasks.ts'
import { useApp } from '../store.tsx'
import type { Task } from '../types.ts'
import { goalKey, MAIN_SPHERES, sphereKey } from '../lib/sphereKey.ts'
import { CheckBox, LabeledBattery, Sheet, SPHERE_ICONS, SpherePicker } from './ui.tsx'

const LAST_SPHERE_KEY = 'moy-den-last-sphere'

function useLastSphere(): [string, (id: string) => void] {
  const { state } = useApp()
  const [sphereId, setSphereId] = useState(() => {
    let saved = ''
    try {
      saved = localStorage.getItem(LAST_SPHERE_KEY) ?? ''
    } catch {
      /* ignore */
    }
    return state.spheres.some((sphere) => sphere.id === saved) ? saved : (state.spheres[0]?.id ?? '')
  })
  return [
    sphereId,
    (id) => {
      setSphereId(id)
      try {
        localStorage.setItem(LAST_SPHERE_KEY, id)
      } catch {
        /* ignore */
      }
    },
  ]
}

/** Быстрое добавление: название, сфера одним касанием и кнопка. */
export function QuickAdd({
  placeholder,
  onAdd,
  label = 'Добавить',
}: {
  placeholder: string
  onAdd: (title: string, sphereId: string) => void
  label?: string
}) {
  const { state } = useApp()
  const [title, setTitle] = useState('')
  const [sphereId, setSphereId] = useLastSphere()
  const submit = () => {
    if (!title.trim()) return
    onAdd(title, sphereId)
    setTitle('')
  }
  return (
    <div className="mt-3 rounded-inner border border-dashed border-line p-2">
      <div className="flex gap-2">
        <input
          className="field flex-1 py-2"
          value={title}
          placeholder={placeholder}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') submit()
          }}
        />
        <button
          type="button"
          aria-label={label}
          disabled={!title.trim()}
          onClick={submit}
          className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent disabled:opacity-40"
        >
          <Plus size={18} />
        </button>
      </div>
      <div className="mt-2">
        <SpherePicker spheres={state.spheres} value={sphereId} onChange={setSphereId} compact />
      </div>
    </div>
  )
}

/** Основные задачи дня: до трёх, с отметками и переносом на завтра. */
export function MainTasks({ onOpen }: { onOpen: (task: Task) => void }) {
  const { state, today, toggleTask, unpinMain, carryMainToTomorrow, addMainTask, pinMain } = useApp()
  const [pick, setPick] = useState(false)
  const [adding, setAdding] = useState(false)
  const [hint, setHint] = useState('')
  const pins = state.mainPins.filter((pin) => pin.date === today)
  const tasks = pins.map((pin) => state.tasks.find((task) => task.id === pin.taskId)).filter((task): task is Task => Boolean(task))
  const candidates = todayPlan(state, today).filter((task) => !pins.some((pin) => pin.taskId === task.id) && !isDoneOn(state.completions, task, today))
  const full = tasks.length >= 3
  const doneCount = tasks.filter((task) => isDoneOn(state.completions, task, today)).length

  return (
    <section data-block="main-tasks" className="rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="t-h2">Главное</h2>
        <span className="t-cap text-ink2">{tasks.length === 0 ? 'до 3 задач · 80/20' : `${doneCount} из ${tasks.length} · 80/20`}</span>
      </div>
      {tasks.length === 0 ? <p className="t-small mt-2 text-ink2">Выберите до трёх дел, которые сделают день успешным.</p> : null}
      <div className="mt-2">
        {tasks.map((task) => {
          const done = isDoneOn(state.completions, task, today)
          const sphere = state.spheres.find((item) => item.id === task.sphereId)
          const goal = state.plan.quarterGoals.find((item) => item.id === task.goalId)
          return (
            <div
              key={task.id}
              data-sphere={sphereKey(task.sphereId)}
              data-done={done}
              className="task min-h-14 border-t border-line/70 py-2 first:border-t-0"
            >
              <div className="flex items-center gap-3">
                <CheckBox
                  sphere={sphereKey(task.sphereId)}
                  checked={done}
                  onClick={() => toggleTask(task.id, today)}
                  label={done ? `Вернуть: ${task.title}` : `Готово: ${task.title}`}
                />
                <button type="button" onClick={() => onOpen(task)} className="min-w-0 flex-1 text-left">
                  <span className="task-title t-card">{task.title}</span>
                  <span className="t-cap block text-s-ink">
                    {sphere?.name ?? ''}
                    {task.time ? ` · ${task.time}` : ''}
                  </span>
                  {goal ? <span className="t-cap block text-ink2">Цель: {goal.title}</span> : null}
                </button>
                <button type="button" aria-label={`Убрать из главных: ${task.title}`} className="-mr-2 grid size-11 place-items-center text-ink3" onClick={() => unpinMain(task.id, today)}>
                  <X size={16} />
                </button>
              </div>
              {!done ? (
                <button type="button" className="t-cap ml-[52px] flex min-h-11 items-center gap-1 font-bold text-accent" onClick={() => carryMainToTomorrow(task.id, today)}>
                  Перенести на завтра <ArrowRight size={12} />
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
      {!full ? (
        <>
          <button
            type="button"
            onClick={() => setAdding((value) => !value)}
            aria-expanded={adding}
            className="t-small mt-2 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-inner border border-dashed border-line font-semibold text-ink3"
          >
            <Plus size={16} /> Добавить главное
          </button>
          {adding ? (
            <>
              <QuickAdd placeholder="Новая главная задача" label="Добавить главную задачу" onAdd={(title, sphereId) => addMainTask(title, sphereId, today)} />
              {candidates.length > 0 ? (
                <button type="button" className="t-small mt-3 min-h-11 font-bold text-accent" onClick={() => setPick(true)}>
                  Выбрать из задач на сегодня ({candidates.length})
                </button>
              ) : null}
            </>
          ) : null}
        </>
      ) : (
        <p className="t-cap mt-2 text-ink2">Три — это максимум. Выполните одну, чтобы освободить место.</p>
      )}
      {hint ? <p className="t-cap mt-2 text-bad">{hint}</p> : null}
      <Sheet open={pick} title="Какая задача главная?" onClose={() => setPick(false)}>
        <div className="space-y-2">
          {candidates.map((task) => (
            <button
              key={task.id}
              type="button"
              className="flex min-h-12 w-full items-center justify-between gap-3 rounded-inner bg-surface2 px-4 py-3 text-left"
              onClick={() => {
                const ok = pinMain(task.id, today)
                setHint(ok ? '' : 'Уже выбрано три главные задачи.')
                setPick(false)
              }}
            >
              <span className="t-card">{task.title}</span>
              <Star size={18} className="shrink-0 text-accent" />
            </button>
          ))}
        </div>
      </Sheet>
    </section>
  )
}

/** Аффирмации: 3 новые каждый день, слайдер со свайпом, отметка «Записал и прочитал», своя фраза. */
export function AffirmationsCard() {
  const { state, today, hour, toggleAffirmDone, addAffirmation, deleteAffirmation } = useApp()
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState('')
  const [manage, setManage] = useState(false)
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const day = state.affirm.history.find((item) => item.date === today)
  const items = (day?.ids ?? [])
    .map((id) => ({ id, text: textOf(state.affirm, id) }))
    .filter((item): item is { id: string; text: string } => item.text !== null)
  const done = state.affirm.done.includes(today)
  const streak = affirmStreak(state.affirm.done, today)
  const late = hour >= 12
  const collapsed = !open && (done || late)
  const theme = (id: string) => {
    const built = BUILT_IN.find((item) => item.id === id)
    return built ? THEME_LABELS[built.theme] : 'Моя'
  }
  const onScroll = () => {
    const el = ref.current
    if (el && el.clientWidth) setIndex(Math.round(el.scrollLeft / el.clientWidth))
  }

  if (collapsed) {
    return (
      <button
        type="button"
        data-block="affirmations"
        onClick={() => setOpen(true)}
        className={`flex min-h-12 w-full items-center gap-2 rounded-inner px-4 py-3 text-left ${done ? 'bg-accent-soft' : 'bg-surface shadow-card'}`}
      >
        {done ? <Check size={18} className="shrink-0 text-accent" strokeWidth={3} /> : <Sparkles size={18} className="shrink-0 text-accent" />}
        <span className="t-small flex-1 text-ink2">{done ? 'Утренние аффирмации прочитаны' : 'Аффирмации дня: ещё не прочитаны'}</span>
        {streak > 0 ? (
          <span className="t-cap flex items-center gap-1 text-ink">
            <Flame size={14} className="fill-accent text-accent" /> {streak}
          </span>
        ) : null}
        <ChevronDown size={16} className="text-ink3" />
      </button>
    )
  }

  return (
    <section data-block="affirmations" className="overflow-hidden rounded-card shadow-card" style={{ background: 'var(--aff-grad)' }}>
      <div className="flex items-center justify-between px-5 pt-5">
        <span className="t-eyebrow flex items-center gap-1.5 text-accent">
          <Sparkles className="size-3.5" strokeWidth={2.5} /> Утро · {Math.min(index + 1, Math.max(items.length, 1))} из {items.length}
        </span>
        <span className="flex items-center gap-1.5">
          {streak > 0 ? (
            <span className="t-cap mr-1 flex items-center gap-1 text-ink">
              <Flame size={14} className="fill-accent text-accent" /> {streak}
            </span>
          ) : null}
          {items.map((item, k) => (
            <i key={item.id} className={`ease-ios h-1.5 rounded-full bg-accent transition-all duration-300 ${k === index ? 'w-4' : 'w-1.5 opacity-30'}`} />
          ))}
        </span>
      </div>
      <div ref={ref} onScroll={onScroll} className="no-scrollbar mt-2 flex snap-x snap-mandatory overflow-x-auto">
        {items.map((item) => (
          <p key={item.id} className="w-full shrink-0 snap-center px-5 pb-3 text-[18px] leading-[26px] font-semibold tracking-[-.01em] text-ink">
            {item.text}
            <span className="t-cap mt-1 block text-ink2">{theme(item.id)}</span>
          </p>
        ))}
      </div>
      <p className="t-cap px-5 pb-3 text-ink2">Запишите их на бумаге и прочитайте вслух.</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 pb-5">
        <button
          type="button"
          onClick={() => {
            toggleAffirmDone(today)
            if (!done) setOpen(false)
          }}
          aria-pressed={done}
          className={`t-cap flex h-11 items-center gap-1 rounded-full px-4 font-bold transition-transform active:scale-95 ${done ? 'bg-accent text-on-accent' : 'bg-accent text-on-accent'}`}
        >
          <Check className="size-4" strokeWidth={3} /> {done ? 'Записал и прочитал' : 'Записал и прочитал?'}
        </button>
        <button type="button" className="t-cap min-h-11 font-bold text-accent" onClick={() => setAdding((value) => !value)}>
          Добавить свою
        </button>
        {state.affirm.custom.length > 0 ? (
          <button type="button" className="t-cap min-h-11 font-bold text-accent" onClick={() => setManage((value) => !value)}>
            Мои ({state.affirm.custom.length})
          </button>
        ) : null}
      </div>
      {adding ? (
        <div className="flex gap-2 px-5 pb-5">
          <input className="field flex-1 py-2" value={draft} placeholder="Например, я спокойно веду переговоры" onChange={(event) => setDraft(event.target.value)} />
          <button
            type="button"
            className="t-small min-h-11 rounded-2xl bg-ink px-3 font-bold text-bg disabled:opacity-40"
            disabled={!draft.trim()}
            onClick={() => {
              addAffirmation(draft)
              setDraft('')
              setAdding(false)
            }}
          >
            Сохранить
          </button>
        </div>
      ) : null}
      {manage ? (
        <ul className="space-y-1 px-5 pb-5 text-sm">
          {state.affirm.custom.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 text-ink2">
              <span>{item.text}</span>
              <button type="button" className="min-h-11 text-bad" aria-label={`Удалить: ${item.text}`} onClick={() => deleteAffirmation(item.id)}>
                убрать
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

/** Цели (батарейки) и свёрнутое колесо жизни: только проценты, суммы не показываются. */
export function Batteries() {
  const { state, today } = useApp()
  const navigate = useNavigate()
  const [wide, setWide] = useState(() => weekdayMon1(today) === 7)
  const spheres = MAIN_SPHERES.map((main) => {
    const sphere = state.spheres.find((item) => item.id === main.id)
    return sphere ? { ...main, pct: sphereBattery(state, sphere, today).pct } : null
  }).filter((item): item is NonNullable<typeof item> => item !== null)

  return (
    <section data-block="batteries" className="rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-baseline justify-between">
        <h2 className="t-h2">Цели</h2>
        <Link to="/finance" className="t-small flex min-h-11 items-center gap-1 font-semibold text-ink2">
          Все <Lock size={12} /> <ChevronRight size={14} />
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3.5">
        {state.goals.map((goal, i) => (
          <div key={goal.id} data-goal={goal.id}>
            <LabeledBattery sphere={goalKey(goal.id, i)} label={goal.name} value={goalPercent(goal, state)} delay={i * 60} onClick={() => navigate('/finance')} />
          </div>
        ))}
      </div>
      <div className="mt-4 border-t border-line/70 pt-3" data-block="sphere-batteries">
        <button type="button" onClick={() => setWide((value) => !value)} aria-expanded={wide} className="flex min-h-11 w-full items-center justify-between text-left">
          <span className="t-card">Колесо жизни</span>
          <span className="t-small flex items-center gap-1 text-ink2">
            {wide ? 'Свернуть' : 'Развернуть'}
            <ChevronDown size={16} className={`ease-ios transition-transform duration-300 ${wide ? 'rotate-180' : ''}`} />
          </span>
        </button>
        {wide ? (
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3.5">
            {spheres.map((item, i) => {
              return (
                <div key={item.id} data-sphere-id={item.id}>
                  <LabeledBattery
                    sphere={item.key}
                    label={item.label}
                    value={item.pct}
                    delay={i * 40}
                    warnBelow={30}
                    onClick={() => navigate(`/wheel?sphere=${item.id}`)}
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-6 gap-2.5">
            {spheres.map((item) => {
              const Icon = SPHERE_ICONS[item.key]
              return (
                <button
                  key={item.id}
                  type="button"
                  data-sphere={item.key}
                  data-sphere-id={item.id}
                  aria-label={`${item.label} ${item.pct}%`}
                  onClick={() => navigate(`/wheel?sphere=${item.id}`)}
                  className="flex min-h-11 flex-col items-center gap-1.5"
                >
                  <Icon className="size-[18px] text-s-ink" strokeWidth={2} />
                  <div className="h-2 w-full overflow-hidden rounded-full bg-s-tint ring-1 ring-s/20 ring-inset">
                    <div className="ease-out-expo h-full rounded-full bg-s transition-[width] duration-700" style={{ width: `${item.pct}%` }} />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
