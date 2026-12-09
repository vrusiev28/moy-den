import { openDB } from 'idb'
import { buildSeed } from './seed.ts'
import type { AppState, ThemeChoice } from './types.ts'
import { todayIso } from './lib/dates.ts'

const DB = 'moy-den'
const STORE = 'kv'
const KEY = 'state'
const THEME_KEY = 'moy-den-theme'

export function normalize(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  if (record.version !== 1 && record.version !== 2) return null
  const value = raw as Partial<AppState>
  if (!Array.isArray(value.spheres) || value.spheres.length === 0 || !Array.isArray(value.tasks)) {
    return null
  }
  const theme: ThemeChoice = value.theme === 'light' || value.theme === 'dark' || value.theme === 'system' ? value.theme : 'system'
  return {
    version: 2,
    profile: {
      name: value.profile?.name?.trim() || 'Вадим',
      startWeight: typeof value.profile?.startWeight === 'number' ? value.profile.startWeight : 85,
    },
    spheres: value.spheres,
    tasks: value.tasks,
    completions: value.completions ?? [],
    notes: value.notes ?? [],
    plans: value.plans ?? [],
    sessions: value.sessions ?? [],
    weights: value.weights ?? [],
    funds: value.funds ?? [],
    txs: value.txs ?? [],
    split: value.split ?? [],
    capital: value.capital ?? [],
    capitalSnapshots: value.capitalSnapshots ?? [],
    healthDays: value.healthDays ?? [],
    healthWorkouts: value.healthWorkouts ?? [],
    pin: value.pin?.hash && value.pin.salt ? value.pin : null,
    theme,
  }
}

async function idb() {
  return openDB(DB, 1, {
    upgrade(database) {
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE)
    },
  })
}

export async function loadState(): Promise<AppState> {
  try {
    const database = await idb()
    const stored = normalize(await database.get(STORE, KEY))
    if (stored) return stored
  } catch {
    try {
      const stored = normalize(JSON.parse(localStorage.getItem(DB) ?? 'null'))
      if (stored) return stored
    } catch {
      /* empty */
    }
  }
  return buildSeed(todayIso())
}

export async function saveState(state: AppState): Promise<void> {
  localStorage.setItem(THEME_KEY, state.theme)
  try {
    const database = await idb()
    await database.put(STORE, state, KEY)
  } catch {
    localStorage.setItem(DB, JSON.stringify(state))
  }
}
