import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays } from '../lib/dates.ts'
import { formatHours, formatShort, plural } from '../lib/format.ts'
import { weekCompare } from '../lib/health/merge.ts'
import { useApp } from '../store.tsx'
import type { HealthDay, HealthWorkout } from '../types.ts'
import { MetricChart, SleepChart } from '../components/Charts.tsx'
import { Empty, Segmented } from '../components/ui.tsx'

type Range = 'week' | 'month' | 'year'
type MetricKey = 'steps' | 'restingHr' | 'hrAvg' | 'hrv' | 'distanceKm' | 'activeKcal' | 'basalKcal' | 'exerciseMin' | 'standHours' | 'flights' | 'weightKg' | 'bodyFatPct' | 'bmi' | 'vo2' | 'respiratory' | 'spo2'

const METRICS: { id: MetricKey; label: string; color: string }[] = [
  { id: 'steps', label: 'Шаги', color: '#c4552a' },
  { id: 'restingHr', label: 'Пульс покоя', color: '#b42318' },
  { id: 'hrAvg', label: 'Пульс средний', color: '#e07a5f' },
  { id: 'hrv', label: 'Вариабельность пульса', color: '#7c5cbf' },
  { id: 'distanceKm', label: 'Дистанция, км', color: '#3d7ea6' },
  { id: 'activeKcal', label: 'Активные калории', color: '#e8a838' },
  { id: 'basalKcal', label: 'Базовые калории', color: '#8b7355' },
  { id: 'exerciseMin', label: 'Минуты тренировок', color: '#c4552a' },
  { id: 'standHours', label: 'Часы на ногах', color: '#2aa9a1' },
  { id: 'flights', label: 'Пролёты лестниц', color: '#5b8def' },
  { id: 'weightKg', label: 'Вес, кг', color: '#1d7a4a' },
  { id: 'bodyFatPct', label: 'Жир, %', color: '#d46a9a' },
  { id: 'bmi', label: 'ИМТ', color: '#3d7ea6' },
  { id: 'vo2', label: 'VO₂ max', color: '#3d9a6a' },
  { id: 'respiratory', label: 'Частота дыхания', color: '#7c5cbf' },
  { id: 'spo2', label: 'Кислород, %', color: '#2aa9a1' },
]

