import { startTransition, useEffect, useState } from 'react'
import { fuegeWoche, type WochenErst, type WochenRest } from '@shared/wochen-teil.ts'
import { wocheDeckt } from '@shared/wochen-datei.ts'
import { entpackeKachel } from '@shared/wochen-packen.ts'
import { loadJson, loadWochenStart, wochenPaar, wochenStart, type WochenStart } from './data.ts'
import { ecchiZeigen } from './ecchi.ts'
import { activeFilterCount } from './filters.ts'
import { kalenderFilter } from './kalender-filter.ts'
import { listenfilterLesen } from './kalender-listen-speicher.ts'
import { gemerkt } from './lade-neuversuch.ts'
import { BERUEHRUNG } from './lesestelle.ts'
import { nachSprung } from './reiter-stelle.ts'
import type { AppRoute } from './router.ts'
import { speicherLesen } from './speicher.ts'

/**
 * **Der Rest der Woche** (`shared/wochen-teil.ts`): Die Startdatei trägt heute und die nächsten Tage. Was darüber hinausgeht, holt die Seite nach dem ersten Bild;
 * bis dahin zeigt die Woche für diese Tage ihre Zahlen und Plätze (`TagPlatz`), nie „kein Termin“.
 */

/** Startdatei und ihr Rest zusammen. */
export async function ganzeWoche(w: WochenStart): Promise<WochenStart> {
  if (!w.teil.erst) return w
  const { rest } = wochenPaar(w.von)
  return gemerkt(rest, () => loadJson<WochenRest>(`${rest}.json`).then((r) => wochenStart(fuegeWoche(w.teil, entpackeKachel(r) as WochenRest), w.data.meta)))
}

/**
 * Ob die Startdatei für den ersten Blick reicht: Heute steht ganz darin, und nichts ist gefiltert (die Zahlen der übrigen Tage gelten nur für die Vorgabe).
 * Das Skript im Kopf holt sonst gleich beide Dateien (`tools/vite-vorladen.ts`).
 */
export function erstReicht(erst: WochenErst, heute: string, filters: AppRoute['filters']): boolean {
  if (heute < erst.von || heute > erst.bis || ecchiZeigen() || speicherLesen('tvAus') === '1') return false
  return activeFilterCount(kalenderFilter(filters, listenfilterLesen())) === 0
}

/** Der Start der Woche für diese Adresse, mit dem Rest nur, wenn der Anfang nicht reicht. */
export async function ladeWochenStart(route: Pick<AppRoute, 'date' | 'filters'>, heute: string): Promise<WochenStart> {
  const w = await loadWochenStart(heute)
  return w.teil.erst && wocheDeckt(w, route.date, heute) && !erstReicht(w.teil.erst, heute, route.filters) ? ganzeWoche(w) : w
}

/** So lange wartet der Rest höchstens auf das erste Bild. */
export const ERSTES_BILD_FRIST_MS = 1500

/** Ruft `los` einmal: bei Bedienung sofort, sonst zwei Bilder des Browsers, nachdem das erste Kartenbild geladen (dann ist es zu sehen) oder gescheitert ist, spätestens nach der Frist. */
export function nachErstemBild(los: () => void, nurBedienung = false): () => void {
  let marke = 0
  const abbau: (() => void)[] = []
  const halt = () => abbau.splice(0).forEach((a) => a())
  const jetzt = () => {
    halt()
    los()
  }
  for (const art of BERUEHRUNG) {
    window.addEventListener(art, jetzt, { passive: true })
    abbau.push(() => window.removeEventListener(art, jetzt))
  }
  if (nurBedienung) return halt
  const gezeichnet = () => (marke ||= requestAnimationFrame(() => (marke = requestAnimationFrame(jetzt))))
  /* `load` und `error` steigen nicht auf, werden aber eingefangen. */
  const beiBild = (e: Event) => (e.target as Element).matches?.('article img') && gezeichnet()
  document.addEventListener('load', beiBild, true)
  document.addEventListener('error', beiBild, true)
  abbau.push(
    () => document.removeEventListener('load', beiBild, true),
    () => document.removeEventListener('error', beiBild, true),
  )
  const frist = window.setTimeout(jetzt, ERSTES_BILD_FRIST_MS)
  abbau.push(() => window.clearTimeout(frist), () => cancelAnimationFrame(marke))
  if ([...document.querySelectorAll<HTMLImageElement>('article img')].some((b) => b.complete)) gezeichnet()
  return halt
}

/**
 * Holt den Rest, sobald der Anfang zu sehen ist (`sichtbar`), und gibt die ganze Woche an `setze`. Scheitert er, laufen die vollen Dateien an; scheitern auch die,
 * versucht es die nächste Bedienung noch einmal.
 */
export function useWochenRest(teil: WochenStart | undefined, sichtbar: boolean, setze: (w: WochenStart) => void, starteVoll: () => void): void {
  const [versuche, setVersuche] = useState(0)
  useEffect(() => {
    if (!teil?.teil.erst || !sichtbar) return
    let aus = false
    const hole = () =>
      void ganzeWoche(teil).then(
        (w) => nachSprung(() => aus || startTransition(() => setze(w))),
        () => {
          starteVoll()
          if (!aus) setVersuche((n) => n + 1)
        },
      )
    const halt = nachErstemBild(hole, versuche > 0)
    return () => {
      aus = true
      halt()
    }
  }, [teil, sichtbar, setze, starteVoll, versuche])
}
