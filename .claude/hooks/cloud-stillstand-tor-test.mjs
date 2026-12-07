// Test: node .claude/hooks/cloud-stillstand-tor-test.mjs
// Cloud-Stillstand-Tor (07.12.2026): ScheduleWakeup im autonomen Modus erst nach frischer Übersicht, die jede junge offene Routine enthielt.
// Fälle: Tor greift, frischer Stempel frei, stop:true frei, kein Marker frei, kaputtes Register fail open, Grenzen 20 min / 30 min / 24 h,
// fertige und beendete Einträge, Dispatcher-Verdrahtung, Prozesslauf über dispatch-pretooluse.js mit echter Stempel-Datei.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-tor-'))
const STEMPEL = path.join(tmp, 'state', 'cloud-uebersicht.json')
process.env.CLOUD_UEBERSICHT_STEMPEL = STEMPEL
const { pruefe, stempelPfad } = require('./cloud-stillstand-tor.js')
const { entscheide, MODULE } = require('./dispatch-pretooluse.js')

const MIN = 60_000
const JETZT = Date.parse('2026-12-07T19:47:00Z')
const vor = (min) => new Date(JETZT - min * MIN).toISOString()
const projekt = path.join(tmp, 'projekt')
const ordner = path.join(projekt, 'daniel-zum-abarbeiten')
fs.mkdirSync(ordner, { recursive: true })
fs.mkdirSync(path.join(projekt, 'unter'))
const REGISTER = path.join(ordner, 'cloud-register.json')
const MARKER = path.join(tmp, 'marker.txt')
fs.writeFileSync(MARKER, '2026-12-07T23:30:00+01:00')

const register = (eintraege) => fs.writeFileSync(REGISTER, typeof eintraege === 'string' ? eintraege : JSON.stringify(eintraege))
const stempel = (s) => {
  fs.mkdirSync(path.dirname(STEMPEL), { recursive: true })
  fs.writeFileSync(STEMPEL, JSON.stringify(s))
}
const wecker = (tool_input = { delaySeconds: 1200, prompt: 'p', reason: 'r' }, o = {}) =>
  pruefe({ tool_name: 'ScheduleWakeup', session_id: 's1', cwd: path.join(projekt, 'unter'), tool_input }, { jetzt: JETZT, marker: MARKER, ...o })

