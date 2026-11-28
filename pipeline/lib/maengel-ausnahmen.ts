import type { Title } from '../../shared/types.ts'

/** Ein AniList-Eintrag, soweit die Ausnahme ihn liest: nur das Genre-Feld. */
export interface GenreEintrag { genres?: string[] }

/** Die drei AniList-Stände des Baus: Abruf je MAL-Kennung, Abruf je AniList-Kennung, eingefrorener Katalog (`data/stammdaten/anilist-eingefroren.json`). */
export interface AnilistGenreQuellen {
  jeMal: Record<string, GenreEintrag>
  jeAniList: Record<string, GenreEintrag>
  eingefroren: Map<number, GenreEintrag>
}

/**
 * Zu Recht ohne Genre: AniList führt den Titel selbst mit leerer Genre-Liste (Musikvideos, Werbespots, Kurzfilme). Nur ein gefundener Eintrag mit
 * `genres: []` zählt; fehlt der Eintrag oder trägt er Genres, bleibt der Mangel offen (dann ging im Bau etwas verloren).
 */
export function anilistOhneGenre(t: Title, q: AnilistGenreQuellen): boolean {
  const eintraege = [q.jeAniList[t.id], t.malId === undefined ? undefined : q.jeMal[t.malId], q.eingefroren.get(t.id)].filter((e): e is GenreEintrag => e !== undefined)
  return eintraege.length > 0 && eintraege.every((e) => Array.isArray(e.genres) && e.genres.length === 0)
}
