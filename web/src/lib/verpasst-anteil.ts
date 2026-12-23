/**
 * **Wie viel einer Serie verpasst ist** (Karte im Reiter „Verpasst?“): Bezugszahl und Stufe nach Anteil.
 *
 * Bezug ist immer die neueste erschienene Folge: Verpassen lässt sich nur, was erschienen ist (Daniel, 22.12.2026: Black Clover, Staffel 2, zeigte
 * „von 13“ bei 7 erschienenen Folgen). Die Gesamtfolgenzahl des Titels (`Title.episodes`) entscheidet nur den Wortlaut: Ist sie erreicht, heißt es
 * „von 12“, sonst „von 7 erschienenen“. Ohne erschienene Folge gibt es keinen Bezug und keine Stufe.
 */

/** Obergrenzen (ausschließlich) der Stufen 1 bis 3 als Anteil der Bezugsfolgen; ab der letzten gilt Stufe 4. */
export const ANTEIL_SCHWELLEN = [0.25, 0.5, 0.75] as const

/** 1 gelb (wenig verpasst) bis 4 rot (fast alles verpasst). */
export type AnteilStufe = 1 | 2 | 3 | 4

export interface Bezug {
  zahl: number
  /** `gesamt`: alle Folgen des Titels sind erschienen; `erschienen`: bisher erschienene Folgen (Staffel läuft oder Gesamtzahl unbekannt). */
  art: 'gesamt' | 'erschienen'
}

export function bezugFolgen(gesamt: number | undefined, erschienen: number): Bezug | undefined {
  return erschienen >= 1 ? { zahl: erschienen, art: gesamt === erschienen ? 'gesamt' : 'erschienen' } : undefined
}

/** Stufe nach Anteil; `undefined` ohne Bezug. Mehr offen als der Bezug (Daten widersprechen sich) gilt als Stufe 4. */
export function anteilStufe(anzahl: number, bezug: Bezug | undefined): AnteilStufe | undefined {
  if (!bezug || anzahl < 1) return undefined
  const anteil = anzahl / bezug.zahl
  return anteil < ANTEIL_SCHWELLEN[0] ? 1 : anteil < ANTEIL_SCHWELLEN[1] ? 2 : anteil < ANTEIL_SCHWELLEN[2] ? 3 : 4
}
