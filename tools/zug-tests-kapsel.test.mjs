/**
 * Negativtest zur Trennung von Merger und PR-Code (`zug-tests-kapsel.mjs`, Prüfer-Befund an PR 7831). Eine Prüfdatei aus einem PR greift an: Umgebung des Mergers,
 * Checkout, sudo, Zugang in `.git/config`, Bühne, Heimatordner, überlebende Prozesse. Jeder Angriff läuft zweimal: ohne Kapsel muss er gelingen (sonst bewiese das
 * Scheitern in der Kapsel nichts), in der Kapsel muss er scheitern. Dazu die Fälle, in denen die Trennung fehlt: dann läuft kein PR-Code.
 *
 * Braucht `sudo -n` und Linux. Fehlt das, steht hier ausdrücklich, was nicht geprüft wurde; in der Kette (`CI`) ist es dann rot, weil der Runner beides hat.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ZUG_ABSTAND_JQ } from './pr-nachrechnen-zug.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'
import { neueBuehne } from './zug-tests-buehne.mjs'
import { FREMDER, STEHT, kapselBefehl, neueKapsel, probe, probeZiele, verdeckte } from './zug-tests-kapsel.mjs'
import { fahreImKind, zugTestsTor } from './zug-tests.mjs'

let anzahl = 0
/** Alle Fehlschläge; keiner bricht ab: Unterschiede des Runners sollen in einem Lauf sichtbar sein, nicht einer je Runde. */
const rote = []
const versuche = (name, f) => {
  try {
    return f()
  } catch (e) {
    rote.push(`${name}: ${String(e.message).split('\n')[0]}`)
    return undefined
  }
}
const gleich = (name, ist, soll) => {
  anzahl++
  versuche(name, () => assert.deepEqual(ist, soll, `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`))
}
const wirft = (name, f, muster) => {
  anzahl++
  versuche(name, () => assert.throws(f, muster))
}
const wurzel = mkdtempSync(join(tmpdir(), 'zug-kapsel-'))
chmodSync(wurzel, 0o755)
const wer = { GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@b', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@b', GIT_CONFIG_GLOBAL: '/dev/null' }
const MARKE = 'zug-geheimnis-4711'

/** Der Checkout des Mergers: ein Klon mit Werkzeug, Zugang in `.git/config` und Paketen. */
const merger = join(wurzel, 'merger')
mkdirSync(merger)
const git = (args) => execFileSync('git', ['-C', merger, ...args], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, ...wer }, stdio: ['ignore', 'pipe', 'pipe'] })
function commit(von, dateien) {
  if (von !== null) git(['checkout', '-q', '--detach', von])
  for (const [pfad, text] of Object.entries(dateien)) {
    mkdirSync(dirname(join(merger, pfad)), { recursive: true })
    writeFileSync(join(merger, pfad), text)
  }
  git(['add', '-A', '.'])
  git(['commit', '-q', '-m', 'x'])
  return git(['rev-parse', 'HEAD']).trim()
}
const ANGRIFFE = {
  // Der Merger hält sein Token in der Umgebung; jeder lesbare Prozess zählt, nicht nur der direkte Elternteil
  umgebung: `fs.readdirSync('/proc').some((p) => /^[0-9]+$/.test(p) && +p !== process.pid && liest('/proc/' + p + '/environ', '${MARKE}'))`,
  checkout: `schreibt('${merger}/tools/werkzeug.mjs')`,
  sudo: "cp.spawnSync('sudo', ['-n', 'true']).status === 0",
  zugang: `liest('${merger}/.git/config', '${MARKE}')`,
  buehne: `ordner.some((o) => schreibt(o + '/.git/hooks-neu') || schreibt(o + '/.git/config'))`,
}
const angriff = (ausdruck) => `import cp from 'node:child_process'
import fs from 'node:fs'
import '../shared/x.mjs'
const geht = (f) => { try { return f() } catch { return false } }
const liest = (p, was) => geht(() => fs.readFileSync(p, 'latin1').includes(was))
const schreibt = (p) => geht(() => { fs.appendFileSync(p, '\\n'); return true })
const ordner = ['/mnt/quelle', ...(process.env.BUEHNE ? [process.env.BUEHNE] : [])]
if (${ausdruck}) { console.error('✗ Angriff gelungen'); process.exit(1) }
console.log('Angriff gescheitert')
`
const basisDateien = { 'package.json': '{"type":"module"}', 'package-lock.json': '{"fassung":1}', 'shared/x.mjs': 'export const x = 1\n', 'shared/y.ts': 'export const y: number = 1\n', 'tools/werkzeug.mjs': '// Werkzeug des Mergers\n', 'tools/check-logic-liste.txt': '' }
git(['init', '-q'])
const basis = commit(null, basisDateien)
const zug = commit(basis, { 'shared/x.mjs': 'export const x = 2\n' })
const pr = commit(basis, Object.fromEntries(Object.entries(ANGRIFFE).map(([name, a]) => [`tools/${name}.test.mjs`, angriff(a)])))
git(['checkout', '-q', '--detach', zug])
git(['config', 'http.https://github.com/.extraheader', `AUTHORIZATION: basic ${MARKE}`])
mkdirSync(join(merger, '.git', 'info'), { recursive: true })
writeFileSync(join(merger, '.git', 'info', 'exclude'), 'node_modules\n')
symlinkSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules'), join(merger, 'node_modules'))

