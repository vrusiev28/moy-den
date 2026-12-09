import { addDays, dateOnWeekday, weekdayMon1 } from './lib/dates.ts'
import { splitByPercent } from './lib/money.ts'
import { buildCapitalSeed, buildHealthSeed } from './seedHealth.ts'
import { applyStartRatings, baselineReview, defaultHabits, defaultPlan, defaultWhy } from './lib/growth.ts'
import { emptyAffirm } from './lib/affirmations.ts'
import { defaultGoals, defaultWallets, emptyRates } from './lib/wallets.ts'
import type {
  AppState,
  Completion,
  DayNote,
  Fund,
  MoneyTx,
  PlannedExercise,
  SplitPart,
  Task,
  WorkoutPlan,
  WorkoutSession,
} from './types.ts'

export const DEFAULT_SPHERES: AppState['spheres'] = [
  { id: 'health', name: 'Здоровье и спорт', color: '#e85d4c', icon: '💪', rating: 7 },
  { id: 'family', name: 'Семья', color: '#e8a838', icon: '🏠', rating: 8 },
  { id: 'money', name: 'Финансы', color: '#3d9a6a', icon: '🌿', rating: 6 },
  { id: 'career', name: 'Карьера/Бизнес', color: '#3d7ea6', icon: '✦', rating: 7 },
  { id: 'growth', name: 'Саморазвитие', color: '#7c5cbf', icon: '📚', rating: 8 },
  { id: 'rest', name: 'Отдых', color: '#2aa9a1', icon: '☕', rating: 6 },
  { id: 'friends', name: 'Друзья/окружение', color: '#d46a9a', icon: '👋', rating: 7 },
  { id: 'spirit', name: 'Духовность', color: '#8b7355', icon: '✨', rating: 5 },
]

const FUNDS: Fund[] = [
  { id: 'fund-safety', name: 'Подушка безопасности', color: '#3d9a6a', goal: 500_000 },
  { id: 'fund-invest', name: 'Инвестиции', color: '#3d7ea6', goal: 400_000 },
  { id: 'fund-vacation', name: 'Отпуск', color: '#2aa9a1', goal: 150_000 },
  { id: 'fund-family', name: 'Семья', color: '#e8a838', goal: 120_000 },
  { id: 'fund-daily', name: 'Текущие расходы', color: '#c4552a', goal: null },
]

const SPLIT: SplitPart[] = [
  { fundId: 'fund-safety', percent: 20 },
  { fundId: 'fund-invest', percent: 15 },
  { fundId: 'fund-vacation', percent: 10 },
  { fundId: 'fund-family', percent: 15 },
  { fundId: 'fund-daily', percent: 40 },
]

function exercise(id: string, name: string, sets: number, reps: number, weight: number): PlannedExercise {
  return { id, name, sets, reps, weight }
}

function plans(): WorkoutPlan[] {
  return [
    {
      id: 'plan-mon',
      weekday: 1,
      time: '08:00',
      place: 'Зал',
      title: 'Грудь и трицепс',
      exercises: [
        exercise('ex-bench', 'Жим лёжа', 4, 8, 60),
        exercise('ex-incline', 'Жим гантелей на наклонной', 3, 10, 22),
        exercise('ex-fly', 'Разводка гантелей', 3, 12, 14),
        exercise('ex-dip', 'Брусья с весом', 3, 8, 10),
      ],
    },
    {
      id: 'plan-wed',
      weekday: 3,
      time: '08:00',
      place: 'Зал',
      title: 'Спина и бицепс',
      exercises: [
        exercise('ex-dead', 'Становая тяга', 4, 5, 90),
        exercise('ex-row', 'Тяга штанги в наклоне', 4, 8, 50),
        exercise('ex-pull', 'Подтягивания с весом', 3, 6, 10),
        exercise('ex-curl', 'Подъём штанги на бицепс', 3, 10, 30),
      ],
    },
    {
      id: 'plan-fri',
      weekday: 5,
      time: '08:00',
      place: 'Зал',
      title: 'Ноги и плечи',
      exercises: [
        exercise('ex-squat', 'Приседания', 4, 6, 80),
        exercise('ex-press', 'Жим ногами', 3, 10, 140),
        exercise('ex-rdl', 'Румынская тяга', 3, 8, 60),
        exercise('ex-ohp', 'Жим стоя', 3, 8, 35),
      ],
    },
  ]
}

function scale(base: number, weeksAgo: number): number {
  return Math.round(base * (1 - weeksAgo * 0.03) * 2) / 2
}

