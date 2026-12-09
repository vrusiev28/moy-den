export type Column = 'inbox' | 'week' | 'today' | 'done'

export type Priority = 'low' | 'medium' | 'high'

export type Recurrence =
  | { type: 'daily' }
  | { type: 'weekly'; weekdays: number[] }

export type Sphere = {
  id: string
  name: string
  color: string
  icon: string
  rating: number
}

export type Task = {
  id: string
  title: string
  notes: string
  date?: string
  time?: string
  sphereId: string
  family: boolean
  priority: Priority
  recurring?: Recurrence
  /** Необязательная метка ритма: короткая (на рабочий день) или на вечер/выходные. */
  tag?: 'short' | 'long'
  /** Связь с целью квартала. */
  goalId?: string
  done: boolean
  doneOn?: string
  seed?: boolean
  createdAt: string
}

export type Completion = {
  taskId: string
  date: string
}

export type DayNote = {
  date: string
  text: string
  seed?: boolean
}

export type PlannedExercise = {
  id: string
  name: string
  sets: number
  reps: number
  weight: number
}

export type WorkoutPlan = {
  id: string
  weekday: number
  time: string
  place: string
  title: string
  exercises: PlannedExercise[]
}

export type SetLog = {
  reps: number
  weight: number
  done: boolean
}

export type SessionExercise = {
  id: string
  name: string
  planned?: { sets: number; reps: number; weight: number }
  sets: SetLog[]
}

export type WorkoutSession = {
  id: string
  date: string
  planId?: string
  title: string
  place: string
  exercises: SessionExercise[]
  finished: boolean
  seed?: boolean
}

export type WeightEntry = {
  id: string
  date: string
  kg: number
  source?: 'manual' | 'health'
  seed?: boolean
}

export type CapitalSide = 'asset' | 'liability'

export type CapitalCategory =
  | 'property'
  | 'car'
  | 'business'
  | 'receivable'
  | 'deposit'
  | 'brokerage'
  | 'other'
  | 'mortgage'
  | 'loan'
  | 'debt'

export type CapitalItem = {
  id: string
  side: CapitalSide
  category: CapitalCategory
  name: string
  amount: number
  note: string
  seed?: boolean
}

export type CapitalSnapshot = {
  date: string
  funds: number
  otherAssets: number
  liabilities: number
  seed?: boolean
}

export type HealthDay = {
  date: string
  sleepHours?: number
  inBedHours?: number
  deepHours?: number
  remHours?: number
  coreHours?: number
  awakeHours?: number
  bedTime?: string
  wakeTime?: string
  restingHr?: number
  hrAvg?: number
  hrMin?: number
  hrMax?: number
  hrv?: number
  steps?: number
  distanceKm?: number
  activeKcal?: number
  basalKcal?: number
  exerciseMin?: number
  standHours?: number
  flights?: number
  weightKg?: number
  bodyFatPct?: number
  bmi?: number
  vo2?: number
  respiratory?: number
  spo2?: number
  seed?: boolean
}

export type HealthWorkout = {
  id: string
  date: string
  start: string
  type: string
  durationMin: number
  kcal?: number
  avgHr?: number
  seed?: boolean
}

export type Fund = {
  id: string
  name: string
  color: string
  goal: number | null
}

export type Allocation = {
  fundId: string
  amount: number
}

export type Currency = 'RUB' | 'USD'

export type WalletKind = 'crypto' | 'forex' | 'cash' | 'bank' | 'stocks'

/** Кошелёк: место, где лежат деньги. balance — начальный остаток в единицах кошелька (рубли, доллары или монеты). */
export type Wallet = {
  id: string
  kind: WalletKind
  name: string
  /** Валюта счёта. Для крипты не используется. */
  currency: Currency
  /** Тикер монеты, только для kind = crypto. */
  coin?: string
  balance: number
  /** Базовые кошельки (наличные, счета, форекс, акции) создаются сами и не удаляются вместе с примерами. */
  base?: boolean
  seed?: boolean
}

export type GoalSource = {
  kind: 'fund' | 'wallet' | 'asset'
  id: string
  /** Сколько рублей этого источника идёт в цель. Пусто — весь остаток. */
  amount?: number | null
}

/** Цель-накопление. total = считать весь капитал (чистая стоимость). */
export type Goal = {
  id: string
  name: string
  target: number
  total?: boolean
  sources: GoalSource[]
}

export type Rates = {
  /** Рублей за 1 доллар по ЦБ. */
  usdRub: number | null
  usdRubAt: string | null
  /** Цены монет в долларах, ключ — тикер. */
  coins: Record<string, number>
  coinsAt: string | null
  /** Ручной курс доллара: если задан, используется вместо ЦБ. */
  manualUsdRub: number | null
  /** Ручные цены монет в долларах. */
  manualCoins: Record<string, number>
}

export type AffirmationDay = { date: string; ids: string[] }

export type CustomAffirmation = { id: string; text: string }

export type AffirmationState = {
  custom: CustomAffirmation[]
  history: AffirmationDay[]
  done: string[]
}

