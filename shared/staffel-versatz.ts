import type { Schedule } from './types.ts'

/**
 * Wie weit die Zählung eines Anbieters über der Staffelzählung des Titels liegt (Daniel, 09.12.2026): Crunchyroll führt
 * „Wistoria: Wand and Sword“ Staffel 2 als E13–E24, der Titel hat 12 Folgen — Versatz 12. Pille („Fg. 1–12“) und
 * „gesehen bis … / 12“ rechnen damit in die Staffel um; der Kalender behält die Nummer des Anbieters.
 *
 * 0, wenn die Zählung in den Titel passt (Daemons auf Netflix Folge 12–24 bei 24 Folgen, Horizonte Staffel 4 ab Folge 137
 * im Gesamttitel), wenn der Plan mehr Folgen hat als der Titel oder die Folgenzahl des Titels fehlt: dann ist nichts belegt.
 */
export function staffelVersatz(schedule: Pick<Schedule, 'firstEpisodeNumber' | 'episodeCount'> | undefined, titelFolgen: number | undefined): number {
  const erste = schedule?.firstEpisodeNumber ?? 1
  const anzahl = schedule?.episodeCount
  /* Ohne Folgenzahl von Plan oder Titel ist nichts belegt (die Wächter braucht auch der Typ); Start bei Folge 1 ergibt von selbst 0. */
  if (!anzahl || !titelFolgen || anzahl > titelFolgen) return 0
  return erste - 1 + anzahl > titelFolgen ? erste - 1 : 0
}
