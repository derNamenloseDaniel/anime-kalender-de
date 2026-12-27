/**
 * **Kennungen westlicher Animationsfilme.**
 *
 * TMDB zählt Filme und Serien getrennt: Film 862 (Toy Story) und Serie 862 sind verschiedene Werke. Serien tragen `-tmdbId`
 * (`pipeline/fetch-cartoons.ts`), Filme liegen deshalb um `FILM_BASIS` darunter. Die Basis liegt weit über jeder TMDB-Serienkennung
 * (Dezember 2026 unter 400 000) und über jeder Filmkennung (unter 2 Mio.).
 */
export const FILM_BASIS = 100_000_000

export const filmKennung = (tmdbId: number): number => -(FILM_BASIS + tmdbId)

export const istFilmKennung = (id: number): boolean => Number.isInteger(id) && id < -FILM_BASIS

/** Unter welcher Kennung Datenbank, Suche und News einen Titel bündeln: seine Reihe, sonst er selbst. Ein westlicher Film steht immer für sich, seine Reihe zeigt nur das Panel. */
export const buendelKennung = (t: { id: number; franchiseId?: number }): number => (istFilmKennung(t.id) ? t.id : (t.franchiseId ?? t.id))
