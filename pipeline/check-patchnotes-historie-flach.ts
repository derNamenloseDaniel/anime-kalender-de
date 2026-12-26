import { execFileSync, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { holeHistorie } from '../tools/check-logic-historie.mjs'
import { PATCHNOTES_ORDNER } from './lib/patchnotes.ts'

/**
 * Flacher PR-Checkout (17.10.2026, PR 1433): `check:logic` fährt Prüfungen parallel, und ein `git fetch` in einer davon scheitert an
 * `.git/shallow.lock` der nächsten; dann bekamen alle Einträge „heute“. Hier: Wegwerf-Repos mit Remote und flachem Klon.
 * Die Prüfungen holen nichts selbst; die Historie holt einmal `tools/check-logic-historie.mjs` vor dem Pool.
 */
let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = fileURLToPath(new URL('..', import.meta.url))
const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx/esm')).href
const ORDNER = PATCHNOTES_ORDNER

const gitIn = (cwd: string, tag: string | undefined, ...a: string[]): string =>
  execFileSync('git', a, { cwd, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, ...(tag && { GIT_AUTHOR_DATE: `${tag}T12:00:00+02:00`, GIT_COMMITTER_DATE: `${tag}T12:00:00+02:00` }) } })

function schreibe(ordner: string, pfad: string, inhalt: string): void {
  if (pfad.includes('/')) mkdirSync(`${ordner}/${pfad.slice(0, pfad.lastIndexOf('/'))}`, { recursive: true })
  writeFileSync(`${ordner}/${pfad}`, inhalt)
}

function bucheIn(ordner: string, tag: string, dateien: Record<string, string>): void {
  for (const [pfad, inhalt] of Object.entries(dateien)) schreibe(ordner, pfad, inhalt)
  gitIn(ordner, tag, 'add', '-A')
  gitIn(ordner, tag, 'commit', '-q', '--allow-empty', '-m', `stand ${tag}`)
}

/** Drei Highlights ohne `datum`, an drei Tagen angelegt (12., 13., 14.10.); auf „heute“ fallen sie auf einen Tag und sprengen die Grenze von zwei. */
const eintrag = (text: string): string => `kategorie: bugfix\nhighlight: true\ntext: ${text}\n`

/** Origin mit Basis (drei Commits) und Zweig `pr` darauf; `aenderung` ist der PR-Commit (15.10.). Rückgabe: Origin. */
function baueOrigin(aenderung: Record<string, string> | null, ): string {
  const origin = mkdtempSync(`${tmpdir()}/historie-flach-o-`)
  gitIn(origin, undefined, 'init', '-q', '-b', 'main')
  gitIn(origin, undefined, 'config', 'user.email', 'x@x')
  gitIn(origin, undefined, 'config', 'user.name', 'x')
  bucheIn(origin, '2026-10-12', { [`${ORDNER}/e12.yaml`]: eintrag('Zwölf') })
  bucheIn(origin, '2026-10-13', { [`${ORDNER}/e13.yaml`]: eintrag('Dreizehn') })
  bucheIn(origin, '2026-10-14', { [`${ORDNER}/e14.yaml`]: eintrag('Vierzehn') })
  gitIn(origin, undefined, 'checkout', '-q', '-b', 'pr')
  if (aenderung) bucheIn(origin, '2026-10-15', aenderung)
  return origin
}

/** Flacher Klon (Tiefe 1) des Zweigs `pr`, wie ihn `actions/checkout` in der PR-Kette anlegt. */
function flacherKlon(origin: string): string {
  const klon = mkdtempSync(`${tmpdir()}/historie-flach-k-`)
  gitIn(klon, undefined, 'clone', '-q', '--depth=1', '--branch', 'pr', pathToFileURL(origin).href, '.')
  return klon
}

function lauf(cwd: string, datei: string, args: string[] = [], env: Record<string, string> = {}): { status: number | null; aus: string } {
  const r = spawnSync(process.execPath, ['--import', tsx, datei, ...args], { cwd, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 120_000 })
  return { status: r.status, aus: `${r.stdout}${r.stderr}` }
}

