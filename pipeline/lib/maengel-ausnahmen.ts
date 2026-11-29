import type { Title } from '../../shared/types.ts'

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
