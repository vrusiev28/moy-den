import { Link } from 'react-router-dom'
import { ChevronRight, Dumbbell, HeartPulse, Lock, Moon, Settings, Sun, Wallet } from 'lucide-react'
import { darkActive } from '../lib/theme.ts'
import { useApp } from '../store.tsx'

export function MorePage() {
  const { setTheme, state } = useApp()
  const dark = darkActive()
  const links = [
    { to: '/finance', title: 'Финансы', text: 'Кошельки, цели и операции. Вход по PIN', Icon: Wallet, lock: true },
    { to: '/health', title: 'Здоровье', text: 'Сон, пульс, шаги, вес', Icon: HeartPulse, lock: false },
    ...(state.settings.showSport ? [{ to: '/workouts', title: 'Спорт', text: 'Тренировки и тоннаж', Icon: Dumbbell, lock: false }] : []),
    { to: '/settings', title: 'Настройки', text: 'Резервная копия, примеры, раздел «Спорт»', Icon: Settings, lock: false },
  ]
  return (
    <div data-screen="more">
      <h1 className="t-title">Ещё</h1>
      <div className="mt-5 space-y-3">
        {links.map(({ to, title, text, Icon, lock }) => (
          <Link key={to} to={to} className="flex min-h-[72px] items-center gap-4 rounded-card bg-surface px-5 py-4 shadow-card transition-transform duration-150 active:scale-[.97]">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
              <Icon size={22} strokeWidth={2} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="t-card flex items-center gap-1.5">
                {title}
                {lock ? <Lock size={13} className="text-ink3" /> : null}
              </span>
              <span className="t-small block text-ink2">{text}</span>
            </span>
            <ChevronRight className="text-ink3" size={20} />
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setTheme(dark ? 'light' : 'dark')}
          className="flex min-h-[72px] w-full items-center gap-4 rounded-card bg-surface px-5 py-4 text-left shadow-card transition-transform duration-150 active:scale-[.97]"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
            {dark ? <Sun size={22} /> : <Moon size={22} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-card block">Тема</span>
            <span className="t-small block text-ink2">{dark ? 'Сейчас тёмная — переключить на светлую' : 'Сейчас светлая — переключить на тёмную'}</span>
          </span>
        </button>
      </div>
    </div>
  )
}
