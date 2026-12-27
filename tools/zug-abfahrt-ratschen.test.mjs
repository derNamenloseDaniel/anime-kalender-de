/**
 * Tests: Der Bestandsbau senkt während der Kette eine Grenzdatei auf main (26.12.2026, Fahrt-Lauf 51886069413, „fremde Commits auf main: … Pfad
 * tools/umfang-grenzen.json“). Echtes git, echte Wächter (tools/heute-utc.mjs, tools/design-klassen.mjs) in Wegwerf-Repos (tools/zug-ratschen-kulisse.mjs), gh als
 * Attrappe. Alle neun Wächter zusammen: tools/zug-ratschen-alle.test.mjs. Aufruf: node tools/zug-abfahrt-ratschen.test.mjs
 */
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { holeBotStand } from './zug-abfahrt.mjs'
import { main } from './zug-fahrt.mjs'
import { BAU, BETREFF, brauchtKapsel, echtesSudo, ghAttrappe, sudoZeuge, welt as baue } from './zug-ratschen-kulisse.mjs'

brauchtKapsel('zug-abfahrt-ratschen.test')

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-abfahrt-ratschen-'))
// Nie im Repo stehen: ein falsch gestarteter Befehl träfe sonst dessen Dateien (26.12.2026, `npm ci` eines Mutanten ohne cwd).
process.chdir(wurzel)
// Wegwerf-Ordner der Messung hier hinein: so ist prüfbar, dass keiner liegen bleibt.
process.env.TMPDIR = wurzel
delete process.env.GITHUB_STEP_SUMMARY

const UTC = 'tools/heute-utc-grenzen.json'
const FARBE = 'tools/design-klassen-grenzen.json'
const zeile = (o) => `${JSON.stringify(o, null, 2)}\n`
const utc = (n, hinweis = 'Grundstand') => zeile({ _hinweis: hinweis, erlaubt: n })
const farbe = (n) => zeile({ _hinweis: 'Grundstand', vorkommen: { 'Hex in .ts': n, 'Hex in .css': 0 } })
const UTC_TAG = 'export const tag = () => new Date().toISOString().slice(0, 10)\n'
/** Gültige Sperrdatei, die nichts lädt: so läuft das echte `npm ci` ohne Netz. */
const OHNE_PAKETE = zeile({ name: 'kulisse', version: '1.0.0', lockfileVersion: 3, packages: { '': { name: 'kulisse', version: '1.0.0' } } })
const HARMLOS = 'export const eins = 1\n'
const HEX = "export const farbe = '#123456'\n"

let zaehler = 0
/** main erlaubt je zwei Vorkommen und hat eines (UTC: tools/alt.mjs, Farbe: web/src/alt.ts). `zug` sind die Dateien des Unter-PR #102. */
const welt = (zug = { 'tools/neu.mjs': HARMLOS }, { pakete, lock } = {}) =>
  baue(path.join(wurzel, `w${++zaehler}`), {
    waechter: ['tools/heute-utc.mjs', 'tools/design-klassen.mjs'],
    basis: { [UTC]: utc(2), [FARBE]: farbe(2), 'tools/alt.mjs': UTC_TAG, 'web/src/alt.ts': HEX, ...(lock === undefined ? {} : { 'package-lock.json': lock }) },
    zug,
    pakete,
  })
const hole = (w) => holeBotStand(w.zaehlend, w.kopf)
/** Wie hole, mit einem Ersatz-sudo, das `befehl` ausführt (Vorgabe: das echte). Rückgabe: Ergebnis und die Befehle in der Kapsel. */
function holeMitSudo(w, befehl) {
  const zeuge = sudoZeuge(path.join(wurzel, `sudo-${++zaehler}`), befehl)
  const r = hole(w)
  echtesSudo()
  return { r, aufrufe: zeuge.aufrufe() }
}
/** Keine Abfahrt: Grund passt, kein Push, main unverändert, Klon sauber, kein Wegwerf-Ordner übrig. */
function abgelehnt(name, w, r, muster) {
  pruefe(`${name} → keine Abfahrt, Grund genannt, kein Push`, r.art === 'nein' && muster.test(r.grund) && w.pushes.length === 0 && w.ref('refs/heads/main') === w.git(['rev-parse', 'main']).trim(), r)
  aufgeraeumt(name, w)
}
const aufgeraeumt = (name, w) => pruefe(`${name}: Klon sauber, Messordner weg`, w.git(['status', '--porcelain']).trim() === '' && !readdirSync(wurzel).some((o) => o.startsWith('zug-ratschen-')), readdirSync(wurzel))

