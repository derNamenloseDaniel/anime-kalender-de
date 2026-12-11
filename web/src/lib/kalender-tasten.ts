/** Reine Entscheidung der Kalender-Tastenkürzel (← → T) in Wochen- und Monatsansicht; der Hook in App.tsx ruft sie nur auf. */
import { addDays, addMonths } from '@shared/time.ts'

export type KalenderSprung = 'zurueck' | 'vor' | 'heute'

export interface KalenderTaste {
  key: string
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
}

/** Welcher Sprung gehört zur Taste? Nur in Woche und Monat und nie mit Alt, Strg, Befehl oder Umschalt (Browserkürzel wie Alt+← oder Strg+T); sonst `undefined`. */
export function tasteZuSprung(e: KalenderTaste, ansicht: string): KalenderSprung | undefined {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return undefined
  if (ansicht !== 'woche' && ansicht !== 'monat') return undefined
  if (e.key === 'ArrowLeft') return 'zurueck'
  if (e.key === 'ArrowRight') return 'vor'
  if (e.key.toLowerCase() === 't') return 'heute'
  return undefined
}

/** Neues Datum nach einem Sprung: Woche ±7 Tage, Monat ±1 Monat, „heute“ das übergebene heutige Datum; ohne Sprung `undefined` (nichts tun). */
export function zielDatum(sprung: KalenderSprung | undefined, ansicht: string, datum: string, heute: string): string | undefined {
  if (!sprung) return undefined
  const monat = ansicht === 'monat'
  if (sprung === 'zurueck') return monat ? addMonths(datum, -1) : addDays(datum, -7)
  if (sprung === 'vor') return monat ? addMonths(datum, 1) : addDays(datum, 7)
  return heute
}

/** Ist das fokussierte Element ein Eingabefeld (input, textarea, select)? Dann gehören die Tasten dem Feld. */
export function istEingabeElement(tagName: string | undefined): boolean {
  const tag = tagName?.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select'
}

/** Die ganze Entscheidung des Tasten-Hooks: nichts bei Eingabefokus oder offenem Titel, sonst Sprung und `navigate({ date })`. */
export function behandleTaste(
  e: KalenderTaste,
  aktivTag: string | undefined,
  route: { view: string; date: string; title?: number },
  heute: string,
  navigate: (ziel: { date: string }) => void,
): void {
  if (istEingabeElement(aktivTag)) return
  if (route.title) return
  const ziel = zielDatum(tasteZuSprung(e, route.view), route.view, route.date, heute)
  if (ziel === undefined) return
  navigate({ date: ziel })
}
