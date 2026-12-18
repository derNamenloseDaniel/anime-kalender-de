import type { Release, Title } from '../../shared/types.ts'

/**
 * **Die Folgenzahl einer Reihen-Meldung ist oft die Summe mehrerer Titel** (N-524, 18.12.2026): „Die Biene Maja“ bei RTL+ nannte „Episoden: 104
 * (komplett)“, die Meldung nennt keine Staffel, `namensgleichLoesen` wählte den ältesten Titel (2571, 52 Folgen) und der Termin trug 104. Die 104 sind
 * Staffel 1 und 2 (2571 + 8373 je 52); Gantz (Aniverse, Prime): 26 am Titel 384 mit 13 Folgen, 384 + 395 je 13. `folgenzahlUeberWerk` fängt das nicht,
 * denn 104 ist genau das Doppelte, nicht mehr als das Doppelte.
 */

/** Hängt die Zahl `folgen` an den Titel `basis`, obwohl sie die Summe von `basis` und weiteren Titeln derselben Reihe ist? Nur dann gilt sie nicht für den einen Titel. */
export function folgenIstReihenSumme(folgen: number, basis: Pick<Title, 'id' | 'episodes' | 'franchiseId'>, titel: Pick<Title, 'id' | 'episodes' | 'franchiseId'>[]): boolean {
  if (!basis.episodes) return false
  const reihe = basis.franchiseId ?? basis.id
  const andere = titel.filter((t) => t.id !== basis.id && (t.franchiseId ?? t.id) === reihe && (t.episodes ?? 0) > 0)
  const ziel = folgen - basis.episodes
  const erreichbar = new Set<number>()
  for (const t of andere) {
    const n = t.episodes as number
    for (const s of [...erreichbar]) if (s + n <= ziel) erreichbar.add(s + n)
    if (n <= ziel) erreichbar.add(n)
  }
  return erreichbar.has(ziel)
}

/** Der Hinweis, der am Termin steht, wenn die Zahl der Meldung nicht übernommen wurde (Unsicheres kennzeichnen, nichts erfinden). */
export const reihenSummeHinweis = (folgen: number): string => `Die Meldung nennt ${folgen} Folgen für die ganze Reihe; für diesen Titel nicht übernommen.`

/** Der Termin ohne die Folgenzahl, die der Meldung für die ganze Reihe gehört; der übrige Zeitplan bleibt. */
export function ohneReihenSumme(r: Release, folgen: number): Release {
  const { episodeCount: _zahl, ...plan } = r.schedule
  return { ...r, schedule: plan, herkunft: `${r.herkunft} ${reihenSummeHinweis(folgen)}` }
}
