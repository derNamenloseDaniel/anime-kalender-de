/**
 * **Als Beleg einer Disc-Meldung steht der Artikel, der das gezeigte Datum nennt** (23.12.2026).
 *
 * Eine Verschiebung hängt den neuen Artikel hinten an `sources`; gelesen wurde die erste Adresse, also meist die Ankündigung
 * mit dem alten Tag (29 von 80 lebenden Disc-Meldungen). Nennen mehrere aktuelle Quellen den Tag, gilt die jüngste
 * (Veröffentlichung, ohne sie der Tag der Erstsichtung; bei Gleichstand die spätere in `sources`). Nennt keine den Tag,
 * bleibt die bisherige Wahl. Andere Arten als Disc sind nicht betroffen.
 */
import type { Quelle, Release } from '../../shared/types.ts'
import { istApiAdresse } from '../../shared/quelle.ts'

export function belegZumTermin(r: Release): string | undefined {
  const tag = r.schedule?.firstEpisodeDate
  if (r.releaseType !== 'disc' || !tag) return undefined
  const nennt = (q: Quelle): boolean => (q.stand ?? 'aktuell') === 'aktuell' && (q.sagt === tag || q.ausgabeAm === tag) && !istApiAdresse(q.url)
  const alter = (q: Quelle): string => q.veroeffentlichtAm ?? q.gesehenAm
  const platz = (q: Quelle): number => r.sources.indexOf(q.url)
  return (r.quellen ?? []).filter(nennt).sort((a, b) => alter(b).localeCompare(alter(a)) || platz(b) - platz(a))[0]?.url
}

/** Der Beleg zum Termin je Disc-Release, Schlüssel `slug|Tag`: die Entdoppelung je Anbieter behält ihn (8049). */
export function belegeNachTermin(releases: Release[]): Map<string, string> {
  const raus = new Map<string, string>()
  for (const r of releases) {
    const url = belegZumTermin(r)
    if (url) raus.set(`${r.slug}|${r.schedule!.firstEpisodeDate}`, url)
  }
  return raus
}

/** Die Belege mit diesem Dokument an erster Stelle; keines fällt weg. */
export function vorneweg<T extends { url: string }>(belege: T[], url: string | undefined): T[] {
  return [...belege.filter((b) => b.url === url), ...belege.filter((b) => b.url !== url)]
}
