import type { PlatformId, Release, ReleaseType, Title } from '@shared/types.ts'
import { istStreaming } from '@shared/zweitanbieter.ts'
import type { FilterState } from './filters.ts'
import { trifftAusschluss } from './wege-filter.ts'

/**
 * Die Plattform auf der Kachel: wo man den Titel sehen kann, unter den Wegen, die kein Ausschluss trifft (Regel R5, umsetzungsplan.md).
 * Reihenfolge: das erste Release, wenn es ein Streaming-Termin ist; sonst ein Stream mit deutscher Fassung (Disc, TV und Kino sind nur
 * ein Termin, 22.12.2026: 157 Kacheln nannten die Disc trotz Stream); sonst das erste Release; sonst der erste Stream.
 */
export function kartenPlattform(t: Title, releases: Release[], x: FilterState['excluded']): PlatformId | undefined {
  const frei = (plattform: PlatformId, art?: ReleaseType) => !trifftAusschluss({ plattform, art, quelle: 'release' }, x)
  const erstes = releases.find((r) => frei(r.platform, r.releaseType))
  if (erstes && istStreaming(erstes)) return erstes.platform
  const streams = t.streams.filter((s) => frei(s.platform))
  return (streams.find((s) => s.dub === true) ?? erstes ?? streams[0])?.platform
}
