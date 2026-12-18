const WAECHTER_LEER = fileURLToPath(new URL('./waechter-alarme-leer.json', import.meta.url)) // Wächter-Alarme des Workers: leer (hermetisch, kein Netz)
// Schlusszeilen der Wache: ruhig, Alarm, Ausfall je Prüfung; Verdrahtung in laeufe-aufraeumen als Prozess (gh als Kulisse).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { wacheZeilen } from './wache-bilanz.mjs'
import { LEERE_BEKANNTE_WARNUNGEN } from './test-umgebung.mjs'

const RUHIG_ROT = ['Bestandsbau: kein Alarm (letzter grüner Lauf x, 0 rote/abgebrochene danach)', 'Deploy: kein Alarm', 'Nachtprüfung: kein Alarm', 'Nachlauf: kein Alarm']
const NAMEN = 'Bestandsbau, Fehlerschritte, Deploy, Nachtprüfung, Nachlauf, Sammelzug, Sammelzug-Fracht, Synchro-Wartezeit, Quellen'

// Ruhig: neun Prüfungen, genau eine Zeile.
assert.deepEqual(wacheZeilen(RUHIG_ROT, []), [`WACHE ruhig: 9 Prüfungen ohne Alarm (${NAMEN})`])
// Sammelzug-Halt: ALARM unterdrückt die Entwarnung, Lesefehler ist „nicht geprüft“.
assert.deepEqual(wacheZeilen([...RUHIG_ROT, 'ALARM Sammelzug steht seit 2026-12-01 10:04 UTC: x'], []), [])
assert.deepEqual(wacheZeilen([...RUHIG_ROT, 'ALARM? Sammelzug-Halt nicht lesbar: HTTP 502'], []), [
  'WACHE nicht geprüft: Sammelzug (HTTP 502)',
  'WACHE ruhig: 8 Prüfungen ohne Alarm (Bestandsbau, Fehlerschritte, Deploy, Nachtprüfung, Nachlauf, Sammelzug-Fracht, Synchro-Wartezeit, Quellen)',
])
// Fracht ohne Fahrt (Prüfer A7, PR 5628): ALARM unterdrückt die Entwarnung, Lesefehler ist „nicht geprüft“, die Fracht-Zeile allein ist ruhig.
assert.deepEqual(wacheZeilen([...RUHIG_ROT, 'ALARM Sammelzug-Fracht ohne Fahrt: 2 Commits, ältester seit 2026-12-01 11:00 UTC (5.0 h); x'], []), [])
assert.deepEqual(wacheZeilen([...RUHIG_ROT, 'ALARM? Sammelzug-Fracht nicht lesbar: HTTP 500'], []), [
  'WACHE nicht geprüft: Sammelzug-Fracht (HTTP 500)',
  'WACHE ruhig: 8 Prüfungen ohne Alarm (Bestandsbau, Fehlerschritte, Deploy, Nachtprüfung, Nachlauf, Sammelzug, Synchro-Wartezeit, Quellen)',
])
assert.deepEqual(wacheZeilen([...RUHIG_ROT, 'Sammelzug-Fracht: 1 Commits, ältester seit 2026-12-01 14:00 UTC (2.5 h), unter 2 h 30 min'], []), [`WACHE ruhig: 9 Prüfungen ohne Alarm (${NAMEN})`])
// Jede Alarmart unterdrückt die Entwarnung.
assert.deepEqual(wacheZeilen(['ALARM Bestandsbau seit 7.0 h rot (x)', 'Deploy: kein Alarm'], []), [])
assert.deepEqual(wacheZeilen(['ALARM Bestandsbau seit 2.0 h rot mit 2 verschiedenen Fehlerschritten (a; b)', 'Deploy: kein Alarm'], []), [])
assert.deepEqual(wacheZeilen(['Bestandsbau: kein Alarm (x)', 'ALARM Deploy seit 7.0 h ohne Erfolg (x)'], []), [])
assert.deepEqual(wacheZeilen(RUHIG_ROT, ['ALARM Quelle a seit 20.0 Tagen ohne Erfolg (x)']), [])
// Ausfall je Prüfung: eigene Zeile mit Grund, nie ruhig mitgezählt.
assert.deepEqual(wacheZeilen(['Bestandsbau: kein Alarm (x)', 'ALARM? Läufe des Deploys nicht lesbar: deploy kaputt'], []), [
  'WACHE nicht geprüft: Deploy (deploy kaputt)',
  'WACHE ruhig: 8 Prüfungen ohne Alarm (Bestandsbau, Fehlerschritte, Nachtprüfung, Nachlauf, Sammelzug, Sammelzug-Fracht, Synchro-Wartezeit, Quellen)',
])
assert.deepEqual(wacheZeilen(['ALARM? Läufe des Bestandsbaus nicht lesbar: a', 'ALARM? Fehlerschritte des Bestandsbaus nicht lesbar: b', 'Deploy: kein Alarm'], ['ALARM? g.json nicht lesbar: c']), [
  'WACHE nicht geprüft: Bestandsbau (a)',
  'WACHE nicht geprüft: Fehlerschritte (b)',
  'WACHE nicht geprüft: Quellen (g.json nicht lesbar: c)',
  'WACHE ruhig: 6 Prüfungen ohne Alarm (Deploy, Nachtprüfung, Nachlauf, Sammelzug, Sammelzug-Fracht, Synchro-Wartezeit)',
])
// Nichts lief: keine Entwarnung.
const alles = ['ALARM? Läufe des Bestandsbaus nicht lesbar: a', 'ALARM? Fehlerschritte des Bestandsbaus nicht lesbar: a', 'ALARM? Läufe des Deploys nicht lesbar: a', 'ALARM? Läufe der Nachtprüfung nicht lesbar: a', 'ALARM? Läufe des Nachlaufs nicht lesbar: a', 'ALARM? Sammelzug-Halt nicht lesbar: a', 'ALARM? Sammelzug-Fracht nicht lesbar: a', 'SYNCHRO? Wartezeit nicht lesbar: a']
assert.equal(wacheZeilen(alles, ['ALARM? q']).some((z) => z.startsWith('WACHE ruhig')), false)
// Synchro-Wartezeit nicht lesbar: nicht geprüft, nie als Prüfung gezählt; ein Synchro-ALARM unterdrückt die Entwarnung.
assert.deepEqual(wacheZeilen([...RUHIG_ROT, 'SYNCHRO? Wartezeit nicht lesbar: katalog: HTTP 503'], []), [
  'WACHE nicht geprüft: Synchro-Wartezeit (katalog: HTTP 503)',
  'WACHE ruhig: 8 Prüfungen ohne Alarm (Bestandsbau, Fehlerschritte, Deploy, Nachtprüfung, Nachlauf, Sammelzug, Sammelzug-Fracht, Quellen)',
])
assert.deepEqual(wacheZeilen([...RUHIG_ROT, 'ALARM Synchro-Wartezeit: X (Titel 1)'], []), [])
// Ausfall plus echter Alarm: Ausfall bleibt sichtbar, ruhig fehlt.
assert.deepEqual(wacheZeilen(['ALARM Bestandsbau seit 7.0 h rot (x)', 'ALARM? Läufe des Deploys nicht lesbar: d'], []), ['WACHE nicht geprüft: Deploy (d)'])

