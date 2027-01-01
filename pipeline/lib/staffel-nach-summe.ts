/**
 * **Welche Titel stecken in Anbieter-Staffel N, wenn bei uns keiner diese Nummer trägt?** (01.01.2027)
 *
 * Gezählt wird ab der letzten Staffel, deren Nummer feststeht: Dr. Stone Staffel 1 bis 3 tragen ihre Nummer, „Science Future“ in drei
 * Teilen nicht. Prime nennt für Staffel 4 37 Folgen, die drei Titel danach haben 12 + 12 + 13. Nur die genaue Summe zählt.
 *
 * Offen (`null`) bleibt es, sobald etwas anderes möglich wäre: eine zweite Stelle der Reihe mit derselben Summe, ein Titel ohne
 * Folgenzahl dazwischen, eine ungemeldete Staffel davor, oder eine Anbieter-Staffel, die zu unserer gleicher Nummer nicht passt.
 */
import { passtGrob } from './folgenzahl-andere-staffel.ts'

export interface SummenTitel {
  id: number
  folgen?: number
  /** Nummer laut `staffelNummern()`. */
  nummer?: number
}

export interface SummenLage {
  /** Die Hauptstaffeln der Reihe in Ausstrahlungsreihenfolge, ohne noch nicht gelaufene. */
  kette: readonly SummenTitel[]
  /** Folgenzahl je Anbieter-Staffel; eine unbekannte oder widersprüchliche fehlt. */
  groessen: ReadonlyMap<number, number>
  staffelNr: number
}

interface Lauf {
  von: number
  /** Ausschließlich. */
  bis: number
}

const summe = (titel: readonly SummenTitel[]): number => titel.reduce((n, t) => n + (t.folgen ?? 0), 0)

/** Aufeinanderfolgende Titel ab `von`, die zusammen genau `folgen` haben; ein Titel ohne Folgenzahl beendet die Suche. */
function laufAb(kette: readonly SummenTitel[], von: number, folgen: number): Lauf | null {
  let rest = folgen
  for (let i = von; i < kette.length && rest > 0; i++) {
    const n = kette[i]!.folgen
    if (!n) return null
    rest -= n
    if (rest === 0) return { von, bis: i + 1 }
  }
  return null
}

/** Die Stellen zwischen dem letzten Titel mit kleinerer und dem ersten mit größerer Nummer; `null`, wo die Nummern nicht steigen. */
function luecke({ kette, staffelNr }: SummenLage): (Lauf & { anker: number }) | null {
  const nummern = kette.map((t) => t.nummer).filter((n): n is number => n !== undefined)
  if (nummern.some((n, i) => i > 0 && n < nummern[i - 1]!)) return null
  const anker = nummern.filter((n) => n < staffelNr).at(-1)
  if (anker === undefined) return null
  const nach = kette.findIndex((t) => t.nummer !== undefined && t.nummer > staffelNr)
  return { anker, von: kette.findLastIndex((t) => t.nummer === anker) + 1, bis: nach < 0 ? kette.length : nach }
}

/** Ab dieser Länge schneiden Anbieter eine Serie in mehrere Staffeln (Fairy Tail: unsere 1 hat 175 Folgen, Prime führt 10 Staffeln). */
const LANGE_SERIE = 60

/** Zählt der Anbieter bis zum Anker wie wir? Eine gemeldete Staffel, die weit danebenliegt, sagt nein; eine lange Serie braucht eine, die passt. */
function zaehltGleich({ kette, groessen }: SummenLage, anker: number): boolean {
  const nummern = new Set(kette.flatMap((t) => t.nummer ?? []).filter((nr) => nr <= anker))
  return [...nummern].every((nr) => {
    const unsere = summe(kette.filter((t) => t.nummer === nr))
    const gemeldet = groessen.get(nr)
    return gemeldet === undefined ? unsere <= LANGE_SERIE : !unsere || passtGrob(gemeldet, unsere)
  })
}

/** Wo die Staffeln nach der gesuchten spätestens beginnen: von hinten die späteste Stelle mit genauer Summe; `null`, wo eine nicht hineinpasst. */
function spaetestens({ kette, groessen, staffelNr }: SummenLage, { von, bis }: Lauf): number | null {
  const grenze = kette[bis]?.nummer ?? Infinity
  let ende = bis
  for (const nr of [...groessen.keys()].filter((n) => n > staffelNr && n < grenze).sort((a, b) => b - a)) {
    let i = ende - 1
    while (i >= von && !passtVor(laufAb(kette, i, groessen.get(nr)!), ende)) i--
    if (i < von) return null
    ende = i
  }
  return ende
}

const passtVor = (lauf: Lauf | null, ende: number): boolean => lauf !== null && lauf.bis <= ende

/** Die Titel der Anbieter-Staffel `staffelNr` in Reihenfolge; `null`, wenn sie nicht eindeutig sind. */
export function titelNachSumme(lage: SummenLage): number[] | null {
  const { kette, groessen, staffelNr } = lage
  const frei = luecke(lage)
  if (!frei || !zaehltGleich(lage, frei.anker)) return null
  if (kette.slice(frei.von, frei.bis).some((t) => !t.folgen)) return null
  let ziel: Lauf = { von: frei.von, bis: frei.von }
  for (let nr = frei.anker + 1; nr <= staffelNr; nr++) {
    const lauf = laufAb(kette, ziel.bis, groessen.get(nr) ?? 0)
    if (!lauf) return null
    ziel = lauf
  }
  const ende = spaetestens(lage, frei)
  if (ende === null) return null
  /* Ohne Staffel dahinter darf die gesuchte über den nächsten Titel mit Nummer reichen (Tokyo Ghoul: Staffel 3 mit 24 Folgen sind „:re“ und „:re 2“). */
  const schluss = ende === frei.bis ? kette.length : ende
  /* Passt `ziel` nicht davor, passt auch keine spätere Stelle mit derselben Summe: Eine einzige ist immer `ziel`. */
  const stellen = Array.from({ length: ende - ziel.von }, (_, i) => laufAb(kette, ziel.von + i, groessen.get(staffelNr)!)).filter((l) => passtVor(l, schluss))
  return stellen.length === 1 ? kette.slice(ziel.von, ziel.bis).map((t) => t.id) : null
}
