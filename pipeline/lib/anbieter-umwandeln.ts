/**
 * **Umwandeln: Rohbestand des Anbieters → unsere Folgennummern** (20.12.2026). Ein reiner Schritt: Eingabe sind der Rohbestand einer Seite
 * (`anbieter-roh.ts`) und unsere Folgenliste (Nummer, Titel); er liest und schreibt keine Datei und rechnet **nie mit Nummern**
 * („Netflix − 1 ab dem Sprung"), sondern gleicht ab:
 *
 * 1. **Titel:** Ein Titel, der auf beiden Seiten genau einmal vorkommt, verbindet zwei Folgen (`titel`).
 * 2. **Reihenfolge zwischen zwei Ankern:** Zwischen zwei verbundenen Folgen passen die übrigen nur dann paarweise, wenn auf beiden
 *    Seiten gleich viele liegen (`reihenfolge`). Sonst bleiben sie offen — raten wir nicht.
 *
 * Black Clover (80238012): Netflix 104 „Befreiung aus dem Unglück" ↔ unsere 103; Netflix 155 ↔ 154, 171 ↔ 170.
 */
import type { RohFolge } from './anbieter-roh.ts'

export type UnsereFolge = readonly [nummer: number, titel: string]

export interface Zuordnung {
  /** Die Nummer des Anbieters, unverändert. */
  anbieter: number
  /** Unsere Nummer; `null`, wo nichts sicher passt. */
  unsere: number | null
  grund: 'titel' | 'reihenfolge' | 'offen'
}

/** Kleinschreibung, nur Buchstaben und Ziffern: „Dungeon" = „dungeon!". */
export const titelKern = (t: string | null | undefined): string => (t ?? '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '')

export function wandleUm(roh: Record<string, RohFolge>, unsere: readonly UnsereFolge[]): Zuordnung[] {
  const anbieter = Object.keys(roh).map(Number).sort((a, b) => a - b)
  const eigene = [...unsere].sort((a, b) => a[0] - b[0])
  const zaehle = (kerne: string[]) => kerne.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())
  const rohKerne = anbieter.map((n) => titelKern(roh[String(n)]?.t))
  const eigeneKerne = eigene.map((e) => titelKern(e[1]))
  const rohAnz = zaehle(rohKerne)
  const eigeneAnz = zaehle(eigeneKerne)

  /* Positionen (Indizes in den sortierten Listen), die über einen eindeutigen Titel verbunden sind — nur bei wachsender Reihenfolge auf beiden Seiten. */
  const anker: [number, number][] = []
  let letzteEigene = -1
  for (let i = 0; i < anbieter.length; i++) {
    const k = rohKerne[i]!
    if (!k || rohAnz.get(k) !== 1 || eigeneAnz.get(k) !== 1) continue
    const j = eigeneKerne.indexOf(k)
    if (j <= letzteEigene) continue
    anker.push([i, j])
    letzteEigene = j
  }

  const aus: Zuordnung[] = anbieter.map((n) => ({ anbieter: n, unsere: null, grund: 'offen' }))
  for (const [i, j] of anker) aus[i] = { anbieter: anbieter[i]!, unsere: eigene[j]![0], grund: 'titel' }

  const grenzen: [number, number][] = [[-1, -1], ...anker, [anbieter.length, eigene.length]]
  for (let g = 0; g + 1 < grenzen.length; g++) {
    const [i0, j0] = grenzen[g]!
    const [i1, j1] = grenzen[g + 1]!
    const nRoh = i1 - i0 - 1
    const nEigene = j1 - j0 - 1
    if (nRoh === 0 || nRoh !== nEigene) continue
    for (let k = 1; k <= nRoh; k++) aus[i0 + k] = { anbieter: anbieter[i0 + k]!, unsere: eigene[j0 + k]![0], grund: 'reihenfolge' }
  }
  return aus
}
