/**
 * **Der Anbieter verkauft eine Serie in nummerierten Teilen: Welche unserer Staffeln füllt Teil N?** (02.01.2027)
 *
 * Miraculous steht bei Amazon in 24 Teilen zu 1 bis 8 Folgen, jeder auf eigener Seite und nur „Miraculous“ genannt. Der Reihe nach gelegt
 * füllen 8 + 6 + 6 + 6 genau unsere Staffel 1 (26), der eine danach das Weihnachts-Special, 6 + 6 + 6 + 7 die Staffel 2 (25) und so weiter.
 * Behauptet wird nur, was jede mögliche Verteilung gleich sagt und in einem Titel liegt, den die Teile genau füllen.
 */

export interface TeilTitel {
  id: number
  folgen?: number
  /** Specials und Filme: Der Anbieter führt sie in der Zählung mit oder lässt sie aus. */
  darfFehlen: boolean
}

export interface TeilLage {
  /** Der Titel, den der Teil füllen hilft. */
  id: number
  /** Folgen des Titels vor diesem Teil. */
  versatz: number
  laenge: number
}

/** `dahinter`: Alle unsere Staffeln sind gefüllt, der Teil kommt danach. */
export type TeilUrteil = TeilLage | 'dahinter'

/** Folgen je Teil, lückenlos ab Teil 1; was hinter einer Lücke steht, zählt nicht. */
function lueckenlos(groessen: ReadonlyMap<number, number>): number[] {
  const aus: number[] = []
  while (groessen.has(aus.length + 1)) aus.push(groessen.get(aus.length + 1)!)
  return aus
}

/** Wie viele Teile ab `von` den Titel genau füllen; `zuviel`, wo einer über ihn hinausreicht, `offen`, wo die Teile vorher enden. */
function fuellung(teile: readonly number[], von: number, folgen: number): number | 'zuviel' | 'offen' {
  let rest = folgen
  for (let i = von; i < teile.length; i++) {
    rest -= teile[i]!
    if (rest === 0) return i + 1 - von
    if (rest < 0) return 'zuviel'
  }
  return 'offen'
}

/**
 * Alle Verteilungen der Teile auf die Titel in ihrer Reihenfolge, je Verteilung die Lage jedes Teils (`null`: angefangener Titel).
 * Ein Titel ohne Folgenzahl beendet die Suche ohne Ergebnis: Er könnte jede Zahl Teile tragen.
 */
function verteilungen(teile: readonly number[], titel: readonly TeilTitel[], von = 0): (TeilUrteil | null)[][] {
  if (von >= teile.length) return [[]]
  const [t, ...danach] = titel
  if (!t) return [teile.slice(von).map(() => 'dahinter')]
  const ohne = t.darfFehlen ? verteilungen(teile, danach, von) : []
  const n = t.folgen ? fuellung(teile, von, t.folgen) : 'offen'
  if (n === 'zuviel') return ohne
  if (n === 'offen') return [...ohne, teile.slice(von).map(() => null)]
  let versatz = 0
  const lage = teile.slice(von, von + n).map((laenge) => ({ id: t.id, versatz: (versatz += laenge) - laenge, laenge }))
  return [...ohne, ...verteilungen(teile, danach, von + n).map((rest) => [...lage, ...rest])]
}

/** Genau getroffene Grenzen belegen die Zählung: eine Staffel aus mehreren Teilen oder zwei Staffeln hintereinander. */
function genugGrenzen(lage: readonly (TeilUrteil | null)[], titel: readonly TeilTitel[]): boolean {
  const staffeln = new Set(titel.filter((t) => !t.darfFehlen).map((t) => t.id))
  const gefuellt = lage.filter((l): l is TeilLage => l !== null && l !== 'dahinter' && staffeln.has(l.id))
  return new Set(gefuellt.map((l) => l.id)).size > 1 || gefuellt.length > 1
}

/** Wo Teil `nr` liegt; `null`, wenn die Verteilungen sich widersprechen, keine aufgeht oder der Teil in keinem gefüllten Titel steht. */
export function lageDesTeils(groessen: ReadonlyMap<number, number>, titel: readonly TeilTitel[], nr: number): TeilUrteil | null {
  const teile = lueckenlos(groessen)
  if (nr < 1 || nr > teile.length) return null
  const alle = verteilungen(teile, titel)
  const antworten = new Set(alle.map((v) => JSON.stringify(v[nr - 1])))
  if (antworten.size !== 1 || !alle.every((v) => genugGrenzen(v, titel))) return null
  return alle[0]![nr - 1]!
}
