import type { Release, Title } from '../../shared/types.ts'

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

/**
 * Zu Recht ohne Adresse (28.11.2026): Jeder Weg ohne Adresse gehört zu einer Plattform, deren Termine für diesen Titel alle noch in der Zukunft liegen
 * (Anbieter-Neuzugänge im Voraus, ADN ab 10.12.2026). Vor dem Start gibt es keine Adresse; danach ist es ein echter Mangel.
 * `heute` ist der Berliner Tag aus `shared/time.ts` (Kontext).
 */
export function startInZukunft(t: Title, termine: Release[], heute: string): string | undefined {
  const ohne = (t.streams ?? []).filter((s) => !s.url).map((s) => s.platform)
  if (ohne.length === 0) return undefined
  const zukunft = (plattform: string): boolean => {
    const dort = termine.filter((r) => r.platform === plattform)
    return dort.length > 0 && dort.every((r) => (r.schedule?.firstEpisodeDate ?? '') > heute)
  }
  return ohne.every(zukunft) ? 'start-in-zukunft' : undefined
}
