import { useEffect, useState } from 'react'
import { bisZumEnde, laufendeAktionen, type Preisaktion } from '@shared/preisaktion.ts'
import { loadJson } from './data.ts'

let aktionenPromise: Promise<Preisaktion[]> | undefined

/** `aktionen.json` (klein, erst mit dem Panel geladen); fehlt sie, gibt es keine Aktion. */
export function loadAktionen(): Promise<Preisaktion[]> {
  aktionenPromise ??= loadJson<Preisaktion[]>('aktionen.json').catch(() => [])
  return aktionenPromise
}

/**
 * Die laufenden Preisaktionen eines Titels. Das Ende prüft die Uhr des Besuchers (nicht der Bau): Läuft eine Aktion ab,
 * während das Panel offen ist, zeichnet ein Wecker zum Ende neu, und der Aktionsbereich verschwindet.
 */
export function useLaufendeAktionen(titleId: number): Preisaktion[] {
  const [alle, setAlle] = useState<Preisaktion[]>([])
  const [, setTakt] = useState(0)
  useEffect(() => {
    let alive = true
    loadAktionen().then((a) => alive && setAlle(a))
    return () => {
      alive = false
    }
  }, [])
  const jetzt = Date.now()
  const eigene = alle.filter((a) => a.titleIds.includes(titleId))
  const warten = bisZumEnde(eigene, jetzt)
  useEffect(() => {
    /* setTimeout hält höchstens ~24,8 Tage; länger laufende Aktionen prüft der nächste Seitenaufruf. */
    if (warten === undefined || warten > 2 ** 31 - 1) return
    const wecker = window.setTimeout(() => setTakt((n) => n + 1), warten)
    return () => window.clearTimeout(wecker)
  }, [warten])
  return laufendeAktionen(eigene, titleId, jetzt)
}
