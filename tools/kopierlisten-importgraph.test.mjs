/**
 * Kopierlisten der Wegwerf-Repo-Tests gegen den Importgraph (Bauer 2123 und 1647: je ein roter Lauf, weil eine neu
 * importierte Datei in der Kopie fehlte). Jede von den Einstiegen transitiv erreichte Datei aus `tools/` muss in der
 * Liste stehen; fehlt eine, ist dieser Test lokal rot, bevor der Lauf rot wird.
 * Aufruf: `node tools/kopierlisten-importgraph.test.mjs`
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { abschluss, direkteNachbarn } from './importgraph.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const lies = (pfad) => readFileSync(join(WURZEL, pfad), 'utf8')

/** Erreichte Dateien, die weder kopiert noch ausdrücklich ausgenommen sind. */
export const fehlende = (erreicht, kopiert, ausnahmen = []) => erreicht.filter((d) => !kopiert.includes(d) && !ausnahmen.includes(d))

const wacheKopien = () => [...lies('tools/wache-verdrahtung.test.mjs').match(/^const KOPIEN = \[(.*)\]$/m)[1].matchAll(/'([^']+)'/g)].map((m) => m[1])
const commitKopien = () => lies('tools/commit-data-test.sh').match(/for datei in ([^;]+); do/)[1].trim().split(/\s+/)
/** `const <name> = [...]` aus einer Datei; `endung` ergänzt Namen ohne Endung (Liste RUNNER in check-patchnotes-historie-flach.ts). */
const listeIn = (pfad, name, endung = '') => [...lies(pfad).match(new RegExp(`^const ${name} = \\[(.*)\\]$`, 'm'))[1].matchAll(/'([^']+)'/g)].map((m) => (/\.\w+$/.test(m[1]) ? m[1] : m[1] + endung))
// Weitere Kulissen von check-logic-alle.mjs (08.12.2026, PR 6314: neuer Import tools/ratsche-main.mjs fehlte in zwei davon, Kette rot).
const RUNNER_KULISSEN = [
  ['tools/pruefung-ort.test.mjs', 'KOPIEN', ''],
  ['tools/pr-basis-vorab.test.mjs', 'KOPIEN', ''],
  ['pipeline/check-patchnotes-historie-flach.ts', 'RUNNER', '.mjs'],
]
const quellenPrKopien = () => [...lies('tools/quellen-pr-pruefung.test.mjs').match(/^const KOPIEN = \[(.*)\]$/m)[1].matchAll(/'([^']+)'/g)].map((m) => m[1])

// daten-pr-mergen.sh steht in quellen-pr.sh nur im Text des PR-Hinweises, nie als Aufruf.
const QUELLEN_PR_AUSNAHMEN = ['daten-pr-mergen.sh']

// `if node tools/<x>.mjs --festschreiben` in commit-data.sh ist ein Ratschen-Aufruf, der im Wegwerf-Repo bewusst ins Leere läuft;
// kopiert, würde er dort Grenzdateien festschreiben. umfang-ketten.mjs kommt nur über umfang-pruefen.mjs (umfang-basis.mjs auch über shared-ungetestet.mjs, darum kopiert).
const COMMIT_AUSNAHMEN = ['design-klassen.mjs', 'heute-utc.mjs', 'uhr-in-tests.mjs', 'umfang-pruefen.mjs', 'umfang-ketten.mjs', 'stumme-pfade.mjs', 'eslint-datei-url-pfad.mjs'] // die Regel kommt nur über stumme-pfade.mjs

