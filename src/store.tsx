import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { stampSnapshot } from './lib/capital.ts'
import { BACKUP_STORAGE_KEY, loadState, reconcileExternal, normalize, requestPersistentStorage, saveState } from './db.ts'
import { applyTheme } from './lib/theme.ts'
import { hashPin, isPinShape, randomSalt } from './lib/pin.ts'
import { moscowHour, todayIso, weekdayMon1 } from './lib/dates.ts'
import { applyToggle, clampRating, moveTask } from './lib/tasks.ts'
import { mergeHealthDays, mergeHealthWorkouts, syncHealthWeights } from './lib/health/merge.ts'
import { hasSeedData, stripSeed } from './seed.ts'
import type { AppState, CapitalItem, Column, Fund, HealthDay, HealthWorkout, MoneyTx, Sphere, Task, ThemeChoice, WeightEntry, WorkoutPlan, WorkoutSession } from './types.ts'

type StoreValue = {
  ready: boolean
  state: AppState
  today: string
  hour: number
  financeUnlocked: boolean
  amountsVisible: boolean
  hasSeed: boolean
  /** Когда данные последний раз успешно записаны на устройство (мс), null — ещё не записывались. */
  savedAt: number | null
  saveFailed: boolean
  unlockFinance: (pin: string) => Promise<boolean>
  setupPin: (pin: string) => Promise<void>
  lockFinance: () => void
  toggleAmounts: () => void
  resetFinance: () => void
  setTheme: (theme: ThemeChoice) => void
  setName: (name: string) => void
  setStartWeight: (kg: number) => void
  setNote: (date: string, text: string) => void
  saveTask: (task: Task) => void
  deleteTask: (id: string) => void
  toggleTask: (id: string, date: string) => void
  moveTaskTo: (id: string, column: Column) => 'ok' | 'recurring-done' | 'recurring-skip' | 'recurring-undone'
  setRating: (id: string, rating: number) => void
  saveSphere: (sphere: Sphere) => void
  deleteSphere: (id: string, moveTo: string) => void
  reorderSphere: (id: string, direction: -1 | 1) => void
  savePlan: (plan: WorkoutPlan) => void
  deletePlan: (id: string) => void
  saveSession: (session: WorkoutSession) => void
  deleteSession: (id: string) => void
  addWeight: (entry: WeightEntry) => void
  deleteWeight: (id: string) => void
  saveFund: (fund: Fund) => void
  deleteFund: (id: string) => void
  saveTx: (tx: MoneyTx) => void
  deleteTx: (id: string) => void
  setSplit: (split: AppState['split']) => void
  saveCapital: (item: CapitalItem) => void
  deleteCapital: (id: string) => void
  importHealth: (days: HealthDay[], workouts: HealthWorkout[]) => void
  removeExamples: () => void
  replaceState: (state: AppState) => void
}

const StoreContext = createContext<StoreValue | null>(null)

