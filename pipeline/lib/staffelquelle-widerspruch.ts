import { hauptstaffeln } from '../../shared/titles.ts'

export type QuellenGlied = { id: number; name: string; format?: string; beiwerk?: boolean; eigenesWerk?: boolean; episodes?: number; staffelQuelle?: number; staffelTeil?: number }

export type QuellenWiderspruch = { staffel: number; ids: number[]; namen: string[] }

/**
 * Zwei Hauptstaffeln derselben Reihe, die beide eine belegte deutsche Staffelnummer (`staffelQuelle`) tragen, tragen dieselbe: einer von beiden
 * irrt. Der häufige Grund: aniSearch zählt „(Staffel 2)“ innerhalb einer Unterserie (Tokyo Ghoul:re 2), die Reihe zählt anders.
 * Mit `staffelTeil` (mehrere Titel einer deutschen Staffel, `data/staffel-von-hand.yaml`) zählt der Platz mit: nur zwei Titel auf demselben Platz widersprechen sich.
 * `erlaubt` sind Einträge, deren Doppelung belegt ist (Pokémon: beide laut TMDB in Staffel 16, `data/curated/pokemon-staffeln.yaml`).
 */
export function staffelQuellenWidersprueche(reihe: QuellenGlied[], erlaubt: Set<number>): QuellenWiderspruch[] {
  const jeStaffel = new Map<string, QuellenGlied[]>()
  for (const m of hauptstaffeln(reihe)) {
    if (m.staffelQuelle === undefined || erlaubt.has(m.id)) continue
    const platz = m.staffelTeil === undefined ? `${m.staffelQuelle}` : `${m.staffelQuelle}/${m.staffelTeil}`
    jeStaffel.set(platz, [...(jeStaffel.get(platz) ?? []), m])
  }
  return [...jeStaffel]
    .filter(([, ms]) => ms.length > 1)
    .map(([platz, ms]) => ({ staffel: Number(platz.split('/')[0]), ids: ms.map((m) => m.id), namen: ms.map((m) => m.name) }))
}
