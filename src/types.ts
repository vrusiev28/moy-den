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

export type MoneyTx = {
  id: string
  kind: 'income' | 'expense' | 'transfer'
  date: string
  amount: number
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

export const INCOME_CATEGORIES = ['Зарплата', 'Аванс', 'Подработка', 'Кэшбэк', 'Подарок', 'Другое']

export const EXPENSE_CATEGORIES = [
  'Продукты',
  'Кафе',
  'Транспорт',
  'Дом',
  'Здоровье',
  'Подписки',
  'Подарки',
  'Другое',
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