// Der Anlass vom 07.12.: Routine 50 min alt, letzte Übersicht 113 min alt (17:54Z), Routine nicht in runs.
const HAENGT = { id: 'verpasst-vorschau-0712', routine: 'trig_V', start: vor(50) }
register([HAENGT])
stempel({ zeit: vor(113), routinen: ['trig_X'], fertig: [] })
assert.equal(stempelPfad(), STEMPEL, 'Stempelpfad aus der Umgebungsvariable')
const grund = wecker()
assert.match(grund ?? '', /^ScheduleWakeup gesperrt \(Cloud-Stillstand-Tor/, 'Anlass: Tor greift')
assert.match(grund, /verpasst-vorschau-0712 \(trig_V, Start vor 50 min; Übersicht vor 113 min\)/, 'Meldung nennt Eintrag und Grund')
assert.match(grund, /RemoteTrigger list_runs.*node tools\/cloud-auftraege\.mjs uebersicht --register .* --runs runs\.json.*ALARM-Zeile bekommt/, 'Meldung nennt den Weg')

// stop:true ist nie gesperrt.
assert.equal(wecker({ stop: true }), null, 'stop:true frei')
assert.notEqual(wecker({ stop: false, delaySeconds: 60 }), null, 'stop:false wie ein Wecker')

// Frischer Stempel, Routine in runs: frei. Grenze 30 min.
stempel({ zeit: vor(5), routinen: ['trig_V'], fertig: [] })
assert.equal(wecker(), null, 'frischer Stempel mit Routine: frei')
stempel({ zeit: vor(30), routinen: ['trig_V'], fertig: [] })
assert.equal(wecker(), null, 'Stempel genau 30 min alt: frei')
stempel({ zeit: vor(31), routinen: ['trig_V'], fertig: [] })
assert.match(wecker() ?? '', /Übersicht vor 31 min/, 'Stempel 31 min alt: gesperrt')

// Frischer Stempel ohne die Routine: gesperrt (junger Eintrag braucht Laufdaten).
stempel({ zeit: vor(5), routinen: ['trig_X'], fertig: [] })
assert.match(wecker() ?? '', /Routine fehlte in runs/, 'frischer Stempel ohne Routine: gesperrt')
// … aber ein Eintrag älter als 24 h braucht nur den frischen Stempel (Sammelzeile der Übersicht).
register([{ ...HAENGT, start: vor(24 * 60 + 1) }])
assert.equal(wecker(), null, 'Eintrag älter 24 h, frischer Stempel ohne Routine: frei')
register([{ ...HAENGT, start: vor(24 * 60) }])
assert.notEqual(wecker(), null, 'Eintrag genau 24 h, frischer Stempel ohne Routine: gesperrt')
stempel({ zeit: vor(31), routinen: [], fertig: [] })
register([{ ...HAENGT, start: vor(48 * 60) }])
assert.match(wecker() ?? '', /Übersicht vor 31 min/, 'alter Eintrag, alter Stempel: gesperrt')

// Grenze Start 20 min: jünger frei.
stempel({ zeit: vor(200), routinen: [], fertig: [] })
register([{ ...HAENGT, start: vor(20) }])
assert.equal(wecker(), null, 'Start genau 20 min: frei')
register([{ ...HAENGT, start: vor(21) }])
assert.notEqual(wecker(), null, 'Start 21 min: gesperrt')

// Fertig laut letzter Übersicht oder mit ende: frei, auch bei altem Stempel.
register([HAENGT])
stempel({ zeit: vor(200), routinen: [], fertig: ['verpasst-vorschau-0712'] })
assert.equal(wecker(), null, 'in der Übersicht fertig: frei')
stempel({ zeit: vor(200), routinen: [], fertig: [] })
register([{ ...HAENGT, ende: vor(1) }])
assert.equal(wecker(), null, 'ende gesetzt: frei')
register([{ ...HAENGT, start: 'kaputt' }])
assert.equal(wecker(), null, 'Start unlesbar: Eintrag zählt nicht')

// Kein Stempel: gesperrt.
register([HAENGT])
fs.rmSync(STEMPEL)
assert.match(wecker() ?? '', /keine Übersicht/, 'ohne Stempel: gesperrt')
fs.writeFileSync(STEMPEL, '{kaputt')
assert.match(wecker() ?? '', /keine Übersicht/, 'kaputter Stempel gilt als fehlend: gesperrt')

// Zwei ungeprüfte Einträge: Zahl und Trenner „, “.
register([HAENGT, { id: 'zweiter', routine: 'trig_Z', start: vor(40) }])
assert.match(wecker() ?? '', /: 2 offene Cloud-Aufträge ohne frische Übersicht: verpasst-vorschau-0712 \(trig_V, Start vor 50 min; keine Übersicht\), zweiter \(trig_Z, Start vor 40 min; keine Übersicht\)\. Weg:/, 'zwei Funde mit „, “ getrennt')
register([HAENGT])

// Standardpfad des Stempels ohne Umgebungsvariable (fester Wert, nicht aus dem Modul).
delete process.env.CLOUD_UEBERSICHT_STEMPEL
assert.equal(stempelPfad().replace(/\\/g, '/'), `${os.homedir().replace(/\\/g, '/')}/.claude/hooks/state/cloud-uebersicht.json`, 'Standardpfad unter ~/.claude/hooks/state')
process.env.CLOUD_UEBERSICHT_STEMPEL = STEMPEL

// Kein Marker oder abgelaufener Marker: frei.
assert.equal(wecker(undefined, { marker: path.join(tmp, 'gibtsnicht.txt') }), null, 'ohne Marker: frei')
const alt = path.join(tmp, 'alt.txt')
fs.writeFileSync(alt, '2026-12-07T18:00:00Z')
assert.equal(wecker(undefined, { marker: alt }), null, 'abgelaufener Marker: frei')
fs.writeFileSync(alt, '2026-12-07T19:47:00Z')
assert.equal(wecker(undefined, { marker: alt }), null, 'Marker endet genau jetzt: frei')
fs.writeFileSync(alt, '2026-12-07T19:47:01Z')
assert.notEqual(wecker(undefined, { marker: alt }), null, 'Marker endet in 1 s: gesperrt')
fs.writeFileSync(alt, 'bis heute abend')
assert.notEqual(wecker(undefined, { marker: alt }), null, 'Marker mit unlesbarer Zeit gilt als aktiv: gesperrt')
assert.equal(pruefe({ tool_name: 'ScheduleWakeup', cwd: projekt, tool_input: {} }, { jetzt: JETZT, marker: MARKER }), null, 'ohne Sitzungs-ID: frei')

// Kaputtes Register: fail open (kein deny), Hinweis auf stderr.
const hinweise = []
const schreibVorher = process.stderr.write
process.stderr.write = (t) => { hinweise.push(String(t)); return true }
try {
  register('{kaputt')
  assert.equal(wecker(), null, 'kaputtes Register: frei')
  register('{"a":1}')
  assert.equal(wecker(), null, 'Register keine Liste: frei')
} finally {
  process.stderr.write = schreibVorher
}
assert.equal(hinweise.length, 2, 'je kaputtem Register ein Hinweis')
assert.match(hinweise[0], /^cloud-stillstand-tor: Register .*cloud-register\.json unlesbar \(.+\), Wecker frei; Register reparieren\.\n$/, 'Hinweis bei kaputtem JSON')
assert.match(hinweise[1], /unlesbar \(keine Liste\), Wecker frei/, 'Hinweis nennt „keine Liste“')
// Kein Register im Pfad: frei.
assert.equal(pruefe({ tool_name: 'ScheduleWakeup', session_id: 's1', cwd: tmp, tool_input: {} }, { jetzt: JETZT, marker: MARKER }), null, 'ohne Register: frei')

// Anderes Werkzeug: nicht betroffen.
register([HAENGT])
assert.equal(pruefe({ tool_name: 'Bash', session_id: 's1', cwd: projekt, tool_input: { command: 'ls' } }, { jetzt: JETZT, marker: MARKER }), null, 'Bash: nicht betroffen')

// Verdrahtung: im Dispatcher eingetragen, Matcher in settings.json nennt ScheduleWakeup.
assert.ok(MODULE.some(([n, a]) => n === 'cloud-stillstand-tor.js' && a === 'grund'), 'Dispatcher trägt das Tor als Art grund')
const settings = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'settings.json'), 'utf8'))
const dispatch = settings.hooks.PreToolUse.filter((e) => e.hooks.some((h) => String(h.command).includes('dispatch-pretooluse')))
assert.ok(dispatch.length > 0 && dispatch.every((e) => String(e.matcher).split('|').includes('ScheduleWakeup')), 'settings.json: Matcher des Dispatchers nennt ScheduleWakeup')

