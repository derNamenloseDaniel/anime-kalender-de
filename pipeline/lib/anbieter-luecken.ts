/**
 * **Lückenliste je Anbieter-Seite — algorithmisch, in drei Arten** (20.12.2026, Daniel: „algorithmisch sehen, welche Lücke besteht").
 *
 * - **a — Nummernsprung beim Anbieter, ohne fehlende Folge:** Seine Staffelliste springt (Black Clover: 102 → 104); die Nummer dazwischen
 *   gibt es dort nicht und fehlt uns nirgends (`findeSpruenge`).
 * - **b — beim Anbieter fehlt eine Folge** gegenüber unserer offiziellen Liste: Er führt weniger Folgen, als wir zählen.
 * - **c — beim Anbieter da, bei uns nicht gemeldet:** Seine Staffelliste nennt die Nummer, der Rohbestand hat sie nicht
 *   (die Erweiterung hat sie nie gemeldet). Dazu die Folgen, deren Ton nur angenommen ist (`c-angenommen`).
 *
 * Eingabe: Rohseite (`anbieter-roh.ts`) und unsere Folgenliste; reiner Schritt, keine Datei.
 */
import type { RohSeite } from './anbieter-roh.ts'
import { findeSpruenge } from './handbeleg-nummernsprung.ts'
import { wandleUm, type UnsereFolge } from './anbieter-umwandeln.ts'

export interface Luecke {
  art: 'a' | 'b' | 'c' | 'c-angenommen'
  /** Anbieter-Nummern (a, c) oder unsere Nummern (b). */
  nummern: number[]
  text: string
}

/** Alle Nummern, die die Staffelliste des Anbieters nennt (`erste` … `erste + folgen − 1` je Staffel). */
export function erwarteteNummern(staffeln: RohSeite['staffeln']): number[] {
  const aus = new Set<number>()
  for (const s of staffeln ?? []) {
    if (typeof s.erste !== 'number') continue
    for (let n = s.erste; n < s.erste + s.folgen; n++) aus.add(n)
  }
  return [...aus].sort((a, b) => a - b)
}

const bereiche = (nr: number[]): string => {
  const teile: string[] = []
  for (let i = 0; i < nr.length; i++) {
    let j = i
    while (nr[j + 1] === nr[j]! + 1) j++
    teile.push(j > i ? `${nr[i]}–${nr[j]}` : String(nr[i]))
    i = j
  }
  return teile.join(', ')
}

export function findeLuecken(seite: RohSeite, unsere: readonly UnsereFolge[] | null): Luecke[] {
  const luecken: Luecke[] = []
  for (const s of findeSpruenge(seite.staffeln?.map((s) => ({ seq: s.seq, folgen: s.folgen, ...(s.erste == null ? {} : { erste: s.erste }) })))) {
    const nr = Array.from({ length: s.bis - s.fehlt + 1 }, (_, i) => s.fehlt + i)
    luecken.push({ art: 'a', nummern: nr, text: `Nummernsprung bei ${bereiche(nr)} (Art a)` })
  }
  const erwartet = erwarteteNummern(seite.staffeln)
  const gemeldet = new Set(Object.keys(seite.folgen).map(Number))
  const nichtGemeldet = erwartet.filter((n) => !gemeldet.has(n))
  if (nichtGemeldet.length) luecken.push({ art: 'c', nummern: nichtGemeldet, text: `${bereiche(nichtGemeldet)} nicht gemeldet (Art c)` })
  const angenommen = [...gemeldet].filter((n) => seite.folgen[String(n)]?.ton === 'angenommen').sort((a, b) => a - b)
  if (angenommen.length) luecken.push({ art: 'c-angenommen', nummern: angenommen, text: `${bereiche(angenommen)} nur angenommen, nicht gemessen (Art c)` })

  /* b: Der Anbieter führt weniger, als wir zählen — und nicht alles davon ist bloß ungemeldet. */
  if (unsere && erwartet.length && erwartet.length < unsere.length) {
    const verbunden = new Set(wandleUm(seite.folgen, unsere).flatMap((z) => (z.unsere == null ? [] : [z.unsere])))
    const ohnePartner = unsere.map((u) => u[0]).filter((n) => !verbunden.has(n))
    luecken.push({
      art: 'b',
      nummern: ohnePartner,
      text: `Anbieter führt ${erwartet.length} Folgen, wir ${unsere.length}: ${unsere.length - erwartet.length} fehlen dort (Art b); ohne Partner derzeit unsere ${bereiche(ohnePartner)}`,
    })
  }
  return luecken
}
