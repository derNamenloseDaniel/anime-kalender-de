import { EIGENE_ID_BASIS } from '../../shared/eigene-titel.ts'
import type { Title } from '../../shared/types.ts'
import type { Kontext } from './maengel-regeln.ts'

/** Zu Recht ohne Wertung (23.11.2026): AniList gibt Ankündigungen (`NOT_YET_RELEASED`) keinen `averageScore`/`meanScore`, auch nicht bei Stimmen (Fool Night 213457, 2.5-jigen no Ririsa 2nd Season 185515). Gilt, solange kein Nicht-Disc-Termin begonnen hat, und endet mit dem Start von selbst. */
export const wertungNochOhneStart = (t: Title, k: Kontext): string | undefined => {
  if (t.id >= EIGENE_ID_BASIS) return 'keine-quelle-mit-stimmen'
  const jungOderOhneJahr = !t.jpYear || t.jpYear >= Number(k.heute.slice(0, 4))
  const begonnen = (k.releases.get(t.id) ?? []).some((r) => r.platform !== 'disc' && r.schedule.firstEpisodeDate <= k.heute)
  return jungOderOhneJahr && !begonnen && (!t.jpEnd || t.jpEnd >= k.heute) ? 'noch-ohne-start' : undefined
}

/**
 * Zu Recht ohne Wertung (07.12.2026): Titel, für die AniList keinen Anime-Eintrag führt und die aniSearch-Seite keine Stimme hat. Beleg: AniList-GraphQL am 07.12.2026,
 * `idMal` 2265 und 2268 gehören dort zu Manga-Einträgen (32265, 32268), die Suche nach dem Titel und die Kennungen 2265/2268 als `id` liefern keinen Anime;
 * aniSearch 3360 und 112 zeigen 0 Stimmen (`parseStimmen`). Ohne Quelle gibt es nichts zu füllen; gibt es später eine, füllt der Bau `score` und die Zeile entfällt von selbst.
 * Ratsche: Die Liste darf nur kleiner werden (`check-maengel-regeln.ts`).
 */
export const WERTUNG_OHNE_ANILIST_EINTRAG: Readonly<Record<number, string>> = {
  2265: 'Transformers: Der Film (1986), AniList ohne Anime-Eintrag, aniSearch 3360 ohne Stimmen',
  2268: 'Transformers Generation 1 (1984), AniList ohne Anime-Eintrag, aniSearch 112 ohne Stimmen',
}

/** Ausnahme der Regel `wertung`: ein Titel der Handliste ({@link WERTUNG_OHNE_ANILIST_EINTRAG}) oder eine Ankündigung ({@link wertungNochOhneStart}). */
export const wertungAusnahme = (t: Title, k: Kontext): string | undefined =>
  Object.hasOwn(WERTUNG_OHNE_ANILIST_EINTRAG, t.id) ? 'kein-anilist-eintrag' : wertungNochOhneStart(t, k)

/**
 * Zu Recht ohne Laufzeit (13.12.2026): Eine Ankündigung (AniList `NOT_YET_RELEASED`) hat noch keine; AniList führt `duration` bis zum Start leer (Abruf 13.12.2026:
 * 185515, 204584, 204585 und 220622 alle `null`). Gleiche Frist wie {@link wertungNochOhneStart}, endet mit dem Start von selbst; eigene Titel gehören nicht dazu
 * (`data/laufzeit-hand.yaml` ist ihr Weg).
 */
export const laufzeitAusnahme = (t: Title, k: Kontext): string | undefined => (t.id >= EIGENE_ID_BASIS ? undefined : wertungNochOhneStart(t, k))
