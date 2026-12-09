import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeStates, normalize } from '../src/db.ts'
import {
  applyStartRatings,
  daysBetween,
  defaultHabits,
  goalProgress,
  habitCount,
  habitStreak,
  periodLength,
  reflectionStreak,
  toggleDay,
  weekTotals,
} from '../src/lib/growth.ts'
import { sphereBattery } from '../src/lib/spheres.ts'
import { buildSeed, DEFAULT_SPHERES } from '../src/seed.ts'
import type { AppState, Task } from '../src/types.ts'

test('привычки: 90 дней периода, предзаполнены четыре, цели 80/75/90/90', () => {
  const habits = defaultHabits()
  assert.equal(habits.length, 4)
  assert.deepEqual(habits.map((h) => h.goalDays), [80, 75, 90, 90])
  assert.equal(daysBetween('2026-11-30', '2027-02-27'), 89)
  assert.equal(periodLength(habits[0]), 90)
})

test('серия привычки считается от сегодня или от вчера и ломается пропуском', () => {
  const habit = { days: ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'] }
  assert.equal(habitStreak(habit, '2026-12-09'), 4)
  assert.equal(habitStreak({ days: [...habit.days, '2026-12-09'] }, '2026-12-09'), 5)
  assert.equal(habitStreak({ days: ['2026-12-01', '2026-12-02', '2026-12-07'] }, '2026-12-09'), 0)
  assert.deepEqual(toggleDay(['2026-12-01'], '2026-12-01'), [])
  assert.deepEqual(toggleDay(['2026-12-02'], '2026-12-01'), ['2026-12-01', '2026-12-02'])
})

test('«X из 90 дней» считает только дни внутри периода', () => {
  const [habit] = defaultHabits()
  const filled = { ...habit, days: ['2026-11-29', '2026-11-30', '2026-12-01', '2027-02-27', '2027-02-28', '2026-12-01'] }
  assert.equal(habitCount(filled), 3)
})

test('время по сферам: недельные итоги с понедельника по воскресенье', () => {
  const log = [
    { id: '1', date: '2026-12-07', sphereId: 'family', minutes: 30 },
    { id: '2', date: '2026-12-09', sphereId: 'family', minutes: 60 },
    { id: '3', date: '2026-12-13', sphereId: 'career', minutes: 90 },
    { id: '4', date: '2026-12-14', sphereId: 'career', minutes: 45 },
    { id: '5', date: '2026-12-06', sphereId: 'career', minutes: 15 },
  ]
  assert.deepEqual(weekTotals(log, '2026-12-09'), { family: 90, career: 90 })
})

test('прогресс квартальной цели берётся из привязанных задач', () => {
  const mk = (id: string, goalId: string | undefined, done: boolean) => ({ id, title: id, goalId, done }) as unknown as Task
  const state = { tasks: [mk('a', 'g1', true), mk('b', 'g1', false), mk('c', 'g1', false), mk('d', undefined, true), mk('e', 'g2', true)] }
  assert.deepEqual(goalProgress(state, 'g1'), { done: 1, total: 3, pct: 33 })
  assert.equal(goalProgress(state, 'g3').pct, null)
})

test('серия вечерних итогов', () => {
  const list = ['2026-12-07', '2026-12-08'].map((date) => ({ date, win: '', learned: '', thanks: [], score: 7 }))
  assert.equal(reflectionStreak(list, '2026-12-09'), 2)
  assert.equal(reflectionStreak([], '2026-12-09'), 0)
})

test('стартовые оценки 6/6/3/5/3/1 ставятся только нетронутым сферам', () => {
  const defaults = [
    { id: 'career', rating: 7 },
    { id: 'money', rating: 6 },
    { id: 'health', rating: 7 },
    { id: 'family', rating: 8 },
    { id: 'growth', rating: 8 },
    { id: 'spirit', rating: 5 },
    { id: 'rest', rating: 6 },
  ]
  const result = applyStartRatings(defaults)
  assert.deepEqual(result.map((s) => s.rating), [6, 6, 3, 5, 3, 1, 6])
  const touched = defaults.map((s) => (s.id === 'family' ? { ...s, rating: 9 } : s))
  assert.deepEqual(applyStartRatings(touched), touched)
})

test('миграция старого сохранения: данные целы, разделы «Роста» заполнены по умолчанию', () => {
  const seed = buildSeed('2026-12-09') as unknown as Record<string, unknown>
  const old = { ...seed }
  for (const key of ['habits', 'reflections', 'plan', 'blog', 'reviews', 'why', 'timeLog', 'familyEvenings', 'wallets', 'goals', 'rates', 'affirm', 'mainPins', 'settings']) delete old[key]
  old.spheres = DEFAULT_SPHERES.map((sphere) => ({ ...sphere }))
  const tasksBefore = (old.tasks as unknown[]).length
  const state = normalize(old) as AppState
  assert.equal(state.tasks.length, tasksBefore)
  assert.equal(state.habits.length, 4)
  assert.equal(state.reviews.length, 1)
  assert.equal(state.why.values.length, 5)
  assert.equal(state.plan.quarterStart, '2026-11-30')
  assert.deepEqual(['career', 'money', 'health', 'family', 'growth', 'spirit'].map((id) => state.spheres.find((s) => s.id === id)?.rating), [6, 6, 3, 5, 3, 1])
  assert.equal(state.spheres.find((s) => s.id === 'rest')?.rating, 6)
})

test('вторая нормализация ничего не меняет (миграция идемпотентна)', () => {
  const once = normalize(buildSeed('2026-12-09')) as AppState
  const twice = normalize(JSON.parse(JSON.stringify(once))) as AppState
  assert.deepEqual(twice, once)
})

test('слияние вкладок объединяет отметки привычек и итоги', () => {
  const base = normalize(buildSeed('2026-12-09')) as AppState
  const a = { ...base, habits: base.habits.map((h) => (h.id === 'habit-video' ? { ...h, days: ['2026-12-08'] } : h)) }
  const b = {
    ...base,
    habits: base.habits.map((h) => (h.id === 'habit-video' ? { ...h, days: ['2026-12-09'] } : h)),
    reflections: [{ date: '2026-12-09', win: '', learned: '', thanks: [], score: 8 }],
  }
  const merged = mergeStates(b, a)
  assert.deepEqual(merged.habits.find((h) => h.id === 'habit-video')?.days, ['2026-12-08', '2026-12-09'])
  assert.equal(merged.reflections.length, 1)
})

test('батарейка сферы берёт оценку разбора ×10', () => {
  const sphere = { id: 'health', name: 'Здоровье', color: '#000', icon: '', rating: 3 }
  assert.equal(sphereBattery({ tasks: [], completions: [] }, sphere, '2026-12-09').pct, 30)
})