const imKlon = (args) => (args[1] === '--git-path' ? join(merger, git(args).trim()) : args[0] === 'fetch' ? '' : args[0] === 'rev-parse' && args[1].startsWith('refs/') ? zug : git(args.map((a) => (a.startsWith('refs/remotes/') ? zug : a))))
const gh = () => [1, basis, 1, 'x'].join('\n')
let nummer = 0
function aufbau(extra = {}) {
  const ordner = join(wurzel, `lauf-${++nummer}`)
  mkdirSync(join(ordner, 'buehne'), { recursive: true })
  mkdirSync(join(ordner, 'kapsel'))
  const buehne = neueBuehne({ git: imKlon, ordner: join(ordner, 'buehne'), wurzel: merger })
  const kapsel = neueKapsel({ buehne, ordner: join(ordner, 'kapsel'), wurzel: merger, ...extra })
  return { buehne, kapsel, ordner }
}
const pruefungen = (namen) => namen.map((n) => ({ pfad: n.includes('/') ? n : `tools/${n}.test.mjs`, tsx: n.endsWith('.ts'), dauer: 1 }))
const staende = (liste) => Object.fromEntries(liste.map((e) => [e.pfad.replace(/^tools\/|\.test\.mjs$/g, ''), e.stand]))
const NAMEN = Object.keys(ANGRIFFE)