// Prozess: echter Marker unter einem Wegwerf-HOME, Stempel über die Umgebungsvariable, Dispatcher als Kindprozess.
const heim = path.join(tmp, 'heim')
fs.mkdirSync(path.join(heim, '.claude', 'autonomer-modus'), { recursive: true })
fs.writeFileSync(path.join(heim, '.claude', 'autonomer-modus', 's-proz.txt'), '2099-01-01T00:00:00Z')
fs.rmSync(STEMPEL)
const proz = (tool_input) => spawnSync(process.execPath, [path.join(import.meta.dirname, 'dispatch-pretooluse.js')], {
  input: JSON.stringify({ tool_name: 'ScheduleWakeup', session_id: 's-proz', cwd: projekt, tool_input }),
  encoding: 'utf8', timeout: 30000, windowsHide: true,
  env: { ...process.env, HOME: heim, USERPROFILE: heim, CLOUD_UEBERSICHT_STEMPEL: STEMPEL },
})
register([{ ...HAENGT, start: new Date(Date.now() - 50 * MIN).toISOString() }])
const zu = proz({ delaySeconds: 1200 })
assert.equal(zu.status, 0)
assert.equal(JSON.parse(zu.stdout || '{}').hookSpecificOutput?.permissionDecision, 'deny', `Prozess: deny (stdout ${zu.stdout}, stderr ${zu.stderr})`)
assert.equal(proz({ stop: true }).stdout, '', 'Prozess: stop:true ohne Entscheidung')
stempel({ zeit: new Date().toISOString(), routinen: ['trig_V'], fertig: [] })
assert.equal(proz({ delaySeconds: 1200 }).stdout, '', 'Prozess: frischer Stempel ohne Entscheidung')
// Über entscheide ohne Marker dieser Sitzung (echtes HOME): nie deny.
assert.equal(entscheide({ tool_name: 'ScheduleWakeup', session_id: `kein-marker-${process.pid}`, cwd: projekt, tool_input: {} }), null, 'Dispatcher ohne Marker: frei')

fs.rmSync(tmp, { recursive: true, force: true })
console.log('cloud-stillstand-tor-test: ok')
