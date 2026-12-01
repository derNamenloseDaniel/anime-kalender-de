import type { Title } from '../../shared/types.ts'
import { istEigenerTitel } from '../../shared/eigene-titel.ts'

/** Ein AniList-Eintrag, soweit die Ausnahmen ihn lesen. */
export interface AnilistEintrag { genres?: string[]; status?: string }

/** Die drei AniList-Stände des Baus: Abruf je MAL-Kennung, Abruf je AniList-Kennung, eingefrorener Katalog (`data/stammdaten/anilist-eingefroren.json`). */
export interface AnilistQuellen {
  jeMal: Record<string, AnilistEintrag>
  jeAniList: Record<string, AnilistEintrag>
  eingefroren: Map<number, AnilistEintrag>
}

/**
 * Zu Recht ohne Genre: AniList führt den Titel selbst mit leerer Genre-Liste (Musikvideos, Werbespots, Kurzfilme). Nur ein gefundener Eintrag mit
 * `genres: []` zählt; fehlt der Eintrag oder trägt er Genres, bleibt der Mangel offen (dann ging im Bau etwas verloren).
 */
export function anilistOhneGenre(t: Title, q: AnilistQuellen): boolean {
  const eintraege = [q.jeAniList[t.id], t.malId === undefined ? undefined : q.jeMal[t.malId], q.eingefroren.get(t.id)].filter((e): e is AnilistEintrag => e !== undefined)
  return eintraege.length > 0 && eintraege.every((e) => Array.isArray(e.genres) && e.genres.length === 0)
}

/** AniList-Status des Titels (`RELEASING` …): Der Hauptbestand trägt kein `jpStatus`, nur den Katalog; ohne Eintrag `undefined`, Nichtauskunft ist kein Status. */
export function anilistStatus(t: Title, q: AnilistQuellen): string | undefined {
  return [q.jeAniList[t.id], t.malId === undefined ? undefined : q.jeMal[t.malId], q.eingefroren.get(t.id)].find((e) => e?.status)?.status
}

/**
 * Zu Recht ohne Genre: Eigentitel (kein AniList-/aniSearch-Eintrag), den TMDB als Werk führt (`tmdbId`), dessen Kategorien aber kein Genre hergeben
 * (nur Animation oder gar keine). Ohne TMDB-Eintrag oder bei mappbarem Genre bleibt der Mangel offen (Letzteres füllt `genre-aus-tmdb`).
 */
export function eigenerTitelOhneTmdbGenre(t: Title, tmdb: Record<string, { tmdbId?: number; genreIds?: number[] }>, genresAus: (ids: number[] | undefined) => string[]): boolean {
  const e = tmdb[String(t.id)]
  return istEigenerTitel(t.id) && e?.tmdbId !== undefined && genresAus(e.genreIds).length === 0
}
