import { folgenKern } from '../../shared/folgen-zuordnung.ts'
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

/** Anteil der Wikipedia-Titel, die TMDB bei Nummern bis zur Wikipedia-Länge ebenfalls führt (Super Wings 139 von 144, My Hero Academia 147 von 159). */
const MIN_GLEICHE_ZAEHLUNG = 0.85

/**
 * Hängt einer Wikipedia-Liste, die kürzer ist als die TMDB-Liste derselben Kennung, die TMDB-Folgen darüber an (Super Wings: Wikipedia endet mit
 * Folge 144 = Staffel 3, TMDB zählt bis 324). Bisher ersetzte die Wikipedia-Liste die TMDB-Liste ganz, Sendungen ab Folge 145 blieben ohne Nummer.
 * Nur bei gleicher Zählweise: Die Wikipedia zählt ab Folge 1, und mindestens 85 % ihrer Titel (nach `folgenKern`) stehen auch in der TMDB-Liste
 * bei Nummern bis zur Wikipedia-Länge. Zählt TMDB anders (Halbfolgen, Specials, Doppelfolgen), trifft dieser Bereich viel zu wenig: kein Anhang.
 * Die Wikipedia-Folgen bleiben unverändert; `anhang` merkt die erste angehängte Nummer und die TMDB-Adresse für die Quellenangabe.
 */
export function wikiMitTmdbAnhang(wiki: WikiListen, tmdb: WikiListen): WikiListen {
  return Object.fromEntries(
    Object.entries(wiki).map(([id, w]) => {
      const t = tmdb[id]
      if (!t?.url || !w.folgen.length) return [id, w]
      const bis = Math.max(...w.folgen.map((f) => f.nr))
      const drueber = t.folgen.filter((f) => f.nr > bis)
      if (!drueber.length || Math.min(...w.folgen.map((f) => f.nr)) !== 1) return [id, w]
      const kerne = new Set(t.folgen.filter((f) => f.nr <= bis).map((f) => folgenKern(f.dt)))
      const gleich = w.folgen.filter((f) => kerne.has(folgenKern(f.dt))).length
      if (gleich < w.folgen.length * MIN_GLEICHE_ZAEHLUNG) return [id, w]
      return [id, { ...w, folgen: [...w.folgen, ...drueber], anhang: { ab: bis + 1, url: t.url } }]
    }),
  )
}
