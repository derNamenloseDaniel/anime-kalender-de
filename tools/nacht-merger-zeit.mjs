/**
 * Zeitprotokoll des Nacht-Mergers (N-149, 12.12.2026; Anlass Lauf 48868666275 vom 11.12.2026: 0 Merges, 15 Kandidaten, „Zeitbudget 15 min erschöpft“,
 * im Log nur Zeitstempel der Abweisungen, nicht der Schritt, der die Zeit frisst). Je PR werden die Schritte gemessen (Lesen, nachrechnen, Mergestatus,
 * Mutationsanker, Bestandsbau, Merge) und als eine Zeile `ZEIT #<PR>: …` ins Protokoll geschrieben, egal ob der PR gemergt, abgewiesen oder wegen eines
 * Abruffehlers übersprungen wird. Nur Bordmittel; die Uhr kommt aus `welt.jetzt()` (im Test eine feste Uhr).
 */

/** Zeitgrenze je PR für die Tore vor dem Merge (ohne Bau-Wartezeit, die gilt für den ganzen Lauf): danach wird nur dieser PR übersprungen. */
export const PR_LIMIT_MS = 3 * 60_000

/** Neuer Zeitstand eines PR: Schrittname -> Millisekunden. */
export const neueZeiten = () => new Map()

/** Führt `f` aus und bucht die Dauer unter `schritt` (auch wenn `f` wirft; der Fehler geht unverändert weiter). */
export function messe(welt, zeiten, schritt, f) {
  const t0 = welt.jetzt()
  try {
    return f()
  } finally {
    zeiten.set(schritt, (zeiten.get(schritt) ?? 0) + (welt.jetzt() - t0))
  }
}

/** Summe der Tor-Schritte ohne Warten auf den Bestandsbau (für `PR_LIMIT_MS`). */
export const ohneBauWarten = (zeiten) => [...zeiten].filter(([s]) => s !== 'bau').reduce((a, [, ms]) => a + ms, 0)

const sek = (ms) => `${(ms / 1000).toFixed(1)} s`

/** Protokollzeile eines PR: `ZEIT #n: lesen 1.0 s, nachrechnen 8.0 s, …, gesamt 20.0 s, seit Laufbeginn 95.0 s`. */
export function zeitZeile(nummer, zeiten, seitStartMs) {
  const teile = [...zeiten].map(([s, ms]) => `${s} ${sek(ms)}`)
  const gesamt = [...zeiten].reduce((a, [, ms]) => a + ms, 0)
  return `ZEIT #${nummer}: ${teile.length > 0 ? `${teile.join(', ')}, ` : ''}gesamt ${sek(gesamt)}, seit Laufbeginn ${sek(seitStartMs)}`
}
