/** Welche Einträge aus `data/cartoons.json` als Titel erscheinen, und welche Kennungen dabei in einer anderen aufgehen. */
import { hatAufnahmeBeleg, ohneDoppelteAnkuendigung, ohneDoppelteSerie } from '../lib/cartoon-aufnahme.ts'
import type { CartoonEintrag } from '../lib/cartoons.ts'
import type { Umzug } from './umzug.ts'

/**
 * Was einmal als dasselbe Werk zusammengelegt wurde, bleibt zusammengelegt, und zwar auf dem damals bleibenden Eintrag: Der Rang in
 * `ohneDoppelteSerie` hängt an Stimmen und Folgen, sonst wechselte die Adresse mit jedem Abruf. Fehlt der bleibende, erscheint der andere wieder.
 */
function mitUmgezogenen(eintraege: CartoonEintrag[], umzug: Umzug[]): CartoonEintrag[] {
  const da = new Map(eintraege.map((e) => [e.id, e]))
  const dazu = new Map<number, string[]>()
  const weg = new Set<number>()
  for (const [alt, neu] of umzug) {
    const weicht = da.get(alt)
    if (!weicht || !da.has(neu)) continue
    weg.add(alt)
    dazu.set(neu, [...(dazu.get(neu) ?? []), ...weicht.anbieterDe])
  }
  return eintraege
    .filter((e) => !weg.has(e.id))
    .map((e) => (dazu.has(e.id) ? { ...e, anbieterDe: [...new Set([...e.anbieterDe, ...dazu.get(e.id)!])] } : e))
}

export function waehleCartoons(roh: Record<string, CartoonEintrag>, umzug: Umzug[]): { eintraege: CartoonEintrag[]; paare: Umzug[] } {
  const paare: Umzug[] = []
  const merke = (weicht: number, bleibt: number): void => void paare.push([weicht, bleibt])
  const einzeln = mitUmgezogenen(Object.values(roh).filter(hatAufnahmeBeleg), umzug)
  return { eintraege: ohneDoppelteSerie(ohneDoppelteAnkuendigung(einzeln, merke), merke), paare }
}
