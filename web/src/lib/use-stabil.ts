import { useLayoutEffect, useRef, useState } from 'react'

type Rueckrufe = Record<string, (...a: never[]) => unknown>

/**
 * Dieselben Funktionen bei jedem Zeichnen; jede ruft die jüngste Fassung von `rueckrufe`. Nur so bleiben gemerkte Kacheln (`db-karte-gemerkt.tsx`)
 * stehen, und ein Tipp auf eine lange nicht gezeichnete Kachel arbeitet trotzdem mit der jetzigen Adresse. Die Namen stehen beim ersten Zeichnen fest.
 */
export function useStabil<T extends Rueckrufe>(rueckrufe: T): T {
  const letzte = useRef(rueckrufe)
  useLayoutEffect(() => {
    letzte.current = rueckrufe
  })
  const [fest] = useState(() => Object.fromEntries(Object.keys(rueckrufe).map((name) => [name, (...a: never[]) => letzte.current[name]!(...a)])) as T)
  return fest
}