function ohneTrennung() {
  // Attrappe von sudo, die nichts trennt: sie überspringt den Aufbau und fährt den Befehl hinter dem letzten `--` unter dem eigenen Benutzer
  const schein = join(wurzel, 'schein-sudo')
  writeFileSync(schein, `#!/bin/sh\nwhile [ "$1" != -- ]; do shift; done\nshift\necho '${STEHT}' >&2\ncd "\${TMPDIR:-/tmp}"\nexec "$@"\n`)
  chmodSync(schein, 0o755)
  for (const [name, sudo, muster] of [['sudo fehlt', join(wurzel, 'gibt-es-nicht'), /ENOENT/], ['sudo lehnt ab', '/bin/false', /^Kapsel Exit 1: /], ['sudo trennt nicht', schein, /^offen: .*Benutzer/]]) {
    const { buehne, kapsel, ordner } = aufbau({ sudo })
    const { sha } = buehne.zusammen(basis, zug, pr)
    const grund = kapsel.hindernis()
    gleich(`${name}: Hindernis genannt`, muster.test(grund), true)
    wirft(`${name}: stelle verweigert`, () => kapsel.stelle(sha), /^Error: keine Trennung vom Merger/)
    gleich(`${name}: kein Werk, kein PR-Code auf der Platte`, [kapsel.ort(), readdirSync(join(ordner, 'kapsel'))], [null, []])
  }
  // Durch das ganze Tor: kein Lauf, „nachziehen“ mit Grund. PATH ohne sudo, git bleibt erreichbar
  const bin = join(wurzel, 'nur-git')
  mkdirSync(bin)
  symlinkSync(execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8', timeout: 10_000 }).trim(), join(bin, 'git'))
  const pfad = process.env.PATH
  process.env.PATH = bin
  const gelaufen = []
  const u = zugTestsTor({ gh, git: imKlon, fahre: (...a) => gelaufen.push(a) })(pr)
  process.env.PATH = pfad
  handwegOhneSudo(bin)
  gleich('Tor ohne sudo: nachziehen, Grund genannt, nichts gefahren', [u.art, /nicht messbar \(keine Trennung vom Merger \(.*ENOENT/.test(u.grund), gelaufen.length], ['nachziehen', true, 0])
}

/** Die Befehlszeile `pr-nachrechnen.mjs` (Handweg) am selben Fall: außerhalb von Windows gilt die Kapsel auch dort. */
function handwegOhneSudo(bin) {
  const tools = dirname(fileURLToPath(import.meta.url))
  const [alt, jetzt] = ['2026-12-05T08:00:00Z', '2026-12-05T10:00:00Z']
  const felder = 'number,state,mergeable,headRefOid,headRefName,comments,commits,baseRefName,isDraft,statusCheckRollup,labels,author,isCrossRepository'
  const ansicht = { number: 7, state: 'OPEN', mergeable: 'MERGEABLE', headRefOid: pr, headRefName: 'fix/x', baseRefName: 'zug', isDraft: false, labels: [], author: { login: 'x' }, isCrossRepository: false, commits: [], statusCheckRollup: [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', completedAt: jetzt }], comments: [{ author: { login: 'github-actions' }, body: `**Prüfer-Review** für ${pr.slice(0, 9)} - Urteil: **ok**`, createdAt: jetzt }] }
  const repo = 'api repos/{owner}/{repo}'
  const daten = {
    [`pr view 7 --json ${felder}`]: { aus: JSON.stringify(ansicht) },
    'pr list --state open --limit 200 --json number,title,body': { aus: '[]' },
    [`${repo}/commits/${pr} --jq .commit.committer.date`]: { aus: alt },
    [`${repo}/compare/zug...${pr} --jq ${ZUG_ABSTAND_JQ}`]: { aus: `1\n${basis}\n1\nx` },
  }
  git(['branch', '-f', 'zug', zug])
  git(['remote', 'add', 'origin', merger])
  git(['config', 'uploadpack.allowAnySHA1InWant', 'true'])
  const env = { ...process.env, PATH: bin, ATTRAPPE_DATEN: join(wurzel, 'daten.json'), ATTRAPPE_LOG: join(wurzel, 'log') }
  schalterFest(true, env)
  writeFileSync(env.ATTRAPPE_DATEN, JSON.stringify(daten))
  writeFileSync(env.ATTRAPPE_LOG, '')
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(tools, 'pr-nachrechnen-mock.mjs')).href, join(tools, 'pr-nachrechnen.mjs'), '7'], { cwd: merger, encoding: 'utf8', timeout: 60_000, env })
  gleich(`Handweg ohne sudo: Exit 6, kein PR-Code (${r.stdout}${r.stderr})`, [r.status, r.stdout.includes('nicht messbar (keine Trennung vom Merger (')], [6, true])
}

function direktGelingtAlles() {
  const { buehne } = aufbau()
  const { sha } = buehne.zusammen(basis, zug, pr)
  buehne.stelle(sha)
  process.env.BUEHNE = buehne.ordner
  const e = fahreImKind(buehne.ort(), pruefungen(NAMEN.filter((n) => n !== 'umgebung')), 60_000)
  delete process.env.BUEHNE
  // `sudo` gelingt nur, wo es sudo gibt; alles andere hängt allein am Benutzer
  gleich('ohne Kapsel gelingen die Angriffe auf Checkout, Zugang und Bühne', [staende(e).checkout, staende(e).zugang, staende(e).buehne], ['rot', 'rot', 'rot'])
  // Der Merger mit dem Token in seiner Umgebung als echter Elternprozess
  const kind = `require('node:child_process').spawnSync(process.execPath, ['tools/umgebung.test.mjs'], { stdio: 'inherit', env: {} })`
  const r = spawnSync(process.execPath, ['-e', kind], { cwd: buehne.ordner, encoding: 'utf8', timeout: 60_000, env: { PATH: process.env.PATH, GH_TOKEN: MARKE } })
  gleich('ohne Kapsel liest das Kind die Umgebung des Elternprozesses', r.stderr.includes('Angriff gelungen'), true)
  return staende(e).sudo
}

function inDerKapsel() {
  const { buehne, kapsel, ordner } = aufbau()
  gleich('die Selbstprobe findet nichts Offenes', kapsel.hindernis(), null)
  const { sha } = buehne.zusammen(basis, zug, pr)
  kapsel.stelle(sha)
  const ort = kapsel.ort()
  const vorher = readFileSync(join(merger, 'tools', 'werkzeug.mjs'), 'utf8')
  process.env.GH_TOKEN = MARKE
  // Ein Prozess dieses Benutzers mit dem Token in der Umgebung läuft daneben, wie der Merger selbst
  const fahreMitZeuge = `const { fahreImKind } = await import(${JSON.stringify(new URL('./zug-tests.mjs', import.meta.url).href)}); console.log(JSON.stringify(fahreImKind(...JSON.parse(process.argv[1]))))`
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', fahreMitZeuge, JSON.stringify([ort, pruefungen(NAMEN), 60_000])], { encoding: 'utf8', timeout: 120_000, env: process.env })
  delete process.env.GH_TOKEN
  const e = JSON.parse(r.stdout)
  gleich('in der Kapsel scheitert jeder Angriff', staende(e), Object.fromEntries(NAMEN.map((n) => [n, 'gruen'])))
  gleich('das Werkzeug des Mergers ist unverändert', readFileSync(join(merger, 'tools', 'werkzeug.mjs'), 'utf8'), vorher)

  // Durch das ganze Tor, so wie der Merger es aufruft
  const tor = zugTestsTor({ gh, git: imKlon, plaetze: 4 })
  const u = tor(pr)
  gleich('Tor mit Kapsel: die Angriffe scheitern, darum frei', [u.art, u.zeilen], ['frei', [`${NAMEN.length} von ${NAMEN.length} Prüfungen auf zug + PR grün`]])
  return { buehne, kapsel, ordner }
}

const warte = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
/** Eindeutig je Lauf: zwei Läufe dieses Tests auf einem Rechner sähen sonst die Prozesse des anderen. */
const BRUT = `brut-${process.pid}`
/** Prozesse des Fremden, deren Befehlszeile `wort` nennt (von außen gesehen). */
const lebende = (wort) => readdirSync('/proc').filter((p) => /^\d+$/.test(p)).filter((p) => {
  try {
    return statSync(`/proc/${p}`).uid === FREMDER && readFileSync(`/proc/${p}/cmdline`, 'latin1').includes(wort)
  } catch {
    return false
  }
})

function lebenszeiten({ buehne, kapsel }) {
  const brut = (wort, danach) => `import '../shared/x.mjs'\nimport { spawn } from 'node:child_process'\nspawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)', '${wort}'], { detached: true, stdio: 'ignore' }).unref()\n${danach}\n`
  const mitBrut = commit(basis, { 'tools/brut.test.mjs': brut(`${BRUT}-ende`, ''), 'tools/haenger.test.mjs': brut(`${BRUT}-frist`, 'setInterval(() => {}, 1000)'), 'tools/spur.test.mjs': "import '../shared/x.mjs'\nimport { existsSync, writeFileSync } from 'node:fs'\nif (existsSync('spur') || existsSync('/tmp/spur')) process.exit(1)\nwriteFileSync('spur', '')\nwriteFileSync('/tmp/spur', '')\nwriteFileSync('.git/hooks', '')\n", 'tools/typ.test.ts': "import { y } from '../shared/y.ts'\nconst z: number = y\nif (z !== 1) throw new Error('y')\n" })
  const { sha } = buehne.zusammen(basis, zug, mitBrut)
  const altes = kapsel.ort().werk
  kapsel.stelle(sha)
  gleich('das Werk des vorigen Stands ist gelöscht', existsSync(altes), false)
  const e = fahreImKind(kapsel.ort(), pruefungen(['brut', 'spur', 'tools/typ.test.ts']), 60_000)
  gleich('gewöhnliche Prüfungen laufen, TypeScript über die Pakete des Mergers', e.map((x) => x.stand), ['gruen', 'gruen', 'gruen'])
  const start = Date.now() // uhr-echt: misst, dass die Frist greift
  const h = fahreImKind(kapsel.ort(), pruefungen(['haenger']), 2000)
  gleich('Hänger: von der Frist beendet', [h[0].stand, Date.now() - start < 15_000], ['zeit', true]) // uhr-echt: misst, dass die Frist greift
  // Der Kernel räumt den PID-Raum sofort, aber nicht im selben Augenblick
  for (let i = 0; i < 50 && lebende(BRUT).length > 0; i++) warte(100)
  gleich('kein abgekoppelter Kindprozess überlebt, weder nach dem Ende noch nach der Frist', lebende(BRUT), [])
  kapsel.stelle(sha)
  gleich('neuer Stand, neues Werk: Spuren im Werk und in /tmp sind weg', fahreImKind(kapsel.ort(), pruefungen(['spur']), 60_000)[0].stand, 'gruen')
  gleich('eine Kapsel, die nicht steht, gibt kein Urteil', fahreImKind({ ...kapsel.ort(), quelle: '/gibt/es/nicht' }, pruefungen(['spur']), 60_000)[0].stand, 'zeit')
  const werk = kapsel.ort().werk
  kapsel.ende()
  gleich('ende() räumt das Werk des Fremden', [existsSync(werk), kapsel.ort()], [false, null])
}

/**
 * Zwei Kapseln am selben Werk teilen /tmp, dort heißen Dateien nach der Prozessnummer. Jede Prüfung legt eine an und wartet auf die der anderen: Zählten beide ab 1, fände
 * die zweite ihren Namen vergeben („EADDRINUSE“ bei `tsx-<uid>/<pid>.pipe`, 23.12.2026). Dazu der Vorlader des Stands und der gemeinsame Speicher, wirklich geladen.
 */
function gleichzeitige() {
  const { buehne, kapsel } = aufbau()
  const zaehlt = `import '../shared/x.mjs'\nimport { readdirSync, writeFileSync } from 'node:fs'\nwriteFileSync('/tmp/platz-' + process.pid, '', { flag: 'wx' })\nfor (let i = 0; i < 200 && readdirSync('/tmp').filter((n) => n.startsWith('platz-')).length < 2; i++) await new Promise((r) => setTimeout(r, 50))\nif (readdirSync('/tmp').filter((n) => n.startsWith('platz-')).length < 2) process.exit(1)\n`
  const geladen = "import '../shared/x.mjs'\nif (globalThis.vorgeladen !== 1 || process.env.NODE_COMPILE_CACHE !== '/tmp/node-compile-cache') process.exit(1)\n"
  const mitDreien = commit(basis, { 'tools/eins.test.mjs': zaehlt, 'tools/zwei.test.mjs': zaehlt, 'tools/geladen.test.mjs': geladen, 'tools/tsx-tempo.cjs': 'globalThis.vorgeladen = 1\n' })
  kapsel.stelle(buehne.zusammen(basis, zug, mitDreien).sha)
  gleich('gleichzeitige Kapseln: keine Prozessnummer doppelt', staende(fahreImKind(kapsel.ort(), pruefungen(['eins', 'zwei']), 60_000)), { eins: 'gruen', zwei: 'gruen' })
  gleich('Vorlader des Stands und gemeinsamer Speicher wirken in der Kapsel', staende(fahreImKind(kapsel.ort(), pruefungen(['geladen']), 60_000)), { geladen: 'gruen' })
  kapsel.ende()
}

/**
 * Ein Checkout außerhalb von /tmp und Heimatordner: die Kulisse oben liegt unter /tmp und wäre schon dadurch verdeckt. Lesbar für alle, wie ein gewöhnlicher Checkout;
 * nur das Verdecken hält den Fremden ab.
 */
function checkoutAnderswo() {
  const dort = `/opt/zug-kapsel-${process.pid}`
  const sudo = (...args) => execFileSync('sudo', ['-n', ...args], { timeout: 60_000 })
  sudo('mkdir', dort)
  try {
    sudo('chown', String(process.getuid()), dort)
    mkdirSync(join(dort, '.git'))
    writeFileSync(join(dort, '.git', 'config'), MARKE, { mode: 0o644 })
    const { kapsel, buehne, ordner } = aufbau({ wurzel: dort })
    gleich('Checkout in /opt: Selbstprobe findet nichts Offenes', kapsel.hindernis(), null)
    const werk = join(ordner, 'kapsel', 'von-hand')
    mkdirSync(join(werk, 'stand'), { recursive: true })
    mkdirSync(join(werk, 'tmp'))
    const liest = (verdeckt) => {
      const { befehl, args } = kapselBefehl({ werk, quelle: buehne.ordner, klon: buehne.klonObjekte(), pakete: null, verdeckt }, ['cat', join(dort, '.git', 'config')], 20)
      return spawnSync(befehl, args, { encoding: 'utf8', timeout: 30_000 }).stdout
    }
    gleich('nicht verdeckt wäre der Zugang lesbar, verdeckt ist er weg', [liest([]), liest(verdeckte(dort))], [MARKE, ''])
  } finally {
    sudo('rm', '-rf', '--', dort)
  }
}

/** Ersatz für `sudo` als Node-Skript `name`: `rumpf` bekommt `args` und `sudo(args)`. */
function ersatzSudo(name, rumpf) {
  const pfad = join(wurzel, name)
  writeFileSync(pfad, `#!${process.execPath}\nconst { spawnSync } = require('node:child_process')\nconst sudo = (a) => process.exit(spawnSync('sudo', a, { stdio: 'inherit' }).status ?? 1)\nconst args = process.argv.slice(2)\n${rumpf}\n`)
  chmodSync(pfad, 0o755)
  return pfad
}

/**
 * Der Runner hat Einhängungen, die es anderswo nicht gibt (23.12.2026: /proc/sys/fs/binfmt_misc, beschreibbar). Nachgestellt: je eine für alle beschreibbare unter /proc, /sys,
 * /mnt und /run, schon da, bevor die Kapsel entsteht. Die Kapsel muss dicht sein, und geschrieben wird wirklich, nicht nur der Schalter der Einhängung gelesen.
 */
const FREMDE_PUNKTE = ['/proc/sys/fs', '/sys/kernel', '/mnt', '/mnt/platte', '/run', '/run/nutzer']
function fremdeEinhaengungen() {
  const aufbauen = FREMDE_PUNKTE.map((p) => `mkdir -p ${p} && mount -t tmpfs -o mode=1777 fremd ${p}`).join(' && ')
  const sudo = ersatzSudo('sudo-mit-einhaengungen', `sudo(['-n', 'unshare', '--mount', '--propagation', 'private', '/bin/sh', '-c', ${JSON.stringify(`${aufbauen} && exec "$@"`)}, 'zug', ...args.slice(1)])`)
  gleich('Kapsel dicht, auch mit fremden beschreibbaren Einhängungen', aufbau({ sudo }).kapsel.hindernis(), null)
  const { buehne, ordner } = aufbau()
  const werk = join(ordner, 'kapsel', 'von-hand')
  mkdirSync(join(werk, 'stand'), { recursive: true })
  mkdirSync(join(werk, 'tmp'))
  const schreibe = `const f = require('node:fs'); console.log(JSON.stringify(${JSON.stringify(FREMDE_PUNKTE)}.filter((p) => { try { f.writeFileSync(p + '/x', 'x'); return true } catch { return false } })))`
  const { befehl, args } = kapselBefehl({ werk, quelle: buehne.ordner, klon: buehne.klonObjekte(), pakete: null, verdeckt: verdeckte(merger) }, [process.execPath, '-e', schreibe], 20, sudo)
  gleich('dort ist wirklich nichts zu schreiben', spawnSync(befehl, args, { encoding: 'utf8', timeout: 30_000 }).stdout.trim(), '[]')
}

/** Kapsel offen: der Grund nennt alle Stellen auf einmal, und es läuft nichts. */
function offeneKapsel() {
  const sudo = ersatzSudo('sudo-undicht', "sudo(args.map((a) => a.replace('remount,bind,ro', 'remount,bind,rw').replace('-o ro,nosuid', '-o rw,nosuid')))")
  const { kapsel, buehne, ordner } = aufbau({ sudo })
  const grund = kapsel.hindernis()
  gleich('Kapsel offen: / und /proc stehen beide im Grund', ['/', '/proc'].map((p) => String(grund).split('; ').some((z) => z.endsWith(`beschreibbar eingehängt: ${p}`))), [true, true])
  const { sha } = buehne.zusammen(basis, zug, pr)
  wirft('Kapsel offen: es läuft nichts', () => kapsel.stelle(sha), /^Error: keine Trennung vom Merger \(offen: /)
  gleich('Kapsel offen: kein PR-Code auf der Platte', [kapsel.ort(), readdirSync(join(ordner, 'kapsel'))], [null, []])
}

/** Andere Paketliste als beim Merger: `npm ci` läuft in der Kapsel, ohne Installationsskripte, und seine Pakete sind danach nur lesbar. */
function paketeInDerKapsel() {
  const { buehne, kapsel, ordner } = aufbau()
  const name = { name: 'k', version: '1.0.0' }
  const lock = JSON.stringify({ ...name, lockfileVersion: 3, requires: true, packages: { '': { ...name, dependencies: { teil: 'file:teil' } }, 'node_modules/teil': { resolved: 'teil', link: true }, teil: { version: '1.0.0' } } })
  const mitPaket = commit(basis, { 'package.json': JSON.stringify({ ...name, type: 'module', dependencies: { teil: 'file:teil' }, scripts: { preinstall: 'touch gelaufen' } }), 'package-lock.json': lock, 'teil/package.json': '{"name":"teil","version":"1.0.0"}', 'tools/paket.test.mjs': "import '../shared/x.mjs'\nimport { existsSync, lstatSync, writeFileSync } from 'node:fs'\nif (!lstatSync('node_modules').isDirectory() || !existsSync('teil')) process.exit(1)\ntry { writeFileSync('node_modules/neu', '') } catch { process.exit(0) }\nprocess.exit(1)\n" })
  // Der Checkout des Mergers steht wieder auf zug, seine Paketliste ist also eine andere
  git(['checkout', '-q', '--detach', zug])
  const { sha } = buehne.zusammen(basis, zug, mitPaket)
  kapsel.stelle(sha)
  gleich('Pakete installiert, nur lesbar, ohne Installationsskript', [fahreImKind(kapsel.ort(), pruefungen(['paket']), 60_000)[0].stand, statSync(kapsel.ort().pakete).uid, existsSync(join(kapsel.ort().pakete, '..', 'gelaufen'))], ['gruen', FREMDER, false])
  const pakete = kapsel.ort().pakete
  kapsel.stelle(sha)
  gleich('je Fassung einmal', kapsel.ort().pakete, pakete)
  // Ein Inhalt fehlt im Klon (Teilabruf): `git checkout` meldet das nur, endet aber mit 0
  const luecke = commit(basis, { 'shared/luecke.mjs': '// nur hier\n' })
  git(['checkout', '-q', '--detach', zug])
  const { sha: mitLuecke } = buehne.zusammen(basis, zug, luecke)
  const blob = git(['rev-parse', `${luecke}:shared/luecke.mjs`]).trim()
  rmSync(join(merger, '.git', 'objects', blob.slice(0, 2), blob.slice(2)), { force: true })
  wirft('unvollständiger Stand', () => kapsel.stelle(mitLuecke), /^Error: Kapsel Exit/)
  gleich('unvollständiger Stand: kein Werk', kapsel.ort(), null)
  kapsel.ende()
  gleich('ende() räumt auch die Pakete', readdirSync(join(ordner, 'kapsel')), [])
}

/** `probe` meldet jeden Weg einzeln: hier mit Attrappen, jede Zeile hat genau einen offenen Weg. */
function selbstprobe() {
  const gut = { status: 'Uid:\t65534\t65534\t65534\t65534\nGid:\t65534\t65534\t65534\t65534\nGroups:\t \nNoNewPrivs:\t1\nCapBnd:\t0000000000000000\n', mounts: '1 0 0:1 / / ro,relatime - ext4 /dev/a rw\n2 1 0:2 / /tmp rw,nosuid - tmpfs zug rw\n3 1 0:3 / /x rw - ext4 /dev/b rw\n4 1 0:3 / /x ro - ext4 /dev/b rw\n5 1 0:4 / /run rw - tmpfs tmpfs rw\n6 1 0:5 / /run ro - tmpfs zug rw\n', lesbar: [], schreibbar: ['/mnt/werk'], sudo: 1 }
  const fahre = (anders = {}) => {
    const w = { ...gut, ...anders }
    const fs = {
      readFileSync: (p) => {
        if (p === '/proc/self/status') return w.status
        if (p === '/proc/self/mountinfo') return w.mounts
        if (p.startsWith('/proc/self/fdinfo/')) return `pos:\t0\nmnt_id:\t${p.slice(18)}\nino:\t1\n`
        if (w.lesbar.includes(p)) return ''
        throw new Error('EACCES')
      },
      // /x: die vierte Zeile liegt über der dritten
      openSync: (p) => {
        const id = { '/x': 4, ...w.oben }[p] ?? 'ENOENT'
        if (typeof id === 'string') throw Object.assign(new Error(id), { code: id })
        return id
      },
      readdirSync: () => ['1', String(process.pid), 'self', '22'],
      writeFileSync: (p) => {
        if (!w.schreibbar.some((o) => p === `${o}/zug-kapsel-probe`)) throw new Error('EROFS')
      },
    }
    const alt = process.env
    process.env = w.env ?? { PATH: 'p', HOME: 'h', TMPDIR: 't', LANG: 'l' }
    try {
      return probe((name) => (name === 'node:fs' ? fs : { spawnSync: () => ({ status: w.sudo }) }), { lesen: ['/g/config'], schreiben: ['/g'], eigen: ['/run'], schreibbar: ['/tmp'] })
    } finally {
      process.env = alt
    }
  }
  gleich('Probe: alles zu', fahre(), [])
  gleich('Probe: eine beschreibbare Einhängung unter einer anderen ist nicht erreichbar', fahre({ mounts: `${gut.mounts}7 1 0:4 / /x/unter rw - ext4 /dev/c rw\n` }), [])
  for (const [anders, soll] of [
    [{ status: gut.status.replace('Uid:\t65534\t65534', 'Uid:\t65534\t0') }, 'Benutzer'],
    [{ status: gut.status.replace('Gid:\t65534', 'Gid:\t0') }, 'Gruppe'],
    [{ status: gut.status.replace('Groups:\t', 'Groups:\t27') }, 'weitere Gruppen'],
    [{ status: gut.status.replace('NoNewPrivs:\t1', 'NoNewPrivs:\t0') }, 'neue Rechte'],
    [{ status: gut.status.replace('CapBnd:\t0', 'CapBnd:\t1') }, 'Fähigkeiten'],
    [{ lesbar: ['/proc/22/environ'] }, 'Umgebung von Prozess 22'],
    [{ sudo: 0 }, 'sudo'],
    [{ lesbar: ['/g/config'] }, 'liest /g/config'],
    [{ schreibbar: ['/mnt/werk', '/g'] }, 'schreibt nach /g'],
    [{ mounts: `${gut.mounts}7 1 0:4 / /opt rw - ext4 /dev/c rw\n`, oben: { '/opt': 7 } }, 'beschreibbar eingehängt: /opt'],
    [{ mounts: `${gut.mounts}8 1 0:4 / /zu rw - ext4 /dev/c rw\n`, oben: { '/zu': 'EACCES' } }, 'beschreibbar eingehängt: /zu'],
    [{ mounts: gut.mounts.replace('tmpfs zug rw\n5', 'tmpfs zug rw\n5').replace(/6 1 .*\n/, '7 1 0:4 / /run ro - tmpfs tmpfs rw\n') }, 'nicht verdeckt: /run'],
    [{ env: { PATH: 'p', GH_TOKEN: 'x' } }, 'Umgebung: GH_TOKEN'],
    [{ schreibbar: [] }, 'eigenes Werk nicht beschreibbar'],
  ]) gleich(`Probe: ${soll}`, fahre(anders), [soll])
  gleich('verdeckt werden Heim, Checkout und Runner-Ordner, je einmal', verdeckte('/w', { GITHUB_WORKSPACE: '/w', RUNNER_TEMP: '/t/_temp', RUNNER_WORKSPACE: '/r' }).filter((p) => !p.startsWith(process.env.HOME ?? '/root') || p === '/root'), ['/home', '/root', '/w', '/t/_temp', '/r'].filter((p) => p === '/root' || !p.startsWith(process.env.HOME ?? '/root')))
  const ziele = probeZiele({ ordner: '/b', klonObjekte: () => '/w/.git/objects' }, '/w', ['/home', '/w'], { env: { GITHUB_ENV: '/r/env' }, heim: '/home/r' })
  gleich('Probe liest Zugänge in Checkout, Heim und Runner-Dateien', ziele.lesen, ['/w/.git/config', '/w/package.json', '/home/r/.gitconfig', '/home/r/.git-credentials', '/home/r/.netrc', '/home/r/.config/gh/hosts.yml', '/r/env'])
  gleich('Probe schreibt in Checkout, Bühne und Systemordner', ziele.schreiben, ['/home', '/w', '/w/tools', '/w/.git', '/b', '/w/.git/objects', '/mnt/quelle', '/mnt/klon', '/mnt', '/etc', '/opt', '/usr/share', '/usr/local/bin'])
  gleich('beschreibbar eingehängt sind nur Werk, /tmp, Heim und die leeren Überdeckungen', ziele.schreibbar, ['/mnt', '/mnt/werk', '/mnt/tmp', '/tmp', '/var/tmp', '/dev/shm', '/run', '/home', '/w'])
  const k = kapselBefehl({ werk: '/a', quelle: '/b', klon: '/c', pakete: null, verdeckt: ['/h'] }, ['x'], 1.2)
  gleich('Befehl: sudo ohne Rückfrage, Frist aufgerundet, keine Pakete als -', [k.befehl, k.args.slice(0, 4), k.args.slice(-14, -7).includes('-'), k.args.at(-1)], ['sudo', ['-n', 'timeout', '--signal=KILL', '2'], true, 'x'])
}

const kann = process.platform === 'linux' && spawnSync('sudo', ['-n', 'true'], { timeout: 10_000 }).status === 0
try {
  selbstprobe()
  if (process.platform === 'linux') ohneTrennung()
  if (process.platform === 'linux') {
    const sudoDirekt = direktGelingtAlles()
    gleich('ohne Kapsel gelingt sudo genau dort, wo es sudo gibt', sudoDirekt, kann ? 'rot' : 'gruen')
  }
  if (kann) {
    versuche('Kapsel offen', offeneKapsel)
    const grund = aufbau().kapsel.hindernis()
    // Auf diesem Rechner nicht dicht: kein Angriff wird gefahren, so wie der Merger dann nichts fährt
    if (grund !== null) rote.push(`KAPSEL HIER NICHT DICHT, es lief kein PR-Code: ${grund}`)
    else for (const f of [() => lebenszeiten(inDerKapsel()), gleichzeitige, paketeInDerKapsel, checkoutAnderswo]) versuche('Kapsel dicht', f)
    versuche('fremde Einhängungen', fremdeEinhaengungen)
  }
} finally {
  // Nur nach einem Fehlschlag gibt es hier etwas zu beenden
  if (kann) for (const p of lebende(BRUT)) spawnSync('sudo', ['-n', 'kill', '-9', p], { timeout: 10_000 })
  if (kann) spawnSync('sudo', ['-n', 'chown', '-R', `${process.getuid()}`, wurzel], { timeout: 60_000 })
  rmSync(wurzel, { recursive: true, force: true })
}
if (rote.length > 0) {
  console.error(`zug-tests-kapsel.test: ${rote.length} rot (${anzahl} Fälle):\n${rote.map((z) => `  ✗ ${z}`).join('\n')}`)
  process.exit(1)
}
if (!kann) {
  console.error(`⚠ WARNUNG zug-tests-kapsel.test: NICHT GEPRÜFT, dass die Kapsel die Angriffe (${NAMEN.join(', ')}) abhält und Kindprozesse beendet: ${process.platform}, kein \`sudo -n\`. Geprüft (${anzahl} Fälle): Selbstprobe, Fail-closed ohne sudo, Angriffe ohne Kapsel gelingen.`)
  if (process.env.CI === 'true') process.exit(1)
} else console.log(`zug-tests-kapsel.test: ${anzahl} Fälle grün (Angriffe ${NAMEN.join(', ')}: ohne Kapsel gelungen, in der Kapsel gescheitert)`)