function patch(state: AppState, recipe: (current: AppState) => AppState): AppState {
  return recipe(state)
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null)
  const [today, setToday] = useState(() => todayIso())
  const [hour, setHour] = useState(() => moscowHour())
  const [financeUnlocked, setFinanceUnlocked] = useState(false)
  const [amountsVisible, setAmountsVisible] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)


  useEffect(() => {
    let alive = true
    requestPersistentStorage()
    void loadState().then((loaded) => {
      if (!alive) return
      setState(loaded)
      applyTheme(loaded.theme)
    })
    return () => {
      alive = false
    }
  }, [])

  // Запись без задержки: синхронная копия в localStorage делается до первого await внутри saveState.
  useLayoutEffect(() => {
    if (!state) return
    void saveState(state).then((result) => {
      if (result.adopt) {
        // В хранилище оказалась запись другой вкладки — берём её (или объединение с нашей).
        const incoming = result.adopt
        setState((current) => (current === state && current !== incoming ? incoming : current))
        return
      }
      if (result.ok) {
        setSavedAt(Date.now())
        setSaveFailed(false)
      } else {
        setSaveFailed(true)
      }
    })
  }, [state])

  const stateNow = useRef<AppState | null>(null)
  useLayoutEffect(() => {
    stateNow.current = state
  }, [state])

  // Другая вкладка или окно приложения сохранили данные — обновляем текущее окно.
  useEffect(() => {
    const pull = () => {
      const local = stateNow.current
      if (!local) return
      void reconcileExternal(local).then((next) => {
        if (!next) return
        setState((current) => (current === local && current !== next ? next : current))
        applyTheme(next.theme)
      })
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === BACKUP_STORAGE_KEY) pull()
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') pull()
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', pull)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', pull)
    }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setToday(todayIso())
      setHour(moscowHour())
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!state || state.theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [state])

  const update = useCallback((recipe: (current: AppState) => AppState) => {
    setState((current) => (current ? stampSnapshot(patch(current, recipe), todayIso()) : current))
  }, [])

  const value = useMemo<StoreValue | null>(() => {
    if (!state) return null
    return {
      ready: true,
      state,
      today,
      hour,
      financeUnlocked,
      amountsVisible,
      hasSeed: hasSeedData(state),
      savedAt,
      saveFailed,
      unlockFinance: async (pin: string) => {
        if (!state.pin || !isPinShape(pin)) return false
        const hash = await hashPin(pin, state.pin.salt)
        const ok = hash === state.pin.hash
        if (ok) {
          setFinanceUnlocked(true)
          setAmountsVisible(false)
        }
        return ok
      },
      setupPin: async (pin: string) => {
        if (!isPinShape(pin)) return
        const salt = randomSalt()
        const hash = await hashPin(pin, salt)
        update((current) => ({ ...current, pin: { hash, salt } }))
        setFinanceUnlocked(true)
        setAmountsVisible(false)
      },
      lockFinance: () => {
        setFinanceUnlocked(false)
        setAmountsVisible(false)
      },
      toggleAmounts: () => setAmountsVisible((visible) => !visible),
      resetFinance: () => {
        update((current) => ({ ...current, pin: null, txs: [], split: [] }))
        setFinanceUnlocked(false)
        setAmountsVisible(false)
      },
      setTheme: (theme) => {
        applyTheme(theme)
        update((current) => ({ ...current, theme }))
      },
      setName: (name) => update((current) => ({ ...current, profile: { ...current.profile, name: name.trim() || 'Вадим' } })),
      setStartWeight: (kg) =>
        update((current) => ({ ...current, profile: { ...current.profile, startWeight: Math.round(kg * 10) / 10 } })),
      setNote: (date, text) =>
        update((current) => {
          const notes = current.notes.filter((note) => note.date !== date)
          if (!text.trim()) return { ...current, notes }
          return { ...current, notes: [...notes, { date, text: text.trim() }] }
        }),
      saveTask: (task) =>
        update((current) => {
          const next = { ...task, seed: undefined }
          const exists = current.tasks.some((item) => item.id === task.id)
          return {
            ...current,
            tasks: exists ? current.tasks.map((item) => (item.id === task.id ? next : item)) : [...current.tasks, next],
          }
        }),
      deleteTask: (id) =>
        update((current) => ({
          ...current,
          tasks: current.tasks.filter((item) => item.id !== id),
          completions: current.completions.filter((item) => item.taskId !== id),
        })),
      toggleTask: (id, date) => update((current) => applyToggle(current, id, date)),
      moveTaskTo: (id, column) => {
        const task = state.tasks.find((item) => item.id === id)
        if (!task) return 'ok'
        if (task.recurring) {
          const due = task.recurring.type === 'daily' || task.recurring.weekdays.includes(weekdayMon1(today))
          const done = state.completions.some((item) => item.taskId === id && item.date === today)
          if (column === 'done') {
            if (!due || (task.date && task.date > today)) return 'recurring-skip'
            if (!done) update((current) => applyToggle(current, id, today))
            return 'recurring-done'
          }
          if (done) {
            update((current) => applyToggle(current, id, today))
            return 'recurring-undone'
          }
          return 'recurring-skip'
        }
        update((current) => ({
          ...current,
          tasks: current.tasks.map((item) => (item.id === id ? moveTask(item, column, today) : item)),
        }))
        return 'ok'
      },
      setRating: (id, rating) =>
        update((current) => ({
          ...current,
          spheres: current.spheres.map((sphere) => (sphere.id === id ? { ...sphere, rating: clampRating(rating) } : sphere)),
        })),
      saveSphere: (sphere) =>
        update((current) => {
          const exists = current.spheres.some((item) => item.id === sphere.id)
          return {
            ...current,
            spheres: exists
              ? current.spheres.map((item) => (item.id === sphere.id ? sphere : item))
              : [...current.spheres, sphere],
          }
        }),
      deleteSphere: (id, moveTo) =>
        update((current) => {
          if (current.spheres.length <= 1 || id === moveTo) return current
          return {
            ...current,
            spheres: current.spheres.filter((sphere) => sphere.id !== id),
            tasks: current.tasks.map((item) => (item.sphereId === id ? { ...item, sphereId: moveTo } : item)),
          }
        }),
      reorderSphere: (id, direction) =>
        update((current) => {
          const index = current.spheres.findIndex((sphere) => sphere.id === id)
          const next = index + direction
          if (index < 0 || next < 0 || next >= current.spheres.length) return current
          const spheres = [...current.spheres]
          const [item] = spheres.splice(index, 1)
          spheres.splice(next, 0, item)
          return { ...current, spheres }
        }),
      savePlan: (plan) =>
        update((current) => {
          const exists = current.plans.some((item) => item.id === plan.id)
          return { ...current, plans: exists ? current.plans.map((item) => (item.id === plan.id ? plan : item)) : [...current.plans, plan] }
        }),
      deletePlan: (id) => update((current) => ({ ...current, plans: current.plans.filter((plan) => plan.id !== id) })),
      saveSession: (session) =>
        update((current) => {
          const next = { ...session, seed: undefined }
          const exists = current.sessions.some((item) => item.id === session.id)
          return {
            ...current,
            sessions: exists ? current.sessions.map((item) => (item.id === session.id ? next : item)) : [...current.sessions, next],
          }
        }),
      deleteSession: (id) => update((current) => ({ ...current, sessions: current.sessions.filter((item) => item.id !== id) })),
      addWeight: (entry) =>
        update((current) => {
          const weights = current.weights.filter((item) => item.date !== entry.date && item.id !== entry.id)
          return { ...current, weights: [...weights, { ...entry, source: entry.source ?? 'manual', seed: undefined }] }
        }),
      deleteWeight: (id) => update((current) => ({ ...current, weights: current.weights.filter((item) => item.id !== id) })),
      saveFund: (fund) =>
        update((current) => {
          const exists = current.funds.some((item) => item.id === fund.id)
          return { ...current, funds: exists ? current.funds.map((item) => (item.id === fund.id ? fund : item)) : [...current.funds, fund] }
        }),
      deleteFund: (id) =>
        update((current) => ({
          ...current,
          funds: current.funds.filter((fund) => fund.id !== id),
          split: current.split.filter((part) => part.fundId !== id),
        })),
      saveTx: (tx) =>
        update((current) => {
          const exists = current.txs.some((item) => item.id === tx.id)
          const next = { ...tx, seed: undefined }
          return { ...current, txs: exists ? current.txs.map((item) => (item.id === tx.id ? next : item)) : [...current.txs, next] }
        }),
      deleteTx: (id) => update((current) => ({ ...current, txs: current.txs.filter((tx) => tx.id !== id) })),
      setSplit: (split) => update((current) => ({ ...current, split })),
      saveCapital: (item) =>
        update((current) => {
          const next = { ...item, seed: undefined }
          const exists = current.capital.some((entry) => entry.id === item.id)
          return {
            ...current,
            capital: exists ? current.capital.map((entry) => (entry.id === item.id ? next : entry)) : [...current.capital, next],
          }
        }),
      deleteCapital: (id) => update((current) => ({ ...current, capital: current.capital.filter((item) => item.id !== id) })),
      importHealth: (days, workouts) =>
        update((current) => {
          const healthDays = mergeHealthDays(current.healthDays, days)
          const healthWorkouts = mergeHealthWorkouts(current.healthWorkouts, workouts)
          return {
            ...current,
            healthDays,
            healthWorkouts,
            weights: syncHealthWeights(current.weights, healthDays),
          }
        }),
      removeExamples: () => update((current) => stripSeed(current)),
      replaceState: (next) => {
        const normalized = normalize(next)
        if (!normalized) return
        setFinanceUnlocked(false)
        setAmountsVisible(false)
        applyTheme(normalized.theme)
        setState(normalized)
      },
    }
  }, [amountsVisible, financeUnlocked, hour, saveFailed, savedAt, state, today, update])

  if (!value) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper text-ink">
        <div className="text-center">
          <div className="font-display text-2xl">Мой день</div>
          <p className="mt-2 text-sm text-muted">Открываю дневник…</p>
        </div>
      </div>
    )
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useApp(): StoreValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('Store missing')
  return value
}