/** Jeder Fall bekommt sein eigenes Paar Origin/Klon und räumt es auf. */
function imFlachenKlon<T>(aenderung: Record<string, string> | null, tun: (klon: string, origin: string) => T): T {
  const origin = baueOrigin(aenderung)
  const klon = flacherKlon(origin)
  try {
    return tun(klon, origin)
  } finally {
    rmSync(klon, { recursive: true, force: true })
    rmSync(origin, { recursive: true, force: true })
  }
}

const sperren = (klon: string): void => writeFileSync(`${klon}/.git/shallow.lock`, '')
const modul = new URL('./lib/patchnotes.ts', import.meta.url).href
const CODE = `import { leseAuslieferbarePatchnotes } from ${JSON.stringify(modul)}\nconsole.log('TAGE', leseAuslieferbarePatchnotes().map((n) => n.datum).join())`
const auslieferung = (ordner: string) => lauf(ordner, '--input-type=module', ['--eval', CODE])
const umschreiben = { [`${ORDNER}/e13.yaml`]: eintrag('Dreizehn überarbeitet') }
const TAGE = 'TAGE 2026-10-14,2026-10-13,2026-10-12'

// Der Anlagetag kommt aus der geholten Historie, nie „heute“; ein späteres Umschreiben ändert ihn nicht.
const geholt = imFlachenKlon(umschreiben, (klon) => ({ warnung: holeHistorie(klon), lauf: auslieferung(klon) }))
pruefe('Historie: holeHistorie macht den flachen Klon vollständig (keine Warnung)', geholt.warnung === null, geholt.warnung)
pruefe('Historie: die Tage kommen aus der Historie, auch beim umgeschriebenen Eintrag → Exit 0', geholt.lauf.status === 0 && geholt.lauf.aus.includes(TAGE), geholt.lauf)

// Gescheitertes Holen bleibt sichtbar: Sperre → Warnung mit Grund, danach bricht die Datumsauflösung laut ab.
const gesperrt = imFlachenKlon(null, (klon) => {
  sperren(klon)
  return { warnung: holeHistorie(klon), lauf: auslieferung(klon) }
})
pruefe('Historie: bei gehaltener Sperre gibt holeHistorie eine Warnung mit dem Grund zurück', gesperrt.warnung?.includes('Historie nicht geholt') === true && gesperrt.warnung.includes('shallow.lock'), gesperrt.warnung)
pruefe('Historie: danach bricht die Auslieferung ab statt alle Einträge auf „heute“ zu setzen', gesperrt.lauf.status !== 0 && gesperrt.lauf.aus.includes('Error: git-Historie nicht lesbar:') && !gesperrt.lauf.aus.includes('TAGE'), gesperrt.lauf)

// Unlesbare Historie darf nicht als „heute“ durchgehen: dem Origin (lose Objekte) fehlt ein Wurzelbaum, `git log` scheitert.
const kaputt = imFlachenKlon(umschreiben, (_klon, origin) => {
  const wurzelbaum = gitIn(origin, undefined, 'rev-parse', 'HEAD~2^{tree}').trim()
  const objekt = `${origin}/.git/objects/${wurzelbaum.slice(0, 2)}/${wurzelbaum.slice(2)}`
  chmodSync(objekt, 0o666)
  rmSync(objekt)
  return auslieferung(origin)
})
pruefe('Historie: fehlt ein Objekt, meldet die Auslieferung das statt „heute“', kaputt.status !== 0 && kaputt.aus.includes('Error: git-Historie nicht lesbar:') && !kaputt.aus.includes('TAGE'), kaputt)

