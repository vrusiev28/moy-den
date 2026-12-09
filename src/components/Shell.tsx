import { useCallback, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, Ellipsis, Plus, Sprout, Sun, SquareKanban } from 'lucide-react'
import { cx } from '../lib/format.ts'
import { FabContext } from '../lib/fab.tsx'
import type { FabHandler } from '../lib/fab.tsx'
import { useApp } from '../store.tsx'
import { TaskForm } from './TaskForm.tsx'
import { Sheet } from './ui.tsx'

const TABS = [
  { to: '/', label: 'Сегодня', icon: Sun, end: true },
  { to: '/calendar', label: 'Календарь', icon: CalendarDays, end: false },
  { to: '/board', label: 'Доска', icon: SquareKanban, end: false },
  { to: '/growth', label: 'Рост', icon: Sprout, end: false },
  { to: '/more', label: 'Ещё', icon: Ellipsis, end: false },
]

const GROWTH_ROUTES = ['/growth', '/wheel', '/stats']
const MORE_ROUTES = ['/more', '/settings', '/finance', '/health', '/workouts']

export function Shell() {
  const location = useLocation()
  const { today } = useApp()
  const [handler, setHandler] = useState<FabHandler>(null)
  const [newTask, setNewTask] = useState(false)
  const register = useCallback((next: FabHandler) => setHandler(next), [])
  const path = location.pathname

  const isActive = (tab: (typeof TABS)[number], navActive: boolean) => {
    if (tab.to === '/growth') return GROWTH_ROUTES.some((r) => path.startsWith(r))
    if (tab.to === '/more') return MORE_ROUTES.some((r) => path.startsWith(r))
    return navActive
  }

  return (
    <FabContext.Provider value={register}>
      <div className="min-h-dvh bg-bg text-ink">
        <div className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-gradient-to-b from-bg to-transparent" />
        <main
          key={path}
          className="screen-in mx-auto w-full max-w-3xl px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[calc(112px+env(safe-area-inset-bottom))]"
        >
          <Outlet />
        </main>
        <nav className="fixed inset-x-4 bottom-[max(12px,calc(env(safe-area-inset-bottom)-10px))] z-40 mx-auto flex max-w-3xl items-center gap-3">
          <div className="glass flex h-16 flex-1 items-center justify-between rounded-full px-2">
            {TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive: nav }) => {
                  const on = isActive(tab, nav)
                  return cx(
                    'ease-ios flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-full transition-[background-color,color,transform] duration-200 active:scale-95',
                    on ? 'w-[66px] bg-ink/[.07] text-accent' : 'w-[60px] text-ink2',
                  )
                }}
              >
                {({ isActive: nav }) => {
                  const on = isActive(tab, nav)
                  return (
                    <>
                      <tab.icon className="size-6" strokeWidth={on ? 2.25 : 1.75} />
                      <span className={cx('text-[11px] leading-[14px]', on ? 'font-bold' : 'font-semibold')}>{tab.label}</span>
                    </>
                  )
                }}
              </NavLink>
            ))}
          </div>
          <button
            type="button"
            onClick={() => (handler ? handler.fn() : setNewTask(true))}
            aria-label={handler?.label ?? 'Добавить задачу'}
            className="shadow-glass grid size-16 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-transform duration-150 active:scale-90"
          >
            <Plus className="size-7" strokeWidth={2.5} />
          </button>
        </nav>
        <Sheet open={newTask} title="Новая задача" onClose={() => setNewTask(false)}>
          {newTask ? <TaskForm presetDate={today} onClose={() => setNewTask(false)} /> : null}
        </Sheet>
      </div>
    </FabContext.Provider>
  )
}
