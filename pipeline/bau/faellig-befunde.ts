/**
 * JustWatch-Befund je Termin für die zweite Quelle (23.12.2026): auf die Staffel des Titels eingeengt. JustWatch führt Folgestaffeln unter dem
 * Eintrag der Serie (The Irregular, Visitor Arc: Staffel 2 unter dem Eintrag der Staffel 1), und ein Serien-Eintrag führt oft mehrere Staffeln.
 */
import type { Release, Title } from '../../shared/types.ts'
import type { JwBefundKurz } from '../lib/faellig-bestaetigung.ts'
import { FOLGEN_ABWEICHUNG } from '../lib/jw-staffel-des-titels.ts'
import { staffelDesTitels } from './widerlegung-staffel.ts'

type Befunde = Record<string, JwBefundKurz>

const passtFolgen = (folgen: number | undefined, episodes: number | undefined): boolean => Boolean(folgen && episodes) && Math.abs(folgen! - episodes!) <= FOLGEN_ABWEICHUNG

/** Die Staffel `nr` des Befunds als eigener Befund; nur, wenn ihre Folgenzahl zum Titel passt. */
function nurStaffel(b: Befunde[string], nr: number, episodes: number | undefined): JwBefundKurz | undefined {
  const s = b.staffeln?.find((x) => x.nr === nr && passtFolgen(x.folgen, episodes))
  return s?.angebote?.length ? { ...b, angebote: s.angebote, staffeln: [s] } : undefined
}

/** Für die Titel der Releases: der eigene Befund auf die Staffel eingeengt, ohne Treffer die Staffel der Serie (genau eine Serie). */
export function befundeJeStaffel(releases: readonly Release[], jw: Befunde, titles: ReadonlyMap<number, Title>): Record<string, JwBefundKurz> {
  const neu: Record<string, JwBefundKurz> = {}
  for (const id of new Set(releases.map((r) => r.titleId))) {
    const t = titles.get(id)
    const eigen = jw[String(id)]
    const nr = t && staffelDesTitels(t, titles.values())
    if (eigen && !eigen.ohneTreffer) {
      neu[String(id)] = (nr && (eigen.staffeln?.length ?? 0) > 1 ? nurStaffel(eigen, nr, t!.episodes) : undefined) ?? eigen
      continue
    }
    if (!nr) {
      if (eigen) neu[String(id)] = eigen
      continue
    }
    const serie = [...titles.values()]
      .filter((x) => x.id !== id && x.franchiseId === t!.franchiseId)
      .flatMap((x) => nurStaffel(jw[String(x.id)] ?? {}, nr, t!.episodes) ?? [])
    if (new Set(serie.map((s) => s.jwPfad)).size === 1) neu[String(id)] = serie[0]!
    else if (eigen) neu[String(id)] = eigen
  }
  return neu
}
