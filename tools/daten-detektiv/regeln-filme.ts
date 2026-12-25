/**
 * DD-62: Ein beliebter Animationsfilm, der in Deutschland zu sehen ist (TMDB), fehlt in der ausgelieferten `animationsfilme.json`, ohne dass
 * die Aufnahme-Regel einen Ausschlussgrund nennt. Gelesen wird die ausgelieferte Datei gegen den Rohbestand, nicht die Regel gegen sich selbst.
 */
import { verworfenWeil, hatDeutschenAnbieter } from '../../pipeline/lib/animationsfilm.ts'
import { animeFilmIndex } from '../../pipeline/lib/animationsfilm-zwilling.ts'
import { FILM_DATEI, type FilmRoh } from '../../pipeline/lib/animationsfilm-roh.ts'
import { readJson } from '../../pipeline/lib/util.ts'
import { regel, type Regel } from './regel.ts'
import type { Bestand } from './laden.ts'

/** So viele Stimmen machen einen Film zum beliebten. */
export const BELIEBT_AB = 500

type FilmBestand = Pick<Bestand, 'heute' | 'titles' | 'ohneSynchro'>

export function beliebterFilmFehlt(
  b: FilmBestand,
  roh: Record<string, FilmRoh> = readJson(FILM_DATEI, {}),
  ausgeliefert: { id: number }[] = readJson('public/data/animationsfilme.json', []),
  tmdbTitles: Parameters<typeof animeFilmIndex>[1] = readJson('data/tmdb-titles.json', {}),
): Regel {
  const da = new Set(ausgeliefert.map((t) => t.id))
  const anime = animeFilmIndex([...b.titles, ...b.ohneSynchro], tmdbTitles)
  const beliebt = Object.values(roh).filter((f) => (f.stimmen ?? 0) >= BELIEBT_AB && hatDeutschenAnbieter(f))
  const treffer = beliebt
    .filter((f) => !da.has(f.id) && !verworfenWeil(f, anime, b.heute))
    .map((f) => ({ schluessel: String(f.tmdbId), text: `${f.titleDe ?? f.titleOrig} (${f.stimmen} Stimmen) fehlt auf der Seite`, ort: `https://www.themoviedb.org/movie/${f.tmdbId}` }))
  return regel('DD-62', 'Beliebter Animationsfilm ohne Eintrag', 'Besucher findet einen bekannten Film nicht', beliebt.length, treffer)
}
