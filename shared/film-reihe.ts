import { istFilmKennung } from './film-kennung.ts'
import { jahrZumSortieren, nachJahrUndId } from './titles.ts'

/* Eigene Datei neben `film-kennung.ts`: Jene lädt der Seitenstart, die Reihenfolge braucht nur das Panel. */

type Teil = { id: number; jpStart?: string; jpYear?: number }

/** Der Starttag; wer nur ein Jahr hat, steht hinter allen Tagen dieses Jahres, wer keines hat, am Ende. */
const zeitpunkt = (m: Teil): string => m.jpStart ?? `${jahrZumSortieren(m.jpYear)}-99`

/** Reihenfolge der Filme einer Reihe: Kinostart, bei Gleichstand die ältere TMDB-Kennung zuerst (Film-Kennungen sind negativ, darum der Betrag). */
export const nachKinostart = (a: Teil, b: Teil): number => zeitpunkt(a).localeCompare(zeitpunkt(b)) || Math.abs(a.id) - Math.abs(b.id)

/** Die Ordnung einer Reihe im Panel: mit westlichen Filmen nach Kinostart, sonst wie bisher nach Jahr und Kennung. */
export const reihenOrdnungVon = (teile: Teil[]): ((a: Teil, b: Teil) => number) => (teile.some((m) => istFilmKennung(m.id)) ? nachKinostart : nachJahrUndId)