export function HealthPage() {
  const { state, today, importHealth } = useApp()
  const [months, setMonths] = useState('12')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [metric, setMetric] = useState<MetricKey>('steps')
  const [range, setRange] = useState<Range>('month')
  const anchor = state.healthDays.some((day) => day.date === today) ? today : addDays(today, -1)
  const chosen = METRICS.find((item) => item.id === metric) ?? METRICS[0]
  const windowDays = state.healthDays.filter((day) => day.date >= rangeStart(today, range) && day.date <= today)
  const iphone = isIphone()

  const runImport = (file: File) => {
    setBusy(true)
    setStatus('Читаю файл. Из большой выгрузки останутся только итоги по дням.')
    const worker = new Worker(new URL('../workers/healthImport.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<{ type: string; records?: number; message?: string; days?: HealthDay[]; workouts?: HealthWorkout[] }>) => {
      const message = event.data
      if (message.type === 'progress') {
        setStatus(`Прочитано ${(message.records ?? 0).toLocaleString('ru-RU')} записей. В дневник попадут сутки, не каждая точка.`)
      } else if (message.type === 'error') {
        setStatus(message.message ?? 'Не получилось прочитать файл.')
        setBusy(false)
        worker.terminate()
      } else if (message.type === 'done') {
        importHealth(message.days ?? [], message.workouts ?? [])
        const days = message.days?.length ?? 0
        const workouts = message.workouts?.length ?? 0
        setStatus(`Готово: ${days} ${plural(days, 'день', 'дня', 'дней')} и ${workouts} ${plural(workouts, 'тренировка', 'тренировки', 'тренировок')}. Повторный файл обновит те же даты.`)
        setBusy(false)
        worker.terminate()
      }
    }
    worker.onerror = () => {
      setStatus('Не получилось прочитать файл.')
      setBusy(false)
    }
    worker.postMessage({ file, months: months === 'all' ? null : Number(months) })
  }

  return (
    <div data-screen="health">
      <Link to="/more" className="text-sm text-muted">← Ещё</Link>
      <h1 className="mt-2 font-display text-2xl">Здоровье</h1>
      <p className="mt-1 text-sm text-muted">Сон, пульс, шаги и тренировки с часов.</p>

      {iphone ? (
        <a
          href="x-apple-health://"
          className="mt-4 flex items-center justify-center rounded-2xl bg-accent px-4 py-4 text-center text-base font-semibold text-accentink"
        >
          Открыть «Здоровье»
        </a>
      ) : (
        <p className="mt-4 rounded-2xl border border-line bg-paper2 px-4 py-3 text-sm text-muted">
          На iPhone здесь кнопка «Открыть «Здоровье»»: она запускает приложение «Здоровье».
        </p>
      )}

      <details className="mt-3 rounded-2xl border border-line bg-paper2 px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">Загрузить файл</summary>
        <p className="mt-2 text-xs text-muted">export.zip из «Здоровья» или JSON/CSV из Health Auto Export. Файл остаётся на этом устройстве.</p>
        <label className="mt-3 block text-xs text-muted">
          За какой срок забирать
          <select className="field mt-1" value={months} onChange={(event) => setMonths(event.target.value)}>
            <option value="6">полгода</option>
            <option value="12">год</option>
            <option value="24">два года</option>
            <option value="all">всё, что есть в файле</option>
          </select>
        </label>
        <label className="mt-3 flex cursor-pointer items-center justify-center rounded-2xl border border-line px-4 py-2 text-sm font-semibold">
          {busy ? 'Читаю…' : 'Выбрать файл'}
          <input
            type="file"
            accept=".zip,.xml,.json,.csv,application/zip,application/json,text/csv,text/xml"
            className="hidden"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) runImport(file)
              event.target.value = ''
            }}
          />
        </label>
        {status ? <p className="mt-2 text-xs text-muted">{status}</p> : null}
      </details>

      {state.healthDays.length === 0 ? (
        <div className="mt-4">
          <Empty title="Пока пусто" text="После импорта здесь появятся сон, пульс, шаги и остальные показатели." />
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <SummaryCard title="Сон" date={anchor} days={state.healthDays} format={(value) => formatHours(value)} pick={(day) => day.sleepHours} good="up" />
            <SummaryCard title="Пульс покоя" date={anchor} days={state.healthDays} format={(value) => `${Math.round(value)}`} pick={(day) => day.restingHr} good="down" />
            <SummaryCard title="Шаги" date={anchor} days={state.healthDays} format={(value) => Math.round(value).toLocaleString('ru-RU')} pick={(day) => day.steps} good="up" />
            <SummaryCard title="Вес" date={anchor} days={state.healthDays} format={(value) => `${value.toLocaleString('ru-RU')} кг`} pick={(day) => day.weightKg} good="down" />
          </div>

          <div className="mt-4">
            <Segmented
              value={range}
              onChange={setRange}
              options={[
                { id: 'week', label: 'Неделя' },
                { id: 'month', label: 'Месяц' },
                { id: 'year', label: 'Год' },
              ]}
            />
          </div>

          <section className="mt-4">
            <h2 className="font-semibold">Сон по стадиям</h2>
            <p className="text-xs text-muted">Снизу вверх: глубокий, базовый, быстрый, бодрствование.</p>
            <SleepChart
              data={windowDays
                .filter((day) => day.deepHours != null || day.coreHours != null || day.remHours != null)
                .map((day) => ({
                  label: formatShort(day.date),
                  deep: day.deepHours ?? 0,
                  rem: day.remHours ?? 0,
                  core: day.coreHours ?? 0,
                  awake: day.awakeHours ?? 0,
                }))}
            />
          </section>

          <section className="mt-4">
            <label className="mb-2 block text-xs text-muted">
              Показатель
              <select className="field mt-1" value={metric} onChange={(event) => setMetric(event.target.value as MetricKey)}>
                {METRICS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
            <MetricChart
              name={chosen.label}
              color={chosen.color}
              data={windowDays
                .filter((day) => day[metric] != null)
                .map((day) => ({ label: formatShort(day.date), value: Number(day[metric]) }))}
            />
          </section>

          <section className="mt-4">
            <h2 className="mb-2 font-semibold">Тренировки с часов</h2>
            <div className="space-y-2">
              {[...state.healthWorkouts].reverse().slice(0, 6).map((workout) => (
                <div key={workout.id} className="rounded-2xl border border-line px-3 py-2 text-sm">
                  <div className="font-medium">{workout.type}</div>
                  <div className="text-xs text-muted">
                    {formatShort(workout.date)} · {workout.start} · {workout.durationMin} мин
                    {workout.kcal != null ? ` · ${workout.kcal} ккал` : ''}
                    {workout.avgHr != null ? ` · пульс ${workout.avgHr}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function SummaryCard({
  title,
  date,
  days,
  pick,
  format,
  good,
}: {
  title: string
  date: string
  days: HealthDay[]
  pick: (day: HealthDay) => number | undefined
  format: (value: number) => string
  good: 'up' | 'down'
}) {
  const compare = weekCompare(days, date, pick)
  const better = compare.delta == null ? null : good === 'up' ? compare.delta >= 0 : compare.delta <= 0
  return (
    <article className="rounded-3xl border border-line bg-paper2 p-3">
      <div className="text-xs text-muted">{title}</div>
      <div className="mt-1 text-lg font-semibold">{compare.value == null ? '—' : format(compare.value)}</div>
      <div className={`mt-1 text-xs ${better == null ? 'text-muted' : better ? 'text-good' : 'text-bad'}`}>
        {compare.delta == null || compare.avg == null
          ? 'нет сравнения'
          : `${compare.delta > 0 ? '+' : compare.delta < 0 ? '−' : ''}${format(Math.abs(compare.delta))} к 7 дням`}
      </div>
    </article>
  )
}

function isIphone(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const classic = /iPad|iPhone|iPod/.test(ua)
  const ipadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return classic || ipadOs
}

function rangeStart(today: string, range: Range): string {
  if (range === 'week') return addDays(today, -6)
  if (range === 'month') return addDays(today, -29)
  return addDays(today, -364)
}
