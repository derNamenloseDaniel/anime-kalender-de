/**
 * **Mehrere Kurzfolgen in einer Folge des Anbieters** (01.01.2027, Ada Twist).
 *
 * Netflix zählt „Die Gartenparty / Der Filmabend“ als eine Folge, unsere Liste (TMDB) als zwei. Ada Twist Staffel 2 (6 Folgen) sind bei uns
 * die Folgen 13–24; die Zahl allein legte sie auf 7–12, und die Titel galten als Widerspruch. Jeder Teil hat seinen eigenen Titel: Zählt
 * man die Teile statt der Folgen, liegen sie lückenlos in unserer Liste.
 */
const TRENNER = ' / '

/** Die Teile eines Folgentitels; eine gewöhnliche Folge hat einen. */
export const teileVon = (titel: string): string[] => titel.split(TRENNER)

export const istDoppelfolge = (titel: string | null | undefined): boolean => (titel ?? '').includes(TRENNER)

/** Ein Block des Anbieters, in Teilen gezählt. */
export interface Teilung {
  /** Je Folge des Blocks (ab Stelle 1) die Nummern ihrer Teile, im Block ab 1 gezählt. */
  nummern: number[][]
  /** Die Titel aller Teile in dieser Zählung. */
  titel: string[]
}

/**
 * Zählt einen Block in Teilen. `null`, wo nichts zu teilen ist oder ein Titel fehlt: Wie viele Teile die Folge ohne Titel hat, weiß niemand,
 * und jede Nummer danach wäre geraten.
 */
export function teileBlock(titelJeStelle: ReadonlyMap<number, string>, folgen: number): Teilung | null {
  if (titelJeStelle.size < folgen || ![...titelJeStelle.values()].some(istDoppelfolge)) return null
  const teilung: Teilung = { nummern: [], titel: [] }
  for (let stelle = 1; stelle <= folgen; stelle++) {
    const teile = teileVon(titelJeStelle.get(stelle)!)
    teilung.nummern.push(teile.map((_, i) => teilung.titel.length + i + 1))
    teilung.titel.push(...teile)
  }
  return teilung
}
