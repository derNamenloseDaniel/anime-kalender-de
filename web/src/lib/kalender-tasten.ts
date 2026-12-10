/** Reine Entscheidung der Kalender-Tastenkürzel (← → T) in Wochen- und Monatsansicht; der Hook in App.tsx ruft sie nur auf. */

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
