import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { cx } from '../lib/format.ts'

const GROWTH_TABS = [
  { to: '/growth', label: 'Привычки', end: true },
  { to: '/growth/goals', label: 'Цели', end: false },
  { to: '/growth/reflect', label: 'Итог дня', end: false },
  { to: '/growth/blog', label: 'Блог', end: false },
  { to: '/wheel', label: 'Колесо', end: false },
  { to: '/growth/review', label: 'Разбор', end: false },
  { to: '/growth/time', label: 'Время', end: false },
  { to: '/growth/why', label: 'Зачем', end: false },
  { to: '/stats', label: 'Прогресс', end: false },
]

/** Горизонтальные чипы-вкладки раздела «Рост». */
export function GrowthTabs() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [])
  return (
    <nav ref={ref} aria-label="Раздел «Рост»" className="no-scrollbar -mx-5 mb-4 flex gap-1.5 overflow-x-auto px-5">
      {GROWTH_TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            cx(
              't-small flex min-h-11 shrink-0 items-center rounded-full px-4 font-semibold transition-colors',
              isActive ? 'bg-ink text-bg' : 'bg-bg2 text-ink2',
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
