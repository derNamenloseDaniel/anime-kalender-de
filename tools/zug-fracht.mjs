// Wache „Fracht ohne Fahrt“ (Prüfer A7, PR 5628): liegt ein Commit auf `zug` länger als FRACHT_GRENZE_MS, ohne dass eine Fahrt ihn auf main gebracht hat,
// steht der Zug still, ohne dass ein Halt gesetzt ist (Takt aus, Fahrt bleibt trocken, Kette hängt). Gemessen wird „Fahrt gemergt“: Fracht zählt, bis sie auf main ist.

/** Züge starten zu jeder geraden UTC-Stunde, die Kette braucht rund 30 min: Fracht kurz nach einer Abfahrt ist spätestens 2 h 30 min später auf main. */
export const FRACHT_GRENZE_MS = (2 * 60 + 30) * 60_000
export const FRACHT_LESEFEHLER = 'ALARM? Sammelzug-Fracht nicht lesbar: '

const fehlerText = (e) => String(e?.stderr || e?.message || e).trim().split('\n')[0]
const uhrzeit = (ms) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ')

/**
 * Zeile aus der Antwort von `compare/main...zug?per_page=1` (`ahead_by`, ältester Commit zuerst) oder `null` für „kein Zweig zug“.
 * Die Zeit des ältesten Commits ist die Ankunft der Fracht: Squash-Merges und Reverts auf `zug` tragen ihre Entstehungszeit als Committer-Datum.
 */
export function frachtZeile(vergleich, jetztMs) {
  if (vergleich === null) return 'Sammelzug-Fracht: kein Zweig zug'
  const zahl = vergleich?.ahead_by
  if (!Number.isInteger(zahl) || zahl < 0) return `${FRACHT_LESEFEHLER}ahead_by fehlt`
  if (zahl === 0) return 'Sammelzug-Fracht: leer'
  const seit = Date.parse(vergleich.commits?.[0]?.commit?.committer?.date)
  if (!Number.isFinite(seit)) return `${FRACHT_LESEFEHLER}Zeit des ältesten Commits fehlt`
  const text = `${zahl} Commits, ältester seit ${uhrzeit(seit)} UTC (${((jetztMs - seit) / 3_600_000).toFixed(1)} h)`
  if (jetztMs - seit > FRACHT_GRENZE_MS) return `ALARM Sammelzug-Fracht ohne Fahrt: ${text}; Takt, Fahrt-Läufe (zug-fahrt.yml) und Schalter prüfen`
  return `Sammelzug-Fracht: ${text}, unter 2 h 30 min`
}

/** Wache: liest den Vergleich über die API (`gh(...args)` wie in laeufe-aufraeumen); 404 heißt kein Zweig, jeder andere Fehler `ALARM?`. */
export function zugFrachtZeilen(gh, repo, jetztMs) {
  let roh
  try {
    roh = gh('api', `repos/${repo}/compare/main...zug?per_page=1`)
  } catch (e) {
    if (/HTTP 404/.test(`${e?.message}\n${e?.stderr ?? ''}`)) return [frachtZeile(null, jetztMs)]
    return [`${FRACHT_LESEFEHLER}${fehlerText(e)}`]
  }
  try {
    return [frachtZeile(JSON.parse(roh), jetztMs)]
  } catch (e) {
    return [`${FRACHT_LESEFEHLER}${fehlerText(e)}`]
  }
}
