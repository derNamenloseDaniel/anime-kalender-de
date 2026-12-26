import { istEigenerTitel } from '../../shared/eigene-titel.ts'
import { FILM_DATEI, type FilmRoh } from './animationsfilm-roh.ts'
import { readJson } from './util.ts'

/** Angekündigte Animationsfilme, zu denen TMDB noch kein Plakat führt: keine Cover-Quelle. Kommt eins in den Rohbestand, gilt die Regel wieder. */
export const filmeOhnePlakat = (roh: Record<string, Pick<FilmRoh, 'id' | 'cover'>> = readJson(FILM_DATEI, {})): Set<number> =>
  new Set(Object.values(roh).filter((f) => !f.cover).map((f) => f.id))

/**
 * Die Kern-Titel (`titles-core.json`), denen ein Cover fehlt und die das zum Fehler macht (`check-bild-bestand.ts`). Ausgenommen sind eigene Titel
 * (`data/eigene-titel.yaml`): Sie haben keinen AniList-Eintrag und keine aniSearch-Zeile, also keine Cover-Quelle; ein TMDB-Plakat kommt erst, wenn
 * jemand die Zuordnung trägt. Sie erscheinen als Warnung in `check-eigene-titel-bestand.ts`, nicht als Fehler.
 */
export function kernOhneCover(kern: { id: number; coverImage?: string }[], ohneQuelle = filmeOhnePlakat()): number[] {
  return kern.filter((t) => !t.coverImage && !istEigenerTitel(t.id) && !ohneQuelle.has(t.id)).map((t) => t.id)
}
