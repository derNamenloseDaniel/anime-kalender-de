/**
 * **Wann beginnt eine Disc-Reihe?** Der früheste Tag der Liste ist nur dann ihr Beginn, wenn sie auch einen Beginn führt: Band 1, eine Gesamtausgabe
 * oder eine Ausgabe ohne Bandnummer (Film). Boruto steht bei aniSearch erst ab „Vol. 09“ (20.04.2023); der Tag galt als „Auf Deutsch seit“,
 * obwohl die deutsche Fassung Jahre älter ist (Issue 7875, 23.12.2026: 57 Listen ohne Beginn, 6 Titel verlieren ihren Tag).
 *
 * Gezählt wird, was auf der Ausgabe steht: Teil 2 mit eigener Zählung („Vol. 1/2“) hat einen Beginn. Bei fortlaufender Zählung (Haikyu!! To the Top
 * Cour 2 ab „Vol. 3/4“) ist der erste Band nur dann der Beginn, wenn der Vorgänger die Bände davor lückenlos führt (`vorgaengerReichtHeran`).
 */
import type { Ausgabe } from '../extract-disc-ausgaben.ts'

export type DiscAusgabe = Pick<Ausgabe, 'edition' | 'datum' | 'kurz' | 'url'>

const BAND = /\b(?:Vol|Volume|Band|Box|Part|Teil)\.?\s*(\d+)(\s*[-–+]\s*\d+)?/gi
const BRUCH = /\b(\d+)\s*\/\s*\d+\b/

/**
 * Trägt die Ausgabe den Anfang der Reihe? Entscheidend ist die letzte Bandangabe („Teil 2 - Vol. 1/2“ ist Band 1). Ein Sammelpack aus mehreren
 * Boxen („Set: Box 1-5“, Black Clover, 2026) ist eine Neuauflage und belegt keinen Beginn.
 */
export function istReihenbeginn(a: Pick<DiscAusgabe, 'edition' | 'kurz'>): boolean {
  const name = a.kurz || a.edition
  const band = [...name.matchAll(BAND)].at(-1)
  if (band?.[2]) return false
  const nummer = band?.[1] ?? BRUCH.exec(name)?.[1]
  return nummer === undefined || Number(nummer) <= 1
}

/** Disc-Reihe (Name vor der Bandangabe, Trägerwort, Bandzahl) → Titel → Bandnummern. */
export type DiscReihen = ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<number>>>

/** „SAO - War of Underworld - Vol. 3/4: Limited“ → Reihe „sao - war of underworld -|vol|4“, Band 3. Nur gleich benannte Reihen gleicher Länge zählen zusammen. */
function bandVon(edition: string): { reihe: string; nummer: number } | undefined {
  const m = [...edition.matchAll(/\b(Vol|Volume|Band|Box|Part|Teil)\.?\s*(\d+)(?:\s*\/\s*(\d+))?/gi)].at(-1)
  return m && { reihe: `${edition.slice(0, m.index).trim()}|${m[1]}|${m[3] ?? ''}`.toLowerCase(), nummer: Number(m[2]) }
}

export function discReihen(listen: Readonly<Record<string, readonly Pick<DiscAusgabe, 'edition'>[]>>): DiscReihen {
  const reihen = new Map<string, Map<string, Set<number>>>()
  for (const [titel, liste] of Object.entries(listen)) {
    for (const a of liste) {
      const band = bandVon(a.edition)
      if (!band) continue
      const jeTitel = reihen.get(band.reihe) ?? new Map<string, Set<number>>()
      reihen.set(band.reihe, jeTitel.set(titel, (jeTitel.get(titel) ?? new Set<number>()).add(band.nummer)))
    }
  }
  return reihen
}

/**
 * Führt ein Vorgänger dieselbe Reihe von Band 1 an lückenlos bis unmittelbar vor diese Ausgabe? Dann beginnt der Titel mit ihr. `istVorgaenger` sagt, ob
 * ein Titel früher lief. Führt er auch diesen Band selbst, ist der Titel dessen Zugabe (OVA auf „Vol. 2/2“) und kein zweiter Teil: kein Beleg.
 */
export function vorgaengerReichtHeran(ausgabe: Pick<DiscAusgabe, 'edition'>, reihen: DiscReihen, istVorgaenger: (titel: string) => boolean): boolean {
  const band = bandVon(ausgabe.edition)
  if (!band) return false
  for (const [titel, nummern] of reihen.get(band.reihe) ?? []) {
    if (nummern.size === band.nummer - 1 && [...nummern].every((n) => n >= 1 && n < band.nummer) && istVorgaenger(titel)) return true
  }
  return false
}

/**
 * Der früheste Tag der Liste und ob er als Beginn der Reihe taugt; `undefined` ohne einen einzigen Tag. `schliesstAn` belegt den Beginn einer Liste ohne
 * Band 1, gefragt nur für die Ausgaben des frühesten Tages.
 */
export function discBeginn(ausgaben: readonly DiscAusgabe[], schliesstAn: (a: DiscAusgabe) => boolean = () => false): { tag: string; belegt: boolean } | undefined {
  let tag: string | undefined
  let belegt = false
  for (const a of ausgaben) {
    if (!a.datum) continue
    if (tag === undefined || a.datum < tag) tag = a.datum
    belegt ||= istReihenbeginn(a)
  }
  return tag === undefined ? undefined : { tag, belegt: belegt || ausgaben.some((a) => a.datum === tag && schliesstAn(a)) }
}
