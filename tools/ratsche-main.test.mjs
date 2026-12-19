/**
 * Test für tools/ratsche-main.mjs (08.12.2026, Fahrt-PR 6293): PR nach zug misst die Ratschen am Minimum aus eigener Grenzdatei und origin/main.
 * Teil 1 rechnet die Hilfsfunktionen mit einem gespielten git nach, Teil 2 baut PR 6283 in einem Wegwerf-Repo nach und startet
 * tools/shared-ungetestet.mjs wie die Kette (PR-Ereignis, Merge-Commit, Basis zug, flacher Stand ohne origin/main).
 * Aufruf: node tools/ratsche-main.test.mjs
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { schuldsuche } from './zug.mjs'
import { MAIN_HINWEIS, NEU_ZEILE, basisIstZug, holeMain, zufallsPause, minimumGrenzen, mitMainFehlern, netzZeile, ratscheExit, ratscheFehlerExit, vorladeMain, wirksameGrenzen, wirksamOderNull } from './ratsche-main.mjs'

const ZUG = { GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' }
// Die Wiederholungspause (200–800 ms) fällt in den gespielten Fällen weg; Teil 1b prüft die Standardpause eigens.
process.env.RATSCHE_PAUSE_MS = '0'
// Scheinrepo für Teil 1: nur ein `.git`-Ordner, damit gitWurzel ihn findet; git selbst ist gespielt.
const R = mkdtempSync(join(tmpdir(), 'ratsche-main-schein-'))
mkdirSync(join(R, '.git'))
process.on('exit', () => rmSync(R, { recursive: true, force: true }))
const WERKZEUG = join(dirname(fileURLToPath(import.meta.url)), 'shared-ungetestet.mjs')

// ── Teil 1: Hilfsfunktionen ──
assert.equal(basisIstZug(ZUG), true)
assert.equal(basisIstZug({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'main' }), false, 'PR nach main: HEAD^1 ist schon main')
assert.equal(basisIstZug({ GITHUB_EVENT_NAME: 'push', GITHUB_BASE_REF: 'zug' }), false, 'Bestandsbau und Push: kein PR')
assert.deepEqual(minimumGrenzen({ _hinweis: 'x', a: 281, b: 3, neu: 7 }, { _hinweis: 'y', a: 139, b: 9 }), { _hinweis: 'x', a: 139, b: 3, neu: 7 }, 'je Zahl das Minimum, neue Schlüssel und Texte bleiben')
assert.deepEqual(minimumGrenzen({ code: { 'a.mjs': 4, 'b.mjs': 2 } }, { code: { 'a.mjs': 1 } }), { code: { 'a.mjs': 1, 'b.mjs': 2 } }, 'verschachtelt (stumme-pfade, umfang)')
assert.deepEqual(minimumGrenzen({ a: 5 }, null), { a: 5 }, 'Datei fehlt auf main: eigene Grenze')

/** Gespieltes git: `main` = Inhalt der Grenzdatei auf main (null = Datei fehlt), `holbar` = ob ein fetch main bringt. */
function spielGit({ main, da = true, holbar = true, bringt = true }) {
  const aufrufe = []
  let vorhanden = da
  const git = (args) => {
    aufrufe.push(args.join(' '))
    if (args[0] === 'rev-parse') {
      if (!vorhanden) throw new Error('fehlt')
      return 'abc\n'
    }
    if (args[0] === 'fetch') {
      if (!holbar) throw new Error('kein Netz')
      vorhanden = bringt
      return ''
    }
    if (args[0] === 'ls-tree') return main === null ? '' : `${args.at(-1)}\n`
    if (args[0] === 'show') return JSON.stringify(main)
    throw new Error(`unerwartet: ${args.join(' ')}`)
  }
  return { git, aufrufe }
}