/** Закреплённая «главная задача дня». */
export type MainPin = { date: string; taskId: string }

export type Settings = { showSport: boolean }

export type MoneyTx = {
  id: string
  kind: 'income' | 'expense' | 'transfer'
  date: string
  /** Сумма в рублях. Для долларового кошелька это доллары по курсу на момент операции. */
  amount: number
  /** Кошелёк, к которому привязана операция (вместо фонда). */
  walletId?: string
  /** Сумма в единицах кошелька (если отличается от рублей). */
  walletAmount?: number
  category: string
  comment: string
  fundId?: string
  fromFundId?: string
  toFundId?: string
  allocations?: Allocation[]
  seed?: boolean
}

export type SplitPart = {
  fundId: string
  percent: number
}

export type PinRecord = {
  hash: string
  salt: string
}

export type ThemeChoice = 'light' | 'dark' | 'system'

/** Привычка с отметками по дням и целью на период (например, 90 дней). */
export type Habit = {
  id: string
  name: string
  /** Сколько дней из периода нужно выполнить (например, 80 из 90). */
  goalDays: number
  periodStart: string
  periodEnd: string
  /** Даты, когда привычка выполнена. */
  days: string[]
  sphereId?: string
}

/** Вечерняя рефлексия за день. */
export type Reflection = {
  date: string
  win: string
  learned: string
  thanks: string[]
  score: number
}

export type QuarterGoal = { id: string; title: string; sphereId?: string; done?: boolean }
export type WeekItem = { id: string; text: string; done: boolean }

/** Каскад целей: 9 лет → год → квартал → неделя → главные задачи дня. */
export type Plan = {
  nine: string
  year: string
  quarterTitle: string
  quarterStart: string
  quarterEnd: string
  quarterGoals: QuarterGoal[]
  weeks: { weekStart: string; items: WeekItem[] }[]
}

export type IdeaStatus = 'idea' | 'shot' | 'published'
export type BlogIdea = { id: string; text: string; status: IdeaStatus; createdAt: string }
export type Blog = { ideas: BlogIdea[]; improve: string }

/** Воскресный разбор: оценки шести сфер, итог и три главных дела на неделю. */
export type WeeklyReview = {
  weekStart: string
  date: string
  ratings: Record<string, number>
  note: string
  focus: string[]
}

export type Why = { text: string; values: string[]; seenOn: string }
export type TimeEntry = { id: string; date: string; sphereId: string; minutes: number }

export type AppState = {
  version: 2
  profile: { name: string; startWeight: number }
  spheres: Sphere[]
  tasks: Task[]
  completions: Completion[]
  notes: DayNote[]
  plans: WorkoutPlan[]
  sessions: WorkoutSession[]
  weights: WeightEntry[]
  funds: Fund[]
  txs: MoneyTx[]
  split: SplitPart[]
  capital: CapitalItem[]
  capitalSnapshots: CapitalSnapshot[]
  healthDays: HealthDay[]
  healthWorkouts: HealthWorkout[]
  pin: PinRecord | null
  theme: ThemeChoice
  wallets: Wallet[]
  goals: Goal[]
  rates: Rates
  affirm: AffirmationState
  mainPins: MainPin[]
  habits: Habit[]
  reflections: Reflection[]
  plan: Plan
  blog: Blog
  reviews: WeeklyReview[]
  why: Why
  timeLog: TimeEntry[]
  /** Даты «Семейных вечеров», которые провели. */
  familyEvenings: string[]
  settings: Settings
}

export const CAPITAL_LABELS: Record<CapitalCategory, string> = {
  property: 'Недвижимость',
  car: 'Авто',
  business: 'Доля в бизнесе',
  receivable: 'Должны мне',
  deposit: 'Вклад',
  brokerage: 'Инвестиции вне фондов',
  other: 'Другое имущество',
  mortgage: 'Ипотека',
  loan: 'Кредит',
  debt: 'Долги',
}

export const COLUMNS: { id: Column; title: string }[] = [
  { id: 'inbox', title: 'Входящие' },
  { id: 'week', title: 'На неделе' },
  { id: 'today', title: 'Сегодня' },
  { id: 'done', title: 'Сделано' },
]

export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const

export const INCOME_CATEGORIES = ['Зарплата / бизнес', 'Подработка', 'Инвестиции', 'Подарки', 'Прочее']

export const EXPENSE_CATEGORIES = [
  'Продукты',
  'Рестораны и кафе',
  'Развлечения',
  'Подарки',
  'Транспорт и авто',
  'Дом и ЖКХ',
  'Здоровье',
  'Спорт',
  'Одежда',
  'Связь и подписки',
  'Семья и дети',
  'Путешествия',
  'Прочее',
]

export const SPHERE_COLORS = [
  '#e85d4c',
  '#e8a838',
  '#3d9a6a',
  '#3d7ea6',
  '#7c5cbf',
  '#2aa9a1',
  '#d46a9a',
  '#8b7355',
  '#d46b3a',
  '#5b8def',
  '#6b8f71',
  '#c47b9b',
]
