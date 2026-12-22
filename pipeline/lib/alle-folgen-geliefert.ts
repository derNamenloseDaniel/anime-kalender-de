import { expandEvents, istErschienen } from '../../shared/logic.ts'
import { staffelVersatz } from '../../shared/staffel-versatz.ts'
import { berlinToUtc } from '../../shared/time.ts'
import type { Release } from '../../shared/types.ts'

/**
 * Sind alle `folgen` Folgen auf Deutsch geliefert? Nur wenn jede Nummer 1 bis `folgen` in einem erschienenen Termin steht (Wochenplan oder Stapel);
 * eine Lücke, eine unbekannte Folgenzahl, Discs, Kino, Releases mit `sprache` (`omu`, `offen`, `erwartet`) und ungezählte TV-Sichtungen belegen nichts.
 * Zählt der Anbieter durch (E13–E24 bei 12 Folgen), wird in die Staffel umgerechnet. Fortgeschriebene Wochentermine zählen nach ihrem Tag als geliefert.
 * `hoechsteFolgeJeAnbieter` taugt hier nicht: Es kennt nur die höchste Nummer (keine Lücken, keine Stapel).
 */
export function alleFolgenGeliefert(folgen: number | undefined, releases: Release[], heute: string): boolean {
  if (!folgen) return false
  const jetzt = berlinToUtc(heute, '23:59')
  const da = new Set<number>()
  for (const r of releases) {
    if (r.releaseType === 'disc' || r.platform === 'disc' || r.platform === 'kino' || r.sprache) continue
    const { firstEpisodeNumber = 1, episodeCount = 0 } = r.schedule
    const versatz = staffelVersatz(r.schedule, folgen)
    for (const e of expandEvents(r)) {
      if (e.sichtung || !istErschienen(e, jetzt)) continue
      const [von, anzahl] = r.releaseType === 'batch' ? [firstEpisodeNumber, episodeCount] : [e.episode ?? 0, 1]
      for (let nr = von; nr < von + anzahl; nr++) da.add(nr - versatz)
    }
  }
  for (let nr = 1; nr <= folgen; nr++) if (!da.has(nr)) return false
  return true
}
