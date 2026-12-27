import type { Title } from '../../shared/types.ts'

const JAHRESZEIT: Record<string, number> = { WINTER: 0, SPRING: 1, SUMMER: 2, FALL: 3 }

/** Die TV-Staffeln (mit Folgenzahl) der Reihe von `title`, nach Ausstrahlung sortiert. */
export function staffelReihe(title: Title, titles: Map<number, Title>): Title[] {
  return [...titles.values()]
    .filter((t) => t.franchiseId === title.franchiseId && t.format === 'TV' && t.episodes)
    .sort((a, b) => (a.jpYear ?? 0) - (b.jpYear ?? 0) || (JAHRESZEIT[a.jpSeason ?? ''] ?? 0) - (JAHRESZEIT[b.jpSeason ?? ''] ?? 0))
}