// Kulissen-Konvention (N-578, PR 7237: anker-wache.test und werkzeug-flags.test kopierten die neu importierte Datei nicht mit, Kette zweimal rot):
// Jeder Test, der Werkzeuge in ein Wegwerf-Verzeichnis kopiert, führt die Kopierliste als `const KOPIEN = [...]` oder `const DATEIEN = [...]` (Namen
// mit oder ohne `tools/`) bzw. ein Kopiermuster als `const KOPIE_MUSTER = /…/` (gilt für alle Dateien in tools/ ohne `.test.`). Die Importe der kopierten
// Dateien müssen selbst kopiert sein; diese Erkennung gilt für alle Tests (tools/*.test.mjs, pipeline/check-*.ts), nicht für eine feste Aufzählung.
const KULISSEN_ENDUNG = /\.(mjs|cjs|js|sh)$/
const KULISSEN_MARKE = /KOPIEN|DATEIEN|KOPIE_MUSTER/

/** Kopierte Werkzeugnamen (in `tools/`) aus dem Text eines Tests: benannte Listen und Muster; `null`, wenn der Test keine Kulisse in dieser Form führt. */
export function kopierteWerkzeuge(text, werkzeuge) {
  const namen = new Set()
  let gefunden = false
  for (const m of text.matchAll(/^(?:export )?const (?:KOPIEN|DATEIEN) = \[([^\]]*)\]/gm)) {
    gefunden = true
    for (const s of m[1].matchAll(/'([^']+)'/g)) {
      const name = s[1].replace(/^tools\//, '')
      if (KULISSEN_ENDUNG.test(name) && !name.includes('/')) namen.add(name)
    }
  }
  for (const m of text.matchAll(/^(?:export )?const KOPIE_MUSTER = \/(.+)\/([a-z]*)$/gm)) {
    gefunden = true
    const muster = new RegExp(m[1], m[2])
    for (const w of werkzeuge) if (muster.test(w) && !w.includes('.test.')) namen.add(w)
  }
  return gefunden ? [...namen].sort() : null
}

/** Je Test mit Kulisse die Importe der kopierten Werkzeuge, die nicht kopiert und nicht ausgenommen sind: `{ test, kopiert, fehlt }`. */
export function kulissenLuecken(wurzel, ausnahmen = {}) {
  const werkzeuge = readdirSync(join(wurzel, 'tools')).filter((n) => KULISSEN_ENDUNG.test(n))
  const tests = [...werkzeuge.filter((n) => n.endsWith('.test.mjs')).map((n) => `tools/${n}`)]
  if (existsSync(join(wurzel, 'pipeline'))) tests.push(...readdirSync(join(wurzel, 'pipeline')).filter((n) => /^check-.*\.ts$/.test(n)).map((n) => `pipeline/${n}`))
  const ergebnis = []
  for (const test of tests) {
    const text = readFileSync(join(wurzel, test), 'utf8')
    if (!KULISSEN_MARKE.test(text)) continue
    const kopiert = kopierteWerkzeuge(text, werkzeuge)
    if (kopiert === null) continue
    const fehlt = fehlende(abschluss(kopiert, wurzel), kopiert, ausnahmen[test] ?? [])
    ergebnis.push({ test, kopiert, fehlt })
  }
  return ergebnis
}