console.log('Grenze gesunken, der Zug hält sie ein → Abfahrt (Anlass)')
{
  const w = welt()
  w.aufMain({ 'public/data/a.json': '1\n' })
  const bau = w.aufMain({ [UTC]: utc(1), 'public/data/b.json': '1\n' })
  w.aufMain({ 'public/data/c.json': '1\n' }, { text: 'chore(data): Sendezeiten gesammelt', person: { name: 'anime-kalender-daten[bot]', mail: 'x@example.invalid' } })
  const r = hole(w)
  const neu = w.ref('refs/heads/main')
  pruefe('geholt, Grenze genannt', r.art === 'geholt' && r.grenzen?.join() === UTC, r)
  pruefe('main = Merge aus geprüftem Kopf und main, mit der neuen Grenze und dem Unter-PR', neu !== bau && w.ref(`${neu}^1`) === w.kopf && w.inhalt(neu, UTC) === utc(1) && w.inhalt(neu, 'tools/neu.mjs') === HARMLOS)
  pruefe('genau ein Push nach main, ohne --force', w.pushes.join() === `push origin ${neu}:refs/heads/main`, w.pushes)
  aufgeraeumt('geholt', w)
}
{
  const w = welt()
  w.aufMain({ [UTC]: utc(1), [FARBE]: farbe(1) })
  const r = hole(w)
  pruefe('zwei Grenzdateien in einem Commit → beide nachgerechnet', r.art === 'geholt' && r.grenzen?.join() === `${FARBE},${UTC}`, r)
}
{
  const w = welt()
  const alt = w.aufMain({ [UTC]: utc(1) })
  w.aufMain({ [FARBE]: farbe(1) })
  const r = hole(w)
  pruefe('zwei Bau-Commits nacheinander, je eine Grenzdatei → beide nachgerechnet', alt !== w.ref('refs/heads/main') && r.art === 'geholt' && r.grenzen?.length === 2, r)
}

console.log('Grenze gesunken, der Zug reißt sie → keine Abfahrt')
{
  const w = welt({ 'tools/neu.mjs': UTC_TAG })
  w.aufMain({ [UTC]: utc(1) })
  abgelehnt('Unter-PR bringt ein zweites Vorkommen, erlaubt ist jetzt 1', w, hole(w), /^die neue Grenze von main ist mit dem Zug nicht belegt eingehalten: tools\/heute-utc-grenzen\.json: ✖ .*2 statt höchstens 1/)
}
{
  const w = welt({ 'web/src/neu.ts': HEX })
  w.aufMain({ [UTC]: utc(1), [FARBE]: farbe(1) })
  const r = hole(w)
  abgelehnt('nur die zweite von zwei Grenzen gerissen', w, r, /design-klassen-grenzen\.json: .*Hex in \.ts: 2 statt höchstens 1/)
  pruefe('die eingehaltene Grenze steht nicht im Grund', !r.grund.includes('heute-utc'), r)
}
{
  const w = welt({ 'web/src/neu.ts': HEX, 'tools/neu.mjs': UTC_TAG })
  w.aufMain({ [UTC]: utc(1), [FARBE]: farbe(1) })
  abgelehnt('beide gerissen → beide genannt', w, hole(w), /design-klassen-grenzen\.json.*2 statt höchstens 1.* \| tools\/heute-utc-grenzen\.json.*2 statt höchstens 1/)
}
{
  const w = welt({ 'web/src/neu.ts': `${HEX}export const zweite = '#654321'\n` })
  w.aufMain({ [UTC]: utc(1) })
  const r = hole(w)
  pruefe('nur die geänderte Grenze zählt: die andere (hat die Kette geprüft) wird nicht nachgerechnet', r.art === 'geholt' && r.grenzen?.join() === UTC, r)
}

