/**
 * Test für `tools/bau-vergleich-reste.mjs` in einem Wegwerf-Repo: ein gesperrter, auf der Platte fehlender `baum-*`-Worktree
 * in der Ablage wird entfernt (danach geht `worktree add` auf denselben Hash wieder); ein gesperrter Worktree, dessen Ordner
 * existiert, und ein gesperrter Fremdbaum außerhalb der Ablage bleiben unberührt.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { raeumeVerwaisteBaeume, verwaisteBaeume } from './bau-vergleich-reste.mjs'

// Alter-Regel ohne echte Ordner: Zeit, Git-Ausgabe und Dateisystem sind Attrappen.
const STUNDE = 60 * 60 * 1000
const JETZT = Date.UTC(2026, 11, 7, 12)
const A = '/t/ablage'
const eintrag = (pfad, gesperrt) => `worktree ${pfad}\nHEAD abc\ndetached\n${gesperrt === 'rein' ? 'locked\n' : gesperrt ? 'locked initializing\n' : ''}`
const alter = (name, stunden) => ({ name, mtimeMs: JETZT - stunden * STUNDE })
function attrappe(porcelainEintraege, ordner) {
  const aufrufe = []
  const git = (...args) => {
    aufrufe.push(args.join(' '))
    return args[1] === 'list' ? porcelainEintraege.join('\n') : ''
  }
  const geloescht = []
  const io = { existiert: () => true, ordner: () => ordner, loesche: (p) => geloescht.push(p) }
  return { git, io, aufrufe, geloescht }
}
{
  const o = [alter('baum-frisch', 23), alter('baum-knapp', 23.5), alter('baum-grenze', 24), alter('baum-alt', 25), alter('baum-reg', 30), alter('baum-sperre', 48), alter('baum-rein', 26), alter('cache-alt', 99), alter('abc-auf-def', 99)]
  const { git, io, aufrufe, geloescht } = attrappe([eintrag('/t/repo', false), eintrag(`${A}/baum-reg`, false), eintrag(`${A}/baum-sperre`, true), eintrag(`${A}/baum-rein`, 'rein'), eintrag(`${A}/baum-knapp`, false), eintrag(`${A}/baum-frisch`, false), eintrag('/t/fremd/baum-fremd', false)], o)
  const meldungen = []
  const log = console.log
  console.log = (z) => meldungen.push(z)
  const entfernt = raeumeVerwaisteBaeume(git, A, JETZT, io)
  console.log = log
  assert.deepEqual(geloescht, [`${A}/baum-alt`, `${A}/baum-reg`, `${A}/baum-sperre`, `${A}/baum-rein`], 'nur baum-* über 24 h (registriert oder nicht); 23 h, 23,5 h, genau 24 h, fremder Name bleiben')
  assert.equal(meldungen.length, 4, 'eine Meldungszeile je Eintrag')
  assert.ok(meldungen[0].includes('baum-alt') && meldungen[0].includes('nicht registriert') && meldungen[1].includes('(registriert)'), 'Meldung nennt Pfad und Registrierung')
  assert.deepEqual(entfernt, geloescht)
  assert.deepEqual(aufrufe.filter((a) => a.includes('unlock')), [`worktree unlock ${A}/baum-sperre`, `worktree unlock ${A}/baum-rein`], 'nur die gesperrten (auch „locked“ ohne Grund) Eintrag wird entsperrt, nicht registrierte oder ungesperrte')
  assert.ok(aufrufe.indexOf(`worktree unlock ${A}/baum-sperre`) < aufrufe.length - 1 && aufrufe.at(-1) === 'worktree prune', 'prune zuletzt')
  const { git: g2, io: io2, geloescht: weg2 } = attrappe([eintrag('/t/fremd/baum-fremd', false)], [])
  assert.deepEqual(raeumeVerwaisteBaeume(g2, A, JETZT, io2), [], 'baum-* in fremder Ablage wird nie angefasst')
  assert.deepEqual(weg2, [])
  const { git: g3, io: io3, geloescht: weg3 } = attrappe([eintrag(`${A}/baum-tot`, true), eintrag(`${A}/baum-ungesperrt`, false)], [alter('baum-tot', 1)])
  io3.existiert = () => false
  assert.deepEqual(raeumeVerwaisteBaeume(g3, A, JETZT, { ...io3, ordner: () => [] }), [`${A}/baum-tot`], 'gesperrt und Ordner fehlt: wie bisher; ungesperrter fehlender Eintrag bleibt dem prune')
  assert.deepEqual(weg3, [], 'fehlender Ordner wird nur entsperrt, nichts gelöscht')
}

const wurzel = mkdtempSync(path.join(tmpdir(), 'bau-vergleich-reste-'))
const ablage = path.join(wurzel, 'ablage')
const fremd = path.join(wurzel, 'fremd')
const git = (...args) =>
  execFileSync('git', ['-C', path.join(wurzel, 'repo'), '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' }).trim()
const eintraege = () => git('worktree', 'list', '--porcelain')

try {
  mkdirSync(path.join(wurzel, 'repo'), { recursive: true })
  mkdirSync(ablage, { recursive: true })
  git('init', '-q', '-b', 'main')
  writeFileSync(path.join(wurzel, 'repo', 'a.txt'), '1\n')
  git('add', '-A')
  git('commit', '-q', '-m', 'a')
  const sha = git('rev-parse', 'HEAD')

  const tot = path.join(ablage, 'baum-tot')
  const lebend = path.join(ablage, 'baum-lebend')
  const draussen = path.join(fremd, 'baum-draussen')
  for (const ort of [tot, lebend, draussen]) git('worktree', 'add', '--quiet', '--detach', ort, sha)
  for (const ort of [tot, lebend, draussen]) git('worktree', 'lock', '--reason', 'initializing', ort)
  utimesSync(lebend, new Date(JETZT - STUNDE), new Date(JETZT - STUNDE)) // fester Zeitpunkt statt echter Uhr
  rmSync(tot, { recursive: true, force: true }) // Prozess starb mitten im Anlegen
  rmSync(draussen, { recursive: true, force: true })

  assert.throws(() => git('worktree', 'add', '--quiet', '--detach', tot, sha), 'Ausgangslage: ohne Aufräumen scheitert die Neuanlage')
  git('worktree', 'prune')
  assert.ok(eintraege().includes('baum-tot'), 'Ausgangslage: prune lässt den gesperrten Eintrag stehen')

  assert.deepEqual(verwaisteBaeume(eintraege(), ablage).map((p) => path.basename(p)), ['baum-tot'], 'nur der gesperrte, fehlende Baum der Ablage')
  assert.deepEqual(verwaisteBaeume(eintraege(), path.join(wurzel, 'andere')), [], 'andere Ablage: nichts')

  const entfernt = raeumeVerwaisteBaeume(git, ablage, JETZT)
  assert.deepEqual(entfernt.map((p) => path.basename(p)), ['baum-tot'])
  const danach = eintraege()
  assert.ok(!danach.includes('baum-tot'), 'verwaister Eintrag ist weg')
  assert.ok(danach.includes('baum-lebend'), 'gesperrter Baum mit Ordner bleibt')
  assert.ok(danach.includes('baum-draussen'), 'gesperrter Fremdbaum außerhalb der Ablage bleibt, auch ohne Ordner')
  git('worktree', 'add', '--quiet', '--detach', tot, sha)
  utimesSync(tot, new Date(JETZT - STUNDE), new Date(JETZT - STUNDE))

  assert.deepEqual(raeumeVerwaisteBaeume(git, ablage, JETZT), [], 'zweiter Lauf: nichts mehr zu tun')
  // Echtes Git und Dateisystem: alter registrierter (gesperrter) und alter nicht registrierter Baum gehen, frischer und Fremdname bleiben.
  const altReg = path.join(ablage, 'baum-alt-reg')
  const altLos = path.join(ablage, 'baum-alt-los')
  const fremdName = path.join(ablage, 'sonstwas')
  git('worktree', 'add', '--quiet', '--detach', altReg, sha)
  git('worktree', 'lock', '--reason', 'initializing', altReg)
  mkdirSync(altLos)
  mkdirSync(fremdName)
  const vorTagen = new Date(JETZT - 25 * STUNDE)
  for (const ort of [altReg, altLos, fremdName]) utimesSync(ort, vorTagen, vorTagen)
  const weg = raeumeVerwaisteBaeume(git, ablage, JETZT)
  assert.deepEqual(weg.map((p) => path.basename(p)).sort(), ['baum-alt-los', 'baum-alt-reg'])
  assert.ok(!existsSync(altReg) && !existsSync(altLos), 'alte Ordner sind gelöscht')
  assert.ok(existsSync(fremdName) && existsSync(lebend), 'Fremdname und frischer Baum bleiben')
  assert.ok(!eintraege().includes('baum-alt-reg'), 'Registrierung ist nach prune weg')
  git('worktree', 'add', '--quiet', '--detach', altReg, sha)
  // Verdrahtung der Hauptskripte (Exit im Hauptteil, nicht importierbar): jeder Aufruf trägt Ablage und echte Zeit.
  const aufruf = 'raeumeVerwaisteBaeume(git, ABLAGE, Date.now())'
  const quelle = (name) => readFileSync(path.join(import.meta.dirname, name), 'utf8')
  const zaehle = (text, muster) => text.split(muster).length - 1
  const bau = quelle('bau-vergleich.mjs')
  const panel = quelle('panel-vergleich.mjs')
  assert.equal(zaehle(bau, aufruf), 2, 'bau-vergleich: Aufruf in entferneBaum und im Hauptablauf')
  assert.equal(zaehle(bau, 'raeumeVerwaisteBaeume('), 2, 'bau-vergleich: kein Aufruf mit anderer Form')
  assert.ok(bau.indexOf('await wartAufSchwerenLauf(') < bau.lastIndexOf(aufruf), 'bau-vergleich: Räumen erst nach der Sperre')
  assert.equal(zaehle(panel, aufruf), 1, 'panel-vergleich: Aufruf in entferneBaum')
  assert.equal(zaehle(panel, 'raeumeVerwaisteBaeume('), 1, 'panel-vergleich: kein Aufruf mit anderer Form')
  console.log('bau-vergleich-reste: ok')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
