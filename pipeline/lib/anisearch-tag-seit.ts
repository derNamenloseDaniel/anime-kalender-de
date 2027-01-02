/**
 * **Seit wann nennt aniSearch den Tag einer Ausgabe?** (N194, 28.12.2026) Eine Verschiebung schlägt den aniSearch-Tag, wenn er älter ist als sie
 * (`verschobenNachAniSearch`). Bekannt war die Erstsichtung nur bei Terminen, die es im Kalender schon gab; ein neuer Eintrag stand deshalb auf dem
 * überholten Tag (Takamine Vol. 3: aniSearch seit dem 13.12. „14.05.“, Tabelle vom 19.12. „19.03.“).
 *
 * Gemerkt wird je Artikel in `data/anisearch-artikel.json` (`tag`, `tagSeit`), nur solange der Tag bevorsteht. `fetch-anisearch-artikel.ts` schreibt es in
 * jedem Lauf aus `data/disc-ausgaben.json` fort, ohne Abruf.
 */
import { addDays } from '../../shared/time.ts'

export interface TagStand {
  /** Der Tag, den aniSearch zuletzt für die Ausgabe nannte. */
  tag?: string
  /** Erster Lauf, in dem dieser Tag dort stand; fehlt, wenn das nicht bekannt ist. */
  tagSeit?: string
  /** Tage, die aniSearch vorher für die Ausgabe nannte, der jüngste zuletzt (`disc-anisearch-weiter.ts`). */
  tageVorher?: string[]
}

/** So lange nach dem Tag bleibt er gemerkt: Eine Ausgabe wird oft erst kurz nach ihrem Termin verschoben. */
export const TAG_RUECKBLICK = 30

/** Der fortgeschriebene Stand. Ein Artikel ohne gemerkten Tag (`alt` ohne `tag`) kann ihn schon länger nennen: dann bleibt offen, seit wann. */
export function tagStand(alt: TagStand | undefined, datum: string | undefined, heute: string): TagStand {
  if (!datum || datum < addDays(heute, -TAG_RUECKBLICK)) return {}
  const frueher = [...new Set([...(alt?.tageVorher ?? []), ...(alt?.tag ? [alt.tag] : [])])].filter((t) => t !== datum)
  const tageVorher = frueher.length ? { tageVorher: frueher } : {}
  if (alt?.tag === datum) return { tag: datum, ...(alt.tagSeit ? { tagSeit: alt.tagSeit } : {}), ...tageVorher }
  return !alt || alt.tag ? { tag: datum, tagSeit: heute, ...tageVorher } : { tag: datum }
}

/** Schreibt den Stand aller Artikel fort. Der Tag steht vorn im Eintrag, getrennt von `fetchedAt`, das jeder Abruf ändert. */
export function tageFortschreiben<T extends TagStand>(vorher: Readonly<Record<string, T>>, bestand: Record<string, T>, tage: ReadonlyMap<string, { datum?: string }>, heute: string): number {
  let gewechselt = 0
  for (const [nr, eintrag] of Object.entries(bestand)) {
    const alt = vorher[nr]
    const neu = tagStand(alt, tage.get(nr)?.datum, heute)
    if (alt?.tag && neu.tag && alt.tag !== neu.tag) gewechselt++
    const { tag: _tag, tagSeit: _seit, tageVorher: _vorher, ...rest } = eintrag
    bestand[nr] = { ...neu, ...rest } as T
  }
  return gewechselt
}
