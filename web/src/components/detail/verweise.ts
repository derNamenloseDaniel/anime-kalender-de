/**
 * **Wohin die Absprünge aus dem Detail-Panel führen.** Nur Direktlinks auf die Titelseite; eine Suche gibt es nie (Daniel, 09.10.2026: bei „The Boxer"
 * und „Laid Off Cheat Granting Mage" stand eine Suchseite bzw. ein „?" — das darf nie wieder passieren).
 *
 * Eigenes Modul, weil `pillen.tsx` an der 800-Zeilen-Grenze lag — und weil die **Wege** hier ohne HTML lesbar und prüfbar sind (`check:logic`).
 *
 * Die Regel je Nachschlagewerk:
 * - **aniSearch nur mit Kennung** → Titelseite; ohne Kennung steht der Eintrag nicht da (der Bau führt die Titel ohne Kennung in
 *   `data/anisearch-offen.json` und ordnet nach, sobald aniSearchs Brücke eine liefert).
 * - **MAL nur mit Kennung**: Eine Suchadresse wäre kein „Sprung zum Titel".
 * - **Westliche Titel** (Cartoons) führt aniSearch nicht — dort steht der Weg zu TMDB, woher ihre Angaben stammen (16.09.2026).
 */
import type { Title } from '@shared/types.ts'

export interface Verweis {
  name: string
  ziel: string
  /** Wohin der Weg führt, in Worten — für den Tooltip. */
  hinweis: string
}

/**
 * Absprünge zu den aniSearch-Einträgen der anderen Teile einer Staffel, die der Anbieter als eine führt (Stone Ocean: Teil 1 und Teil 2 sind zwei
 * aniSearch-Seiten). Nur mit Kennung, immer Direktlink; ohne Wertung, die gehört dem geöffneten Titel.
 */
export function weitereAnisearchVerweise(teile: { titel: Pick<Title, 'anisearchId'> | undefined; teil: number }[]): Verweis[] {
  return teile
    .filter((t) => t.titel?.anisearchId)
    .sort((a, b) => a.teil - b.teil)
    .map((t) => ({ name: `aniSearch Teil ${t.teil}`, ziel: `https://www.anisearch.de/anime/${t.titel!.anisearchId}`, hinweis: `Teil ${t.teil} bei aniSearch ansehen` }))
}

/** Die Werkseite bei TMDB, der Quelle der westlichen Titel; sonst `undefined`. */
export const tmdbSeite = (title: Title): string | undefined =>
  title.westlich && title.tmdbId ? `https://www.themoviedb.org/${title.format === 'MOVIE' ? 'movie' : 'tv'}/${title.tmdbId}` : undefined

/** `asZiel`: die kanonische aniSearch-Adresse mit Slug, wo die Beschreibung sie schon trägt (Panel, `deSource`). */
export function verweiseFuer(title: Title, asZiel?: string): Verweis[] {
  const raus: Verweis[] = []
  const tmdb = tmdbSeite(title)
  /* Die Flagge trägt die Quelle der Wertung: stammt sie von AniList, steht AniList da, auch bei westlichen Titeln mit TMDB-Kennung.
     Live trägt `id` die eigene Kennung (ak), die AniList-Kennung steht in `al`. */
  if (title.scoreQuelle === 'anilist') raus.push({ name: 'AniList', ziel: `https://anilist.co/anime/${title.al ?? title.id}`, hinweis: 'Bei AniList ansehen' })
  else if (tmdb) raus.push({ name: 'TMDB', ziel: tmdb, hinweis: 'Bei TMDB ansehen' })
  else if (title.anisearchId)
    raus.push({
      name: 'aniSearch',
      ziel: asZiel ?? `https://www.anisearch.de/anime/${title.anisearchId}`,
      hinweis: 'Bei aniSearch ansehen',
    })
  if (title.malId) raus.push({ name: 'MAL', ziel: `https://myanimelist.net/anime/${title.malId}`, hinweis: 'Bei MyAnimeList ansehen' })
  return raus
}
