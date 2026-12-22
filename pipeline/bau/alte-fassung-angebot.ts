import type { Release, Title } from '../../shared/types.ts'
import { log } from '../lib/util.ts'

const KEIN_STREAM: ReadonlySet<string> = new Set(['tv', 'disc', 'kino', 'unbekannt'])

/**
 * **Ein automatischer Termin ohne Folgenzahl für eine Fassung, die es schon gab, ist „im Angebot seit“** (Issue 7759, DD-27): „Zweite Staffel von
 * »The Dangers in My Heart« bald auf Netflix“ (20.08.2026) nennt den Zugang bei Netflix; die deutsche Fassung erschien laut aniSearch am 21.02.2025.
 * Dieselbe Aussage mit Folgenzahl war schon `available-from` (`zeitplanAusVorschlag`), ohne sie stand das Datum als Erscheinungstag da.
 * Nur abgeschlossene Serien (belegte Folgenzahl ab 2): bei einer offenen Reihe kann die Meldung neue Folgen meinen.
 */
export function istZugangAlterFassung(r: Release, title: Pick<Title, 'episodes' | 'deErstausgabe'> | undefined): boolean {
  if (!r.automatisch || r.releaseType !== 'batch' || r.dateMeaning || r.sprache || KEIN_STREAM.has(r.platform)) return false
  if (r.schedule.episodeCount || (title?.episodes ?? 0) < 2 || !title?.deErstausgabe?.synchro) return false
  const erst = title.deErstausgabe
  const ende = erst.bis ?? erst.von
  return !!ende && ende < r.schedule.firstEpisodeDate
}

/** Setzt `available-from` an diese Releases; liefert ihre Kennungen. */
export function markiereZugangAlterFassung(releases: Release[], titles: ReadonlyMap<number, Title>): string[] {
  const treffer = releases.filter((r) => istZugangAlterFassung(r, titles.get(r.titleId)))
  for (const r of treffer) r.dateMeaning = 'available-from'
  if (treffer.length) log(`${treffer.length} automatische Termine nennen den Zugang einer älteren deutschen Fassung („im Angebot seit“): ${treffer.map((r) => r.slug).join(', ')}`)
  return treffer.map((r) => r.slug)
}
