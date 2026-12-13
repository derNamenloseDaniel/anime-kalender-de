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

/** Summe aller bisher gemessenen Schritte eines PR (ms); vor dem Bau-Schritt ist das die Dauer ohne das Warten auf den Bestandsbau (für `PR_LIMIT_MS`). */
export const summe = (zeiten) => [...zeiten.values()].reduce((a, ms) => a + ms, 0)

/**
 * Dauer ohne den einmaligen Kaltstart der Ankerprüfung (Schritt `kaltstart`, N-357): die Grenze je PR misst nur, was der PR selbst kostet. Der Kaltstart
 * fiel in den Läufen 03:05 und 03:45 UTC (13.12.2026) auf den ersten PR (185 bis 253 s Ankerprüfung) und ließ ihn an der Grenze scheitern.
 */
export const summeOhneKaltstart = (zeiten) => summe(zeiten) - (zeiten.get('kaltstart') ?? 0)

const sek = (ms) => `${(ms / 1000).toFixed(1)} s`

/** Protokollzeile eines PR: `ZEIT #n: lesen 1.0 s, nachrechnen 8.0 s, …, gesamt 20.0 s, seit Laufbeginn 95.0 s`. */
export function zeitZeile(nummer, zeiten, seitStartMs) {
  const teile = [...zeiten].map(([s, ms]) => `${s} ${sek(ms)}`)
  return `ZEIT #${nummer}: ${teile.length > 0 ? `${teile.join(', ')}, ` : ''}gesamt ${sek(summe(zeiten))}, seit Laufbeginn ${sek(seitStartMs)}`
}
