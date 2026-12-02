/**
 * **Staffel-Reiter für Titel ohne Folgenliste** (Auftrag Dirigent, 02.12.2026, The Mighty Nein): Reiter kommen aus dem Feld `s` der Detaildatei
 * `folgen/<id>.json`; Cartoons haben keine aniSearch-Folgenliste und damit keine Datei. Die Grenzen folgen hier aus belegten Terminen: Staffel 1
 * ist `staffeln[0]` (TMDB/JustWatch), jede weitere beginnt bei der `firstEpisodeNumber` eines belegten Release und endet bei `episodeCount`.
 */
import type { Release, Title } from '../../shared/types.ts'
import type { StaffelZeile } from '../../shared/staffel-folge.ts'

/**
 * `[[1, 1, n], [2, n+1, …], …]` oder nichts. Die Kette bricht ab, wo ein Termin nicht lückenlos anschließt (die Staffel dazwischen wäre erfunden)
 * und nach einem Termin ohne `episodeCount` (offene Staffel, Ende unbelegt). Widerlegte Termine zählen nicht. Mehrere Termine mit derselben
 * Startfolge, unabhängig von ihrer Reihenfolge: eine belegte Folgenzahl schlägt „ohne“; nennen zwei verschiedene Zahlen, bleibt die Staffel offen.
 */
export function staffelnAusReleases(t: Pick<Title, 'staffeln'>, releases: Pick<Release, 'schedule' | 'widerlegt'>[]): StaffelZeile[] | undefined {
  const erste = t.staffeln?.[0]
  if (!erste || erste.nr !== 1 || erste.folgen < 1) return undefined
  const starts = new Map<number, number | undefined>()
  const strittig = new Set<number>()
  for (const r of releases) {
    const ab = r.schedule?.firstEpisodeNumber
    if (ab === undefined || ab <= erste.folgen || r.widerlegt) continue
    const anzahl = r.schedule?.episodeCount
    const bisher = starts.get(ab)
    if (bisher !== undefined && anzahl !== undefined && anzahl !== bisher) strittig.add(ab)
    starts.set(ab, bisher ?? anzahl)
  }
  const zeilen: StaffelZeile[] = [[1, 1, erste.folgen]]
  let naechste = erste.folgen + 1
  while (starts.has(naechste)) {
    const anzahl = strittig.has(naechste) ? undefined : starts.get(naechste)
    const nr = zeilen.length + 1
    if (!anzahl) {
      zeilen.push([nr, naechste])
      break
    }
    zeilen.push([nr, naechste, naechste + anzahl - 1])
    naechste += anzahl
  }
  return zeilen.length > 1 ? zeilen : undefined
}
