/**
 * **Kennungen westlicher Animationsfilme.**
 *
 * TMDB zählt Filme und Serien getrennt: Film 862 (Toy Story) und Serie 862 sind verschiedene Werke. Serien tragen `-tmdbId`
 * (`pipeline/fetch-cartoons.ts`), Filme liegen deshalb um `FILM_BASIS` darunter. Die Basis liegt weit über jeder TMDB-Serienkennung
 * (Dezember 2026 unter 400 000) und über jeder Filmkennung (unter 2 Mio.).
 */
export const FILM_BASIS = 100_000_000

export const filmKennung = (tmdbId: number): number => -(FILM_BASIS + tmdbId)

/** Beschreibungen liegen in so vielen Dateien `film-texte/<n>.json`. */
export const FILM_TEXT_GRUPPEN = 32
export const filmTextGruppe = (id: number): number => (-id - FILM_BASIS) % FILM_TEXT_GRUPPEN

export const istFilmKennung = (id: number): boolean => Number.isInteger(id) && id < -FILM_BASIS
