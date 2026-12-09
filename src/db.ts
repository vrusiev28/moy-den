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

const META_KEY = 'meta'
const BACKUP_KEY = 'moy-den-backup'

/** Метка сохранения: растёт при каждой записи, чтобы отличать более свежую копию. */
type Meta = { rev: number; savedAt: number }
type Snapshot = { state: AppState; meta: Meta | null }

const isMeta = (value: unknown): value is Meta =>
  !!value && typeof value === 'object' && typeof (value as Meta).rev === 'number'

/** Копия в localStorage пишется синхронно, поэтому переживает внезапное закрытие страницы. */
type Backup = { state: unknown; meta: Meta }

function readBackup(): Snapshot | null {
  try {
    const raw = JSON.parse(localStorage.getItem(BACKUP_KEY) ?? 'null') as Backup | null
    if (raw && isMeta(raw.meta)) {
      const state = normalize(raw.state)
      if (state) return { state, meta: raw.meta }
    }
    // Старый запасной формат: сам объект состояния под ключом «moy-den».
    const legacy = normalize(JSON.parse(localStorage.getItem(DB) ?? 'null'))
    if (legacy) return { state: legacy, meta: null }
  } catch {
    /* localStorage недоступен */
  }
  return null
}

function writeBackup(state: AppState, meta: Meta): void {
  try {
    const backup: Backup = { state, meta }
    localStorage.setItem(BACKUP_KEY, JSON.stringify(backup))
  } catch {
    /* нет места или localStorage запрещён — остаётся IndexedDB */
  }
}

async function readIdb(): Promise<Snapshot | null> {
  const database = await idb()
  const tx = database.transaction(STORE, 'readonly')
  const [raw, meta] = await Promise.all([tx.store.get(KEY), tx.store.get(META_KEY)])
  await tx.done
  const state = normalize(raw)
  if (!state) return null
  return { state, meta: isMeta(meta) ? meta : null }
}

function newer(a: Meta | null, b: Meta | null): boolean {
  // true, если a новее b
  if (!a) return false
  if (!b) return true
  if (a.rev !== b.rev) return a.rev > b.rev
  return a.savedAt > b.savedAt
}

/** Прочитать последнюю сохранённую копию (из IndexedDB или запасной localStorage). null — ничего нет. */
export async function readStored(): Promise<Snapshot | null> {
  let fromIdb: Snapshot | null = null
  try {
    fromIdb = await readIdb()
  } catch {
    /* IndexedDB недоступна */
  }
  const fromBackup = readBackup()
  if (fromIdb && fromBackup) return newer(fromBackup.meta, fromIdb.meta) ? fromBackup : fromIdb
  return fromIdb ?? fromBackup
}

let lastRev = 0

export async function loadState(): Promise<AppState> {
  const stored = await readStored()
  if (stored) {
    lastRev = stored.meta?.rev ?? 0
    return stored.state
  }
  return buildSeed(todayIso())
}

export type SaveResult = { ok: boolean; rev: number }

/**
 * Сохранить состояние.
 * Синхронная часть (до первого await): проверить запасную копию и сразу записать новую в localStorage.
 * Поэтому данные сохраняются, даже если страница закроется сразу после изменения.
 * Затем запись уходит в IndexedDB.
 * Если в хранилище уже лежит более новая запись из другой вкладки, не перезаписываем её
 * и возвращаем эту более новую копию.
 */
export async function saveState(state: AppState): Promise<SaveResult & { newer?: Snapshot }> {
  const backup = readBackup()
  if (backup?.meta && backup.meta.rev > lastRev) {
    return { ok: true, rev: lastRev, newer: backup }
  }
  const meta: Meta = { rev: lastRev + 1, savedAt: Date.now() }
  writeBackup(state, meta)
  lastRev = meta.rev
  try {
    localStorage.setItem(THEME_KEY, state.theme)
  } catch {
    /* ignore */
  }
  let idbOk = false
  try {
    const database = await idb()
    const tx = database.transaction(STORE, 'readwrite')
    const storedMeta = await tx.store.get(META_KEY)
    if (isMeta(storedMeta) && storedMeta.rev > meta.rev) {
      // Другая вкладка успела записать более новую версию в IndexedDB.
      await tx.done
      const raw = await database.get(STORE, KEY)
      const newerState = normalize(raw)
      return { ok: true, rev: meta.rev, newer: newerState ? { state: newerState, meta: storedMeta } : undefined }
    }
    await Promise.all([tx.store.put(state, KEY), tx.store.put(meta, META_KEY)])
    await tx.done
    idbOk = true
  } catch {
    /* IndexedDB недоступна — копия в localStorage уже записана */
  }
  let backupOk = false
  try {
    backupOk = localStorage.getItem(BACKUP_KEY) !== null
  } catch {
    /* ignore */
  }
  return { ok: idbOk || backupOk, rev: meta.rev }
}

export function currentRev(): number {
  return lastRev
}

export function noteRev(rev: number): void {
  if (rev > lastRev) lastRev = rev
}

export const BACKUP_STORAGE_KEY = BACKUP_KEY

/** Попросить браузер не удалять данные сайта при нехватке места. */
export function requestPersistentStorage(): void {
  try {
    void navigator.storage?.persist?.().catch(() => undefined)
  } catch {
    /* ignore */
  }
}