// Verdrahtung: der echte Aufrufer. Datum 2999 liegt in der Zukunft (grün, frisch), 2026-10-18 weit zurück.
// Der Vergleich main...zug (Fracht) bekommt eine eigene Antwort: leer, oder ein Commit von 2026-10-18 (weit über 2 h 30 min).
const LEER = { ahead_by: 0, commits: [] }
const stub = (laeufe, fracht = LEER) =>
  `data:text/javascript,import cp from "node:child_process";import{syncBuiltinESMExports}from "node:module";cp.execFileSync=(f,a)=>{if(${laeufe === null})throw new Error("gh weg");if(String(a).includes("compare/main...zug"))return ${JSON.stringify(JSON.stringify(fracht))};return ${JSON.stringify(JSON.stringify(laeufe))}};syncBuiltinESMExports();globalThis.fetch=async()=>new Response("{}",{status:500})`
const lauf = (conclusion, createdAt) => ({ status: 'completed', conclusion, createdAt, databaseId: 1 })
const wegwerf = mkdtempSync(join(tmpdir(), 'wache-bilanz-'))
try {
  const aufraeumen = fileURLToPath(new URL('./laeufe-aufraeumen.mjs', import.meta.url))
  const datei = join(wegwerf, 'g.json')
  writeFileSync(datei, '{}')
  // Lesbare Quelle der Synchro-Wartezeit: leerer Katalog und keine Termine, also kein Alarm und keine Netzabfrage.
  const synchroDir = join(wegwerf, 'synchro')
  mkdirSync(synchroDir)
  writeFileSync(join(synchroDir, 'katalog.json'), '{"serien":[]}')
  writeFileSync(join(synchroDir, 'releases.json'), '[]')
  const fahre = (laeufe, gesundheit = datei, synchro = synchroDir, fracht = LEER) =>
    spawnSync(process.execPath, ['--import', stub(laeufe, fracht), aufraeumen, '--trocken', '--gesundheit', gesundheit, '--waechter-alarme', WAECHTER_LEER, '--schreiblast-speicher', `${gesundheit}.schreiblast`], {
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env, LAUF_TOKEN: '', AK_SYNCHRO_QUELLE: synchro, BEKANNTE_WARNUNGEN_DATEI: LEERE_BEKANNTE_WARNUNGEN },
    })
  const letzteZeile = (r) => r.stdout.trim().split('\n').at(-1)

  const ruhig = fahre([lauf('success', '2999-12-31T01:00:00Z')])
  assert.equal(ruhig.status, 0, ruhig.stderr)
  assert.equal(letzteZeile(ruhig), `WACHE ruhig: 9 Prüfungen ohne Alarm (${NAMEN})`)
  assert.match(ruhig.stdout, /^Sammelzug-Fracht: leer$/m)
  assert.notEqual(ruhig.stderr.trim(), '', 'der Lauf-Teil lief vor der Schlusszeile (Worker-Meldung)')

  // Fracht seit 2026-10-18 und keine Fahrt: ALARM-Zeile, keine Entwarnung (Prüfer A7, PR 5628).
  const fracht = (n, date) => ({ sha: `c${n}`, parents: [{ sha: `c${n - 1}` }], commit: { committer: { date } } })
  const alteFracht = { ahead_by: 3, commits: [fracht(1, '2026-10-18T01:00:00Z'), fracht(2, '2026-10-18T02:00:00Z'), fracht(3, '2026-10-18T03:00:00Z')] }
  const stehend = fahre([lauf('success', '2999-12-31T01:00:00Z')], datei, synchroDir, alteFracht)
  assert.equal(stehend.status, 0, stehend.stderr)
  assert.match(stehend.stdout, /^ALARM Sammelzug-Fracht ohne Fahrt: 3 Commits, ältester seit 2026-10-18 01:00 UTC/m)
  assert.doesNotMatch(stehend.stdout, /WACHE ruhig/)
  // Antwort ohne ahead_by: nicht geprüft, Rest ruhig.
  const unlesbar = fahre([lauf('success', '2999-12-31T01:00:00Z')], datei, synchroDir, [])
  assert.match(unlesbar.stdout, /^WACHE nicht geprüft: Sammelzug-Fracht \(ahead_by fehlt\)$/m)
  assert.equal(letzteZeile(unlesbar), 'WACHE ruhig: 8 Prüfungen ohne Alarm (Bestandsbau, Fehlerschritte, Deploy, Nachtprüfung, Nachlauf, Sammelzug, Synchro-Wartezeit, Quellen)')

  const alarm = fahre([lauf('success', '2026-10-18T01:00:00Z'), lauf('failure', '2026-10-18T02:00:00Z')])
  assert.match(alarm.stdout, /^ALARM Bestandsbau/m)
  assert.doesNotMatch(alarm.stdout, /WACHE ruhig/)

  const ausfall = fahre(null)
  assert.equal(ausfall.status, 0, ausfall.stderr)
  assert.match(ausfall.stdout, /^WACHE nicht geprüft: Bestandsbau \(gh weg\)$/m)
  assert.match(ausfall.stdout, /^WACHE nicht geprüft: Deploy \(gh weg\)$/m)
  assert.match(ausfall.stdout, /^WACHE nicht geprüft: Nachtprüfung \(gh weg\)$/m)
  assert.match(ausfall.stdout, /^WACHE nicht geprüft: Sammelzug \(gh weg\)$/m)
  assert.match(ausfall.stdout, /^WACHE nicht geprüft: Sammelzug-Fracht \(gh weg\)$/m)
  assert.equal(letzteZeile(ausfall), 'WACHE ruhig: 2 Prüfungen ohne Alarm (Synchro-Wartezeit, Quellen)')

  // Synchro-Wartezeit nicht lesbar (Ordner ohne Dateien): eigene Zeile, nicht in der Entwarnung.
  const ohneSynchro = fahre([lauf('success', '2999-12-31T01:00:00Z')], datei, join(wegwerf, 'fehlt'))
  assert.match(ohneSynchro.stdout, /^SYNCHRO\? Wartezeit nicht lesbar: /m)
  assert.match(ohneSynchro.stdout, /^WACHE nicht geprüft: Synchro-Wartezeit \(/m)
  assert.equal(letzteZeile(ohneSynchro), 'WACHE ruhig: 8 Prüfungen ohne Alarm (Bestandsbau, Fehlerschritte, Deploy, Nachtprüfung, Nachlauf, Sammelzug, Sammelzug-Fracht, Quellen)')

  const ohneDatei = fahre([lauf('success', '2999-12-31T01:00:00Z')], join(wegwerf, 'fehlt.json'))
  assert.match(ohneDatei.stdout, /^WACHE nicht geprüft: Quellen \(/m)
  assert.doesNotMatch(ohneDatei.stdout, /WACHE ruhig: 9/)
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wache-bilanz: ok (ruhig, 9 Prüfungen, Sammelzug-Halt, Sammelzug-Fracht, 5 Alarmarten (mit Nachtprüfung), Synchro nicht lesbar, Ausfall je Prüfung, nichts gelaufen, laeufe-aufraeumen als Prozess)')
