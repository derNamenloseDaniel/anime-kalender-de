import type { Title } from '../../shared/types.ts'
import { FILM_DATEI, type FilmRoh } from '../lib/animationsfilm-roh.ts'
import { bildeFilmReihen, zwillingeJeTmdb } from '../lib/film-reihen.ts'
import { mitHandvorrang } from '../lib/tmdb-von-hand.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { FILME_AUSGABE } from './animationsfilme.ts'
import { OUT } from './grundlagen.ts'

/**
 * Setzt `franchiseId` an den Filmen einer TMDB-Filmreihe und gibt die Filme mit Reihe für `franchises.json` zurück. Läuft erst vor diesem Schreiber,
 * nicht schon in `schreibeAnimationsfilme`: Tritt ein Film der Reihe eines Anime bei, muss dessen Reihe feststehen. Ohne Rohdatei bleibt der letzte Stand.
 *
 * @param anime die ausgelieferten Anime-Titel, mit und ohne deutsche Synchro
 */
export function ordneFilmReihen(anime: Title[]): Title[] {
  const filme = readJson<Title[]>(`${OUT}/${FILME_AUSGABE}`, [])
  const roh = readJson<Record<string, FilmRoh>>(FILM_DATEI, {})
  if (filme.length && Object.keys(roh).length) {
    const reihen = bildeFilmReihen(filme, roh, zwillingeJeTmdb(anime, mitHandvorrang(readJson('data/tmdb-titles.json', {}))))
    const reiheVon = new Map(reihen.flatMap((r) => r.filme.map((id) => [id, r.id] as const)))
    for (const t of filme) t.franchiseId = reiheVon.get(t.id)
    writeJson(`${OUT}/${FILME_AUSGABE}`, filme)
    log(`${reihen.length} Filmreihen, ${reiheVon.size} westliche Filme mit Reihe, ${reihen.reduce((n, r) => n + r.zwillinge.length, 0)} Teile aus dem Anime-Bestand`)
  }
  return filme.filter((t) => t.franchiseId !== undefined)
}