const eigen = { gesamt: 2, libGesamt: 281 }
assert.deepEqual(wirksameGrenzen(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: { gesamt: 2, libGesamt: 139 } }).git }), { gesamt: 2, libGesamt: 139 })
assert.equal(wirksameGrenzen(eigen, 't/g.json', { cwd: R, env: {}, git: () => assert.fail('ohne zug kein git') }), eigen, 'ohne Basis zug: eigene Datei')
{
  const s = spielGit({ main: { libGesamt: 139 }, da: false })
  assert.equal(wirksameGrenzen(eigen, 't/g.json', { cwd: R, env: ZUG, git: s.git }).libGesamt, 139, 'flacher Klon: main wird nachgeholt')
  assert.ok(s.aufrufe.some((a) => a.startsWith('fetch --no-tags --depth=1 --refmap= origin main:refs/ratsche/main')), s.aufrufe.join('\n'))
}
assert.throws(() => wirksameGrenzen(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: {}, da: false, holbar: false }).git }), /origin\/main fehlt/, 'fail closed')
assert.throws(() => wirksameGrenzen(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: {}, da: false, bringt: false }).git }), /fehlt auch nach dem Holen/, 'Holen ohne Ergebnis: fail closed')
{
  const zeilen = []
  assert.equal(wirksamOderNull(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: {}, da: false, holbar: false }).git }, (z) => zeilen.push(z)), null)
  assert.match(zeilen.join('\n'), /kein Urteil möglich/)
  // Netz (Abruf scheitert): eigene Zeile „Netz: …“, Exit 3 (Soll-Literal, nicht die Konstante).
  assert.match(zeilen.join('\n'), /^Netz: origin\/main fehlt und ließ sich nicht holen \(kein Netz\): nicht prüfbar, kein Urteil möglich \(Exit 3, PR nach zug/)
  assert.equal(ratscheExit(), 3, 'Abruf gescheitert: Exit 3 (nicht prüfbar)')
  assert.equal(wirksamOderNull(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: { libGesamt: 139 } }).git }).libGesamt, 139, 'erreichbar: Minimum aus eigener Grenze und main')
  assert.equal(ratscheExit(), 1, 'nach einem Erfolg wieder 1 (kein Netz-Rest)')
  // Remote erreichbar, aber main fehlt auch nach dem Holen: kein Netzfehler, bleibt rot (Exit 1, Zeile ohne „Netz:“).
  const ohneMain = []
  assert.equal(wirksamOderNull(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: {}, da: false, bringt: false }).git }, (z) => ohneMain.push(z)), null)
  assert.match(ohneMain.join('\n'), /^✖ Grenze auf origin\/main nicht lesbar \(origin\/main fehlt auch nach dem Holen\)/)
  assert.doesNotMatch(ohneMain.join('\n'), /Netz:/)
  assert.equal(ratscheExit(), 1, 'main fehlt nach dem Holen: Exit 1')
  assert.equal(ratscheFehlerExit(Object.assign(new Error('x'), { netz: true })), 3)
  assert.equal(ratscheFehlerExit(new Error('x')), 1)
  assert.equal(netzZeile(new Error('a\nb')), 'Netz: a: nicht prüfbar, kein Urteil möglich (Exit 3, PR nach zug, tools/ratsche-main.mjs).')
}
assert.equal(
  (() => {
    try {
      wirksameGrenzen(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: {}, da: false, holbar: false }).git })
    } catch (e) {
      return e.netz
    }
  })(),
  true,
  'Abruffehler trägt netz: true',
)
assert.throws(() => wirksameGrenzen(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: {}, da: false, bringt: false }).git }), (e) => e.netz === undefined, 'fehlt nach dem Holen: kein Netzfehler')
assert.equal(wirksameGrenzen(eigen, join(tmpdir(), 'ohne-repo-kulisse', 'g.json'), { cwd: R, env: ZUG, git: () => assert.fail('außerhalb kein git') }), eigen, 'Grenzdatei außerhalb des Repos')
assert.deepEqual(wirksameGrenzen(eigen, join(R, 't/g.json'), { cwd: R, env: ZUG, git: spielGit({ main: { libGesamt: 1 } }).git }).libGesamt, 1, 'absoluter Pfad im Repo')
assert.equal(wirksameGrenzen(eigen, 't/g.json', { cwd: R, env: ZUG, git: spielGit({ main: null }).git }), eigen, 'neue Ratsche, auf main noch keine Datei')
assert.deepEqual(mitMainFehlern(['a'], ['a']), ['a'])
assert.deepEqual(mitMainFehlern(['a'], ['a', 'b']), ['a', 'b', MAIN_HINWEIS])
assert.equal(vorladeMain(spielGit({ main: {}, da: false, holbar: false }).git, ZUG), false, 'Vorladen wirft nie')
assert.equal(vorladeMain(() => assert.fail('kein git'), {}), false)
console.log('  ✓ Hilfsfunktionen')

