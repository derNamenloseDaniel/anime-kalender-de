/**
 * **Ein gemeldeter Wochenstart ohne Folgenzahl bekommt die, die aniSearch oder eine Cours-Aussage führt** (28.12.2026, Bride of the Barrier Master:
 * Anime2You nennt „Jeden Mittwoch“, der Kalender endete nach Folge 1). Dieselbe Leiter wie bei den Handeinträgen (`ausCoursOderAnisearch`), aber ohne
 * deren letzte Stufe: Kennt keine Quelle eine Zahl, bleibt es bei dem einen belegten Termin.
 *
 * Nur für Werke aus dem Jahr des Termins (± 1, wie bei AniLists Zahl): „Neue Folgen wöchentlich“ bei einer langen Serie beginnt nicht bei Folge 1.
 * Der Starttag wird zum Sendetag, damit alles nach dem Start als fortgerechnet gilt („≈“).
 */
import { log } from '../lib/util.ts'
import { weekdayIndex } from '../../shared/time.ts'
import type { Release, Title } from '../../shared/types.ts'
import { ausCoursOderAnisearch } from './05-releases.ts'

export function ergaenzeWochenstarts(releases: Release[], titles: ReadonlyMap<number, Title>, anisearchEpisodes: Parameters<typeof ausCoursOderAnisearch>[2]): string[] {
  const ergaenzt: string[] = []
  for (const r of releases) {
    const jahr = titles.get(r.titleId)?.jpYear
    if (!r.automatisch || r.releaseType !== 'weekly' || r.schedule.episodeCount || !jahr || Math.abs(jahr - r.year) > 1) continue
    ausCoursOderAnisearch(r.schedule, r.titleId, anisearchEpisodes)
    if (!r.schedule.episodeCount) continue
    r.schedule.wochentage ??= [weekdayIndex(r.schedule.firstEpisodeDate) + 1]
    ergaenzt.push(r.slug)
  }
  if (ergaenzt.length) log(`${ergaenzt.length} Wochenstart(s) mit der Folgenzahl aus aniSearch oder Cours: ${ergaenzt.join(', ')}`)
  return ergaenzt
}