console.log('Verfasser und Form des Commits')
const DATEN_BOT = { name: 'anime-kalender-daten[bot]', mail: '900001+anime-kalender-daten[bot]@users.noreply.github.com' }
for (const [name, dateien, optionen, muster] of [
  ['Mensch senkt die Grenze', { [UTC]: utc(1) }, { person: { name: 'Mensch', mail: 'a@example.invalid' } }, /Autor Mensch/],
  ['anderer Bot senkt die Grenze', { [UTC]: utc(1) }, { person: DATEN_BOT }, /Pfad tools\/heute-utc-grenzen\.json, Verfasser anime-kalender-daten\[bot\] .*nicht der Bestandsbau/],
  ['Name des Bots, fremde Adresse', { [UTC]: utc(1) }, { person: { name: BAU.name, mail: 'a@example.invalid' } }, /Pfad tools\/heute-utc-grenzen\.json, Verfasser github-actions\[bot\] <a@example\.invalid>/],
  ['Bot als Verfasser, Mensch reicht ein', { [UTC]: utc(1) }, { einreicher: { name: 'Mensch', mail: 'a@example.invalid' } }, /Pfad tools\/heute-utc-grenzen\.json, eingereicht von Mensch/],
  ['anderer Betreff', { [UTC]: utc(1) }, { text: 'chore(data): Bestand neu gebaut (alt)' }, /Pfad tools\/heute-utc-grenzen\.json, Betreff „chore\(data\): Bestand neu gebaut \(alt\)“/],
  ['Grenze plus anderes Werkzeug im selben Commit', { [UTC]: utc(1), 'tools/alt.mjs': HARMLOS }, {}, /Pfad tools\/alt\.mjs\)/],
  ['andere Datei unter tools/', { 'tools/andere-grenzen.json': '{}\n' }, {}, /Pfad tools\/andere-grenzen\.json\)/],
]) {
  const w = welt()
  w.aufMain(dateien, optionen)
  abgelehnt(name, w, hole(w), new RegExp(`^fremde Commits auf main: [0-9a-f]{9} \\(.*${muster.source}`))
}
{
  // git log zeigt für einen Merge sonst keine Dateien: die Grenze käme ungesehen mit.
  const w = welt()
  w.git(['checkout', '-q', '-b', 'seite', 'origin/main'])
  w.git(['commit', '-q', '--allow-empty', '-m', 'Seitenast', `--author=${BAU.name} <${BAU.mail}>`])
  w.aufMain({ 'public/data/a.json': '1\n' })
  w.git(['merge', '-q', '--no-ff', '--no-commit', 'seite'])
  writeFileSync(path.join(w.klon, UTC), utc(1))
  w.git(['add', UTC])
  w.git(['-c', `user.name=${BAU.name}`, '-c', `user.email=${BAU.mail}`, 'commit', '-q', `--author=${BAU.name} <${BAU.mail}>`, '-m', BETREFF])
  w.git(['push', '-q', 'origin', 'main'])
  abgelehnt('Grenze steckt in einem Merge-Commit', w, hole(w), /^fremde Commits auf main: [0-9a-f]{9} \(Pfad tools\/heute-utc-grenzen\.json, 2 Eltern statt einem\)$/)
}

console.log('Grenze angehoben statt gesenkt')
for (const [name, dateien, muster] of [
  ['Zahl steigt', { [UTC]: utc(3) }, /^[0-9a-f]{9} hebt tools\/heute-utc-grenzen\.json an \(erlaubt 2 → 3\)$/],
  ['eine sinkt, eine andere steigt', { [FARBE]: zeile({ vorkommen: { 'Hex in .ts': 1, 'Hex in .css': 1 } }) }, /hebt tools\/design-klassen-grenzen\.json an \(vorkommen\/Hex in \.css 0 → 1\)/],
  ['Datei unlesbar', { [UTC]: '{ kaputt' }, /^tools\/heute-utc-grenzen\.json in [0-9a-f]{9} nicht vergleichbar \(.*JSON.*\)$/],
  ['Datei gelöscht', { [UTC]: null }, /^tools\/heute-utc-grenzen\.json in [0-9a-f]{9} nicht vergleichbar \(fatal: .*\)$/],
]) {
  const w = welt()
  w.aufMain(dateien)
  abgelehnt(name, w, hole(w), muster)
}
{
  const w = welt()
  w.aufMain({ [UTC]: utc(3) })
  w.aufMain({ [UTC]: utc(1) })
  abgelehnt('erst angehoben, dann gesenkt', w, hole(w), /hebt tools\/heute-utc-grenzen\.json an \(erlaubt 2 → 3\)/)
}

{
  const w = welt()
  for (const n of [1, 2, 1]) w.aufMain({ [UTC]: utc(n) })
  abgelehnt('angehoben im mittleren von drei Commits', w, hole(w), /hebt tools\/heute-utc-grenzen\.json an \(erlaubt 1 → 2\)/)
}

