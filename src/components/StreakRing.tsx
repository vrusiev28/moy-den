import { Flame } from 'lucide-react'
import type { SphereKey } from '../lib/sphereKey.ts'

/** Кольцо серии/прогресса привычки: трек line, дуга цвета сферы, в центре огонь. */
export function StreakRing({ days, goal, sphere, lit, hop }: { days: number; goal: number; sphere: SphereKey; lit?: boolean; hop?: boolean }) {
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <div data-sphere={sphere} className="relative size-16 shrink-0">
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--line)" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke="var(--s)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(days / Math.max(goal, 1), 1))}
          style={{ transition: 'stroke-dashoffset 600ms var(--ease-out-expo)' }}
        />
      </svg>
      <Flame
        className={`absolute inset-0 m-auto size-6 ${lit ? 'text-accent' : 'text-ink3'} ${hop ? 'hop' : ''}`}
        fill={lit ? 'currentColor' : 'none'}
        strokeWidth={2}
      />
    </div>
  )
}
