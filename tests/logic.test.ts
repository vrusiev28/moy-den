import assert from 'node:assert/strict'
import test from 'node:test'
import { addDays, addMonths, todayIso, weekdayMon1 } from '../src/lib/dates.ts'
import { plural } from '../src/lib/format.ts'
import { fundBalance, netFlow, splitByPercent, totalCapital } from '../src/lib/money.ts'
import { dayStreak } from '../src/lib/stats.ts'
import { applyToggle, columnOf, moveTask, occursOn } from '../src/lib/tasks.ts'
import { tonnage, workoutStreak } from '../src/lib/workouts.ts'
import { buildSeed, stripSeed } from '../src/seed.ts'
import type { AppState, Task } from '../src/types.ts'

const TODAY = '2026-12-09'

test('9 декабря 2026 — среда, неделя с понедельника', () => {
  assert.equal(weekdayMon1(TODAY), 3)
  assert.equal(weekdayMon1('2026-12-07'), 1)
  assert.equal(weekdayMon1('2026-12-13'), 7)
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addMonths('2026-03-31', 1), '2026-04-30')
})

test('повтор по дням и колонки', () => {
  const task: Task = {
    id: 'walk',
    title: 'Прогулка',
    notes: '',
    sphereId: 'health',
    family: false,
    priority: 'medium',
    done: false,
    createdAt: '2026-11-01',
    date: '2026-11-01',
    recurring: { type: 'weekly', weekdays: [2, 4] },
  }
  assert.equal(occursOn(task, '2026-12-08'), true)
  assert.equal(occursOn(task, '2026-12-09'), false)
  assert.equal(columnOf(task, TODAY, []), 'week')
  assert.equal(columnOf(task, TODAY, [{ taskId: 'walk', date: TODAY }]), 'week')

  const dated: Task = { ...task, id: 'bill', recurring: undefined, date: '2026-12-08', title: 'Счёт' }
  assert.equal(columnOf(dated, TODAY, []), 'today')
  const moved = moveTask(dated, 'week', TODAY)
  assert.equal(moved.date, '2026-12-10')
  assert.equal(moved.done, false)
  assert.equal(columnOf(moveTask(dated, 'inbox', TODAY), TODAY, []), 'inbox')
})

test('серия не обнуляется утром, если вчера день был живой', () => {
  const state = buildSeed(TODAY)
  const streak = dayStreak(state, TODAY)
  assert.ok(streak >= 7)
  const quiet: AppState = { ...state, tasks: [], completions: [], sessions: [], notes: [] }
  quiet.tasks = [
    {
      id: 'y',
      title: 'Вчера',
      notes: '',
      sphereId: 'health',
      family: false,
      priority: 'low',
      done: true,
      doneOn: '2026-12-08',
      date: '2026-12-08',
      createdAt: '2026-12-08',
    },
  ]
  assert.equal(dayStreak(quiet, TODAY), 1)
  const toggled = applyToggle(quiet, 'y', '2026-12-08')
  assert.equal(toggled.tasks[0]?.done, false)
  assert.equal(dayStreak(toggled, TODAY), 0)
})

test('деньги: фонды сходятся с доходами минус расходы', () => {
  const state = buildSeed(TODAY)
  const total = totalCapital(state.txs, state.funds)
  assert.equal(Math.round(total * 100), Math.round(netFlow(state.txs) * 100))
  assert.ok(total > 100_000)
  for (const fund of state.funds) {
    if (fund.id !== 'fund-daily') assert.ok(fundBalance(state.txs, fund.id) > 0, fund.name)
  }
  const parts = splitByPercent(150_000, state.split)
  assert.equal(
    Math.round(parts.reduce((sum, part) => sum + part.amount, 0) * 100),
    15_000_000,
  )
  const december = state.txs.filter((tx) => tx.date.startsWith('2026-12') && tx.kind === 'income')
  assert.ok(december.some((tx) => tx.amount === 150_000))
})

test('зал: пн/ср/пт 08:00 и тоннаж', () => {
  const state = buildSeed(TODAY)
  const days = state.plans.map((plan) => plan.weekday).sort()
  assert.deepEqual(days, [1, 3, 5])
  assert.ok(state.plans.every((plan) => plan.time === '08:00' && plan.place === 'Зал'))
  const session = state.sessions.find((item) => item.finished)
  assert.ok(session)
  assert.ok(tonnage(session.exercises) > 0)
  assert.ok(workoutStreak(state.plans, state.sessions, TODAY) >= 3)
  assert.equal(state.weights[0]?.kg, 85)
  assert.equal(state.profile.startWeight, 85)
})

test('примеры убираются, фонды и план остаются', () => {
  const cleaned = stripSeed(buildSeed(TODAY))
  assert.equal(cleaned.tasks.some((task) => task.seed), false)
  assert.equal(cleaned.txs.length, 0)
  assert.equal(cleaned.sessions.length, 0)
  assert.equal(cleaned.plans.length, 3)
  assert.equal(cleaned.funds.length, 5)
  assert.equal(cleaned.profile.name, 'Вадим')
})

test('склонения', () => {
  assert.equal(plural(1, 'задача', 'задачи', 'задач'), 'задача')
  assert.equal(plural(2, 'задача', 'задачи', 'задач'), 'задачи')
  assert.equal(plural(5, 'задача', 'задачи', 'задач'), 'задач')
  assert.equal(plural(11, 'задача', 'задачи', 'задач'), 'задач')
  assert.equal(plural(21, 'задача', 'задачи', 'задач'), 'задача')
})

test('московская дата — строка календаря', () => {
  const iso = todayIso(new Date('2026-12-09T00:30:00Z'))
  assert.equal(iso, '2026-12-09')
})
