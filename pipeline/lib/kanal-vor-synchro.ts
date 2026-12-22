/**
 * **Ein Prime-Kanal-Termin vor dem deutschen Start seines Anbieters meint die Fassung mit Untertiteln** (22.12.2026, DD-39).
 * Der Kanal führt den Bestand des Anbieters (`shared/kanal-anbieter.ts`). Die automatische Übernahme nimmt aber den Tag aus der
 * Simulcast-Meldung: „A Wild Last Boss Appeared!“ Staffel 2 stand bei Prime Video (Crunchyroll) ab 26.09.2026 als deutscher Termin,
 * die Synchro begann bei Crunchyroll am 24.10.2026.
 */
import { anbieterDesKanals } from '../../shared/kanal-anbieter.ts'
import type { Release } from '../../shared/types.ts'

/**
 * Der belegte Tag der ersten deutschen Folge aus einem Anbieter-Termin, sonst `undefined`. Kein Beleg sind: ein Katalogtag
 * („im Angebot seit“ sagt nicht, wann die Synchro begann), ein geschätzter Start ohne Sichtung der Folge 1 und ein späterer Teil.
 */
function deutscherStart(r: Release): string | undefined {
  const s = r.schedule
  if (r.releaseType === 'disc' || r.sprache || r.widerlegt || r.dateMeaning === 'available-from' || (s?.firstEpisodeNumber ?? 1) > 1) return undefined
  return s?.estimated ? s.observed?.[1] : s?.firstEpisodeDate
}

/** Beginnt dieser Kanal-Termin vor dem ersten belegten deutschen Termin seines Anbieters? Ohne eindeutigen Anbieter-Start: nein. */
export function istKanalVorSynchro(r: Release, releases: readonly Release[]): boolean {
  const anbieter = r.platform === 'primevideo' && r.releaseType !== 'disc' ? anbieterDesKanals(r.kanal) : undefined
  const ab = r.schedule?.firstEpisodeDate
  if (!anbieter || !ab) return false
  const beimAnbieter = releases.filter((q) => q.titleId === r.titleId && q.platform === anbieter && q.releaseType !== 'disc' && q.sprache !== 'omu')
  return beimAnbieter.length > 0 && beimAnbieter.every((q) => (deutscherStart(q) ?? '') > ab)
}
