/**
 * Zeilen `ALARM Worker-Wächter <name>: <befund> (seit <Zeit>)` für den Überblick von Dirigent und Nacht-Orchester (Daniel, 12.12.2026:
 * „du und nacht-orchester seid die technisch verantwortlichen, also müsst ihr selbst überblick behalten und sowas handlen, nicht ich“).
 * Quelle: `GET /waechter-alarme` des Workers (worker/src/waechter-alarm.ts), die offenen Alarme von Frische-, Konto-, Schnellmessungs- und Seiten-Wächter.
 * Ist der Endpunkt nicht lesbar, steht eine eigene ALARM-Zeile da: ein stiller Ausfall der Meldekette wäre schlimmer als ein Alarm.
 * Nur Node-Bordmittel (laeufe-aufraeumen.mjs läuft in Workflows ohne `npm ci`).
 */
export const WAECHTER_FRIST_MS = 15_000

const einzeilig = (text) => String(text ?? '').replace(/\s+/g, ' ').trim()

/** `abruf`: `fetch` oder eine Attrappe; `url`: Adresse des Endpunkts. Gibt nie eine Ausnahme weiter. */
export async function waechterAlarmZeilen(abruf, url) {
  const nichtLesbar = (grund) => [`ALARM Worker-Wächter nicht lesbar: ${url} (${einzeilig(grund)}); die Alarme der Wächter sind unbekannt`]
  try {
    const antwort = await abruf(url, { signal: AbortSignal.timeout(WAECHTER_FRIST_MS) })
    if (!antwort.ok) return nichtLesbar(`HTTP ${antwort.status}`)
    const koerper = await antwort.json()
    if (!Array.isArray(koerper?.alarme)) return nichtLesbar('Antwort ohne Liste „alarme“')
    return koerper.alarme.map((a) => `ALARM Worker-Wächter ${einzeilig(a.name)}: ${einzeilig(a.befund)} (seit ${einzeilig(a.seit)})`)
  } catch (e) {
    return nichtLesbar(e?.message ?? e)
  }
}