// Verdrahtung: der Runner holt die Historie vor den Prüfungen. Kulisse: flacher Klon mit den Runner-Dateien und einer Prüfung, die bei flachem Klon rot ist.
const RUNNER = ['check-logic-alle', 'lauf-tempo', 'arbeiterpool', 'netz-exit', 'ergebnis-muster', 'check-logic-vollstaendig', 'sperre-umgebung', 'git-stand-wache', 'check-logic-historie', 'bau-umgebung', 'liste-pruefen', 'pr-basis', 'ratsche-main', 'pruefung-ort', 'tests-teil', 'temp-lauf']
const PRUEFUNG = "import { execFileSync } from 'node:child_process'\nconst flach = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).trim()\nconsole.log('flach:', flach)\nprocess.exit(flach === 'true' ? 1 : 0)\n"
function runnerLauf(mitSperre: boolean, name = 'check:bestand'): { status: number | null; aus: string } {
  const runnerKulisse = mkdtempSync(`${tmpdir()}/historie-flach-r-`)
  const runnerKlon = mkdtempSync(`${tmpdir()}/historie-flach-rk-`)
  const aussen = mkdtempSync(`${tmpdir()}/historie-flach-ra-`)
  try {
    gitIn(runnerKulisse, undefined, 'init', '-q', '-b', 'main')
    gitIn(runnerKulisse, undefined, 'config', 'user.email', 'x@x')
    gitIn(runnerKulisse, undefined, 'config', 'user.name', 'x')
    mkdirSync(`${runnerKulisse}/tools`)
    for (const datei of [...RUNNER.map((d) => `${d}.mjs`), 'bestand-sperre.cjs']) copyFileSync(`${wurzel}tools/${datei}`, `${runnerKulisse}/tools/${datei}`)
    bucheIn(runnerKulisse, '2026-10-12', { 'package.json': '{"name":"kulisse","type":"module","scripts":{}}\n', 'tools/pruefung.mjs': PRUEFUNG, 'tools/liste.txt': 'tools/pruefung.mjs\n' })
    bucheIn(runnerKulisse, '2026-10-13', { 'tools/zwei.txt': 'x\n' })
    bucheIn(runnerKulisse, '2026-10-14', { 'tools/drei.txt': 'x\n' })
    gitIn(runnerKlon, undefined, 'clone', '-q', '--depth=1', pathToFileURL(runnerKulisse).href, '.')
    writeFileSync(`${runnerKlon}/.git/info/exclude`, 'node_modules\n')
    symlinkSync(`${wurzel}node_modules`, `${runnerKlon}/node_modules`, 'junction')
    if (mitSperre) sperren(runnerKlon)
    const r = spawnSync(process.execPath, [`${runnerKlon}/tools/check-logic-alle.mjs`, 'tools/liste.txt', name], { cwd: aussen, encoding: 'utf8' })
    return { status: r.status, aus: `${r.stdout}${r.stderr}` }
  } finally {
    if (existsSync(`${runnerKlon}/node_modules`)) unlinkSync(`${runnerKlon}/node_modules`)
    for (const o of [runnerKulisse, runnerKlon, aussen]) rmSync(o, { recursive: true, force: true })
  }
}
const runner = runnerLauf(false)
pruefe('Runner: check-logic-alle holt die Historie vor den Prüfungen (Prüfung sieht keinen flachen Klon) → Exit 0', runner.status === 0 && runner.aus.includes('flach: false'), runner)
pruefe('Runner: die Ergebniszeile nennt das Holen der Historie', runner.aus.includes('check:bestand: Historie geholt (flach → vollständig)'), runner)
// Der Weg der CI heißt check:logic (mit Sperre): auch dort kommt die Historie vor dem Pool.
const runnerLogic = runnerLauf(false, 'check:logic')
pruefe('Runner als check:logic: Historie vor den Prüfungen, Ergebniszeile im Lauf → Exit 0', runnerLogic.status === 0 && runnerLogic.aus.includes('flach: false') && runnerLogic.aus.includes('check:logic: Historie geholt (flach → vollständig)'), runnerLogic)
const runnerGesperrt = runnerLauf(true)
pruefe('Runner: scheitert das Holen (Sperre), steht die Warnung mit Grund im Lauf und die Prüfung bleibt rot', runnerGesperrt.status === 1 && runnerGesperrt.aus.includes('Historie nicht geholt') && runnerGesperrt.aus.includes('flach: true'), runnerGesperrt)

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
