import { log, readJson } from '../lib/util.ts'
import { mitHandvorrang } from '../lib/tmdb-von-hand.ts'
import type { Fsk, Release, Title } from '../../shared/types.ts'
import { FSK_STUFEN, fskQuelleFehler } from './11-2-1-fsk-justwatch.ts'

type TmdbFsk = Record<string, { tmdbId?: number; kind?: 'tv' | 'movie'; fsk?: Fsk }>

/**
 * FSK eines Titels, dessen TMDB-Film mehrere Titel teilen (`mehrdeutig`, der Bau wirft deren TMDB-Angaben sonst weg):
 * der Wert, wenn **alle** Einträge dieses Films denselben Wert tragen. Ein fehlender oder abweichender Wert bei
 * einem einzigen Teil ergibt nichts — ein Widerspruch ist kein Beleg. Serien teilen ihre Kennung zu Recht, sie zählen nicht.
 */
export function fskAusGeteiltemFilm(titelId: number, tmdb: TmdbFsk, mehrdeutig: Set<string>): Fsk | undefined {
  const mein = tmdb[String(titelId)]
  if (!mehrdeutig.has(String(titelId)) || mein?.kind !== 'movie' || !mein.tmdbId || mein.fsk === undefined) return undefined
  const gruppe = Object.values(tmdb).filter((e) => e?.kind === 'movie' && e.tmdbId === mein.tmdbId)
  if (gruppe.length < 2 || gruppe.some((e) => e.fsk !== mein.fsk)) return undefined
  return FSK_STUFEN.includes(mein.fsk) ? mein.fsk : undefined
}

/**
 * Läuft nach JustWatch und vor dem Franchise: ein Titel ohne Freigabe (weder Hand, Anbieter noch Termin) bekommt den Wert
 * des geteilten TMDB-Films, gekennzeichnet `fskQuelle: 'tmdb-geteilt'` (Anzeige „≈“). Ein Film wie „Code Geass: Akito“ Teil 1 und 2
 * gehört bei TMDB zu einem Eintrag; die Einstufung des Eintrags gilt für die Reihe, nicht belegt für den einzelnen Teil.
 */
export function uebernehmeFskAusGeteiltemFilm({ titles, tmdbMehrdeutig, releases = [] }: {
  titles: Map<number, Title>
  tmdbMehrdeutig: Set<string>
  releases?: Release[]
}): void {
  const tmdb = mitHandvorrang(readJson<TmdbFsk>('data/tmdb-titles.json', {}))
  const amTermin = new Set(releases.filter((r) => r.fsk !== undefined).map((r) => r.titleId))
  const gesetzt: number[] = []
  for (const t of titles.values()) {
    if (t.fsk !== undefined || amTermin.has(t.id)) continue
    const stufe = fskAusGeteiltemFilm(t.id, tmdb, tmdbMehrdeutig)
    if (stufe === undefined) continue
    t.fsk = stufe
    t.fskQuelle = 'tmdb-geteilt'
    gesetzt.push(t.id)
  }
  const fehler = fskQuelleFehler(titles.values(), (id) => tmdb[String(id)]?.fsk)
  if (fehler.length) throw new Error(`FSK aus geteiltem TMDB-Film widerspricht der Zusicherung:\n${fehler.slice(0, 10).join('\n')}`)
  log(`FSK aus geteiltem TMDB-Film: ${gesetzt.length} Titel ohne Freigabe ergänzt (alle Titel des Films, gleicher Wert, gekennzeichnet)${gesetzt.length ? ` (${gesetzt.join(', ')})` : ''}`)
}
