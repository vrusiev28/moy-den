/** Связь сфер колеса жизни с цветами дизайн-системы (data-sphere). */
export type SphereKey = 'biz' | 'fin' | 'hlt' | 'fam' | 'grw' | 'spi' | 'oth'

const KEYS: Record<string, SphereKey> = {
  career: 'biz',
  money: 'fin',
  health: 'hlt',
  family: 'fam',
  growth: 'grw',
  spirit: 'spi',
}

export function sphereKey(id: string | undefined): SphereKey {
  return KEYS[id ?? ''] ?? 'oth'
}

/** Шесть основных сфер (для полоски на «Сегодня» и воскресного разбора). */
export const MAIN_SPHERES: { id: string; key: SphereKey; label: string }[] = [
  { id: 'career', key: 'biz', label: 'Бизнес' },
  { id: 'money', key: 'fin', label: 'Финансы' },
  { id: 'health', key: 'hlt', label: 'Здоровье' },
  { id: 'family', key: 'fam', label: 'Семья' },
  { id: 'growth', key: 'grw', label: 'Рост' },
  { id: 'spirit', key: 'spi', label: 'Духовность' },
]

const GOAL_KEYS: Record<string, SphereKey> = {
  'goal-capital': 'fin',
  'goal-car': 'grw',
  'goal-flat': 'fam',
  'goal-trip': 'spi',
}
const CYCLE: SphereKey[] = ['fin', 'grw', 'fam', 'spi', 'biz', 'hlt']

export function goalKey(goalId: string, index: number): SphereKey {
  return GOAL_KEYS[goalId] ?? CYCLE[index % CYCLE.length]
}
