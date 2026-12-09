import { useRef } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { CalendarDays, Columns3, Dumbbell, Ellipsis, Moon, Sun, Wallet } from 'lucide-react'
import { cx } from '../lib/format.ts'
import { darkActive } from '../lib/theme.ts'
import { useApp } from '../store.tsx'

const TABS = [
  { to: '/', label: 'Сегодня', icon: Sun, end: true },
  { to: '/calendar', label: 'Календарь', icon: CalendarDays, end: false },
  { to: '/board', label: 'Доска', icon: Columns3, end: false },
  { to: '/workouts', label: 'Спорт', icon: Dumbbell, end: false },
  { to: '/more', label: 'Ещё', icon: Ellipsis, end: false },
]

export function Shell() {
  const navigate = useNavigate()
  const location = useLocation()
  const { setTheme } = useApp()
  const timer = useRef<number | null>(null)
  const moreActive = ['/more', '/wheel', '/stats', '/settings', '/health', '/finance'].includes(location.pathname)

  const openFinance = () => navigate('/finance')

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between py-3">
          <button
            type="button"
            className="text-left select-none"
            onPointerDown={() => {
              timer.current = window.setTimeout(openFinance, 650)
            }}
            onPointerUp={() => {
              if (timer.current) window.clearTimeout(timer.current)
            }}
            onPointerLeave={() => {
              if (timer.current) window.clearTimeout(timer.current)
            }}
            onContextMenu={(event) => {
              event.preventDefault()
              openFinance()
            }}
          >
            <div className="font-display text-lg leading-none">Мой день</div>
            <div className="mt-1 text-[11px] text-muted">личный планер</div>
          </button>
          <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Финансы"
            className="grid size-10 place-items-center rounded-full border border-line bg-paper2"
            onClick={openFinance}
          >
            <Wallet size={18} />
          </button>
          <button
            type="button"
            aria-label="Переключить тему"
            className="grid size-10 place-items-center rounded-full border border-line bg-paper2"
            onClick={() => setTheme(darkActive() ? 'light' : 'dark')}
          >
            {darkActive() ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl px-4 pt-4 pb-[calc(5.4rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-3xl grid-cols-5">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                cx(
                  'flex flex-col items-center gap-1 py-2 text-[11px] font-medium',
                  (tab.to === '/more' ? moreActive || isActive : isActive) ? 'text-accent' : 'text-muted',
                )
              }
            >
              <tab.icon size={20} />
              {tab.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
