import { createContext, useContext, useEffect, useLayoutEffect, useRef } from 'react'

export type FabHandler = { label: string; fn: () => void } | null

export const FabContext = createContext<(handler: FabHandler) => void>(() => {})

/** Страница регистрирует действие круглой кнопки «+» в нижнем меню. */
export function useFab(label: string, fn: () => void) {
  const set = useContext(FabContext)
  const ref = useRef(fn)
  useLayoutEffect(() => {
    ref.current = fn
  })
  useEffect(() => {
    set({ label, fn: () => ref.current() })
    return () => set(null)
  }, [label, set])
}
