import { openDB } from 'idb'
import { buildSeed } from './seed.ts'
import type { AppState, ThemeChoice } from './types.ts'
import { todayIso } from './lib/dates.ts'
import { emptyAffirm } from './lib/affirmations.ts'
import { defaultGoals, defaultWallets, emptyRates } from './lib/wallets.ts'
import { applyStartRatings, baselineReview, defaultHabits, defaultPlan, defaultWhy } from './lib/growth.ts'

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
    ...migrateNew(value),
  }
}

/**
 * Поля, которых нет в старых сохранениях, заполняются значениями по умолчанию.
 * Старые данные при этом не меняются: ничего не удаляется.
 */
function migrateNew(value: Partial<AppState>): Pick<AppState, 'wallets' | 'goals' | 'rates' | 'affirm' | 'mainPins' | 'settings' | 'habits' | 'reflections' | 'plan' | 'blog' | 'reviews' | 'why' | 'timeLog' | 'familyEvenings' | 'spheres'> {
  const funds = value.funds ?? []
  const baseRates = emptyRates()
  const rates = value.rates && typeof value.rates === 'object' ? { ...baseRates, ...value.rates } : baseRates
  const wallets = Array.isArray(value.wallets) ? value.wallets : defaultWallets()
  // Если в сохранении были кошельки, но не все базовые (на всякий случай), недостающие добавляются.
  const have = new Set(wallets.map((wallet) => wallet.id))
  const missingBase = Array.isArray(value.wallets) ? [] : defaultWallets().filter((wallet) => !have.has(wallet.id))
  const affirm = value.affirm && typeof value.affirm === 'object' ? value.affirm : emptyAffirm()
  const firstGrowth = !Array.isArray(value.reviews)
  const plan = value.plan && typeof value.plan === 'object' ? { ...defaultPlan(), ...value.plan } : defaultPlan()
  const why = value.why && typeof value.why === 'object' ? { ...defaultWhy(), ...value.why } : defaultWhy()
  return {
    spheres: firstGrowth ? applyStartRatings(value.spheres ?? []) : (value.spheres ?? []),
    habits: Array.isArray(value.habits) ? value.habits : defaultHabits(),
    reflections: Array.isArray(value.reflections) ? value.reflections : [],
    plan: { ...plan, quarterGoals: plan.quarterGoals ?? [], weeks: plan.weeks ?? [] },
    blog: value.blog && typeof value.blog === 'object' ? { ideas: value.blog.ideas ?? [], improve: value.blog.improve ?? '' } : { ideas: [], improve: '' },
    reviews: Array.isArray(value.reviews) ? value.reviews : [baselineReview()],
    why: { ...why, values: [...(why.values ?? []), '', '', '', '', ''].slice(0, 5) },
    timeLog: Array.isArray(value.timeLog) ? value.timeLog : [],
    familyEvenings: Array.isArray(value.familyEvenings) ? value.familyEvenings : [],
    wallets: [...wallets, ...missingBase],
    goals: Array.isArray(value.goals) ? value.goals : defaultGoals(funds),
    rates: { ...rates, coins: rates.coins ?? {}, manualCoins: rates.manualCoins ?? {} },
    affirm: {
      custom: Array.isArray(affirm.custom) ? affirm.custom : [],
      history: Array.isArray(affirm.history) ? affirm.history : [],
      done: Array.isArray(affirm.done) ? affirm.done : [],
    },
    mainPins: Array.isArray(value.mainPins) ? value.mainPins : [],
    settings: { showSport: value.settings?.showSport === true },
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

/** Версия формата метки. Метки старой сборки 7c00140 (без v) могли «убежать» вперёд из-за пинг-понга вкладок. */
const META_VERSION = 2

const sameContent = (a: AppState, b: AppState) => JSON.stringify(a) === JSON.stringify(b)

/** Метка сохранения: растёт при каждой записи, чтобы отличать более свежую копию. */
type Meta = { v: number; rev: number; savedAt: number }
type Snapshot = { state: AppState; meta: Meta | null }

const isMeta = (value: unknown): value is Meta =>
  !!value &&
  typeof value === 'object' &&
  typeof (value as Meta).rev === 'number' &&
  (value as { v?: number }).v === META_VERSION

/** Копия в localStorage пишется синхронно, поэтому переживает внезапное закрытие страницы. */
type Backup = { state: unknown; meta: Meta }

function readBackup(): Snapshot | null {
  try {
    const raw = JSON.parse(localStorage.getItem(BACKUP_KEY) ?? 'null') as Backup | null
    if (raw && typeof raw === 'object' && 'state' in raw) {
      const state = normalize(raw.state)
      // Метка старого формата не учитывается при сравнении свежести, но сами данные читаются.
      if (state) return { state, meta: isMeta(raw.meta) ? raw.meta : null }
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
    lastSynced = stored.state
    return stored.state
  }
  return buildSeed(todayIso())
}

export type SaveResult = { ok: boolean; rev: number }

/**
 * Сохранить состояние.
 * Синхронная часть (до первого await): сразу записать копию в localStorage.
 * Поэтому данные сохраняются, даже если страница закроется сразу после изменения.
 * Затем запись уходит в IndexedDB.
 *
 * Если в хранилище лежит запись другой вкладки:
 *  - содержимое совпадает — ничего не пишем (нет «пинг-понга» между вкладками);
 *  - эта вкладка ничего не меняла с момента последней синхронизации — берём чужую запись;
 *  - эта вкладка что-то меняла — объединяем обе версии по id записей.
 */
export async function saveState(state: AppState): Promise<SaveResult & { adopt?: AppState }> {
  const backup = readBackup()
  if (backup?.meta && backup.meta.rev > lastRev) {
    if (sameContent(backup.state, state)) {
      lastRev = backup.meta.rev
      lastSynced = state
      return { ok: true, rev: lastRev }
    }
    if (lastSynced && sameContent(lastSynced, state)) {
      lastRev = backup.meta.rev
      lastSynced = backup.state
      return { ok: true, rev: lastRev, adopt: backup.state }
    }
    const merged = mergeStates(backup.state, state)
    return writeAll(merged, backup.meta.rev, !sameContent(merged, state))
  }
  if (backup && sameContent(backup.state, state) && backup.meta) {
    lastSynced = state
    return { ok: true, rev: lastRev }
  }
  return writeAll(state, Math.max(lastRev, backup?.meta?.rev ?? 0), false)
}

function writeAll(state: AppState, baseRev: number, adopt: boolean): Promise<SaveResult & { adopt?: AppState }> {
  const meta: Meta = { v: META_VERSION, rev: baseRev + 1, savedAt: Date.now() }
  writeBackup(state, meta)
  lastRev = meta.rev
  lastSynced = state
  try {
    localStorage.setItem(THEME_KEY, state.theme)
  } catch {
    /* ignore */
  }
  return writeIdb(state, meta).then((idbOk) => {
    let backupOk = false
    try {
      backupOk = localStorage.getItem(BACKUP_KEY) !== null
    } catch {
      /* ignore */
    }
    return { ok: idbOk || backupOk, rev: meta.rev, adopt: adopt ? state : undefined }
  })
}

async function writeIdb(state: AppState, meta: Meta): Promise<boolean> {
  try {
    const database = await idb()
    const tx = database.transaction(STORE, 'readwrite')
    await Promise.all([tx.store.put(state, KEY), tx.store.put(meta, META_KEY)])
    await tx.done
    return true
  } catch {
    /* IndexedDB недоступна — копия в localStorage уже записана */
    return false
  }
}

/** Последнее состояние, общее для этой вкладки и хранилища. */
let lastSynced: AppState | null = null

/**
 * Другая вкладка записала данные. Решить, что показать в этой вкладке.
 * Возвращает новое состояние для этой вкладки или null, если менять нечего.
 */
export async function reconcileExternal(local: AppState): Promise<AppState | null> {
  const stored = await readStored()
  if (!stored?.meta || stored.meta.rev <= lastRev) return null
  lastRev = stored.meta.rev
  if (sameContent(stored.state, local)) {
    lastSynced = local
    return null
  }
  if (!lastSynced || sameContent(lastSynced, local)) {
    lastSynced = stored.state
    return stored.state
  }
  const merged = mergeStates(stored.state, local)
  const meta: Meta = { v: META_VERSION, rev: stored.meta.rev + 1, savedAt: Date.now() }
  writeBackup(merged, meta)
  lastRev = meta.rev
  lastSynced = merged
  void writeIdb(merged, meta)
  return sameContent(merged, local) ? null : merged
}


/**
 * Объединить две версии состояния (эта вкладка и другая вкладка).
 * Записи сопоставляются по id (или по дате). Если запись есть только в одной версии, она сохраняется.
 * Если запись изменена в обеих, берётся версия этой вкладки (пользователь только что её менял).
 * Удаления между вкладками не отслеживаются: удалённая в одной вкладке запись может вернуться из другой.
 */
function mergeList<T>(remote: T[], local: T[], key: (item: T) => string): T[] {
  const localKeys = new Set(local.map(key))
  const onlyRemote = remote.filter((item) => !localKeys.has(key(item)))
  return [...local, ...onlyRemote]
}

const byId = (item: { id: string }) => item.id

export function mergeStates(remote: AppState, local: AppState): AppState {
  return {
    ...local,
    spheres: mergeList(remote.spheres, local.spheres, byId),
    tasks: mergeList(remote.tasks, local.tasks, byId),
    completions: mergeList(remote.completions, local.completions, (item) => `${item.taskId}|${item.date}`),
    notes: mergeList(remote.notes, local.notes, (item) => item.date),
    plans: mergeList(remote.plans, local.plans, byId),
    sessions: mergeList(remote.sessions, local.sessions, byId),
    weights: mergeList(remote.weights, local.weights, (item) => item.id || item.date),
    funds: mergeList(remote.funds, local.funds, byId),
    txs: mergeList(remote.txs, local.txs, byId),
    split: mergeList(remote.split, local.split, (item) => item.fundId),
    capital: mergeList(remote.capital, local.capital, byId),
    capitalSnapshots: mergeList(remote.capitalSnapshots, local.capitalSnapshots, (item) => item.date),
    healthDays: mergeList(remote.healthDays, local.healthDays, (item) => item.date),
    healthWorkouts: mergeList(remote.healthWorkouts, local.healthWorkouts, byId),
    pin: local.pin ?? remote.pin,
    habits: mergeHabits(remote.habits, local.habits),
    reflections: mergeList(remote.reflections, local.reflections, (item) => item.date),
    reviews: mergeList(remote.reviews, local.reviews, (item) => item.weekStart),
    timeLog: mergeList(remote.timeLog, local.timeLog, byId),
    familyEvenings: [...new Set([...local.familyEvenings, ...remote.familyEvenings])].sort(),
    blog: { ideas: mergeList(remote.blog.ideas, local.blog.ideas, byId), improve: local.blog.improve || remote.blog.improve },
    plan: { ...local.plan, quarterGoals: mergeList(remote.plan.quarterGoals, local.plan.quarterGoals, byId), weeks: mergeList(remote.plan.weeks, local.plan.weeks, (item) => item.weekStart) },
    why: { text: local.why.text || remote.why.text, values: local.why.values.map((value, i) => value || remote.why.values[i] || ''), seenOn: local.why.seenOn > remote.why.seenOn ? local.why.seenOn : remote.why.seenOn },
    wallets: mergeList(remote.wallets, local.wallets, byId),
    goals: mergeList(remote.goals, local.goals, byId),
    mainPins: mergeList(remote.mainPins, local.mainPins, (item) => `${item.date}|${item.taskId}`),
    affirm: {
      custom: mergeList(remote.affirm.custom, local.affirm.custom, byId),
      history: mergeList(remote.affirm.history, local.affirm.history, (item) => item.date),
      done: [...new Set([...local.affirm.done, ...remote.affirm.done])],
    },
  }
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

/** Отметки привычки из двух вкладок объединяются (даты складываются), остальное берётся из локальной копии. */
function mergeHabits(remote: AppState['habits'], local: AppState['habits']): AppState['habits'] {
  const merged = mergeList(remote, local, byId)
  return merged.map((habit) => {
    const other = remote.find((item) => item.id === habit.id)
    return other ? { ...habit, days: [...new Set([...habit.days, ...other.days])].sort() } : habit
  })
}
