import { useEffect, useState } from 'react'
import { ladeSuchVarianten } from './search.ts'

/** Lädt das Paket für Zusatzwörter und Kürzel, sobald gesucht wird; wahr, wenn es da ist. Der Wert gehört in die Abhängigkeiten der Suche, damit sie dann neu rechnet. */
export function useSuchVarianten(suche: string): boolean {
  const [da, setDa] = useState(false)
  useEffect(() => {
    if (suche && !da) void ladeSuchVarianten().then(setDa)
  }, [da, suche])
  return da
}
