import type { Release } from '../../shared/types.ts'
import type { Bestand } from '../../tools/daten-detektiv/laden.ts'
import { laeuftOhneLebenszeichen } from '../../tools/daten-detektiv/regeln-termine.ts'

/** Wie viele Slugs die Warnzeile nennt; die ganze Liste steht jeweils im Ergebnis. */
export const WARNUNG_SLUGS = 5

export interface LebenszeichenStand {
  /** Wöchentliche Releases mit Status „läuft“ (der Nenner der Regel DD-10). */
  geprueft: number
  /** Kennungen der Releases ohne Beobachtung in den letzten 60 Tagen, in Reihenfolge des Bestands. */
  slugs: string[]
  /** `⚠ WARNUNG …`-Zeile für `tools/commit-data.sh`; leer ohne Treffer. */
  zeile: string
}

/**
 * Regel DD-10 des Daten-Detektivs (`laeuftOhneLebenszeichen`) am gebauten Bestand: „läuft“, aber seit über 60 Tagen keine Folge beobachtet —
 * der Kalender kündigt dann Woche für Woche Folgen an, die niemand belegt. Nur eine Warnung (Sicherheit der Regel 0,5, Stichprobe 08.10.2026):
 * eine Reihe ohne Beobachtung läuft oft wirklich (Anbieter ohne Abruf), darum stellt sie keinen Titel zurück.
 */
export function lebenszeichenStand(releases: Release[], heute: string): LebenszeichenStand {
  const regel = laeuftOhneLebenszeichen({ heute, releases, events: [], titles: [] } as unknown as Bestand)
  const slugs = regel.treffer.map((t) => t.schluessel)
  const genannt = slugs.slice(0, WARNUNG_SLUGS).join(', ')
  const zeile = slugs.length ? `⚠ WARNUNG Läuft ohne Lebenszeichen: ${slugs.length} von ${regel.geprueft} laufenden Wochenreihen ohne beobachtete Folge seit 60 Tagen (${genannt}${slugs.length > WARNUNG_SLUGS ? ', …' : ''}) — DD-10, Liste: npm run detektiv -- --nur DD-10` : ''
  return { geprueft: regel.geprueft, slugs, zeile }
}