function sessions(today: string, planList: WorkoutPlan[]): WorkoutSession[] {
  const list: WorkoutSession[] = []
  for (let weeksAgo = 6; weeksAgo >= 0; weeksAgo--) {
    for (const plan of planList) {
      const date = dateOnWeekday(today, weeksAgo, plan.weekday)
      if (date >= today) continue
      list.push({
        id: `seed-session-${date}`,
        date,
        planId: plan.id,
        title: plan.title,
        place: plan.place,
        finished: true,
        seed: true,
        exercises: plan.exercises.map((item) => ({
          id: `${item.id}-${date}`,
          name: item.name,
          planned: { sets: item.sets, reps: item.reps, weight: item.weight },
          sets: Array.from({ length: item.sets }, () => ({
            reps: item.reps,
            weight: Math.max(item.name.includes('Подтягивания') ? 0 : 2.5, scale(item.weight, weeksAgo)),
            done: true,
          })),
        })),
      })
    }
  }
  return list
}

function task(partial: Omit<Task, 'notes' | 'createdAt' | 'family' | 'priority' | 'done'> & Partial<Task>): Task {
  return {
    notes: '',
    family: false,
    priority: 'medium',
    done: false,
    createdAt: partial.date ?? partial.createdAt ?? '2026-01-01',
    ...partial,
  }
}

function tasksAndNotes(today: string): { tasks: Task[]; completions: Completion[]; notes: DayNote[] } {
  const start = addDays(today, -40)
  const tasks: Task[] = [
    task({
      id: 'seed-charge',
      title: 'Зарядка 15 минут',
      time: '07:30',
      sphereId: 'health',
      priority: 'medium',
      recurring: { type: 'daily' },
      date: start,
      createdAt: start,
      seed: true,
    }),
    task({
      id: 'seed-water',
      title: 'Стакан воды утром',
      time: '07:20',
      sphereId: 'health',
      priority: 'low',
      recurring: { type: 'daily' },
      date: start,
      createdAt: start,
      seed: true,
    }),
    task({
      id: 'seed-walk',
      title: 'Прогулка 40 минут',
      sphereId: 'health',
      priority: 'medium',
      recurring: { type: 'weekly', weekdays: [2, 4] },
      date: start,
      createdAt: start,
      seed: true,
    }),
    task({
      id: 'seed-parents',
      title: 'Звонок родителям',
      time: '12:00',
      sphereId: 'family',
      family: true,
      priority: 'high',
      recurring: { type: 'weekly', weekdays: [7] },
      date: start,
      createdAt: start,
      seed: true,
    }),
    task({
      id: 'seed-mom',
      title: 'Позвонить маме',
      date: today,
      time: '19:00',
      sphereId: 'family',
      family: true,
      priority: 'high',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-groceries',
      title: 'Купить продукты на ужин',
      date: today,
      time: '18:00',
      sphereId: 'family',
      family: true,
      priority: 'medium',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-read',
      title: 'Прочитать 20 страниц',
      date: today,
      sphereId: 'growth',
      priority: 'medium',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-internet',
      title: 'Оплатить интернет',
      date: addDays(today, -1),
      sphereId: 'money',
      priority: 'high',
      seed: true,
      createdAt: addDays(today, -2),
    }),
    task({
      id: 'seed-dentist',
      title: 'Записаться к стоматологу',
      date: addDays(today, 1),
      sphereId: 'health',
      priority: 'high',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-movie',
      title: 'Выбрать фильм на выходные',
      date: addDays(today, weekdayMon1(today) === 6 ? 0 : (6 - weekdayMon1(today) + 7) % 7 || 7),
      sphereId: 'rest',
      family: true,
      priority: 'low',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-sergey',
      title: 'Написать Сергею',
      date: dateOnWeekday(today, 0, 5) >= today ? dateOnWeekday(today, 0, 5) : addDays(today, 2),
      sphereId: 'friends',
      priority: 'medium',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-gift',
      title: 'Идея подарка родителям на Новый год',
      sphereId: 'family',
      family: true,
      priority: 'low',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-photos',
      title: 'Разобрать фото с дачи',
      sphereId: 'family',
      family: true,
      priority: 'low',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-breath',
      title: 'Посмотреть практику дыхания',
      sphereId: 'spirit',
      priority: 'low',
      seed: true,
      createdAt: today,
    }),
    task({
      id: 'seed-career',
      title: 'Записать идеи для своего дела',
      date: addDays(today, -3),
      sphereId: 'career',
      priority: 'medium',
      done: true,
      doneOn: addDays(today, -3),
      seed: true,
      createdAt: addDays(today, -6),
    }),
  ]

  const saturdayOffset = (6 - weekdayMon1(today) + 7) % 7
  const movie = tasks.find((item) => item.id === 'seed-movie')
  if (movie) {
    movie.date = saturdayOffset === 0 ? today : addDays(today, saturdayOffset)
  }

  const extras = [
    { title: 'Короткая прогулка', sphereId: 'health' },
    { title: 'Запись в дневник', sphereId: 'spirit' },
    { title: 'Час без экрана', sphereId: 'rest' },
    { title: 'Сообщение другу', sphereId: 'friends' },
    { title: 'Десять страниц книги', sphereId: 'growth' },
    { title: 'Сверить траты дня', sphereId: 'money' },
  ]
  for (let ago = 1; ago <= 28; ago++) {
    const date = addDays(today, -ago)
    const item = extras[ago % extras.length]
    tasks.push(
      task({
        id: `seed-done-${ago}`,
        title: item.title,
        date,
        sphereId: item.sphereId,
        family: ago % 7 === 0,
        priority: 'low',
        done: true,
        doneOn: date,
        seed: true,
        createdAt: date,
      }),
    )
  }

  const completions: Completion[] = []
  for (let ago = 0; ago <= 12; ago++) {
    const date = addDays(today, -ago)
    completions.push({ taskId: 'seed-charge', date })
    if (ago !== 0 && ago !== 4) completions.push({ taskId: 'seed-water', date })
    if (occursWeekdays(date, [2, 4]) && ago !== 0) completions.push({ taskId: 'seed-walk', date })
    if (weekdayMon1(date) === 7 && ago !== 0) completions.push({ taskId: 'seed-parents', date })
  }

  const notes: DayNote[] = [
    {
      date: addDays(today, -1),
      text: 'Вечер спокойный: ужин дома и двадцать страниц книги.',
      seed: true,
    },
    {
      date: addDays(today, -3),
      text: 'Утро в зале. Днём записал пару идей — без спешки.',
      seed: true,
    },
  ]

  return { tasks, completions, notes }
}

