/**
 * Zeile „Rot (Exit≠0)“ für kettenlog.txt (N-180): Der CI-Prüfer las ✖-Zeilen erwarteter Negativfälle bestandener Tests
 * als rote Prüfungen (PR 6578, 6582). Rot ist nur, was die Sammelwächter selbst als rot nennen:
 *   `--- <datei> (Exit n), letzte Zeilen:` (n ≥ 1; tools/check-logic-alle.mjs, meldeRote),
 *   `tests-alle: … ist rot.` / `check:… … ist rot (…)` und `… N von M Prüfungen|Tests rot:`.
 * ✖-Zeilen innerhalb einer Datei mit Exit 0 stehen in keiner dieser Formen und zählen darum nicht.
 */
const DATEI_ROT = /^--- (\S.*?) \(Exit ([1-9]\d*)\), letzte Zeilen:\s*$/
const SAMMEL_ROT = /^(?:tests-alle|check:[\w-]+(?::[\w-]+)*): (?:\S.* ist rot[.( ]|\d+ von \d+ (?:Prüfungen|Tests) rot:)/

/** Die roten Einträge eines bereinigten Job-Logs: `<datei> (Exit n)` bzw. die Schlusszeile des Sammelwächters, ohne Dopplungen. */
export function rotEintraege(zeilen) {
  const aus = []
  for (const z of zeilen) {
    const d = DATEI_ROT.exec(z)
    if (d) aus.push(`${d[1]} (Exit ${d[2]})`)
    else if (SAMMEL_ROT.test(z)) aus.push(z.trim().slice(0, 160))
  }
  return [...new Set(aus)]
}

/** Zeilen für den Kopf der Übersicht: je Job mit Treffern eine Zeile, sonst eine Klarstellung (der Prüfer soll nie raten). */
export function rotKopfzeilen(jobs, zeilenVon, name) {
  const zeilen = []
  for (const j of jobs) {
    if (j.status !== 'completed') continue
    const rot = rotEintraege(zeilenVon(j))
    if (rot.length) zeilen.push(`Rot (Exit≠0) im Job „${name(j.name)}“: ${rot.join('; ')}`)
  }
  const regel = 'Rot zählt nur, was so genannt ist (`--- <datei> (Exit n)`, „tests-alle: … ist rot.“, „check:… N von M Prüfungen rot“); ✖-Zeilen in Dateien mit Exit 0 sind erwartete Negativfälle bestandener Tests.'
  return zeilen.length ? [...zeilen, regel] : [`Rot (Exit≠0): keine Datei und kein Sammelwächter im Kettenlog als rot genannt. ${regel}`]
}

const EINZEL_DATEI = /^\S+: (\S+) ist rot[.( ]/
const LISTEN_POSTEN = /^ {2}- (\S+)\s*$/

/**
 * Nur die Dateinamen der roten Einträge (N-439, Zug-Halt 17.12.2026 nannte drei grüne Tests): aus `--- <datei> (Exit n)`, aus der Schlusszeile
 * „<wächter>: <datei> ist rot“ und aus der `--alle`-Liste „<wächter>: N von M … rot:“ mit Zeilen „  - <datei>“ direkt darunter (tests-alle druckt dort
 * keine Exit-Zeilen). Dieselben Formen wie rotEintraege, keine eigene Regel; leer heißt: kein Exit-Block im Log.
 */
export function roteDateien(zeilen) {
  const aus = []
  let liste = false
  for (const z of zeilen) {
    const posten = liste ? LISTEN_POSTEN.exec(z) : null
    if (posten) {
      aus.push(posten[1])
      continue
    }
    liste = false
    const d = DATEI_ROT.exec(z)
    if (d) aus.push(d[1])
    else if (SAMMEL_ROT.test(z)) {
      const einzeln = EINZEL_DATEI.exec(z)
      if (einzeln) aus.push(einzeln[1])
      else liste = true
    }
  }
  return [...new Set(aus)]
}
