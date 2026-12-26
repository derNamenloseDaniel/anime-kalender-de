/**
 * Eine Ablage von `tools/bau-vergleich.mjs` gilt nur, wenn ihr Bau mit Exit 0 endete (26.12.2026: ein am Zeitlimit beendeter Bau
 * hinterließ einen halben Stand, der nächste Vergleich nahm ihn und meldete 94 Scheinunterschiede).
 *
 * Prozesstest in einem Wegwerf-Repo: Der Attrappen-Bau schreibt eine Datei und beendet sich dann je nach Merker-Datei mit
 * SIGKILL (wie am Zeitlimit) oder mit Exit 1. Der zweite Lauf ohne Merker muss neu bauen, für Basis wie für Kandidat.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ablageGueltig } from './bau-vergleich-ablage.mjs'

const hier = import.meta.dirname
const wurzel = mkdtempSync(path.join(tmpdir(), 'bau-vergleich-gueltig-'))
const schreibe = (ort, pfad, text) => {
  mkdirSync(path.dirname(path.join(ort, pfad)), { recursive: true })
  writeFileSync(path.join(ort, pfad), text)
}
const LEERE_KONFIG = path.join(wurzel, 'leere-gitconfig')
const UMGEBUNG = {
  GIT_AUTHOR_NAME: 't',
  GIT_AUTHOR_EMAIL: 't@t',
  GIT_COMMITTER_NAME: 't',
  GIT_COMMITTER_EMAIL: 't@t',
  GIT_CONFIG_GLOBAL: LEERE_KONFIG,
  GIT_CONFIG_NOSYSTEM: '1',
  BAU_VERGLEICH_KATALOG: '',
  CI: 'true',
}
const gitIn = (ort, ...args) =>
  execFileSync('git', ['-C', ort, ...args], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, ...UMGEBUNG } }).trim()
// Zusammengesetzt, weil der Pfad im Text eine Kante zum echten Bau wäre (`abhaengigkeits-graph.mjs`).
const BAU = ['pipeline', 'build.ts'].join('/')

/** Der Attrappen-Bau: `seite` steht im Code, die Merker-Datei sagt, welche Seite wie abbricht. */
const attrappe = (seite, merker) => `
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
writeFileSync('public/data/ergebnis.json', '{"halb":true}\\n')
const [wer, wie] = existsSync(${JSON.stringify(merker)}) ? readFileSync(${JSON.stringify(merker)}, 'utf8').split(' ') : []
if (wer === '${seite}') {
  if (wie === 'kill') process.kill(process.pid, 'SIGKILL')
  process.exit(1)
}
writeFileSync('public/data/ergebnis.json', '{"v":1}\\n')
`

/** Wegwerf-Repo mit Basis und Kandidat, deren Bau dasselbe schreibt; liefert den Aufruf des Vergleichs. */
function welt(name) {
  const repo = path.join(wurzel, name, 'repo')
  const tmp = path.join(wurzel, name, 'tmp')
  const merker = path.join(wurzel, name, 'merker')
  mkdirSync(tmp, { recursive: true })
  mkdirSync(path.join(repo, 'tools'), { recursive: true })
  gitIn(repo, 'init', '-q', '-b', 'main')
  const KOPIE = /^(bau-vergleich.*|einzel-sperre.*|schwerer-lauf|vergleich-unterschied)\.mjs$/
  for (const f of readdirSync(hier).filter((f) => KOPIE.test(f) && !f.endsWith('.test.mjs'))) copyFileSync(path.join(hier, f), path.join(repo, 'tools', f))
  cpSync(path.join(hier, '..', 'shared'), path.join(repo, 'shared'), { recursive: true })
  schreibe(repo, 'package.json', '{"name":"w","private":true,"type":"module"}\n')
  schreibe(repo, '.gitignore', 'node_modules\ndata/cache\n')
  schreibe(repo, 'public/data/titles.json', '[]\n')
  schreibe(repo, 'public/data/franchises.json', '[]\n')
  schreibe(repo, 'data/leer.json', '{}\n')
  schreibe(repo, 'node_modules/tsx/package.json', '{"name":"tsx","version":"0.0.0","type":"module","exports":"./index.mjs"}\n')
  schreibe(repo, 'node_modules/tsx/index.mjs', '')
  const commit = (seite) => {
    schreibe(repo, BAU, attrappe(seite, merker))
    gitIn(repo, 'add', '-A')
    gitIn(repo, 'commit', '-q', '-m', seite)
    return gitIn(repo, 'rev-parse', 'HEAD')
  }
  const basis = commit('basis')
  const kandidat = commit('kandidat')
  const vergleiche = () =>
    spawnSync(process.execPath, [path.join(repo, 'tools', 'bau-vergleich.mjs'), basis, kandidat], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env, ...UMGEBUNG, TMPDIR: tmp, TEMP: tmp, TMP: tmp },
    })
  return { vergleiche, merker }
}

try {
  writeFileSync(LEERE_KONFIG, '')

  // --- Einheit: nur „exit 0“ in der Kopfzeile macht eine Ablage gültig ---
  const ablage = path.join(wurzel, 'einheit')
  mkdirSync(ablage)
  assert.equal(ablageGueltig(ablage), false, 'ohne Protokoll ungültig')
  for (const [kopf, soll] of [
    ['exit 0\nx', true],
    ['exit 0\r\nx', true],
    ['exit 1\nx', false],
    ['exit null\nx', false],
    ['exit 01\nx', false],
    ['stderr\nexit 0\n', false],
  ]) {
    writeFileSync(path.join(ablage, '_protokoll.txt'), kopf)
    assert.equal(ablageGueltig(ablage), soll, JSON.stringify(kopf))
  }

  // --- Prozess: am Zeitlimit beendeter Kandidat ---
  const k = welt('kandidat')
  writeFileSync(k.merker, 'kandidat kill')
  const k1 = k.vergleiche()
  assert.equal(k1.status, 1, `halber Kandidat weicht ab\n${k1.stdout}\n${k1.stderr}`)
  rmSync(k.merker)
  const k2 = k.vergleiche()
  assert.equal(k2.status, 0, `zweiter Lauf baut den Kandidaten neu\n${k2.stdout}\n${k2.stderr}`)
  assert.match(k1.stdout, /WARNUNG: Der Bau des Kandidaten endete mit „exit null“/, k1.stdout)
  assert.doesNotMatch(k2.stdout, /WARNUNG: Der Bau des Kandidaten/)

  // --- Prozess: gescheiterte Basis bleibt nicht kleben ---
  const b = welt('basis')
  writeFileSync(b.merker, 'basis exit')
  const b1 = b.vergleiche()
  assert.equal(b1.status, 2, `Basis scheitert\n${b1.stdout}\n${b1.stderr}`)
  rmSync(b.merker)
  const b2 = b.vergleiche()
  assert.equal(b2.status, 0, `zweiter Lauf baut die Basis neu\n${b2.stdout}\n${b2.stderr}`)

  // --- Prozess: eine gültige Ablage wird weiter wiederverwendet (der Merker wirkt nicht mehr, weil nicht gebaut wird) ---
  writeFileSync(b.merker, 'basis exit')
  const b3 = b.vergleiche()
  assert.equal(b3.status, 0, `gültige Ablage gilt\n${b3.stdout}\n${b3.stderr}`)
  console.log('ok: bau-vergleich-ablage-gueltig')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