function prueffaelleKulissen() {
  const faelle = [
    ["const KOPIEN = ['a.mjs']\n", ['a.mjs'], ['b.mjs'], 'Liste ohne den Import: rot'],
    ["const DATEIEN = ['tools/a.mjs', 'tools/b.mjs', 'data/x.json']\n", ['a.mjs', 'b.mjs'], [], 'DATEIEN mit tools/-Vorsatz, vollständig: grün'],
    ["const KOPIE_MUSTER = /^(a)/\n", ['a.mjs'], ['b.mjs'], 'Muster ohne den Import: rot'],
    ["const KOPIE_MUSTER = /^(a|b)/\n", ['a.mjs', 'b.mjs'], [], 'Muster mit Import: grün'],
  ]
  const ordner = mkdtempSync(join(tmpdir(), 'kulissen-'))
  try {
    mkdirSync(join(ordner, 'tools'))
    writeFileSync(join(ordner, 'tools', 'a.mjs'), "import './b.mjs'\n")
    writeFileSync(join(ordner, 'tools', 'b.mjs'), 'export {}\n')
    writeFileSync(join(ordner, 'tools', 'ohne.test.mjs'), "const x = 'keine Kulisse'\n")
    writeFileSync(join(ordner, 'tools', 'a.test.mjs'), 'export {}\n') // passt auf das Muster /^(a)/, ist aber ein Test und wird nie kopiert
    writeFileSync(join(ordner, 'tools', 'marke.test.mjs'), "// KOPIEN steht nur im Kommentar\nconst DATEIEN_ANZAHL = 3\n")
    for (const [text, kopiert, fehlt, was] of faelle) {
      writeFileSync(join(ordner, 'tools', 'k.test.mjs'), text)
      const treffer = kulissenLuecken(ordner).filter((e) => e.test === 'tools/k.test.mjs')
      assert.deepEqual(treffer, [{ test: 'tools/k.test.mjs', kopiert, fehlt }], was)
    }
    writeFileSync(join(ordner, 'tools', 'k.test.mjs'), "const KOPIEN = ['a.mjs']\n")
    assert.deepEqual(kulissenLuecken(ordner, { 'tools/k.test.mjs': ['b.mjs'] }).find((e) => e.test === 'tools/k.test.mjs').fehlt, [], 'Ausnahme gilt je Test')
    assert.deepEqual(kulissenLuecken(ordner).filter((e) => /^tools\/(ohne|marke)\.test\.mjs$/.test(e.test)), [], 'Test ohne Kulisse in Konvention (auch mit Markewort im Text) wird übersprungen')
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

function prueffaelleGraph() {
  assert.deepEqual(direkteNachbarn('a.mjs', "import { x } from './b.mjs'\nconst c = require('./c.cjs')\nawait import('./d.mjs')\nimport y from 'node:fs'\nimport z from '../pipeline/z.ts'\n"), ['b.mjs', 'c.cjs', 'd.mjs'])
  assert.deepEqual(direkteNachbarn('a.mjs', "// import { x } from './kommentar.mjs'\n/* require('./block.cjs') */\nimport { y } from './echt.mjs'\n"), ['echt.mjs'])
  assert.deepEqual(direkteNachbarn('a.sh', '# node tools/kommentar.mjs\nnode tools/echt.mjs x\nsource "$(dirname "${BASH_SOURCE[0]}")/lib.sh"\n'), ['echt.mjs', 'lib.sh'])
  const ordner = mkdtempSync(join(tmpdir(), 'kopierlisten-'))
  try {
    mkdirSync(join(ordner, 'tools'))
    writeFileSync(join(ordner, 'tools', 'start.mjs'), "import './mitte.mjs'\nimport './start.mjs'\n")
    writeFileSync(join(ordner, 'tools', 'mitte.mjs'), "import './ende.mjs'\nimport './fehlt.mjs'\n")
    writeFileSync(join(ordner, 'tools', 'ende.mjs'), 'export {}\n')
    assert.deepEqual(abschluss(['start.mjs'], ordner), ['ende.mjs', 'mitte.mjs', 'start.mjs'], 'transitiv, Kreis ok, fehlende Datei übersprungen')
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
  assert.deepEqual(fehlende(['a', 'b', 'c'], ['a'], ['c']), ['b'])
  assert.deepEqual(fehlende(['a'], ['a'], []), [])
}

prueffaelleGraph()
prueffaelleKulissen()
const wache = abschluss(['check-logic-alle.mjs', 'tests-alle.mjs'], WURZEL)
assert.ok(wache.length >= 8, `wache-verdrahtung: Importgraph leer (${wache.length})`)
assert.deepEqual(fehlende(wache, wacheKopien()), [], 'KOPIEN in tools/wache-verdrahtung.test.mjs: erreichte Dateien fehlen')
const commit = abschluss(['commit-data.sh'], WURZEL)
assert.ok(commit.length >= 10, `commit-data-test: Importgraph leer (${commit.length})`)
assert.deepEqual(fehlende(commit, commitKopien(), COMMIT_AUSNAHMEN), [], 'Kopierliste in tools/commit-data-test.sh: erreichte Dateien fehlen')
const quellenPr = abschluss(['quellen-pr.sh'], WURZEL)
assert.ok(quellenPr.length >= 7, `quellen-pr-pruefung: Importgraph leer (${quellenPr.length})`)
assert.ok(quellenPr.includes('rote-sammler-prs.mjs') && quellenPr.includes('kind-mit-limit.mjs'), 'quellen-pr-pruefung: der Graph findet den node-Aufruf über BASH_SOURCE nicht')
assert.deepEqual(fehlende(quellenPr, quellenPrKopien(), QUELLEN_PR_AUSNAHMEN), [], 'KOPIEN in tools/quellen-pr-pruefung.test.mjs: erreichte Dateien fehlen')
const runner = abschluss(['check-logic-alle.mjs'], WURZEL)
assert.ok(runner.includes('ratsche-main.mjs') && runner.includes('pr-basis.mjs'), `check-logic-alle: Importgraph unvollständig (${runner.join(' ')})`)
for (const [pfad, name, endung] of RUNNER_KULISSEN) assert.deepEqual(fehlende(runner, listeIn(pfad, name, endung)), [], `${name} in ${pfad}: von check-logic-alle.mjs erreichte Dateien fehlen`)
// Kulissen von tests-alle.mjs (12.12.2026, PR 6621: neuer Import ergebnis-muster.mjs fehlte in tests-alle-nicht-gestartet.test.mjs, Kette rot).
const testsAlle = abschluss(['tests-alle.mjs'], WURZEL)
assert.ok(testsAlle.includes('arbeiterpool.mjs') && testsAlle.includes('ergebnis-muster.mjs'), `tests-alle: Importgraph unvollständig (${testsAlle.join(' ')})`)
for (const pfad of ['tools/tests-alle-nicht-gestartet.test.mjs', 'tools/tests-alle-ci-token.test.mjs', 'tools/tests-alle-netz.test.mjs']) assert.deepEqual(fehlende(testsAlle, listeIn(pfad, 'KOPIEN')), [], `KOPIEN in ${pfad}: von tests-alle.mjs erreichte Dateien fehlen`)
// Alle Tests mit Kulisse in der Konvention (KOPIEN, DATEIEN, KOPIE_MUSTER), nicht nur die oben fest eingetragenen (N-578).
const kulissen = kulissenLuecken(WURZEL, { 'tools/quellen-pr-pruefung.test.mjs': QUELLEN_PR_AUSNAHMEN, 'tools/quellen-zurueckhalten.test.mjs': QUELLEN_PR_AUSNAHMEN, 'tools/bestand-fall-7850.test.mjs': QUELLEN_PR_AUSNAHMEN })
const kulissenNamen = kulissen.map((k) => k.test)
assert.ok(kulissen.length >= 10, `Kulissen-Erkennung: nur ${kulissen.length} Tests gefunden`)
for (const pflicht of ['tools/anker-wache.test.mjs', 'tools/werkzeug-flags.test.mjs', 'tools/diff-mutanten-basis.test.mjs', 'tools/wache-verdrahtung.test.mjs']) assert.ok(kulissenNamen.includes(pflicht), `Kulissen-Erkennung findet ${pflicht} nicht (Konstante KOPIEN, DATEIEN oder KOPIE_MUSTER umbenannt?)`)
assert.deepEqual(kulissen.filter((k) => k.fehlt.length).map((k) => `${k.test}: ${k.fehlt.join(' ')}`), [], 'Kopierliste oder KOPIE_MUSTER fehlt ein importiertes Werkzeug (erreichte Dateien fehlen in der Kulisse)')
console.log(`kopierlisten-importgraph.test: ok (${kulissen.length} Kulissen in Konvention geprüft; wache-verdrahtung ${wache.length} erreicht, commit-data-test ${commit.length} erreicht, ${COMMIT_AUSNAHMEN.length} ausgenommen, quellen-pr-pruefung ${quellenPr.length} erreicht)`)