function occursWeekdays(date: string, days: number[]): boolean {
  return days.includes(weekdayMon1(date))
}

function money(today: string): MoneyTx[] {
  const txs: MoneyTx[] = []
  const { y, m } = { y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }
  for (let shift = 3; shift >= 0; shift--) {
    const base = new Date(Date.UTC(y, m - 1 - shift, 1))
    const year = base.getUTCFullYear()
    const month = base.getUTCMonth() + 1
    const day = (n: number) => {
      const value = `${year}-${String(month).padStart(2, '0')}-${String(n).padStart(2, '0')}`
      return value <= today ? value : null
    }
    const salaryDay = day(5)
    if (salaryDay) {
      txs.push({
        id: `seed-salary-${salaryDay}`,
        kind: 'income',
        date: salaryDay,
        amount: 150_000,
        category: 'Зарплата',
        comment: 'зарплата',
        allocations: splitByPercent(150_000, SPLIT),
        seed: true,
      })
    }
    const expenses: { day: number; amount: number; category: string; comment: string; fundId: string }[] = [
      { day: 2, amount: 6200, category: 'Дом', comment: 'коммуналка', fundId: 'fund-daily' },
      { day: 6, amount: 8400, category: 'Продукты', comment: 'продукты на неделю', fundId: 'fund-daily' },
      { day: 8, amount: 1650, category: 'Кафе', comment: 'кофе с собой', fundId: 'fund-daily' },
      { day: 11, amount: 2200, category: 'Транспорт', comment: 'метро и такси', fundId: 'fund-daily' },
      { day: 14, amount: 599, category: 'Подписки', comment: 'музыка', fundId: 'fund-daily' },
      { day: 18, amount: 1240, category: 'Здоровье', comment: 'аптека', fundId: 'fund-daily' },
      { day: 20, amount: 9100, category: 'Продукты', comment: 'рынок', fundId: 'fund-daily' },
      { day: 22, amount: 3500, category: 'Подарки', comment: 'маме', fundId: 'fund-family' },
    ]
    for (const expense of expenses) {
      const date = day(expense.day)
      if (!date) continue
      txs.push({
        id: `seed-exp-${date}-${expense.category}`,
        kind: 'expense',
        date,
        amount: expense.amount,
        category: expense.category,
        comment: expense.comment,
        fundId: expense.fundId,
        seed: true,
      })
    }
  }

  const prev = new Date(Date.UTC(y, m - 2, 12))
  const sideDate = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}-12`
  if (sideDate <= today) {
    txs.push({
      id: 'seed-side',
      kind: 'income',
      date: sideDate,
      amount: 12_000,
      category: 'Подработка',
      comment: 'подработка на выходных',
      allocations: [{ fundId: 'fund-vacation', amount: 12_000 }],
      seed: true,
    })
  }

  const transferBase = new Date(Date.UTC(y, m - 3, 10))
  const transferDate = `${transferBase.getUTCFullYear()}-${String(transferBase.getUTCMonth() + 1).padStart(2, '0')}-10`
  if (transferDate <= today) {
    txs.push({
      id: 'seed-transfer',
      kind: 'transfer',
      date: transferDate,
      amount: 10_000,
      category: 'Перевод',
      comment: 'из текущих в подушку',
      fromFundId: 'fund-daily',
      toFundId: 'fund-safety',
      seed: true,
    })
  }

  return txs.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1))
}

export function buildSeed(today: string): AppState {
  const planList = plans()
  const diary = tasksAndNotes(today)
  const fundList = FUNDS.map((fund) => ({ ...fund }))
  const txs = money(today)
  const health = buildHealthSeed(today)
  const capital = buildCapitalSeed(today, txs, fundList)
  return {
    version: 2,
    profile: { name: 'Вадим', startWeight: 85 },
    spheres: applyStartRatings(DEFAULT_SPHERES.map((sphere) => ({ ...sphere }))),
    tasks: diary.tasks,
    completions: diary.completions,
    notes: diary.notes,
    plans: planList,
    sessions: sessions(today, planList),
    weights: health.weights,
    funds: fundList,
    txs,
    split: SPLIT.map((part) => ({ ...part })),
    capital: capital.items,
    capitalSnapshots: capital.snapshots,
    healthDays: health.days,
    healthWorkouts: health.workouts,
    pin: null,
    theme: 'system',
    wallets: exampleWallets(),
    goals: defaultGoals(fundList, true),
    rates: emptyRates(),
    affirm: emptyAffirm(),
    mainPins: [],
    habits: defaultHabits(),
    reflections: [],
    plan: defaultPlan(),
    blog: { ideas: [], improve: '' },
    reviews: [baselineReview()],
    why: defaultWhy(),
    timeLog: [],
    familyEvenings: [],
    settings: { showSport: false },
  }
}

/** Базовые кошельки с примерными остатками (помечены seed, «Убрать примеры» обнуляет их) плюс пара монет. */
function exampleWallets(): AppState['wallets'] {
  const amounts: Record<string, number> = {
    'w-cash-rub': 35_000,
    'w-cash-usd': 1_200,
    'w-bank-rub': 420_000,
    'w-bank-usd': 3_500,
    'w-forex': 1_800,
    'w-stocks': 650_000,
  }
  const base = defaultWallets().map((wallet) => ({ ...wallet, balance: amounts[wallet.id] ?? 0, seed: true }))
  return [
    ...base,
    { id: 'w-seed-btc', kind: 'crypto' as const, name: 'Bitcoin', currency: 'USD' as const, coin: 'BTC', balance: 0.05, seed: true },
    { id: 'w-seed-eth', kind: 'crypto' as const, name: 'Ethereum', currency: 'USD' as const, coin: 'ETH', balance: 1.2, seed: true },
    { id: 'w-seed-ton', kind: 'crypto' as const, name: 'Toncoin', currency: 'USD' as const, coin: 'TON', balance: 300, seed: true },
  ]
}

export function hasSeedData(state: AppState): boolean {
  return (
    state.tasks.some((task) => task.seed) ||
    state.sessions.some((session) => session.seed) ||
    state.weights.some((entry) => entry.seed) ||
    state.txs.some((tx) => tx.seed) ||
    state.notes.some((note) => note.seed) ||
    state.capital.some((item) => item.seed) ||
    state.healthDays.some((day) => day.seed) ||
    state.healthWorkouts.some((item) => item.seed) ||
    state.wallets.some((wallet) => wallet.seed)
  )
}

export function stripSeed(state: AppState): AppState {
  const removed = new Set(state.tasks.filter((task) => task.seed).map((task) => task.id))
  return {
    ...state,
    tasks: state.tasks.filter((task) => !task.seed),
    completions: state.completions.filter((item) => !removed.has(item.taskId)),
    notes: state.notes.filter((note) => !note.seed),
    sessions: state.sessions.filter((session) => !session.seed),
    weights: state.weights.filter((entry) => !entry.seed),
    txs: state.txs.filter((tx) => !tx.seed),
    capital: state.capital.filter((item) => !item.seed),
    capitalSnapshots: state.capitalSnapshots.filter((item) => !item.seed),
    healthDays: state.healthDays.filter((day) => !day.seed),
    healthWorkouts: state.healthWorkouts.filter((item) => !item.seed),
    wallets: state.wallets
      .filter((wallet) => !wallet.seed || wallet.base)
      .map((wallet) => (wallet.seed ? { ...wallet, balance: 0, seed: undefined } : wallet)),
  }
}
