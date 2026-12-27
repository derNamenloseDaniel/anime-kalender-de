/**
 * Seiten-Detektiv, DD-63 (26.12.2026): Ein Titel nennt nur Anbieter seines Namensvetters aus einem anderen Jahr und hat dort keine eigene Adresse.
 * Anlass: „Recess“ (1976) trug Disney+ von „Recess“ (1997). Der Bau verwirft kopierte Listen der Cartoons (`pipeline/lib/cartoon-namensvetter.ts`);
 * hier zählt nur, was die Seite zeigt, für Anime und Cartoons, gleich aus welcher Quelle. Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-namensvetter.md`.
 */
import { NAMENSVETTER_JAHRE, namensSchluessel } from '../../pipeline/lib/cartoon-namensvetter.ts'
import { PLATFORMS, type Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'

type Weg = { anbieter: string; url: string }

/** Die Stream-Wege eines Titels; Disc und Handel zählen nicht. */
const wegeVon = (t: Title): Weg[] => [
  ...(t.streams ?? []).map((s) => ({ anbieter: PLATFORMS[s.platform]?.name ?? s.platform, url: s.url })),
  ...(t.watchLinks ?? []).filter((w) => w.kind === 'stream').map((w) => ({ anbieter: w.name, url: w.url })),
]

/** Steht jeder Weg von `t` auch am anderen Titel, ohne Adresse oder mit genau dessen Adresse? */
function nurVomAnderen(t: Title, anderer: Title): boolean {
  const [eigene, fremde] = [wegeVon(t), wegeVon(anderer)]
  return eigene.length > 0 && eigene.every((w) => fremde.some((f) => f.anbieter === w.anbieter && (!w.url || f.url === w.url)))
}

/** Gleichnamige Titel mit genug Jahren dazwischen, je Paar einmal, der ältere zuerst (bei gemeinsamer Adresse steht er im Fund); Titel derselben Reihe teilen sich eine Serienseite zu Recht. */
function paare(titel: Title[]): [Title, Title][] {
  const jeName = new Map<string, Title[]>()
  for (const t of [...titel].sort((x, y) => (x.jpYear ?? 0) - (y.jpYear ?? 0))) if (t.jpYear) for (const n of namensSchluessel(t)) (jeName.get(n) ?? jeName.set(n, []).get(n)!).push(t)
  const aus = new Map<string, [Title, Title]>()
  for (const liste of jeName.values()) {
    for (const [i, a] of liste.entries()) {
      for (const b of liste.slice(i + 1)) {
        const eineReihe = a.franchiseId !== undefined && a.franchiseId === b.franchiseId
        if (!eineReihe && Math.abs(a.jpYear! - b.jpYear!) >= NAMENSVETTER_JAHRE) aus.set([a.id, b.id].sort().join('|'), [a, b])
      }
    }
  }
  return [...aus.values()]
}

export function anbieterVomNamensvetter(b: Bestand): Regel {
  const alle = paare([...b.titles, ...b.cartoons])
  const treffer: Treffer[] = alle.flatMap(([a, c]) => {
    const [t, anderer] = nurVomAnderen(a, c) ? [a, c] : [c, a]
    if (!nurVomAnderen(t, anderer)) return []
    const anbieter = [...new Set(wegeVon(t).map((w) => w.anbieter))].join(', ')
    return [{ schluessel: `${t.id}|${anderer.id}`, text: `${titelName(t)} nennt nur Anbieter des gleichnamigen Titels von ${anderer.jpYear}, ohne eigene Adresse: ${anbieter}`, ort: `/t/${t.slug}/` }]
  })
  return regel('DD-63', 'Anbieter eines gleichnamigen Titels aus einem anderen Jahr', 'Besucher sucht eine alte Serie bei einem Anbieter, der nur die neue hat', alle.length, treffer)
}
