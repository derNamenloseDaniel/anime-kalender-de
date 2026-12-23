/**
 * Test für `tools/bau-vergleich-module.mjs` und seine Verdrahtung in `tools/bau-vergleich.mjs` (Q7p, 04.12.2026).
 *
 * Prozesstest in Wegwerf-Repos: Ein Hauptrepo mit einer Attrappe von `tsx` in seinem `node_modules` und ein Arbeitsbaum davon
 * ohne `node_modules` (wie ein Bauer-Worktree). Die Attrappe meldet beim Laden ihren Ort; der Attrappe-Bau (`pipeline/build.ts`)
 * schreibt eine Datei. Vor dem Fix hing der Link im Vergleichsbaum ins Leere („Cannot find package 'tsx'“, Exit 2).
 * Fälle: fehlt im Arbeitsbaum → Bau läuft mit dem `tsx` des Hauptordners; liegt im Arbeitsbaum eines → das gilt (Vorrang vor dem Hauptordner);
 * Einheiten: Reihenfolge der Quellen, Link ins Leere zählt nicht, Installation nur als letzter Ausweg (Attrappe, kein Netz).
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { findeModule, versorgeModule } from './bau-vergleich-module.mjs'

const hier = import.meta.dirname
const wurzel = mkdtempSync(path.join(tmpdir(), 'bau-vergleich-module-'))
const gitIn = (ort, ...args) =>
  execFileSync('git', ['-C', ort, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf8', timeout: 60_000 }).trim()
const schreibe = (ort, pfad, text) => {
  mkdirSync(path.dirname(path.join(ort, pfad)), { recursive: true })
  writeFileSync(path.join(ort, pfad), text)
}
// Der Vergleichsbau legt im Baum einen Commit an; der CI-Runner hat keine globale Git-Kennung (Lauf 145433831975: Exit 1, kein Protokoll).
// Das Kind läuft ohne globale und Systemkonfiguration (wie im Runner), damit der Test auch auf Entwicklerrechnern gleich prüft.
const LEERE_KONFIG = path.join(wurzel, 'leere-gitconfig')
const KENNUNG = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }
const OHNE_KONFIG = { GIT_CONFIG_GLOBAL: LEERE_KONFIG, GIT_CONFIG_NOSYSTEM: '1' }
// Der Bau im Wegwerf-Repo; zusammengesetzt, weil der Pfad im Text eine Kante zum echten Bau und damit zur halben Webseite wäre (`abhaengigkeits-graph.mjs`)
const BAU = ['pipeline', 'build.ts'].join('/')
const tsxAttrappe = (ort, marke) => {
  schreibe(ort, 'node_modules/tsx/package.json', '{"name":"tsx","version":"0.0.0","type":"module","exports":"./index.mjs"}\n')
  schreibe(ort, 'node_modules/tsx/index.mjs', `console.log('TSX-VON-${marke}')\n`)
}

try {
  writeFileSync(LEERE_KONFIG, '')
  // --- Einheiten ---
  const a = path.join(wurzel, 'einheit-a')
  const b = path.join(wurzel, 'einheit-b')
  const baum = path.join(wurzel, 'einheit-baum')
  for (const o of [a, b, baum]) mkdirSync(o, { recursive: true })
  assert.equal(findeModule([a, b]), null, 'ohne tsx nirgends: kein Treffer')
  schreibe(b, 'node_modules/tsx/package.json', '{}')
  assert.equal(findeModule([a, b]), path.join(b, 'node_modules'), 'nur der zweite Ort hat tsx: der zweite gilt')
  schreibe(a, 'node_modules/leer/x', '')
  assert.equal(findeModule([a, b]), path.join(b, 'node_modules'), 'ein node_modules ohne tsx im ersten zählt nicht')
  schreibe(a, 'node_modules/tsx/package.json', '{}')
  assert.equal(findeModule([a, b]), path.join(a, 'node_modules'), 'beide haben tsx: der erste (Arbeitsbaum) gewinnt')

  const verlinkt = []
  const installiert = []
  const attrappen = { verlinke: (...x) => verlinkt.push(x), installiere: (x) => installiert.push(x) }
  assert.deepEqual(versorgeModule(baum, [a, b], attrappen), { art: 'verlinkt', quelle: path.join(a, 'node_modules') })
  assert.deepEqual(verlinkt, [[path.join(a, 'node_modules'), path.join(baum, 'node_modules'), 'junction']])
  assert.deepEqual(installiert, [], 'mit Quelle kein npm ci')

  verlinkt.length = 0
  const c = path.join(wurzel, 'einheit-c')
  mkdirSync(c, { recursive: true })
  assert.deepEqual(versorgeModule(baum, [c, path.join(wurzel, 'gibt-es-nicht')], attrappen), { art: 'installiert' })
  assert.deepEqual(installiert, [baum], 'ohne Quelle: Installation im Vergleichsbaum')
  assert.deepEqual(verlinkt, [], 'ohne Quelle kein Link ins Leere')

  installiert.length = 0
  const mitEigenem = path.join(wurzel, 'einheit-eigen')
  schreibe(mitEigenem, 'node_modules/tsx/package.json', '{}')
  assert.deepEqual(versorgeModule(mitEigenem, [a, b], attrappen), { art: 'vorhanden' }, 'Baum mit eigenem tsx bleibt unverändert')
  assert.deepEqual([verlinkt, installiert], [[], []])

  // --- Prozess: echter bau-vergleich.mjs im Wegwerf-Repo ---
  const KOPIE = /^(bau-vergleich.*|einzel-sperre.*|schwerer-lauf|vergleich-unterschied)\.mjs$/
  const werkzeuge = readdirSync(hier).filter((f) => KOPIE.test(f) && !f.endsWith('.test.mjs'))
  assert.ok(werkzeuge.includes('bau-vergleich.mjs') && werkzeuge.includes('einzel-sperre-schlange.mjs'), 'Kopierliste findet die Werkzeuge')

  /** Baut Hauptrepo (Basis + Kandidat) und einen Arbeitsbaum am Kandidaten; `eigenes` = Marke eines tsx im Arbeitsbaum oder null. */
  function lauf(name, eigenes) {
    const haupt = path.join(wurzel, name, 'haupt')
    const arbeit = path.join(wurzel, name, 'arbeit')
    const tmp = path.join(wurzel, name, 'tmp')
    mkdirSync(haupt, { recursive: true })
    mkdirSync(tmp, { recursive: true })
    gitIn(haupt, 'init', '-q', '-b', 'main')
    for (const f of werkzeuge) {
      mkdirSync(path.join(haupt, 'tools'), { recursive: true })
      copyFileSync(path.join(hier, f), path.join(haupt, 'tools', f))
    }
    mkdirSync(path.join(haupt, 'shared'), { recursive: true })
    cpSync(path.join(hier, '..', 'shared'), path.join(haupt, 'shared'), { recursive: true }) // die Werkzeuge importieren daraus samt Folgeimporten
    schreibe(haupt, 'package.json', '{"name":"w","private":true,"type":"module"}\n')
    schreibe(haupt, '.gitignore', 'node_modules\ndata/cache\n')
    schreibe(haupt, 'public/data/titles.json', '[]\n')
    schreibe(haupt, 'public/data/franchises.json', '[]\n')
    schreibe(haupt, 'data/leer.json', '{}\n')
    schreibe(haupt, BAU, "import { writeFileSync } from 'node:fs'\nwriteFileSync('public/data/ergebnis.json', '{\"v\":1}\\n')\n")
    gitIn(haupt, 'add', '-A')
    gitIn(haupt, 'commit', '-q', '-m', 'basis')
    const basis = gitIn(haupt, 'rev-parse', 'HEAD')
    schreibe(haupt, BAU, "import { writeFileSync } from 'node:fs'\nwriteFileSync('public/data/ergebnis.json', '{\"v\":2}\\n')\n")
    gitIn(haupt, 'add', '-A')
    gitIn(haupt, 'commit', '-q', '-m', 'kandidat')
    const kandidat = gitIn(haupt, 'rev-parse', 'HEAD')
    tsxAttrappe(haupt, 'HAUPT')
    gitIn(haupt, 'worktree', 'add', '--quiet', '--detach', arbeit, kandidat)
    if (eigenes) tsxAttrappe(arbeit, eigenes)
    const r = spawnSync(process.execPath, [path.join(arbeit, 'tools', 'bau-vergleich.mjs'), basis, kandidat], {
      cwd: arbeit,
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp, CI: 'true', BAU_VERGLEICH_KATALOG: '', ...OHNE_KONFIG, ...KENNUNG },
    })
    const ablage = path.join(tmp, 'bau-vergleich')
    const protokolle = readdirSync(ablage, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('baum-'))
      .map((e) => readFileSync(path.join(ablage, e.name, '_protokoll.txt'), 'utf8'))
    return { r, protokolle }
  }

  const ohne = lauf('ohne', null)
  const meldung = `${ohne.r.stdout}\n${ohne.r.stderr}`
  assert.equal(ohne.r.status, 1, `Arbeitsbaum ohne node_modules: Vergleich läuft und findet den Unterschied (Exit 1, nicht 2)\n${meldung}`)
  assert.equal(ohne.protokolle.length, 2, `beide Bauten haben ein Protokoll\n${meldung}`)
  for (const p of ohne.protokolle) assert.match(p, /^exit 0\n[\s\S]*TSX-VON-HAUPT/, 'Bau lief mit dem tsx des Hauptordners')

  const mit = lauf('mit', 'ARBEIT')
  assert.equal(mit.r.status, 1, `Arbeitsbaum mit eigenem tsx: Exit 1\n${mit.r.stdout}\n${mit.r.stderr}`)
  for (const p of mit.protokolle) {
    assert.match(p, /^exit 0\n[\s\S]*TSX-VON-ARBEIT/, 'Bau lief mit dem tsx des Arbeitsbaums')
    assert.doesNotMatch(p, /TSX-VON-HAUPT/, 'der Hauptordner kam nicht zum Zug')
  }
  console.log('ok: bau-vergleich-module')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
