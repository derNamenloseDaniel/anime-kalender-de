/**
 * **Ein Werk, das TMDB als Film und als Serie führt, steht nur einmal da: als Film** (N234, 01.01.2027).
 * `data/animationsfilme.json` und `data/cartoons.json` werden getrennt gesammelt; ein zweiteiliger Fernsehfilm landet in beiden. Von Hand und
 * nur mit Quelle: Gleicher Name und gleiches Jahr heißen sonst meist Film **und** Serie (Star Wars: The Clone Wars).
 * Die Serie fällt über `mitHandkorrekturen` weg, ihre Angebote gehen an den Film, ihre alte Kennung steht in `data/cartoon-umzug.json`.
 */
import type { FilmRoh } from './animationsfilm-roh.ts'
import type { FilmAngebot } from './jw-filmkatalog.ts'

/** Serie (Cartoon-Kennung) → Film-Kennung. */
export const SERIE_IM_FILM: Record<number, number> = {
  [-76718]: -100430162, // Revolting Rhymes: „two-part television film“, BBC One, Weihnachten 2016 (https://en.wikipedia.org/wiki/Revolting_Rhymes_(film))
}

type SerienAngebote = Record<string, { angebote?: (FilmAngebot & { audio?: string[] })[] } | undefined>

/** Die Filme samt den JustWatch-Angeboten, die nur an der Serie stehen. */
export function mitSerienAngeboten(filme: Record<string, FilmRoh>, jw: object, imFilm = SERIE_IM_FILM): Record<string, FilmRoh> {
  const raus = { ...filme }
  for (const [serie, id] of Object.entries(imFilm)) {
    const film = raus[String(id)]
    if (!film) continue
    const angebote = (jw as SerienAngebote)[serie]?.angebote ?? []
    const dazu = angebote.map(({ anbieter, art, url, audio }): FilmAngebot => ({ anbieter, art, url, ...(audio?.includes('de') ? { de: true } : {}) }))
    raus[String(id)] = { ...film, jw: [...(film.jw ?? []), ...dazu] }
  }
  return raus
}
