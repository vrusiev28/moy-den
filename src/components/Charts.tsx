import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { compactNumber, formatKg, formatMoney, formatShort } from '../lib/format.ts'

function useChartInk() {
  const [colors, setColors] = useState({ tick: '#6B6259', grid: '#E9E1D7', spheres: {} as Record<string, string>, accent: '#B94D23' })
  useEffect(() => {
    const read = () => {
      const style = getComputedStyle(document.documentElement)
      setColors({
        tick: style.getPropertyValue('--ink-2').trim() || '#73685f',
        grid: style.getPropertyValue('--line').trim() || '#e3d8cb',
        accent: style.getPropertyValue('--accent').trim() || '#B94D23',
        spheres: Object.fromEntries(['biz', 'fin', 'hlt', 'fam', 'grw', 'spi'].map((key) => [key, style.getPropertyValue(`--${key}`).trim()])),
      })
    }
    read()
    const observer = new MutationObserver(read)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [])
  return colors
}

const tipStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--line)',
  borderRadius: 12,
  color: 'var(--ink)',
  fontSize: 13,
}

export function TaskWeekChart({ data }: { data: { label: string; done: number }[] }) {
  const { tick, grid } = useChartInk()
  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} width={28} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tipStyle} formatter={(value) => [String(value ?? 0), 'Закрыто']} />
          <Bar dataKey="done" name="Закрыто" fill="#c4552a" radius={[8, 8, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ExerciseChart({ data }: { data: { date: string; max: number; volume: number }[] }) {
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 text-xs text-muted">Максимальный вес, кг</div>
        <Trend data={data} dataKey="max" color="#c4552a" name="Макс. вес" unit="кг" />
      </div>
      <div>
        <div className="mb-1 text-xs text-muted">Объём, кг</div>
        <Trend data={data} dataKey="volume" color="#3d7ea6" name="Объём" unit="кг" />
      </div>
    </div>
  )
}

function Trend({
  data,
  dataKey,
  color,
  name,
  unit,
}: {
  data: { date: string; max: number; volume: number }[]
  dataKey: 'max' | 'volume'
  color: string
  name: string
  unit: string
}) {
  const { tick, grid } = useChartInk()
  const rows = data.map((row) => ({ ...row, label: formatShort(row.date) }))
  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={18} />
          <YAxis width={36} domain={['dataMin - 2', 'dataMax + 2']} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tipStyle} formatter={(value) => [`${value ?? 0} ${unit}`, name]} />
          <Line type="linear" dataKey={dataKey} name={name} stroke={color} strokeWidth={2.4} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function WeightChart({ data, start }: { data: { date: string; kg: number }[]; start: number }) {
  const { tick, grid } = useChartInk()
  const rows = [...data].sort((a, b) => (a.date < b.date ? -1 : 1)).map((row) => ({ ...row, label: formatShort(row.date) }))
  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis domain={['dataMin - 1', 'dataMax + 1']} width={36} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tipStyle} formatter={(value) => [formatKg(Number(value ?? 0)), 'Вес']} />
          <ReferenceLine y={start} stroke="var(--ink-2)" strokeDasharray="4 4" />
          <Line type="linear" dataKey="kg" name="Вес" stroke="#1d7a4a" strokeWidth={2.4} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CapitalChart({ data }: { data: { date: string; value: number }[] }) {
  const { tick, grid } = useChartInk()
  const rows = data.map((row) => ({ ...row, label: formatShort(row.date) }))
  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={16} />
          <YAxis width={48} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(value) => compactNumber(Number(value))} />
          <Tooltip contentStyle={tipStyle} formatter={(value) => [formatMoney(Number(value ?? 0)), 'В фондах']} />
          <Line type="linear" dataKey="value" name="В фондах" stroke="#3d9a6a" strokeWidth={2.4} dot={false} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MonthMoneyChart({ data }: { data: { label: string; income: number; expense: number }[] }) {
  const { tick, grid } = useChartInk()
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis width={48} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(value) => compactNumber(Number(value))} />
          <Tooltip contentStyle={tipStyle} formatter={(value, name) => [formatMoney(Number(value ?? 0)), String(name)]} />
          <Bar dataKey="income" name="Доходы" fill="#1d7a4a" radius={[6, 6, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="expense" name="Расходы" fill="#c4552a" radius={[6, 6, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function NetWorthChart({ data }: { data: { date: string; net: number }[] }) {
  const { tick, grid } = useChartInk()
  const rows = data.map((row) => ({ ...row, label: formatShort(row.date) }))
  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={16} />
          <YAxis width={52} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(value) => compactNumber(Number(value))} />
          <Tooltip contentStyle={tipStyle} formatter={(value) => [formatMoney(Number(value ?? 0)), 'Капитал']} />
          <Line type="linear" dataKey="net" name="Капитал" stroke="#3d7ea6" strokeWidth={2.4} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function StructurePie({ slices }: { slices: { name: string; value: number; color: string }[] }) {
  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={slices} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} stroke="none" isAnimationActive={false}>
            {slices.map((slice) => (
              <Cell key={slice.name} fill={slice.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={tipStyle} formatter={(value, name) => [formatMoney(Number(value ?? 0)), String(name)]} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export function SleepChart({ data }: { data: { label: string; deep: number; rem: number; core: number; awake: number }[] }) {
  const { tick, grid } = useChartInk()
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={12} />
          <YAxis width={28} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tipStyle} formatter={(value, name) => [`${Number(value ?? 0).toLocaleString('ru-RU')} ч`, String(name)]} />
          <Bar dataKey="deep" name="Глубокий" stackId="sleep" fill="#3d3a8a" isAnimationActive={false} />
          <Bar dataKey="core" name="Базовый" stackId="sleep" fill="#7c5cbf" isAnimationActive={false} />
          <Bar dataKey="rem" name="Быстрый" stackId="sleep" fill="#5b8def" isAnimationActive={false} />
          <Bar dataKey="awake" name="Бодрствование" stackId="sleep" fill="#e8a838" radius={[6, 6, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MetricChart({ data, name, color }: { data: { label: string; value: number }[]; name: string; color: string }) {
  const { tick, grid } = useChartInk()
  return (
    <div className="h-52">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={12} />
          <YAxis width={40} domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tipStyle} formatter={(value) => [String(value ?? 0), name]} />
          <Line type="linear" dataKey="value" name={name} stroke={color} strokeWidth={2.4} dot={{ r: 2 }} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Оценка дня по вечерним итогам. */
export function MoodChart({ data }: { data: { label: string; score: number }[] }) {
  const { tick, grid, accent } = useChartInk()
  return (
    <div className="h-48" data-chart="mood">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis domain={[1, 10]} ticks={[1, 5, 10]} width={24} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tipStyle} formatter={(value) => [String(value ?? 0), 'Оценка дня']} />
          <Line type="monotone" dataKey="score" stroke={accent} strokeWidth={3} dot={{ r: 3, fill: accent }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

const REVIEW_KEYS: [string, string, string][] = [
  ['career', 'biz', 'Бизнес'],
  ['money', 'fin', 'Финансы'],
  ['health', 'hlt', 'Здоровье'],
  ['family', 'fam', 'Семья'],
  ['growth', 'grw', 'Рост'],
  ['spirit', 'spi', 'Духовность'],
]

/** Изменение оценок шести сфер по неделям. */
export function ReviewChart({ data }: { data: Record<string, number | string>[] }) {
  const { tick, grid, spheres } = useChartInk()
  return (
    <div className="h-56" data-chart="review">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke={grid} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis domain={[0, 10]} ticks={[0, 5, 10]} width={24} tick={{ fill: tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={tipStyle} />
          {REVIEW_KEYS.map(([id, key, label]) => (
            <Line key={id} type="monotone" dataKey={id} name={label} stroke={spheres[key] || tick} strokeWidth={2.5} dot={{ r: 2.5 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
