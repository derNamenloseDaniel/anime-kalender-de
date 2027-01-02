/** Filme, die als Anime geführt werden (`lib/animationsfilm-zwilling.ts`), und der Anime-Titel, der an ihre Stelle tritt. */
import type { FilmRoh } from '../lib/animationsfilm-roh.ts'
import { animeZwillingeNachName, istAnimeZwilling, type AnimeFilme } from '../lib/animationsfilm-zwilling.ts'
import type { Title } from '../../shared/types.ts'
import { filmKennung, FILM_BASIS, istFilmKennung } from '../../shared/film-kennung.ts'
import { ANISEARCH_ID_BASIS } from './anisearch-titel.ts'
import type { Umzug } from './umzug.ts'

/** Ein Film, der schon zum Anime umgezogen ist, kommt nicht als westlicher Film zurück, solange der Anime ausgeliefert wird. */
export function mitUmgezogenenFilmen(index: AnimeFilme, umzug: Umzug[], anime: Title[]): AnimeFilme {
  const da = new Set(anime.map((t) => t.id))
  const filme = umzug.filter(([alt, neu]) => istFilmKennung(alt) && da.has(neu)).map(([alt]) => -alt - FILM_BASIS)
  return { ...index, tmdbIds: new Set([...index.tmdbIds, ...filme]) }
}

/**
 * Je Film mit Anime-Zwilling das Paar Film → Anime. Die TMDB-Filmkennung geht vor, sonst Name, Jahr und Laufzeit; ein AniList-Titel schlägt
 * aniSearch-Titel (wie `findeZwillinge`). Bleiben mehrere, gibt es kein Paar: geraten wird nicht.
 */
export function filmUmzuege(filme: FilmRoh[], index: AnimeFilme, anime: Title[], tmdbTitel: Record<string, { tmdbId?: number; kind?: string }>): Umzug[] {
  const da = new Set(anime.map((t) => t.id))
  const jeTmdb = new Map<number, number[]>()
  for (const [id, e] of Object.entries(tmdbTitel)) {
    if (e.kind === 'movie' && e.tmdbId && da.has(Number(id))) jeTmdb.set(e.tmdbId, [...(jeTmdb.get(e.tmdbId) ?? []), Number(id)])
  }
  return filme.filter((f) => istAnimeZwilling(f, index)).flatMap((f): Umzug[] => {
    const ids = jeTmdb.get(f.tmdbId) ?? animeZwillingeNachName(f, index).map((t) => t.id)
    const anilist = ids.filter((id) => id < ANISEARCH_ID_BASIS)
    const rang = anilist.length ? anilist : ids
    return rang.length === 1 ? [[filmKennung(f.tmdbId), rang[0]!]] : []
  })
}
