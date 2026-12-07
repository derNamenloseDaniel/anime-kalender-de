// PreToolUse(ScheduleWakeup), Cloud-Stillstand-Tor (07.12.2026, Auftrag cloud-stillstand-tor-0712): Im autonomen Modus stellt die
// Hauptsitzung keinen Wecker, solange ein offener Cloud-Auftrag aus daniel-zum-abarbeiten/cloud-register.json ungeprüft ist.
// Anlass: Die Routine verpasst-vorschau-0712 hielt um 18:57Z an; `tools/cloud-auftraege.mjs uebersicht` hätte nach 30 min „ALARM haengt“
// gemeldet, aber der Pflichtschritt „je Wachphase list_runs + uebersicht“ lief seit 17:54Z nicht — aufgefallen erst 19:44Z auf Daniels Frage.
// Gesperrt wird, wenn ein Eintrag ohne `ende`, den die letzte Übersicht nicht als fertig führte, vor mehr als 20 min startete UND
//   (a) der Stempel der letzten Übersicht fehlt oder älter als 30 min ist, oder
//   (b) der Eintrag jünger als 24 h ist und seine Routine nicht in den runs dieser Übersicht stand.
// Einträge älter als 24 h brauchen nur den frischen Stempel: die Übersicht fasst sie ohne Laufdaten zu einer Sammelzeile zusammen
// (alte Orchester-Einträge `cse_…` haben oft keine abfragbare Routine; sonst sperrte das Tor bis zu 72 h).
// Frei: `stop: true`, kein Marker ~/.claude/autonomer-modus/<Sitzungs-ID>.txt (oder abgelaufen), kein Register.
// Fail open: Register unlesbar → kein deny, Hinweis auf stderr (der Wecker darf nie aus Versehen ganz ausfallen).
// Den Stempel schreibt `uebersicht` (tools/cloud-auftraege-welt.mjs) über `stempelPfad()`; beide Seiten teilen diese Datei.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { markerVon } = require('./agenten-vorrat.js')

const MIN = 60_000
const START_ALT_MS = 20 * MIN
const STEMPEL_ALT_MS = 30 * MIN
const ALT_OHNE_LAUF_MS = 24 * 60 * MIN

/** Zustandsdatei der letzten Übersicht: { zeit, routinen: [trig_…], fertig: [id] }. Umgebungsvariable nur für Tests. */
const stempelPfad = () => process.env.CLOUD_UEBERSICHT_STEMPEL || path.join(os.homedir(), '.claude', 'hooks', 'state', 'cloud-uebersicht.json')

/** Register im nächsten Vorfahren von `cwd`, der daniel-zum-abarbeiten/cloud-register.json trägt; null, wenn keiner. */
function registerPfad(cwd) {
  for (let d = cwd; d && d !== path.dirname(d); d = path.dirname(d)) {
    const p = path.join(d, 'daniel-zum-abarbeiten', 'cloud-register.json')
    if (fs.existsSync(p)) return p
  }
  return null
}

/** Autonomer Modus dieser Sitzung: Marker da und nicht abgelaufen (unlesbare Zeit gilt als aktiv). */
function autonom(markerDatei, jetzt) {
  let text
  try {
    text = fs.readFileSync(markerDatei, 'utf8').trim()
  } catch {
    return false
  }
  const bis = Date.parse(text)
  return Number.isNaN(bis) || bis > jetzt
}

function leseStempel(datei) {
  try {
    const s = JSON.parse(fs.readFileSync(datei, 'utf8'))
    return { ms: Date.parse(s.zeit) || 0, routinen: new Set(s.routinen ?? []), fertig: new Set(s.fertig ?? []) }
  } catch {
    return null
  }
}

/** Ungeprüfte offene Einträge mit Grund; leer = Wecker frei. Reine Funktion für Tests. */
function ungepruefte(register, stempel, jetzt) {
  const funde = []
  for (const e of register) {
    const start = Date.parse(e?.start ?? '')
    if (e?.ende !== undefined || Number.isNaN(start) || jetzt - start <= START_ALT_MS) continue
    if (stempel?.fertig.has(e.id)) continue
    if (!stempel || jetzt - stempel.ms > STEMPEL_ALT_MS) funde.push({ e, grund: stempel ? `Übersicht vor ${Math.round((jetzt - stempel.ms) / MIN)} min` : 'keine Übersicht' })
    else if (jetzt - start <= ALT_OHNE_LAUF_MS && !stempel.routinen.has(e.routine)) funde.push({ e, grund: 'Routine fehlte in runs' })
  }
  return funde
}

const WEG = 'Weg: je offene Routine `RemoteTrigger list_runs` in runs.json (Objekt Routinen-Kennung → Antwort), dann `node tools/cloud-auftraege.mjs uebersicht --register daniel-zum-abarbeiten/cloud-register.json --runs runs.json`; jede ALARM-Zeile bekommt in dieser Wachphase einen Besitzer. Auftrag ohne PR fertig: `node tools/cloud-auftraege.mjs ende <id> --register daniel-zum-abarbeiten/cloud-register.json`.'

/** Grund (Text) für die Verweigerung oder null. `o` nur für Tests: { jetzt, marker, stempel, register }. */
function pruefe(input, o = {}) {
  if (!/(^|__)ScheduleWakeup$/.test(String(input?.tool_name))) return null
  if (input.tool_input?.stop === true) return null
  const jetzt = o.jetzt ?? Date.now()
  if (!input.session_id || !autonom(o.marker ?? markerVon(input.session_id), jetzt)) return null
  const regDatei = o.register ?? registerPfad(input.cwd || process.cwd())
  if (!regDatei) return null
  let register
  try {
    register = JSON.parse(fs.readFileSync(regDatei, 'utf8'))
    if (!Array.isArray(register)) throw new Error('keine Liste')
  } catch (err) {
    process.stderr.write(`cloud-stillstand-tor: Register ${regDatei} unlesbar (${err.message}), Wecker frei; Register reparieren.\n`)
    return null
  }
  const funde = ungepruefte(register, leseStempel(o.stempel ?? stempelPfad()), jetzt)
  if (!funde.length) return null
  const liste = funde.map(({ e, grund }) => `${e.id} (${e.routine}, Start vor ${Math.round((jetzt - Date.parse(e.start)) / MIN)} min; ${grund})`).join(', ')
  return `ScheduleWakeup gesperrt (Cloud-Stillstand-Tor, 07.12.2026): ${funde.length} offene Cloud-Aufträge ohne frische Übersicht: ${liste}. ${WEG}`
}

module.exports = { pruefe, ungepruefte, stempelPfad, ALT_OHNE_LAUF_MS }
