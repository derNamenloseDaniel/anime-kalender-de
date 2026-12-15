/**
 * **Wie viel einer Serie verpasst ist** (Karte im Reiter „Verpasst?“): Bezugszahl und Stufe nach Anteil.
 *
 * Bezug ist die Gesamtfolgenzahl des Titels (`Title.episodes`), wenn sie bekannt und plausibel ist (nicht kleiner als die neueste erschienene
 * Folge), sonst die neueste erschienene Folge. Eine Zahl wird nie erfunden: ohne beides gibt es keinen Bezug und keine Stufe.
 */

/** Obergrenzen (ausschließlich) der Stufen 1 bis 3 als Anteil der Bezugsfolgen; ab der letzten gilt Stufe 4. */
export const ANTEIL_SCHWELLEN = [0.25, 0.5, 0.75] as const

/** 1 gelb (wenig verpasst) bis 4 rot (fast alles verpasst). */
export type AnteilStufe = 1 | 2 | 3 | 4

export interface Bezug {
  zahl: number
  /** `gesamt`: Folgenzahl des Titels; `erschienen`: nur die bisher erschienenen Folgen. */
  art: 'gesamt' | 'erschienen'
}

export function bezugFolgen(gesamt: number | undefined, erschienen: number): Bezug | undefined {
  if (gesamt && Number.isFinite(gesamt) && gesamt >= erschienen && gesamt >= 1) return { zahl: gesamt, art: 'gesamt' }
  return erschienen >= 1 ? { zahl: erschienen, art: 'erschienen' } : undefined
}

/** Stufe nach Anteil; `undefined` ohne Bezug. Mehr offen als der Bezug (Daten widersprechen sich) gilt als Stufe 4. */
export function anteilStufe(anzahl: number, bezug: Bezug | undefined): AnteilStufe | undefined {
  if (!bezug || anzahl < 1) return undefined
  const anteil = anzahl / bezug.zahl
  return anteil < ANTEIL_SCHWELLEN[0] ? 1 : anteil < ANTEIL_SCHWELLEN[1] ? 2 : anteil < ANTEIL_SCHWELLEN[2] ? 3 : 4
}
