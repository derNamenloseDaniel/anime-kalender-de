import type { NewsEintrag } from './types.ts'

/** Was die Kopfdatei der News nicht trägt: das Kino und die Meldungen der übrigen Tage. Die Seite holt die Datei, sobald ihr größtes Bild zu sehen ist. */
export const NEWS_REST = 'news-rest'

/** Zahl der Meldungen je Gruppe (`gruppeVon`). */
export type NewsZahlen = Record<string, number>

/**
 * Was „News“ über die Meldungen in `news-rest.json` schon beim Öffnen wissen muss (gebaut in `pipeline/lib/news-kopf-teilen.ts`). Trägt ein Datensatz dieses Feld,
 * sind seine Meldungen nur ein Anfang: die großen Kacheln und die neueste Ausgabe.
 */
export interface NewsErst {
  /** An diesen Tagen (einschließlich) stehen alle großen Kacheln in der Kopfdatei. */
  von: string
  bis: string
  /** Ab diesem Tag trägt die Kopfdatei jede Meldung; von älteren Tagen nur einzelne. */
  ab: string
  /** Für die Zahlen an den Filtern: je Tag die Meldungen je Gruppe, `ecchi` für die ausgeblendeten Titel. */
  zahlen: { tag: string; offen?: NewsZahlen; ecchi?: NewsZahlen }[]
  /** So viele Filme trägt das Karussell am Tag `von`. */
  kino: number
  /** Die Stellen der Einträge in der ganzen Liste, aufsteigend (`fuegeEin`). */
  plaetze: number[]
}

/** Ob die großen Kacheln an diesem Tag aus der Kopfdatei allein stimmen. */
export const erstReicht = (erst: NewsErst, heute: string): boolean => heute >= erst.von && heute <= erst.bis

/** Die Meldungen je Gruppe ab dem Tag `grenze`. */
export function zaehleErst(erst: NewsErst, grenze: string, mitEcchi: boolean): Map<string, number> {
  const zahl = new Map<string, number>()
  for (const { tag, offen, ecchi } of erst.zahlen) {
    if (tag < grenze) continue
    for (const teil of mitEcchi ? [offen, ecchi] : [offen]) for (const [g, n] of Object.entries(teil ?? {})) zahl.set(g, (zahl.get(g) ?? 0) + n)
  }
  return zahl
}

/** Beide Teile wieder in der Reihenfolge der ganzen Liste. */
export function fuegeEin(erste: readonly NewsEintrag[], rest: readonly NewsEintrag[], plaetze: readonly number[]): NewsEintrag[] {
  const liste = [...rest]
  plaetze.forEach((platz, i) => liste.splice(platz, 0, erste[i]!))
  return liste
}
