import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

const LINKS = [
  { to: '/finance', title: 'Финансы 🔒', text: 'Фонды и общий капитал. Вход по PIN, суммы скрыты' },
  { to: '/health', title: 'Здоровье', text: 'Сон, пульс, шаги и данные с Apple Watch' },
  { to: '/wheel', title: 'Колесо жизни', text: 'Оценки сфер и доля закрытых задач' },
  { to: '/stats', title: 'Прогресс', text: 'Серии, недели и тепловая карта' },
  { to: '/settings', title: 'Настройки', text: 'Тема, резервная копия, примеры' },
]

export function MorePage() {
  return (
    <div data-screen="more">
      <h1 className="font-display text-2xl">Ещё</h1>
      <p className="mt-1 text-sm text-muted">Дневник, сферы жизни и то, как идёт неделя.</p>
      <div className="mt-4 space-y-2">
        {LINKS.map((link) => (
          <Link key={link.to} to={link.to} className="flex items-center justify-between rounded-3xl border border-line bg-paper2 px-4 py-4">
            <span>
              <span className="block font-semibold">{link.title}</span>
              <span className="mt-1 block text-sm text-muted">{link.text}</span>
            </span>
            <ChevronRight className="text-muted" />
          </Link>
        ))}
      </div>
    </div>
  )
}