// ── Teil 1b: Wiederholen und Nachprüfen (Rennen um shallow.lock, 19.12.2026: fünf rote Ketten mit „origin/main ließ sich nicht holen“) ──
/** Gespieltes git: der fetch wirft `ausfaelle`-mal (mit stderr wie echtes git); `holtAndererProzess` = ein anderer Prozess legt den Ref beim ersten Scheitern an. */
function lockGit({ ausfaelle, holtAndererProzess = false }) {
  const aufrufe = []
  let ref = false
  let gescheitert = 0
  const git = (args) => {
    aufrufe.push(args[0])
    if (args[0] === 'rev-parse') {
      if (!ref) throw new Error('fehlt')
      return 'abc\n'
    }
    if (args[0] !== 'fetch') throw new Error(`unerwartet: ${args.join(' ')}`)
    if (gescheitert < ausfaelle) {
      gescheitert++
      if (holtAndererProzess) ref = true
      throw Object.assign(new Error('Command failed: git fetch\nfatal: Unable to create shallow.lock'), { stderr: "error: x\nfatal: Unable to create '/r/.git/shallow.lock': File exists.\n" })
    }
    ref = true
    return ''
  }
  return { git, aufrufe }
}
const ohnePause = { pauseMs: () => 0 }
{
  // A: der Abruf scheitert, aber ein anderer Prozess hat main schon geholt: kein Wurf, kein zweiter Abruf.
  const s = lockGit({ ausfaelle: 1, holtAndererProzess: true })
  assert.equal(holeMain(s.git, ohnePause), 'refs/ratsche/main')
  assert.equal(s.aufrufe.filter((a) => a === 'fetch').length, 1, 'nach der Nachprüfung kein weiterer Abruf')
  // A2: der Abruf scheitert zweimal ohne fremden Ref, der dritte klappt (genau 3 Versuche).
  const s2 = lockGit({ ausfaelle: 2 })
  assert.equal(holeMain(s2.git, ohnePause), 'refs/ratsche/main')
  assert.equal(s2.aufrufe.filter((a) => a === 'fetch').length, 3)
  // Nach drei Fehlschlägen wird geworfen (netz: true), die Pause liegt zwischen den Versuchen (zwei Pausen).
  const geschlafen = []
  assert.throws(() => holeMain(lockGit({ ausfaelle: 3 }).git, { pauseMs: () => 321, schlaf: (ms) => geschlafen.push(ms) }), (e) => e.netz === true)
  assert.deepEqual(geschlafen, [321, 321], 'zwei Pausen zwischen drei Versuchen, keine nach dem letzten')
  // C: die erste fatal:-Zeile aus stderr steht in der Meldung.
  assert.throws(() => holeMain(lockGit({ ausfaelle: 3 }).git, ohnePause), /ließ sich nicht holen \(fatal: Unable to create '\/r\/\.git\/shallow\.lock': File exists\.\)/)
  // Standardpause 200–800 ms, überschreibbar für Tests (Umgebung).
  const alt = process.env.RATSCHE_PAUSE_MS
  delete process.env.RATSCHE_PAUSE_MS
  const zufall = Math.random
  try {
    Math.random = () => 0
    assert.equal(zufallsPause(), 200)
    Math.random = () => 0.9999
    assert.equal(zufallsPause(), 799)
  } finally {
    Math.random = zufall
    process.env.RATSCHE_PAUSE_MS = alt ?? '0'
  }
}
console.log('  ✓ Wiederholen und Nachprüfen')

