import type { WikiListen } from './tv-termine.ts'

export type TmdbFolgenRoh = Record<string, { tmdbId: number; folgen: { s: number; e: number; titel?: string }[] }>

/**
 * TMDB-Folgentitel je Titel, über Staffeln durchgezählt (Staffel 0 = Specials zählt nicht).
 * Eine Liste ohne einen einzigen echten Titel („Folge N“) fehlt ganz: Sonst überschreibt sie
 * die aniSearch-Liste als leere führende Liste und die Sendungen bleiben ohne Folgennummer.
 */
export function tmdbFolgenListen(roh: TmdbFolgenRoh): WikiListen {
  const aus: WikiListen = {}
  for (const [id, x] of Object.entries(roh)) {
    const folgen = x.folgen
      .filter((f) => f.s >= 1)
      .sort((a, b) => a.s - b.s || a.e - b.e)
      .map((f, i) => ({ nr: i + 1, dt: f.titel ?? '' }))
      .filter((f) => f.dt && !/^(folge|episode) \d+$/i.test(f.dt))
    if (folgen.length) aus[id] = { seite: 'TMDB', url: `https://www.themoviedb.org/tv/${x.tmdbId}`, folgen }
  }
  return aus
}
