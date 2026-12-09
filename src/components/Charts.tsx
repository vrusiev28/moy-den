import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { compactNumber, formatKg, formatMoney, formatShort } from '../lib/format.ts'

function useChartInk() {
  const [colors, setColors] = useState({ tick: '#73685f', grid: '#e3d8cb' })
  useEffect(() => {
    const read = () => {
      const style = getComputedStyle(document.documentElement)
      setColors({
        tick: style.getPropertyValue('--muted').trim() || '#73685f',
        grid: style.getPropertyValue('--line').trim() || '#e3d8cb',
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
  background: 'var(--paper-2)',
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
          <ReferenceLine y={start} stroke="var(--muted)" strokeDasharray="4 4" />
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
          <Tooltip contentStyle={tipStyle} formatter={(value) => [formatMoney(Number(value ?? 0)), 'Капитал']} />
          <Line type="linear" dataKey="value" name="Капитал" stroke="#3d9a6a" strokeWidth={2.4} dot={false} connectNulls isAnimationActive={false} />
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
