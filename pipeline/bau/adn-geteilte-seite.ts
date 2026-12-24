/**
 * **ADN zählt TV-Serie und OVA als eine Staffel** (23.12.2026, Wolf's Rain: ADN 1143 führt Folge 1 bis 30, unser Titel 202 hat 26).
 *
 * Die Staffelsuche (`ordneBloeckeZuStaffeln`) kennt nur Serienformate; die OVA (1023, 4 Folgen) kam nie in Frage, und alle 30 Folgen hingen am TV-Titel (DD-02).
 * Eine passende Folgenzahl allein belegt eine OVA nicht (Danganronpa: 13 + ein Special = 14, aber das Special ist ein anderes Werk). Belegt ist es, wenn aniSearch
 * beide Titel auf **einer** Seite führt (dieselbe Kennung wie die ADN-Serie) und deren Folgenzahlen zusammen genau die Folgen des Blocks ergeben.
 */
import { ordneBloeckeZuStaffeln, type AdnBlock, type AdnShow, type Blockzuordnung } from '../lib/adn.ts'
import type { Title } from '../../shared/types.ts'
import { titelJeAnisearch } from './adn-show-titel.ts'

/** Nummern 1 bis N ohne Lücke: nur dann sagt „Folge 27“ etwas über die Grenze zwischen den Titeln. */
const lueckenlos = (nummern: number[]): boolean => nummern.every((nr, i) => nr === i + 1)

/**
 * Die Zuordnung eines Blocks auf die Titel, die im Datensatz dieselbe aniSearch-Kennung tragen wie die ADN-Serie, nach Erscheinen; `undefined`, wenn die Summe nicht
 * genau aufgeht. Die Kennungen werden nur gelesen, wenn der Block mehr Folgen hat als der Titel (sonst einmal je Serie des Katalogs).
 */
export function zuordnungUeberGeteilteSeite(show: AdnShow, block: AdnBlock, serienTitel: Title | undefined, titles: Map<number, Title>): Blockzuordnung | undefined {
  if (!serienTitel?.episodes || !show.anisearchId || block.nummern.length <= serienTitel.episodes) return undefined
  if (!lueckenlos(block.nummern)) return undefined
  const seite = (titelJeAnisearch(titles).get(show.anisearchId) ?? []).toSorted((a, b) => (a.jpYear ?? 0) - (b.jpYear ?? 0) || a.id - b.id)
  const [z] = ordneBloeckeZuStaffeln([block], seite)
  /* Folge 1 gehört der Serie: Eine Summe, die erst bei einem späteren Titel der Seite beginnt, belegt nichts. */
  return z && z.teile.length > 1 && z.teile[0]!.title.id === serienTitel.id ? { ...z, geteilteSeite: true } : undefined
}
