/**
 * Produktseite und Verlag zu den Zeilen einer Verschiebungstabelle (N186, 28.12.2026): Jede Zeile verlinkt ihr Produkt, der Verlag steht als Überschrift über
 * der Tabelle. Gebraucht werden beide nur, wenn die Ausgabe im Kalender fehlt und aus der Zeile ein Termin wird (`disc-aus-uebersicht.ts`).
 */
import { discLinksImArtikel } from './anime2you-disc-kauf.ts'
import { discVerlageImArtikel } from './anime2you-disc-verlag.ts'
import type { Verschiebung } from './disc-verschiebungen.ts'

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** Der eine Wert zu einem Namen; nennt die Seite für denselben Namen zwei verschiedene, keinen. */
function eindeutig(paare: [string, string][]): Map<string, string> {
  const aus = new Map<string, string>()
  const doppelt = new Set<string>()
  for (const [name, wert] of paare) {
    const k = glatt(name)
    if (aus.has(k) && aus.get(k) !== wert) doppelt.add(k)
    aus.set(k, wert)
  }
  for (const k of doppelt) aus.delete(k)
  return aus
}

export function mitZusatz(zeilen: Verschiebung[], seite: string): Verschiebung[] {
  const kaeufe = eindeutig(discLinksImArtikel(seite).zeilen.map((z) => [z.name, z.url]))
  const verlage = discVerlageImArtikel(seite)
  const jeZeile = eindeutig(verlage.zeilen ?? [])
  return zeilen.map((v) => {
    const kauf = kaeufe.get(glatt(v.titel))
    const verlag = jeZeile.get(glatt(v.titel)) ?? verlage.verlag
    return { ...v, ...(kauf ? { kauf } : {}), ...(verlag ? { verlag } : {}) }
  })
}
