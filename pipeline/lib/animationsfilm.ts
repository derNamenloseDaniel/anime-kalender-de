/**
 * **Welcher Film aus der Rohdatei als Titel zählt** (Vorbild `cartoon-aufnahme.ts`; die Rohdatei behält alles, hier wird verschoben, nicht gelöscht).
 *
 * Gemessen am 25.12.2026 an 4492 Filmen: Fanvideos, einzelne Serienfolgen und Werbeclips sind fast ausnahmslos kurz (unter 40 Minuten) und
 * kaum bewertet oder tragen weder Studio noch Anbieter. Im Zweifel wird aufgenommen.
 */
import { istAnimeZwilling, type AnimeFilme } from './animationsfilm-zwilling.ts'
import type { FilmRoh } from './animationsfilm-roh.ts'

/** Unter dieser Laufzeit ist es ein Kurzfilm (Grenze der Academy). */
export const KURZ_UNTER = 40
/** So viele Stimmen machen einen Kurzfilm oder Klassiker ohne deutschen Weg zum bekannten Werk. */
export const BEKANNT_AB = 100
/** Darunter belegt eine Bewertung ohne Studio, Anbieter und Kinostart nichts. */
const EINZELSTIMMEN_UNTER = 5

export type Grund = 'japanisch' | 'anime' | 'tot' | 'keine-animation' | 'erwachsene' | 'kurz' | 'ohne-beleg' | 'ohne-deutschen-bezug'

export const hatDeutschenAnbieter = (f: FilmRoh): boolean => Boolean(f.anbieterDe.length || f.jw?.length)

/** Noch nicht erschienen: kein Datum oder eines ab heute. */
const angekuendigt = (f: FilmRoh, heute: string): boolean => !f.start || f.start >= heute

/** `undefined` = wird aufgenommen. */
export function verworfenWeil(f: FilmRoh, anime: AnimeFilme, heute: string): Grund | undefined {
  if (f.tmdbTot) return 'tot'
  if (f.keineAnimation) return 'keine-animation'
  if (f.sprache === 'ja') return 'japanisch'
  if (istAnimeZwilling(f, anime)) return 'anime'
  if (f.erwachsene) return 'erwachsene'
  const stimmen = f.stimmen ?? 0
  if (f.laufzeit && f.laufzeit < KURZ_UNTER && (f.video || stimmen < BEKANNT_AB)) return 'kurz'
  const ortDe = hatDeutschenAnbieter(f) || Boolean(f.kinoDe?.length)
  if (!ortDe && !f.studios?.length && stimmen < EINZELSTIMMEN_UNTER) return 'ohne-beleg'
  if (!ortDe && !angekuendigt(f, heute) && f.sprache !== 'de' && stimmen < BEKANNT_AB) return 'ohne-deutschen-bezug'
  return undefined
}

/** Anbieter, bei denen JustWatch für diesen Film eine deutsche Tonspur führt; leer heißt ungeprüft, nicht „nicht deutsch“. */
export function deutschLautJustwatch(f: FilmRoh): string[] {
  return [...new Set((f.jw ?? []).filter((a) => a.de).map((a) => a.anbieter))]
}

/**
 * Hinweis auf eine deutsche Fassung: deutsches Original oder die Angabe von JustWatch. Für JustWatch eine Fremdangabe, nur als „laut JustWatch“
 * am Titel zeigen, nie als `dub` an einem Weg.
 */
export const hinweisDeutsch = (f: FilmRoh): boolean => f.sprache === 'de' || deutschLautJustwatch(f).length > 0
