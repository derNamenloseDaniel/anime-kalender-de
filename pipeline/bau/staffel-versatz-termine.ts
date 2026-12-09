import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import { staffelVersatz } from '../../shared/staffel-versatz.ts'

/**
 * Schreibt `staffelVersatz` an jeden Streamtermin, dessen Anbieter über die Staffel hinaus durchzählt (Wistoria Staffel 2: Crunchyroll
 * E13–E24, der Titel hat 12 Folgen). „gesehen bis … / 12“ und „N neu“ rechnen damit in die Staffel um; Fernsehen zählt in „gesehen bis“ nicht.
 */
export function schreibeStaffelVersatz(events: ReleaseEvent[], releaseBySlug: Map<string, Release>, titles: Map<number, Title>): number {
  let n = 0
  for (const ev of events) {
    if (ev.platform === 'tv' || !ev.episode) continue
    const versatz = staffelVersatz(releaseBySlug.get(ev.releaseSlug)?.schedule, titles.get(ev.titleId)?.episodes)
    if (!versatz) continue
    ev.staffelVersatz = versatz
    n++
  }
  return n
}
