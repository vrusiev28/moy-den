import { useEffect, useState } from 'react'
import { bestWeight, exerciseNames, exerciseSeries, plansOnWeekday, previousPerformance, tonnage, workoutStreak } from '../lib/workouts.ts'
import { weekdayMon1 } from '../lib/dates.ts'
import { formatKg, formatShort, parseNum, plural } from '../lib/format.ts'
import { useApp } from '../store.tsx'
import type { SessionExercise, WorkoutPlan, WorkoutSession } from '../types.ts'
import { WEEKDAYS } from '../types.ts'
import { ExerciseChart, WeightChart } from '../components/Charts.tsx'
import { Button, CheckBox, Empty, Field, Sheet } from '../components/ui.tsx'

export function WorkoutsPage() {
  const { state, today, saveSession, deleteSession, savePlan, deletePlan, addWeight, deleteWeight } = useApp()
  const names = exerciseNames(state.sessions)
  const [exercise, setExercise] = useState(names.includes('Жим лёжа') ? 'Жим лёжа' : (names[0] ?? ''))
  const [planEdit, setPlanEdit] = useState<WorkoutPlan | 'new' | null>(null)
  const [newWeekday, setNewWeekday] = useState(1)
  const [kg, setKg] = useState('')
  const [weightDate, setWeightDate] = useState(today)
  const series = exerciseSeries(state.sessions, exercise)
  const weekday = weekdayMon1(today)
  const todayPlans = plansOnWeekday(state.plans, weekday)
  const streak = workoutStreak(state.plans, state.sessions, today)
  const weights = [...state.weights].sort((a, b) => (a.date < b.date ? 1 : -1))

  const start = (plan: WorkoutPlan) => {
    const existing = state.sessions.find((session) => session.date === today && session.planId === plan.id)
    if (existing) return
    saveSession(sessionFromPlan(plan, today))
  }

  const startFree = () => {
    saveSession({
      id: crypto.randomUUID(),
      date: today,
      title: 'Свободная тренировка',
      place: 'Зал',
      finished: false,
      exercises: [emptyExercise('Новое упражнение')],
    })
  }

  return (
    <div data-screen="workouts">
      <h1 className="font-display text-2xl">Тренировки</h1>
      <p className="mt-1 text-sm text-muted">
        План: пн / ср / пт, 08:00, зал. Серия тренировок: {streak} {plural(streak, 'занятие', 'занятия', 'занятий')} подряд.
      </p>

      <section className="mt-4 space-y-3">
        {todayPlans.length === 0 ? (
          <div className="rounded-3xl border border-line bg-paper2 p-4">
            <div className="font-semibold">Сегодня выходной по плану</div>
            <button type="button" className="mt-2 text-sm font-semibold text-accent" onClick={startFree}>
              Свободная тренировка
            </button>
          </div>
        ) : (
          todayPlans.map((plan) => {
            const session = state.sessions.find((item) => item.date === today && item.planId === plan.id)
            return (
              <article key={plan.id} className="rounded-3xl border border-line bg-paper2 p-4">
                <div className="text-xs text-muted">{plan.time} · {plan.place}</div>
                <h2 className="mt-1 text-lg font-semibold">{plan.title}</h2>
                {session ? (
                  <Logger session={session} onChange={saveSession} onDelete={() => deleteSession(session.id)} />
                ) : (
                  <>
                    <ul className="mt-2 space-y-1 text-sm text-muted">
                      {plan.exercises.map((item) => (
                        <li key={item.id}>
                          {item.name} · {item.sets}×{item.reps} @ {formatKg(item.weight)}
                        </li>
                      ))}
                    </ul>
                    <Button onClick={() => start(plan)}>Начать тренировку</Button>
                  </>
                )}
              </article>
            )
          })
        )}
        {state.sessions
          .filter((session) => session.date === today && !session.planId)
          .map((session) => (
            <article key={session.id} className="rounded-3xl border border-line bg-paper2 p-4">
              <h2 className="text-lg font-semibold">{session.title}</h2>
              <Logger session={session} onChange={saveSession} onDelete={() => deleteSession(session.id)} />
            </article>
          ))}
      </section>

      <section className="mt-6" data-block="exercise-chart">
        <div className="mb-2 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-semibold">Прогресс упражнения</h2>
            <p className="text-xs text-muted">Оранжевый — максимальный вес, синий — объём (повторы × кг).</p>
          </div>
        </div>
        {names.length === 0 ? (
          <Empty title="Пока нет журнала" text="Завершите тренировку — и здесь появится график." />
        ) : (
          <>
            <select className="field mb-3" value={exercise} onChange={(event) => setExercise(event.target.value)}>
              {names.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
            {series.length < 2 ? (
              <Empty title="Мало точек" text="Нужны хотя бы две тренировки с этим упражнением." />
            ) : (
              <ExerciseChart data={series} />
            )}
          </>
        )}
      </section>

      <section className="mt-6">
        <h2 className="font-semibold">Вес тела</h2>
        <p className="text-xs text-muted">Старт {formatKg(state.profile.startWeight)}. Пунктир на графике — эта отметка.</p>
        <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
          <input className="field" type="date" value={weightDate} onChange={(event) => setWeightDate(event.target.value)} />
          <input className="field" inputMode="decimal" placeholder="85" value={kg} onChange={(event) => setKg(event.target.value)} />
          <button
            type="button"
            className="rounded-2xl bg-accent px-3 font-semibold text-accentink"
            onClick={() => {
              const value = parseNum(kg)
              if (value === null || value <= 0 || !weightDate) return
              addWeight({ id: crypto.randomUUID(), date: weightDate, kg: Math.round(value * 10) / 10 })
              setKg('')
            }}
          >
            Ок
          </button>
        </div>
        {weights.length > 0 ? <div className="mt-3"><WeightChart data={weights} start={state.profile.startWeight} /></div> : null}
        <ul className="mt-2 space-y-1 text-sm">
          {weights.slice(0, 6).map((entry) => (
            <li key={entry.id} className="flex items-center justify-between text-muted">
              <span>{formatShort(entry.date)} · {formatKg(entry.kg)}{entry.seed ? ' · пример' : ''}</span>
              <button type="button" className="text-bad" onClick={() => deleteWeight(entry.id)}>убрать</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Расписание</h2>
          <button
            type="button"
            className="text-sm font-semibold text-accent"
            onClick={() => {
              setNewWeekday(weekday)
              setPlanEdit('new')
            }}
          >
            Добавить
          </button>
        </div>
        <div className="space-y-2">
          {WEEKDAYS.map((label, index) => {
            const dayPlans = plansOnWeekday(state.plans, index + 1)
            return (
              <div key={label} className="rounded-2xl border border-line bg-paper2 px-3 py-3">
                <div className="text-xs text-muted">{label}</div>
                {dayPlans.length === 0 ? <div className="text-sm">Выходной</div> : null}
                {dayPlans.map((plan) => (
                  <button key={plan.id} type="button" className="mt-1 block text-left" onClick={() => setPlanEdit(plan)}>
                    <div className="font-medium">{plan.title}</div>
                    <div className="text-xs text-muted">{plan.time} · {plan.place}</div>
                  </button>
                ))}
              </div>
            )
          })}
        </div>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">С Apple Watch</h2>
        {state.healthWorkouts.length === 0 ? (
          <p className="text-sm text-muted">Появятся после импорта в разделе «Здоровье».</p>
        ) : (
          <div className="space-y-2">
            {[...state.healthWorkouts]
              .sort((a, b) => (a.date < b.date ? 1 : -1))
              .slice(0, 8)
              .map((workout) => (
                <div key={workout.id} className="rounded-2xl border border-line px-3 py-2 text-sm">
                  <div className="font-medium">{workout.type}</div>
                  <div className="text-xs text-muted">
                    {formatShort(workout.date)} · {workout.durationMin} мин
                    {workout.kcal != null ? ` · ${workout.kcal} ккал` : ''}
                    {workout.avgHr != null ? ` · пульс ${workout.avgHr}` : ''}
                    {workout.seed ? ' · пример' : ''}
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">Журнал</h2>
        <div className="space-y-2">
          {[...state.sessions]
            .sort((a, b) => (a.date < b.date ? 1 : -1))
            .slice(0, 8)
            .map((session) => (
              <div key={session.id} className="flex items-center justify-between rounded-2xl border border-line px-3 py-2 text-sm">
                <div>
                  <div className="font-medium">{session.title}</div>
                  <div className="text-xs text-muted">
                    {formatShort(session.date)} · тоннаж {tonnage(session.exercises).toLocaleString('ru-RU')} кг
                    {session.seed ? ' · пример' : ''}
                  </div>
                </div>
                {session.finished ? <span className="text-xs text-good">готово</span> : <span className="text-xs text-warn">в процессе</span>}
              </div>
            ))}
        </div>
      </section>

      <Sheet
        open={planEdit !== null}
        title={planEdit && planEdit !== 'new' ? 'Тренировка' : 'Новая тренировка'}
        onClose={() => setPlanEdit(null)}
      >
        {planEdit ? (
          <PlanForm
            plan={planEdit === 'new' ? null : planEdit}
            weekday={planEdit === 'new' ? newWeekday : planEdit.weekday}
            onClose={() => setPlanEdit(null)}
            onSave={savePlan}
            onDelete={deletePlan}
          />
        ) : null}
      </Sheet>
    </div>
  )
}

function Logger({
  session,
  onChange,
  onDelete,
}: {
  session: WorkoutSession
  onChange: (session: WorkoutSession) => void
  onDelete: () => void
}) {
  const { state } = useApp()
  const [rest, setRest] = useState<number | null>(null)
  const total = tonnage(session.exercises)
  const patchExercise = (id: string, recipe: (exercise: SessionExercise) => SessionExercise) => {
    onChange({ ...session, exercises: session.exercises.map((exercise) => (exercise.id === id ? recipe(exercise) : exercise)) })
  }

  return (
    <div className="mt-3">
      <div className="mb-2 text-sm">
        Тоннаж <span className="font-semibold">{total.toLocaleString('ru-RU')} кг</span>
        {session.finished ? <span className="ml-2 text-good">завершена</span> : null}
      </div>
      <div className="mb-3 flex gap-2">
        {[60, 90, 120].map((seconds) => (
          <button key={seconds} type="button" className="rounded-full border border-line px-3 py-1 text-xs" onClick={() => setRest(seconds)}>
            Отдых {seconds} с
          </button>
        ))}
        {rest !== null ? <RestTimer seconds={rest} onDone={() => setRest(null)} /> : null}
      </div>
      <div className="space-y-4">
        {session.exercises.map((exercise) => {
          const previous = previousPerformance(state.sessions, exercise.name, session.date)
          const record = bestWeight(state.sessions, exercise.name, session.date)
          return (
            <div key={exercise.id}>
              <div className="font-medium">{exercise.name}</div>
              <div className="text-xs text-muted">
                {exercise.planned ? `план ${exercise.planned.sets}×${exercise.planned.reps} @ ${formatKg(exercise.planned.weight)}` : 'без плана'}
                {previous ? ` · прошлый раз ${previous.reps}×${formatKg(previous.weight)}` : ''}
              </div>
              <div className="mt-2 space-y-2">
                {exercise.sets.map((set, index) => {
                  const recordNow = set.done && set.weight > record && set.weight > 0
                  return (
                    <div key={index} className="flex items-center gap-2">
                      <CheckBox
                        checked={set.done}
                        label={`Подход ${index + 1}`}
                        onClick={() =>
                          patchExercise(exercise.id, (item) => ({
                            ...item,
                            sets: item.sets.map((row, rowIndex) => (rowIndex === index ? { ...row, done: !row.done } : row)),
                          }))
                        }
                      />
                      <input
                        className="field w-16 px-2 py-2 text-center"
                        inputMode="numeric"
                        value={set.reps}
                        onChange={(event) => {
                          const reps = parseNum(event.target.value)
                          if (reps === null) return
                          patchExercise(exercise.id, (item) => ({
                            ...item,
                            sets: item.sets.map((row, rowIndex) => (rowIndex === index ? { ...row, reps } : row)),
                          }))
                        }}
                      />
                      <span className="text-muted">×</span>
                      <input
                        className="field w-20 px-2 py-2 text-center"
                        inputMode="decimal"
                        value={set.weight}
                        onChange={(event) => {
                          const weight = parseNum(event.target.value)
                          if (weight === null) return
                          patchExercise(exercise.id, (item) => ({
                            ...item,
                            sets: item.sets.map((row, rowIndex) => (rowIndex === index ? { ...row, weight } : row)),
                          }))
                        }}
                      />
                      <span className="text-xs text-muted">кг</span>
                      {recordNow ? <span className="text-xs font-semibold text-accent">рекорд</span> : null}
                    </div>
                  )
                })}
              </div>
              <button
                type="button"
                className="mt-2 text-sm text-accent"
                onClick={() =>
                  patchExercise(exercise.id, (item) => ({
                    ...item,
                    sets: [...item.sets, { reps: item.planned?.reps ?? 8, weight: item.planned?.weight ?? 0, done: false }],
                  }))
                }
              >
                + подход
              </button>
            </div>
          )
        })}
      </div>
      <button
        type="button"
        className="mt-3 text-sm text-accent"
        onClick={() => onChange({ ...session, exercises: [...session.exercises, emptyExercise('Новое упражнение')] })}
      >
        + упражнение
      </button>
      <div className="mt-4 flex gap-2">
        <Button onClick={() => onChange({ ...session, finished: !session.finished })}>
          {session.finished ? 'Вернуть в процесс' : 'Завершить'}
        </Button>
        <Button tone="danger" onClick={onDelete}>Удалить</Button>
      </div>
    </div>
  )
}

function RestTimer({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          window.clearInterval(timer)
          onDone()
          return 0
        }
        return value - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [onDone, seconds])
  return <span className="text-sm font-semibold">{left} с</span>
}

function emptyExercise(name: string): SessionExercise {
  return { id: crypto.randomUUID(), name, sets: [{ reps: 8, weight: 20, done: false }] }
}

function sessionFromPlan(plan: WorkoutPlan, date: string): WorkoutSession {
  return {
    id: crypto.randomUUID(),
    date,
    planId: plan.id,
    title: plan.title,
    place: plan.place,
    finished: false,
    exercises: plan.exercises.map((exercise) => ({
      id: crypto.randomUUID(),
      name: exercise.name,
      planned: { sets: exercise.sets, reps: exercise.reps, weight: exercise.weight },
      sets: Array.from({ length: exercise.sets }, () => ({ reps: exercise.reps, weight: exercise.weight, done: false })),
    })),
  }
}

function PlanForm({
  plan,
  weekday,
  onSave,
  onDelete,
  onClose,
}: {
  plan: WorkoutPlan | null
  weekday: number
  onSave: (plan: WorkoutPlan) => void
  onDelete: (id: string) => void
  onClose: () => void
}) {
  const [day, setDay] = useState(plan?.weekday ?? weekday)
  const [title, setTitle] = useState(plan?.title ?? '')
  const [time, setTime] = useState(plan?.time ?? '08:00')
  const [place, setPlace] = useState(plan?.place ?? 'Зал')
  const [lines, setLines] = useState(plan?.exercises ?? [])

  return (
    <div>
      <Field label="День">
        <select className="field" value={day} onChange={(event) => setDay(Number(event.target.value))}>
          {WEEKDAYS.map((label, index) => (
            <option key={label} value={index + 1}>{label}</option>
          ))}
        </select>
      </Field>
      <Field label="Название">
        <input className="field" value={title} onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Время">
          <input className="field" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </Field>
        <Field label="Место">
          <input className="field" value={place} onChange={(event) => setPlace(event.target.value)} />
        </Field>
      </div>
      <div className="mb-3 space-y-2">
        {lines.map((line, index) => (
          <div key={line.id} className="grid grid-cols-[1fr_3rem_3rem_4rem_auto] gap-1">
            <input className="field px-2" value={line.name} onChange={(event) => setLines(lines.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)))} />
            <input className="field px-1 text-center" inputMode="numeric" value={line.sets} onChange={(event) => setLines(lines.map((item, i) => (i === index ? { ...item, sets: parseNum(event.target.value) ?? item.sets } : item)))} />
            <input className="field px-1 text-center" inputMode="numeric" value={line.reps} onChange={(event) => setLines(lines.map((item, i) => (i === index ? { ...item, reps: parseNum(event.target.value) ?? item.reps } : item)))} />
            <input className="field px-1 text-center" inputMode="decimal" value={line.weight} onChange={(event) => setLines(lines.map((item, i) => (i === index ? { ...item, weight: parseNum(event.target.value) ?? item.weight } : item)))} />
            <button type="button" className="text-bad" onClick={() => setLines(lines.filter((_, i) => i !== index))}>×</button>
          </div>
        ))}
        <button
          type="button"
          className="text-sm text-accent"
          onClick={() => setLines([...lines, { id: crypto.randomUUID(), name: '', sets: 3, reps: 8, weight: 20 }])}
        >
          + упражнение
        </button>
      </div>
      <div className="flex gap-2">
        <Button
          disabled={!title.trim()}
          onClick={() => {
            onSave({
              id: plan?.id ?? crypto.randomUUID(),
              weekday: day,
              time,
              place: place.trim() || 'Зал',
              title: title.trim(),
              exercises: lines.filter((line) => line.name.trim()),
            })
            onClose()
          }}
        >
          Сохранить
        </Button>
        {plan ? (
          <Button
            tone="danger"
            onClick={() => {
              onDelete(plan.id)
              onClose()
            }}
          >
            Удалить
          </Button>
        ) : null}
      </div>
    </div>
  )
}
