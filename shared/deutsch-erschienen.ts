/**
 * **Ist die deutsche Fassung schon erschienen?** Die eine Antwort für Überschrift und Status-Pille der Datenbank (DD-33, 22.12.2026: 198 Titel
 * standen unter „Schon erschienen“ und trugen „TBA“ oder „Termin unbekannt“, weil jede Anzeige selbst rechnete).
 */
import type { Release, Title } from './types.ts'

const startVon = (r: Release): string => r.schedule?.firstEpisodeDate ?? ''

/** Ein Termin, der gilt und dessen Start erreicht ist (widerlegte und solche ohne Datum fallen weg). */
const begonnen = (r: Release, today: string): boolean => !r.widerlegt && startVon(r) !== '' && startVon(r) <= today

/** Ein Stream, der deutsche Folgen nennt (Bereiche aus dem Crunchyroll-Katalog, Netflix-Tonspuren oder Handbeleg); `dub: true` allein kann eine Ankündigung sein. */
const hatDeutscheFolgen = (s: NonNullable<Title['streams']>[number]): boolean => s.dub === true && (s.dubRanges ?? []).some((b) => b.dub && b.to >= b.from)

/**
 * Ist die Staffel irgendwo schon erschienen (Daniel, 26.10.2026)? Ein Nicht-TV-Termin mit Start bis heute zählt (auch eine Disc,
 * auch ein Kauf), ebenso ein Stream mit belegten deutschen Folgen; Fernsehen nicht (Wiederholung). Widerlegte Termine fallen weg.
 */
export function schonErschienen(t: Pick<Title, 'streams'>, alle: Release[], today: string): boolean {
  return (t.streams ?? []).some(hatDeutscheFolgen) || alle.some((r) => r.platform !== 'tv' && begonnen(r, today))
}
