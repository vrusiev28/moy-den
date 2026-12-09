import type { ThemeChoice } from '../types.ts'

export function applyTheme(choice: ThemeChoice): void {
  const dark = choice === 'dark' || (choice !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  localStorage.setItem('moy-den-theme', choice)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#131110' : '#F6F2EC')
}

export function darkActive(): boolean {
  return document.documentElement.classList.contains('dark')
}
