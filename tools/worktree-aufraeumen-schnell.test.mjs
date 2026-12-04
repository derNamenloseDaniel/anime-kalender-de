/**
 * Test für die Zwischenspeicher des Worktree-Abbaus (`.claude/hooks/worktree-aufraeumen-speicher.js`, Auftrag K4 03.12.2026):
 * zweiter Planungslauf ohne wiederholte Prozesse, nur Behalten-Urteile gespeichert, offene PRs immer frisch, `compact` löst nichts aus.
 * Wegwerf-Repo unter os.tmpdir(); git-Aufrufe und gh werden gezählt (vorher/nachher steht im PR-Text).
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const H = createRequire(import.meta.url)(join(import.meta.dirname, '..', '.claude', 'hooks', 'worktree-aufraeumen.js'))

const wurzel = mkdtempSync(join(tmpdir(), 'wt-schnell-'))
const wurzelVorher = process.env.WT_WURZEL
process.env.WT_WURZEL = join(wurzel, '_worktrees')
const haupt = join(wurzel, 'haupt')
const wtDir = join(wurzel, '_worktrees', 'haupt')
const zwischen = join(wurzel, 'zwischen')
const g = (cwd, ...a) => execFileSync('git', ['--no-optional-locks', '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000 }).trim()

/** Attrappe von origin: spiegelt jeden lokalen Zweig nach refs/remotes/origin (nur Remote-Zweige sichern den Kopf, E140). */
function spiegleNachOrigin(haupt) {
  for (const z of g(haupt, 'for-each-ref', '--format=%(refname:short)', 'refs/heads').split(/\r?\n/).filter(Boolean)) g(haupt, 'update-ref', `refs/remotes/origin/${z}`, z)
}
const abbauMitOrigin = (haupt, ...a) => { spiegleNachOrigin(haupt); return H.abbau(haupt, ...a) }

/** Zählt git-Aufrufe der Welt nach Art (status, branch --contains, for-each-ref, sonst). */
function zaehlendesGit() {
  const z = { status: 0, contains: 0, spitzen: 0 }
  const fn = (cwd, ...a) => {
    if (a[0] === 'status') z.status++
    else if (a[0] === 'branch' && a.includes('--contains')) z.contains++
    else if (a[0] === 'for-each-ref') z.spitzen++
    return g(cwd, ...a)
  }
  return { fn, z }
}

/** gh-Attrappe: `pool` = alle PRs, `neuer` = Antwort der Suche; jeder Aufruf wird mit seinen Argumenten notiert. */
function ghAttrappe(pool, neuer = []) {
  const aufrufe = []
  const fn = (_cmd, args) => {
    aufrufe.push(args)
    const stand = args[args.indexOf('--state') + 1]
    if (args.includes('--search')) return JSON.stringify(neuer)
    return JSON.stringify(stand === 'open' ? pool.filter((p) => p.state === 'OPEN') : pool)
  }
  return { fn, aufrufe, voll: () => aufrufe.filter((a) => a.includes('all') && !a.includes('--search')).length, offen: () => aufrufe.filter((a) => a.includes('open')).length, suche: () => aufrufe.filter((a) => a.includes('--search')).length }
}

