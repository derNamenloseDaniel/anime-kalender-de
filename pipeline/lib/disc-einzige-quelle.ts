/**
 * **Ist eine aniSearch-Artikelseite die einzige Quelle eines Disc-Termins, gilt der Tag, den sie heute nennt** (02.01.2027, Memories: gezeigt 18.11., die Seite nannte den 19.11.).
 *
 * Der Tag kam aus dieser Seite; verlässt sie ihn, trägt ihn niemand mehr. `disc-anisearch-datum.ts` sah diese Termine nie: Er ordnet über die Bandnummer zu (Filme und
 * Gesamtausgaben haben keine) und misst aniSearch am Lesetag einer anderen Quelle, die es hier nicht gibt. `disc-anisearch-weiter.ts` braucht das Gedächtnis `tageVorher`, das
 * 30 Tage nach dem Termin endet. Hier verbindet die Artikelnummer, deshalb gilt auch ein früherer Tag und einer in der Vergangenheit.
 *
 * Ein Platzhalter (31.12., Monat ohne Tag) ist kein Tag: Der Termin bleibt und trägt „≈“ (`termin-nur-ueberholt.ts`).
 */
import type { Release } from '../../shared/types.ts'
import type { DiscIndex } from './disc-ean.ts'
import { echterTag, type WeitererTag } from './disc-anisearch-weiter.ts'

const artikelNr = (url: string): string | undefined => /^https:\/\/(?:www\.)?anisearch\.de\/article\/(\d+)/.exec(url)?.[1]

/** Die Artikelnummer, wenn die aniSearch-Seite die einzige Quelle ist. */
export const einzigerArtikel = (r: Pick<Release, 'sources'>): string | undefined => (r.sources.length === 1 ? artikelNr(r.sources[0]!) : undefined)

/** Artikelnummer → Tag, den die Titelseite bei aniSearch nennt. */
export function tagJeArtikel(index: Pick<DiscIndex, 'ausgaben'>): Map<string, string> {
  const tage = new Map<string, string>()
  for (const a of Object.values(index.ausgaben).flat()) {
    const nr = a.url && artikelNr(a.url)
    if (nr) tage.set(nr, a.datum)
  }
  return tage
}

/** Der Tag, den die einzige Quelle heute nennt, wenn er von unserem abweicht. */
export function tagDerEinzigenQuelle(r: Pick<Release, 'sources' | 'schedule'>, tage: ReadonlyMap<string, string>): WeitererTag | undefined {
  const datum = tage.get(einzigerArtikel(r) ?? '')
  return datum && echterTag(datum) && datum !== r.schedule.firstEpisodeDate ? { datum, url: r.sources[0]! } : undefined
}
