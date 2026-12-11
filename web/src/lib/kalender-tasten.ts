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