try {
  mkdirSync(haupt, { recursive: true })
  g(haupt, 'init', '-q', '-b', 'main')
  writeFileSync(join(haupt, 'a.txt'), 'a')
  g(haupt, 'add', 'a.txt')
  g(haupt, 'commit', '-q', '-m', 'c1')
  const c1 = g(haupt, 'rev-parse', 'HEAD')
  writeFileSync(join(haupt, 'a.txt'), 'b')
  g(haupt, 'commit', '-q', '-am', 'c2')
  const c2 = g(haupt, 'rev-parse', 'HEAD')
  mkdirSync(wtDir, { recursive: true })
  // Drei geänderte Worktrees auf Zweigspitzen, einer sauber (Abbaukandidat), einer losgelöst auf einem Zweig-Vorfahren, einer losgelöst ohne Zweig.
  for (const n of ['d1', 'd2', 'd3']) {
    g(haupt, 'worktree', 'add', '-q', '-b', `b-${n}`, join(wtDir, n), c2)
    writeFileSync(join(wtDir, n, 'neu.txt'), 'x')
  }
  g(haupt, 'worktree', 'add', '-q', '-b', 'b-sauber', join(wtDir, 'sauber'), c2)
  g(haupt, 'worktree', 'add', '-q', '--detach', join(wtDir, 'vorfahr'), c1)
  writeFileSync(join(wtDir, 'sauber', 'x.txt'), 'x')
  g(join(wtDir, 'sauber'), 'add', 'x.txt')
  g(join(wtDir, 'sauber'), 'commit', '-q', '-m', 'sauber')
  const csauber = g(join(wtDir, 'sauber'), 'rev-parse', 'HEAD')
  g(haupt, 'worktree', 'add', '-q', '--detach', join(wtDir, 'lose'), c2)
  g(join(wtDir, 'lose'), 'commit', '-q', '--allow-empty', '-m', 'ohne zweig')
  const kopfLose = g(join(wtDir, 'lose'), 'rev-parse', 'HEAD')

  // Alles gilt als alt (30 h später); Zweige: b-d1..b-d3 und b-sauber haben ihren Kopf als Spitze.
  const SPAET = Date.now() + 30 * 3600_000 // uhr-echt: Dateizeiten des Wegwerf-Repos sind echte Zeit
  let jetzt = SPAET
  const welt = (gh, git) => H.echteWelt(haupt, gh.fn, { git: git.fn, jetzt: () => jetzt, ordner: zwischen })
  const grund = (b, n) => b.worktrees.find((w) => w.pfad.endsWith(`/${n}`))?.grund
  const stumm = console.log
  console.log = () => {}
  try {
    // ---- Lauf 1: alles wird geprüft und gezählt ------------------------------------------------------------------------------------
    const pool = []
    const gh1 = ghAttrappe(pool)
    const git1 = zaehlendesGit()
    const b1 = abbauMitOrigin(haupt, welt(gh1, git1), false)
    assert.deepEqual(['d1', 'd2', 'd3'].map((n) => grund(b1, n)), ['geaendert', 'geaendert', 'geaendert'])
    assert.equal(grund(b1, 'lose'), 'kopf-ungesichert', 'losgelöster Kopf ohne Zweig bleibt geschützt')
    assert.equal(grund(b1, 'vorfahr'), 'ohne-pr-gesichert', 'losgelöster Kopf auf einem Zweig-Vorfahren: gesichert (über --contains)')
    assert.equal(grund(b1, 'sauber'), 'ohne-pr-gesichert')
    assert.equal(git1.z.spitzen, 1, 'Zweigspitzen: ein Prozess für alle')
    assert.equal(git1.z.contains, 2, 'nur die zwei losgelösten Köpfe fragen --contains (sonst je Worktree einer)')
    assert.equal(git1.z.status, 5, 'Lauf 1: git status für d1-d3, sauber und vorfahr')
    assert.equal(gh1.voll(), 1, 'ohne Speicher: ganze PR-Liste einmal')
    assert.equal(csauber.length > 0 && kopfLose.length > 0, true)

    // ---- Lauf 2: unveränderte „geaendert“-Worktrees ohne git status, PR-Liste nur nachgeladen ------------------------------------
    jetzt = SPAET + 60_000
    const gh2 = ghAttrappe(pool)
    const git2 = zaehlendesGit()
    const b2 = abbauMitOrigin(haupt, welt(gh2, git2), false)
    assert.deepEqual(b2.worktrees.map((w) => [w.pfad, w.aktion, w.grund]), b1.worktrees.map((w) => [w.pfad, w.aktion, w.grund]), 'gleiche Urteile wie Lauf 1')
    assert.equal(git2.z.status, 2, 'Lauf 2: nur die zwei sauberen Worktrees (ein „weg“ wird nie aus dem Speicher geurteilt)')
    assert.equal(gh2.voll(), 0, 'Lauf 2: keine ganze PR-Liste mehr')
    assert.equal(gh2.suche(), 1, 'Lauf 2: Nachladen per Suche')
    assert.equal(gh2.offen(), 1, 'Lauf 2: offene PRs frisch')

    // ---- Änderung des Worktrees entwertet das Urteil; ein Urteil über 24 h auch ----------------------------------------------------
    writeFileSync(join(wtDir, 'd1', 'noch-eine.txt'), 'y')
    const git3 = zaehlendesGit()
    jetzt = SPAET + 120_000
    abbauMitOrigin(haupt, welt(ghAttrappe(pool), git3), false)
    assert.equal(git3.z.status, 3, 'd1 geändert (neue Zeit) → neu geprüft, dazu die zwei sauberen; d2/d3 aus dem Speicher')
    const git4 = zaehlendesGit()
    jetzt = SPAET + 26 * 3600_000
    abbauMitOrigin(haupt, welt(ghAttrappe(pool), git4), false)
    assert.equal(git4.z.status, 5, 'Urteile älter als 24 h: alles neu geprüft')

    // ---- Wird ein Worktree sauber, ist das Urteil weg (kein „geaendert“ aus dem Speicher) -----------------------------------------
    jetzt = SPAET + 27 * 3600_000
    g(join(wtDir, 'd2'), 'add', 'neu.txt')
    g(join(wtDir, 'd2'), 'commit', '-q', '-m', 'd2 sauber')
    const b5 = abbauMitOrigin(haupt, welt(ghAttrappe(pool), zaehlendesGit()), false)
    assert.equal(grund(b5, 'd2'), 'ohne-pr-gesichert')
    const urteile = JSON.parse(readFileSync(join(zwischen, 'worktree-aufraeumen-geaendert.json'), 'utf8'))
    assert.equal(Object.keys(urteile).some((k) => k.endsWith('/d2')), false, 'd2 ist sauber: Eintrag aus dem Speicher gelöscht')
    assert.equal(Object.keys(urteile).some((k) => k.endsWith('/d3')), true, 'd3 bleibt geändert: Eintrag bleibt')

    // ---- Offener PR schützt weiter, auch wenn der Speicher den PR als gemergt kennt -------------------------------------------------
    const kopfSauber = g(join(wtDir, 'sauber'), 'rev-parse', 'HEAD')
    const merged = { number: 7, headRefName: 'b-sauber', headRefOid: kopfSauber, state: 'MERGED', mergedAt: new Date(SPAET - 25 * 3600_000).toISOString(), closedAt: null }
    jetzt = SPAET + 28 * 3600_000
    const gSpeicher = ghAttrappe([merged], [merged])
    assert.equal(grund(abbauMitOrigin(haupt, welt(gSpeicher, zaehlendesGit()), false), 'sauber'), 'pr-merged')
    jetzt += 60_000
    const wieder = { ...merged, state: 'OPEN', mergedAt: null }
    const gOffen = ghAttrappe([wieder], [])
    assert.equal(grund(abbauMitOrigin(haupt, welt(gOffen, zaehlendesGit()), false), 'sauber'), 'pr-offen', 'wieder geöffneter PR schützt')
    assert.equal(gOffen.voll(), 0, 'dabei wurde nur nachgeladen')
    // Ein PR, der nach dem letzten Stand eröffnet wurde und in keiner Suche steht, ist über `--state open` trotzdem sichtbar.
    jetzt += 60_000
    const neu = { number: 99, headRefName: 'b-sauber', headRefOid: 'x', state: 'OPEN', mergedAt: null, closedAt: null }
    const gNeu = ghAttrappe([neu], [])
    assert.equal(grund(abbauMitOrigin(haupt, welt(gNeu, zaehlendesGit()), false), 'sauber'), 'pr-offen')

    // ---- Kaputte Speicherdatei: voller Weg, kein Fehler -------------------------------------------------------------------------------
    writeFileSync(join(zwischen, 'worktree-aufraeumen-prs.json'), '{kaputt')
    writeFileSync(join(zwischen, 'worktree-aufraeumen-geaendert.json'), 'auch kaputt')
    const gKaputt = ghAttrappe([])
    jetzt += 60_000
    abbauMitOrigin(haupt, welt(gKaputt, zaehlendesGit()), false)
    assert.equal(gKaputt.voll(), 1, 'ohne brauchbaren Speicher: ganze Liste')

    // ---- Nachladen: Sicherheitsrand, Limit-Rückfall, 7-Tage-Heilung --------------------------------------------------------------------
    const prsDatei = join(zwischen, 'worktree-aufraeumen-prs.json')
    const stand = JSON.parse(readFileSync(prsDatei, 'utf8')).stand
    jetzt += 60_000
    const gRand = ghAttrappe([], [])
    abbauMitOrigin(haupt, welt(gRand, zaehlendesGit()), false)
    const suchArg = gRand.aufrufe.find((a) => a.includes('--search'))
    assert.equal(suchArg[suchArg.indexOf('--search') + 1], `updated:>=${new Date(stand - 10 * 60_000).toISOString()}`, 'Suche beginnt 10 min vor dem letzten Stand')
    const viele = Array.from({ length: 1000 }, (_, i) => ({ number: 1000 + i, headRefName: `x${i}`, headRefOid: `z${i}`, state: 'MERGED', mergedAt: new Date(SPAET).toISOString(), closedAt: null }))
    jetzt += 60_000
    const gLimit = ghAttrappe([], viele)
    abbauMitOrigin(haupt, welt(gLimit, zaehlendesGit()), false)
    assert.equal(gLimit.voll(), 1, 'Nachlade-Limit erreicht: ganze Liste statt abgeschnittener Suche')
    jetzt += 8 * 24 * 3600_000
    const gAlt = ghAttrappe([], [])
    abbauMitOrigin(haupt, welt(gAlt, zaehlendesGit()), false)
    assert.equal(gAlt.voll(), 1, 'Speicher älter als 7 Tage: ganze Liste')
    assert.equal(gAlt.suche(), 0)

    // ---- Scheitert die PR-Liste, bricht der Abbau ab: Sperre frei, nichts entfernt (Worktree besteht die billigen Prüfungen) ------------
    const sperreA3 = join(wurzel, 'a3.lock')
    jetzt += 60_000
    assert.throws(() => H.abbauImVordergrund(true, { haupt, sperre: sperreA3, welt: welt({ fn: () => { throw new Error('gh kaputt') } }, zaehlendesGit()) }), /gh kaputt/)
    assert.equal(existsSync(sperreA3), false, 'Sperre nach dem Fehler frei')
    assert.equal(existsSync(join(wtDir, 'sauber')), true, 'kein „weg“ ohne PR-Liste')

    // ---- Nur junge Worktrees: keine PR-Liste ---------------------------------------------------------------------------------------
    jetzt = Date.now() // uhr-echt: frische Dateien müssen jung sein
    const gJung = ghAttrappe([])
    abbauMitOrigin(haupt, welt(gJung, zaehlendesGit()), false)
    assert.equal(gJung.aufrufe.length, 0, 'alle jung: gh wird nicht gerufen')
  } finally {
    console.log = stumm
  }

  // ---- Auslöser: compact startet nichts, startup/resume/Merge wie bisher --------------------------------------------------------------
  assert.equal(H.ausloeser({ hook_event_name: 'SessionStart', source: 'compact' }), null)
  assert.equal(H.ausloeser({ hook_event_name: 'SessionStart', source: 'startup' }), 'sitzung')
  assert.equal(H.ausloeser({ hook_event_name: 'SessionStart' }), 'sitzung')
  let gestartet = 0
  const opt = { sperre: join(wurzel, 'x.lock'), register: 'REG.mjs', spawn: () => { gestartet++; return { status: 0 } } }
  assert.equal(H.hook({ hook_event_name: 'SessionStart', source: 'compact' }, { ...opt, haupt }), null)
  assert.equal(gestartet, 0, 'compact: kein Abbau gestartet')
  H.hook({ hook_event_name: 'SessionStart', source: 'startup' }, { ...opt, haupt })
  assert.equal(gestartet, 1)
} finally {
  if (wurzelVorher === undefined) delete process.env.WT_WURZEL
  else process.env.WT_WURZEL = wurzelVorher
  rmSync(wurzel, { recursive: true, force: true, maxRetries: 3 })
}
console.log('worktree-aufraeumen-schnell.test: ok (Prozesszähler, Speicher, offener PR, compact)')
