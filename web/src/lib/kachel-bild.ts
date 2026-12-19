import { coverBild } from './cover.ts'

/** Die `sizes`-Angabe der Datenbank-Kachel: Spaltenbreite je Fensterbreite (2, 3, 5 und 6 Spalten). */
export const KACHEL_SIZES = '(min-width: 1280px) min(17vw, 262px), (min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw'

/** Das Cover einer Datenbank-Kachel (`src`, `srcSet`, `sizes`); die Kachel ist höchstens 262 px breit. */
export function kachelCover(url: string | undefined): { src?: string; srcSet?: string; sizes?: string } {
  return coverBild(url, 262, KACHEL_SIZES)
}