console.log('Nicht nachrechenbar → keine Abfahrt')
{
  const w = welt({ 'tools/text-vorfilter.mjs': 'export const kannEnthalten = () => false\n' })
  w.aufMain({ [UTC]: utc(1) })
  abgelehnt('der Zug ändert einen Import des Wächters', w, hole(w), /^neue Grenze nicht nachrechenbar, der Zug ändert das Messwerkzeug \(tools\/text-vorfilter\.mjs\)$/)
}
{
  const w = welt({ 'package-lock.json': '{ "neu": 1 }\n' })
  w.aufMain({ [UTC]: utc(1) })
  abgelehnt('der Zug ändert die Paketversionen', w, hole(w), /der Zug ändert das Messwerkzeug \(package-lock\.json\)/)
}
{
  const w = welt(Object.fromEntries(['package-lock.json', 'tools/netz-exit.mjs', 'tools/ratsche-main.mjs', 'tools/text-vorfilter.mjs'].map((d) => [d, '// neu\n'])))
  w.aufMain({ [UTC]: utc(1) })
  abgelehnt('der Zug ändert vier Dateien des Werkzeugs → drei genannt', w, hole(w), /Messwerkzeug \(package-lock\.json, tools\/netz-exit\.mjs, tools\/ratsche-main\.mjs\)$/)
}
{
  const w = welt(undefined, { pakete: false, lock: '{ kaputt\n' })
  w.aufMain({ [UTC]: utc(1) })
  abgelehnt('Pakete nicht ladbar', w, hole(w), /^neue Grenze nicht nachgerechnet \(npm error .+\)$/)
}
{
  const w = welt(undefined, { pakete: false, lock: OHNE_PAKETE })
  w.aufMain({ [UTC]: utc(1) })
  abgelehnt('Wächter startet nicht (Pakete fehlen)', w, hole(w), /tools\/heute-utc-grenzen\.json: Wächter ohne Urteil, Error \[ERR_MODULE_NOT_FOUND\]: Cannot find package 'typescript'/)
}
{
  const w = welt({ [UTC]: utc(2, 'vom Zug geändert').replace('2', '1') })
  w.aufMain({ [UTC]: utc(0) })
  abgelehnt('Zug und Bestandsbau ändern dieselbe Grenze', w, hole(w), /^Konflikt mit dem Bot-Stand in: tools\/heute-utc-grenzen\.json$/)
}
for (const [name, befehl, muster] of [
  ['sudo lehnt ab', 'echo "sudo: a password is required" >&2; exit 1', /^neue Grenze nicht nachgerechnet \(keine Trennung vom Merger \(Kapsel Exit 1: sudo: a password is required\)\)$/],
  ['die Kapsel trennt nicht', 'while [ "$1" != -- ]; do shift; done; shift; exec "$@"', /^neue Grenze nicht nachgerechnet \(keine Trennung vom Merger \((offen: .*|.*ENOENT.*)\)\)$/],
]) {
  const w = welt()
  w.aufMain({ [UTC]: utc(1) })
  const { r, aufrufe } = holeMitSudo(w, befehl)
  abgelehnt(name, w, r, muster)
  pruefe(`${name}: weder npm noch Wächter liefen`, aufrufe.length > 0 && !aufrufe.some((z) => /npm|heute-utc/.test(z)), aufrufe)
}
{
  const w = welt()
  w.aufMain({ 'public/data/a.json': '1\n' })
  const { r, aufrufe } = holeMitSudo(w)
  pruefe('ohne geänderte Grenzdatei startet keine Kapsel', r.art === 'geholt' && r.grenzen?.length === 0 && aufrufe.length === 0, { r, aufrufe })
}

console.log('Ganzer Weg: urteil nach grüner Kette')
const urteil = (w) => {
  const { gh, schreib } = ghAttrappe(() => w.kopf)
  const zeilen = []
  const exit = main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--schieben'], { gh, git: w.git, melde: (z) => zeilen.push(z) })
  return { exit, zeilen, schreib }
}
{
  const w = welt()
  w.aufMain({ [UTC]: utc(1), [FARBE]: farbe(1) })
  const r = urteil(w)
  const satz = `main steht auf ${w.ref('refs/heads/main').slice(0, 9)} (geprüfter Zug-Kopf plus Bot-Stand), Bau und Deploy werden gestartet; neue Grenze von main nachgerechnet und eingehalten: ${FARBE}, ${UTC}`
  pruefe('eingehalten → Exit 0, Log und Kommentar nennen die Nachrechnung, Bau und Deploy starten', r.exit === 0 && r.zeilen.some((z) => z.includes(satz)) && r.schreib.some((s) => s.startsWith('pr comment 7') && s.includes(satz)) && r.schreib.filter((s) => s.startsWith('workflow run')).length === 2, r)
}
{
  const w = welt({ 'tools/neu.mjs': UTC_TAG })
  const vorher = w.aufMain({ [UTC]: utc(1) })
  const r = urteil(w)
  pruefe('gerissen → main unverändert, kein Bau, Log nennt Datei und Zahlen', w.ref('refs/heads/main') === vorher && !r.schreib.some((s) => s.startsWith('workflow run')) && r.zeilen.some((z) => /keine Fahrt: die neue Grenze von main .*tools\/heute-utc-grenzen\.json.*2 statt höchstens 1/.test(z)), r)
}
pruefe('Betreff der Kulisse ist der des Bestandsbaus', BETREFF === 'chore(data): Bestand neu gebaut')

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-abfahrt-ratschen.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-abfahrt-ratschen.test: alle Fälle grün')
