import { useEffect, useRef } from 'react'

/** Сохраняет значение через 400 мс после последнего изменения и сразу при сворачивании страницы. */
export function useAutosave<T>(value: T, saved: T, save: (value: T) => void) {
  const latest = useRef({ value, saved, save })
  useEffect(() => {
    latest.current = { value, saved, save }
  })
  useEffect(() => {
    if (JSON.stringify(value) === JSON.stringify(saved)) return
    const timer = window.setTimeout(() => save(value), 400)
    return () => window.clearTimeout(timer)
  }, [value, saved, save])
  useEffect(() => {
    const flush = () => {
      const { value: v, saved: s, save: fn } = latest.current
      if (JSON.stringify(v) !== JSON.stringify(s)) fn(v)
    }
    const hide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', flush)
    return () => {
      flush()
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', flush)
    }
  }, [])
}
