/**
 * **Tag und Uhrzeit eines Zeitpunkts in Berliner Zeit** für die Vermerk-Zeilen im Panel („heute, 16:29 Uhr“,
 * „voraussichtlich … ab 04:00“). Beide Stellen in `vermerk.tsx` rechneten dasselbe doppelt aus.
 *
 * **Die Formatierer entstehen einmal, beim ersten Aufruf** (N-654, 19.12.2026): `new Intl.DateTimeFormat` kostet am Handy
 * (4× gedrosselt) einige Millisekunden, und beim Öffnen eines Panels mit mehreren Vermerken entstanden je Zeile zwei neue.
 * Lazy statt auf Modulebene, damit der Start nichts davon bezahlt.
 */
let tagFormat: Intl.DateTimeFormat | undefined
let zeitFormat: Intl.DateTimeFormat | undefined

export function berlinTagUndZeit(d: Date): { tag: string; zeit: string } {
  tagFormat ??= new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' })
  zeitFormat ??= new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' })
  return { tag: tagFormat.format(d), zeit: zeitFormat.format(d) }
}
