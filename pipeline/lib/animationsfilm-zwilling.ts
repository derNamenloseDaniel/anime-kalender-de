/**
 * **Ein Film, der als Anime geführt wird, bleibt Anime.** Gleichnamige andere Werke (Pinocchio, Robin Hood, Das Dschungelbuch) sind keine
 * Zwillinge: Es zählt die TMDB-Filmkennung, sonst Name **und** Jahr **und** Laufzeit, nie der Name allein.
 */
import type { Title } from '../../shared/types.ts'
import type { FilmRoh } from './animationsfilm-roh.ts'
import { titelSchluessel } from './zuordnung.ts'

/** Zulässiger Abstand der Laufzeiten in Minuten (Schnittfassungen, Abspann). */
const LAUFZEIT_SPIEL = 10

export interface AnimeFilme {
  tmdbIds: Set<number>
  nachName: Map<string, Title[]>
}

const schluessel = (namen: (string | undefined)[]): string[] => [...new Set(namen.map((n) => titelSchluessel(n ?? '')).filter((s) => s.length >= 2))]

/** @param tmdbTitles Inhalt von `data/tmdb-titles.json`; nur `kind: 'movie'` zählt (Serienkennungen sind ein anderer Nummernkreis). */
export function animeFilmIndex(anime: Title[], tmdbTitles: Record<string, { tmdbId?: number; kind?: string }>): AnimeFilme {
  const tmdbIds = new Set(Object.values(tmdbTitles).flatMap((e) => (e.kind === 'movie' && e.tmdbId ? [e.tmdbId] : [])))
  const nachName = new Map<string, Title[]>()
  for (const t of anime) for (const s of schluessel([t.titleRomaji, t.titleEn, t.titleDe])) nachName.set(s, [...(nachName.get(s) ?? []), t])
  return { tmdbIds, nachName }
}

/**
 * Jahr auf ±1 und Laufzeit passen; fehlt eine Laufzeit, muss der Anime-Eintrag selbst ein Film sein. Ein Episodenfilm steht bei AniList als
 * OVA mit der Laufzeit je Folge (Animatrix: 9 × 11 Minuten, der Film 102), deshalb zählt auch die Summe aller Folgen.
 */
function passt(film: FilmRoh, t: Title): boolean {
  if (film.jahr === undefined || t.jpYear === undefined || Math.abs(film.jahr - t.jpYear) > 1) return false
  const { laufzeit } = film
  const { runtimeMin } = t
  if (laufzeit && runtimeMin) return [1, t.episodes ?? 1].some((folgen) => Math.abs(laufzeit - runtimeMin * folgen) <= LAUFZEIT_SPIEL)
  return t.format === 'MOVIE'
}

export function istAnimeZwilling(film: FilmRoh, anime: AnimeFilme): boolean {
  if (anime.tmdbIds.has(film.tmdbId)) return true
  return schluessel([film.titleOrig, film.titleDe]).some((s) => (anime.nachName.get(s) ?? []).some((t) => passt(film, t)))
}

/** Die Anime-Titel, an denen `istAnimeZwilling` den Film über Name, Jahr und Laufzeit erkennt, je einmal. */
export function animeZwillingeNachName(film: FilmRoh, anime: AnimeFilme): Title[] {
  const gleichnamig = schluessel([film.titleOrig, film.titleDe]).flatMap((s) => anime.nachName.get(s) ?? [])
  return [...new Set(gleichnamig)].filter((t) => passt(film, t))
}
