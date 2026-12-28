import type { Release, StreamLink, Title } from './types.ts'

/**
 * **Die Seite führt nur deutsche Fassungen** (Daniel, 26.11.2026: „OmU is only allowed in our data, not visible to users“).
 * Ein Release mit `sprache: 'omu'` bleibt im Datensatz (Bau, Wächter), erreicht aber keine Oberfläche: Termine (`expandEvents`),
 * Ansichten (`web/src/lib/data.ts`), Wege-Pillen (`wegeOhneNurUntertitel`) und Texte gehen alle über diese Stelle.
 */

/** Das Release (oder der Termin), dessen Quelle nur den Originalton mit Untertiteln nennt. */
export const istNurUntertitel = (r: { sprache?: string }): boolean => r.sprache === 'omu'

/** Alles, was ein Besucher sehen darf: ohne die Releases mit Untertiteln allein. */
export const fuerBesucher = <T extends { sprache?: string }>(liste: readonly T[]): T[] => liste.filter((r) => !istNurUntertitel(r))

/**
 * Ein Weg beim Anbieter eines angekündigten Simulcasts, an dem noch keine deutsche Fassung belegt ist:
 * dort läuft vorerst nur Originalton mit Untertiteln (PSYREN, Daniel 10.10.2026) — die Pille sagt es.
 */
export function streamNurOmu(t: { ankuendigung?: Title['ankuendigung'] }, s: StreamLink, releases: Release[] = []): boolean {
  if (s.dub === true || s.dubRanges?.some((r) => r.dub)) return false // dub-lesart: irgendwie – jeder Weg mit Ja zählt (Menge/Weiche), auch ein abgeleiteter
  if (t.ankuendigung?.platform === s.platform) return true
  // Auch ein Termin, dessen Quelle nur den Originalton nennt (`Release.sprache`), macht den Weg dort zu „nur Untertitel“.
  const termine = releases.filter((r) => r.platform === s.platform)
  return termine.length > 0 && termine.every((r) => r.sprache === 'omu')
}
