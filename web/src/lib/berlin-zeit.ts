/**
 * **Tag und Uhrzeit eines Zeitpunkts in Berliner Zeit** für die Vermerk-Zeilen im Panel („heute, 16:29 Uhr“,
 * „voraussichtlich … ab 04:00“). Beide Stellen in `vermerk.tsx` rechneten dasselbe doppelt aus.
 */
export function berlinTagUndZeit(d: Date): { tag: string; zeit: string } {
  const tag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d)
  const zeit = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(d)
  return { tag, zeit }
}
