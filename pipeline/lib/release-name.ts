/**
 * Wie ein kuratierter Termin heißt (`releases.json`, Feld `name`) — und welcher Film trotz belegtem `titleDe` fremd heißt.
 */
import type { Release, Title } from '../../shared/types.ts'
import { eindeutschenStaffel } from '../../shared/titles.ts'

type Namen = Pick<Title, 'titleDe' | 'titleEn' | 'titleRomaji'>

/**
 * Der Name aus der Handdatei gewinnt. Ein Film heißt danach wie sein Titel, also deutsch, wo belegt; Serien-Termine bleiben beim
 * englischen Namen, weil ihr `titleDe` oft die Staffel oder den Bogen nicht nennt.
 */
export function terminName(e: { titleDe?: string; releaseType: Release['releaseType']; slug: string }, titel: Namen | undefined): string {
  const filmName = e.releaseType === 'movie' ? titel?.titleDe : undefined
  return e.titleDe ?? filmName ?? titel?.titleEn ?? titel?.titleRomaji ?? e.slug
}

/** Film-Termine, die wie `titleEn` oder `titleRomaji` heißen, obwohl ihr Titel ein anderes `titleDe` führt. */
export function filmeMitFremdemNamen(releases: Release[], titel: (Namen & { id: number })[]): Release[] {
  const jeId = new Map(titel.map((t) => [t.id, t]))
  const form = (n: string | undefined) => (n ? eindeutschenStaffel(n) : undefined)
  return releases.filter((r) => {
    const t = r.releaseType === 'movie' ? jeId.get(r.titleId) : undefined
    if (!t?.titleDe || r.name === form(t.titleDe)) return false
    return r.name === form(t.titleEn) || r.name === form(t.titleRomaji)
  })
}