// tests-alle lädt main vor den parallelen Tests (20 Tests rufen Ratschen-Werkzeuge): ohne Vorladen streiten sie um shallow.lock.
for (const alle of ['tests-alle.mjs', 'check-logic-alle.mjs']) {
  const quelle = readFileSync(join(dirname(fileURLToPath(import.meta.url)), alle), 'utf8')
  const vorlade = quelle.search(/^if \(vorladeMain\(/m)
  assert.ok(vorlade > 0 && vorlade < quelle.indexOf('await laufePool('), `${alle} ruft vorladeMain vor laufePool`)
}
console.log('  ✓ Vorladen vor den parallelen Läufen')

// ── Teil 1c: echter flacher Klon, acht gleichzeitige holeMain (Rennen um shallow.lock) ──
{
  const sp = (befehl, args, optionen = {}) => spawnSync(befehl, args, { encoding: 'utf8', timeout: 60000, windowsHide: true, ...optionen })
  const ort = mkdtempSync(join(tmpdir(), 'ratsche-main-lock-'))
  const quelle = join(ort, 'quelle')
  const klon = join(ort, 'klon')
  const g = (cwd, ...a) => {
    const r = sp('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
  }
  try {
    mkdirSync(quelle)
    g(quelle, 'init', '-q', '-b', 'main')
    for (const n of [1, 2, 3]) {
      writeFileSync(join(quelle, 'a.txt'), `${n}\n`)
      g(quelle, 'add', '-A')
      g(quelle, 'commit', '-q', '-m', `c${n}`)
    }
    g(ort, 'clone', '-q', '--depth=1', '--no-tags', `file://${quelle}`, klon)
    g(klon, 'update-ref', '-d', 'refs/remotes/origin/main')
    const kind = `import { gitIn, holeMain } from ${JSON.stringify(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), 'ratsche-main.mjs')).href)}
try { process.stdout.write(holeMain(gitIn(${JSON.stringify(klon)}))) } catch (e) { process.stderr.write(String(e.message)); process.exit(1) }`
    const lauf = () =>
      new Promise((fertig) => {
        const k = spawn(process.execPath, ['--input-type=module', '-e', kind], { env: { ...process.env, RATSCHE_PAUSE_MS: '300' }, windowsHide: true, timeout: 60000 })
        let aus = ''
        let fehl = ''
        k.stdout.on('data', (d) => (aus += d))
        k.stderr.on('data', (d) => (fehl += d))
        k.on('close', (status) => fertig({ status, aus, fehl }))
      })
    const ergebnisse = await Promise.all(Array.from({ length: 8 }, lauf))
    for (const r of ergebnisse) assert.deepEqual([r.status, r.aus], [0, 'refs/ratsche/main'], `acht gleichzeitige holeMain im flachen Klon: ${r.fehl}`)
    assert.equal(sp('git', ['rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main'], { cwd: klon }).status, 1, 'origin/main bleibt unberührt')
  } finally {
    rmSync(ort, { recursive: true, force: true })
  }
}
console.log('  ✓ acht gleichzeitige holeMain im flachen Klon')

// ── Teil 2: Nachbau PR 6283 (Export ohne Test in pipeline/lib, eigene Grenze hoch, main-Grenze niedrig) ──
const wurzel = mkdtempSync(join(tmpdir(), 'ratsche-main-'))
const fern = mkdtempSync(join(tmpdir(), 'ratsche-main-fern-'))
const git = (...a) => {
  const r = spawnSync('git', ['-C', wurzel, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { encoding: 'utf8', timeout: 30000, windowsHide: true })
  if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const schreibe = (pfad, text) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), text)
}
const grenzen = (libGesamt) => schreibe('tools/shared-ungetestet-grenzen.json', JSON.stringify({ gesamt: 0, unberuehrt: 0, libGesamt, libUnberuehrt: 0 }) + '\n')
const commit = (m) => {
  git('add', '-A')
  git('commit', '-q', '-m', m)
}
const lauf = (env) => spawnSync(process.execPath, [WERKZEUG, wurzel], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, ...env } })
try {
  git('init', '-q', '-b', 'main')
  schreibe('shared/s.ts', 'export function s() { return 1 }\n')
  schreibe('pipeline/check-s.ts', "import { s } from '../shared/s.ts'\ns()\n")
  schreibe('pipeline/lib/maengel-wertung.ts', 'export function wertung() { return 1 }\n')
  schreibe('pipeline/check-wertung.ts', "import { wertung } from './lib/maengel-wertung.ts'\nwertung()\n")
  grenzen(5) // alte, lockere Grenze (wie libGesamt 281 auf zug)
  commit('basis')
  git('branch', 'zug')
  grenzen(0) // Bestandsbau auf main senkt per --festschreiben (wie 139 in 14129a3d24)
  commit('chore(data): Bestand neu gebaut')
  git('checkout', '-q', 'zug')
  git('checkout', '-q', '-b', 'pr-6283')
  schreibe('pipeline/lib/maengel-wertung.ts', 'export function wertung() { return 1 }\nexport function wertungAusnahme() { return 2 }\n')
  commit('wertungAusnahme exportiert, ohne Test')
  git('checkout', '-q', 'zug')
  schreibe('README.md', 'zug weiter\n')
  commit('zug weiter')
  git('merge', '-q', '--no-ff', '-m', 'Merge pull request #6283', 'pr-6283') // HEAD wie refs/pull/6283/merge: erster Elternteil = zug
  // Fernes Repo als origin: main liegt dort, im Klon fehlt origin/main (Kette checkt flach nur den Merge-Commit aus).
  spawnSync('git', ['init', '-q', '--bare', fern], { encoding: 'utf8', timeout: 30000, windowsHide: true })
  git('remote', 'add', 'origin', fern)
  git('push', '-q', 'origin', 'main')
  git('update-ref', '-d', 'refs/remotes/origin/main') // der Push legt den Ref an; die Kette hat ihn nicht

  let r = lauf({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: '' })
  assert.equal(r.status, 0, `Vorher-Stand (Basis zug, nur eigene Datei 5): grün wie an 6283: ${r.stdout}${r.stderr}`)
  r = lauf(ZUG)
  assert.equal(r.status, 1, `Basis zug, main erlaubt 0: rot: ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /Zähler „libGesamt“ steht bei 1 statt höchstens 0/)
  assert.match(r.stderr, /Minimum aus eigener Grenzdatei und origin\/main/)
  assert.ok(git('rev-parse', '--verify', 'refs/ratsche/main'), 'main wurde in den eigenen Ref nachgeholt')
  assert.equal(spawnSync('git', ['-C', wurzel, 'rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main'], { timeout: 30000, windowsHide: true }).status, 1, 'origin/main bleibt unberührt (andere Wächter)')
  assert.ok(r.stderr.includes(`${NEU_ZEILE} pipeline/lib/maengel-wertung.ts wertungAusnahme`), r.stderr)
  console.log('  ✓ Nachbau 6283 rot (main nachgeholt)')
  // Ende zu Ende: genau dieses Log in der Schuldsuche der Fahrt → der PR, der das Modul änderte.
  const prs = [
    { nr: 6288, dateien: ['README.md'] },
    { nr: 6283, dateien: ['pipeline/lib/maengel-wertung.ts'] },
  ]
  const urteil = schuldsuche({ zugPrs: prs, fehlschlag: { jobs: [{ name: 'Kette – Logik 1', meldung: r.stderr }] }, mainAllein: 'gruen', grenzeBasis: { 'shared-ungetestet:libGesamt': 5 } })
  assert.deepEqual([urteil.art, urteil.nr], ['pr', 6283], JSON.stringify(urteil))
  console.log('  ✓ Log des Nachbaus → Schuldsuche nennt #6283')

  schreibe('pipeline/check-wertung-ausnahme.ts', "import { wertungAusnahme } from './lib/maengel-wertung.ts'\nwertungAusnahme()\n")
  r = lauf(ZUG)
  assert.equal(r.status, 0, `mit Test grün: ${r.stdout}${r.stderr}`)
  rmSync(join(wurzel, 'pipeline/check-wertung-ausnahme.ts'))
  console.log('  ✓ mit Test grün')

  git('update-ref', '-d', 'refs/ratsche/main')
  git('remote', 'set-url', 'origin', `${fern}-weg`) // Remote nicht erreichbar (Pfad existiert nicht)
  r = lauf(ZUG)
  assert.equal(r.status, 3, `main nicht holbar (Remote weg): Exit 3 = nicht prüfbar (Netz), nie grün: ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /^Netz: origin\/main fehlt und ließ sich nicht holen/m)
  assert.doesNotMatch(r.stderr, /Basis nicht lesbar/)
  assert.match(r.stderr, /ließ sich nicht holen \(fatal: /, 'echtes git: die fatal-Zeile aus stderr steht in der Meldung (stderr nicht verworfen)')
  console.log('  ✓ main nicht holbar (Remote weg): Exit 3 mit Netz-Zeile')
  // Gegenstück: Remote wieder da, Verstoß bleibt Exit 1 (Soll-Literal).
  git('remote', 'set-url', 'origin', fern)
  r = lauf(ZUG)
  assert.equal(r.status, 1, `Remote erreichbar, Verstoß: Exit 1: ${r.stdout}${r.stderr}`)
  assert.doesNotMatch(r.stderr, /Netz:/)
  console.log('  ✓ Remote erreichbar mit Verstoß: Exit 1, keine Netz-Zeile')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
  rmSync(fern, { recursive: true, force: true })
}
console.log('ratsche-main.test: ok')
