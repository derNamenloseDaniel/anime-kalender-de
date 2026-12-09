/** Gegenprobe zu `tools/shared-ungetestet.mjs`: Aufruf `node tools/shared-ungetestet.test.mjs`. */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LIB_ARTEN, bewerte, exportierteFunktionen, gegenGrenzen, istLibModul, istTestdatei, messe, messeAlle, woherFilter, woherZeilen } from './shared-ungetestet.mjs'

const WERKZEUG = join(dirname(fileURLToPath(import.meta.url)), 'shared-ungetestet.mjs')
const karte = (o) => new Map(Object.entries(o))
const FUNKTIONEN = 'export function eins() {}\nexport const zwei = () => 2\nexport async function drei() {}\nexport const vier = function () {}\n'

// Erkennung der Exporte: vier Funktionsformen zählen, Typen, Werte und Nicht-Exporte nicht.
assert.deepEqual(exportierteFunktionen('shared/m.ts', FUNKTIONEN), ['eins', 'zwei', 'drei', 'vier'])
assert.deepEqual(exportierteFunktionen('shared/m.ts', "export type T = 1\nexport const K = 5\nexport interface I {}\nfunction intern() {}\nexport const s = 'x'\nexport class C {}\n"), [])
for (const p of ['pipeline/check-a.ts', 'pipeline/check-a.mjs', 'tools/a.test.mjs', 'web/src/x/a.test.tsx', 'web/src/a.test.ts']) assert.equal(istTestdatei(p), true, p)
for (const p of ['tools/a.mjs', 'pipeline/a.ts', 'web/src/a.ts', 'shared/a.ts']) assert.equal(istTestdatei(p), false, p)

// Kommentar-Treffer zählt nicht als getestet (zwei Glieder): Zeilen- und Blockkommentar.
{
  const s = messe(karte({
    'shared/a.ts': 'export function alpha() {}\nexport function beta() {}\n',
    'pipeline/check-a.ts': "// alpha wird hier nur erwähnt\n/* beta auch */\nconsole.log(1)\n",
  }))
  assert.equal(s.gesamt, 2, 'beide ungetestet, obwohl ihre Namen in Kommentaren stehen')
  assert.deepEqual(s.ungetestet.map((u) => u.name), ['alpha', 'beta'])
}
// Echter Treffer im Code zählt als getestet (zwei Glieder), auch in Test-Dateien unter tools/ und web/src/.
{
  const s = messe(karte({
    'shared/a.ts': 'export function alpha() {}\nexport function beta() {}\n',
    'pipeline/check-a.ts': "import { alpha } from '../shared/a.ts'\nalpha()\n",
    'web/src/a.test.tsx': "import { beta } from '../../shared/a.ts'\nbeta()\n",
  }))
  assert.equal(s.gesamt, 0)
}
// Teil eines längeren Wortes ist kein Treffer (zwei Glieder).
{
  const s = messe(karte({
    'shared/a.ts': 'export function alpha() {}\nexport function beta() {}\n',
    'tools/x.test.mjs': 'alphaX(); xbeta(); beta_2()\n',
  }))
  assert.equal(s.gesamt, 2)
}
// Getrennt: Modul im Test genannt, Funktion nicht (zwei Glieder) gegen völlig unberührtes Modul (zwei Glieder).
{
  const s = messe(karte({
    'shared/m1.ts': 'export function a1() {}\nexport function a2() {}\nexport function genutzt() {}\n',
    'shared/m2.ts': 'export function b1() {}\n',
    'shared/m3.ts': 'export function c1() {}\nexport function c2() {}\n',
    'tools/y.test.mjs': "import { genutzt } from '../shared/m1.ts'\ngenutzt()\n",
  }))
  assert.equal(s.modulGetestet, 2, 'a1, a2 im Modul m1, das ein Test nennt')
  assert.equal(s.unberuehrt, 3, 'b1, c1, c2 in Modulen, die kein Test nennt')
  assert.equal(s.gesamt, 5)
  assert.deepEqual(s.ungetestet.filter((u) => u.art === 'modulGetestet').map((u) => u.name), ['a1', 'a2'])
  assert.equal(s.funktionen, 6)
}
// Nur shared/*.ts zählt: andere Ordner, Unterordner und Testdateien in shared/ nicht.
assert.equal(messe(karte({ 'pipeline/p.ts': 'export function p() {}\n', 'shared/sub/u.ts': 'export function u() {}\n', 'shared/t.test.ts': 'export function t() {}\n', 'shared/m.ts': 'export function m() {}\n' })).gesamt, 1)
// Ein Modulname nur im Kommentar macht das Modul nicht „getestet“.
assert.equal(messe(karte({ 'shared/m.ts': 'export function f() {}\n', 'tools/y.test.mjs': "// import '../shared/m.ts'\n1\n" })).unberuehrt, 1)

// pipeline/lib/ als zweiter Bereich: je Rolle zwei Glieder (getestet, nur Modul genannt, unberührt), shared/ zählt dort nicht und umgekehrt.
{
  const dat = karte({
    'pipeline/lib/g.ts': 'export function g1() {}\nexport function g2() {}\n',
    'pipeline/lib/m.ts': 'export function m1() {}\nexport const m2 = () => 1\nexport function mgetestet() {}\n',
    'pipeline/lib/u.ts': 'export function u1() {}\nexport function u2() {}\n',
    'pipeline/lib/sub/x.ts': 'export function sub() {}\n',
    'pipeline/lib/t.test.ts': 'export function imTest() {}\n',
    'pipeline/p.ts': 'export function aussen() {}\n',
    'shared/s.ts': 'export function sh() {}\n',
    'pipeline/check-g.ts': "import { g1, g2 } from './lib/g.ts'\ng1(); g2()\n",
    'pipeline/lib/m.test.ts': "import { mgetestet } from './m.ts'\nmgetestet()\n",
  })
  const lib = messe(dat, 'lib')
  assert.equal(lib.funktionen, 7, 'g1 g2 m1 m2 mgetestet u1 u2; Unterordner, Testdatei, pipeline/ und shared/ zählen nicht')
  assert.equal(lib.modulGetestet, 2, 'm1, m2 im Modul, das ein Test nennt')
  assert.equal(lib.unberuehrt, 2, 'u1, u2')
  assert.equal(lib.gesamt, 4)
  assert.deepEqual(messe(dat).ungetestet.map((u) => u.name), ['sh'], 'shared-Zählung sieht pipeline/lib nicht')
  const alle = messeAlle(dat)
  assert.deepEqual([alle.libGesamt, alle.libUnberuehrt, alle.libModulGetestet, alle.libFunktionen, alle.gesamt], [4, 2, 2, 7, 1])
  assert.equal(istLibModul('pipeline/lib/a.ts'), true)
  for (const p of ['pipeline/lib/a.test.ts', 'pipeline/lib/a.d.ts', 'pipeline/lib/s/a.ts', 'pipeline/a.ts', 'shared/a.ts', 'pipeline/lib/a.mjs']) assert.equal(istLibModul(p), false, p)
  // Grenzen je Bereich mit eigenen Schlüsseln: lib über der Grenze rot, gehalten grün, Basis höher rot, gesunken wird übernommen.
  const s = { gesamt: 1, unberuehrt: 0, libGesamt: 4, libUnberuehrt: 2 }
  const arten = [...['gesamt', 'unberuehrt'], ...LIB_ARTEN]
  assert.equal(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0, libGesamt: 4, libUnberuehrt: 2 }, null, arten).fehler.length, 0, 'gehalten')
  assert.equal(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0, libGesamt: 3, libUnberuehrt: 2 }, null, arten).fehler.length, 1, 'libGesamt um eins zu hoch')
  assert.equal(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0, libGesamt: 4, libUnberuehrt: 1 }, null, arten).fehler.length, 1, 'libUnberuehrt um eins zu hoch')
  assert.match(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0, libGesamt: 3, libUnberuehrt: 2 }, null, arten).fehler[0], /^pipeline\/lib\/: Zähler „libGesamt“/)
  assert.deepEqual(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0, libGesamt: 9, libUnberuehrt: 7 }, null, arten).neu, { gesamt: 1, unberuehrt: 0, libGesamt: 4, libUnberuehrt: 2 })
  assert.equal(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0, libGesamt: 4, libUnberuehrt: 2 }, { gesamt: 1, unberuehrt: 0, libGesamt: 3, libUnberuehrt: 2 }, arten).fehler.length, 1, 'Grenze höher als Basis (libGesamt)')
  assert.equal(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0, libGesamt: 4, libUnberuehrt: 2 }, { gesamt: 1, unberuehrt: 0, libGesamt: 4, libUnberuehrt: 1 }, arten).fehler.length, 1, 'Grenze höher als Basis (libUnberuehrt)')
  assert.equal(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0, libGesamt: 4, libUnberuehrt: 2 }, { gesamt: 1, unberuehrt: 0 }, arten).fehler.length, 0, 'Basis ohne lib-Schlüssel (erste Einführung) hält nicht auf')
  assert.equal(gegenGrenzen(s, { gesamt: 1, unberuehrt: 0 }, null, arten).fehler.length, 2, 'fehlende lib-Grenzen sind rot')
  console.log('  ✓ pipeline/lib Zählung und Ratsche')
}

// Ratsche: gegen die Grenzdatei und gegen die Basis.
const stand = { gesamt: 5, unberuehrt: 3 }
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 3 }).fehler.length, 0, 'gleich ist grün')
assert.equal(gegenGrenzen(stand, { gesamt: 4, unberuehrt: 3 }).fehler.length, 1, 'gesamt um eins zu hoch')
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 2 }).fehler.length, 1, 'unberührt um eins zu hoch')
assert.deepEqual(gegenGrenzen(stand, { gesamt: 9, unberuehrt: 3 }).neu, { gesamt: 5, unberuehrt: 3 }, 'gesunken wird übernommen')
assert.deepEqual(gegenGrenzen({ gesamt: 9, unberuehrt: 9 }, { gesamt: 5, unberuehrt: 3 }).neu, { gesamt: 5, unberuehrt: 3 }, 'erhöht nie')
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 3 }, { gesamt: 5, unberuehrt: 3 }).fehler.length, 0, 'Basis gleich')
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 3 }, { gesamt: 4, unberuehrt: 3 }).fehler.length, 1, 'Grenze höher als Basis (gesamt)')
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 3 }, { gesamt: 5, unberuehrt: 2 }).fehler.length, 1, 'Grenze höher als Basis (unberührt)')
assert.equal(gegenGrenzen(stand, { gesamt: 5 }).fehler.length, 1, 'fehlende Grenze ist rot')
console.log('  ✓ Zählung und Ratsche')

// --woher: je Funktion Modul, Name, Zustand; bei „getestet“ höchstens drei Testdateien und die Gesamtzahl.
// Fixture: je Rolle zwei Funktionen in zwei Modulen (getestet in m1 mit vier und genau drei Testdateien, nur Modul getestet in m2,
// unberührt in m3 auch bei Nennung in einer Nicht-Testdatei, Name nur im Kommentar in m4).
const WOHER_DATEIEN = {
  'shared/m1.ts': 'export function gut1() {}\nexport function gut2() {}\n',
  'shared/m2.ts': 'export function modulA() {}\nexport const modulB = () => 1\n',
  'shared/m3.ts': 'export function leer1() {}\nexport function leer2() {}\n',
  'shared/m4.ts': 'export function kommA() {}\nexport function kommB() {}\n',
  'pipeline/check-a.ts': "import { gut1, gut2 } from '../shared/m1.ts'\ngut1(); gut2()\n",
  'pipeline/check-b.ts': 'gut1(); gut2()\n',
  'tools/c.test.mjs': 'gut1(); gut2()\n',
  'web/src/d.test.ts': 'gut1()\n',
  'tools/hilfe.mjs': 'leer1()\n',
  'tools/e.test.mjs': "import '../shared/m2.ts'\n",
  'tools/g.test.mjs': "import '../shared/m4.ts'\n// kommA\n/* kommB */\n",
}
const WOHER_SOLL = [
  'shared/m1.ts gut1 getestet 4 Testdateien: pipeline/check-a.ts, pipeline/check-b.ts, tools/c.test.mjs, … (+1)',
  'shared/m1.ts gut2 getestet 3 Testdateien: pipeline/check-a.ts, pipeline/check-b.ts, tools/c.test.mjs',
  'shared/m2.ts modulA modulGetestet',
  'shared/m2.ts modulB modulGetestet',
  'shared/m3.ts leer1 unberuehrt',
  'shared/m3.ts leer2 unberuehrt',
  'shared/m4.ts kommA modulGetestet',
  'shared/m4.ts kommB modulGetestet',
]
{
  const zeilen = bewerte(karte(WOHER_DATEIEN))
  assert.deepEqual(woherZeilen(zeilen), WOHER_SOLL)
  assert.deepEqual(woherZeilen(zeilen, 'shared/m2.ts'), [WOHER_SOLL[2], WOHER_SOLL[3]], 'Modulfilter')
  assert.deepEqual(woherZeilen(zeilen, 'gut2'), [WOHER_SOLL[1]], 'Funktionsfilter')
  assert.deepEqual(woherZeilen(zeilen, 'kommB'), [WOHER_SOLL[7]], 'Kommentar-Name bleibt ungetestet')
  assert.deepEqual(woherZeilen(zeilen, 'gibtsnicht'), [])
  assert.deepEqual(woherZeilen(zeilen, 'm1.ts'), [], 'Modulfilter nur mit vollem Pfad')
  // Dieselbe Bewertung wie die Zählung: getestet zählt nicht, der Rest in der Reihenfolge der Liste.
  const stand = messe(karte(WOHER_DATEIEN))
  assert.equal(stand.funktionen, zeilen.length)
  assert.deepEqual(stand.ungetestet.map((u) => `${u.modul} ${u.name} ${u.art}`), zeilen.filter((z) => z.art !== 'getestet').map((z) => `${z.modul} ${z.name} ${z.art}`))
  // Ohne den Import in g.test.mjs bliebe von m4 nur der Kommentar: unberührt.
  const { 'tools/g.test.mjs': _g, ...ohneImport } = WOHER_DATEIEN
  const kommentarNur = bewerte(karte({ ...ohneImport, 'tools/g.test.mjs': '// kommA\n/* kommB */\n' }))
  assert.deepEqual(kommentarNur.filter((z) => z.modul === 'shared/m4.ts').map((z) => z.art), ['unberuehrt', 'unberuehrt'])
  assert.equal(woherFilter(['x', '--woher', 'addMonths']), 'addMonths')
  assert.equal(woherFilter(['--woher']), null)
  assert.equal(woherFilter(['--woher', '--liste']), null, 'ein Schalter ist kein Filter')
  assert.equal(woherFilter(['--liste']), undefined)
  console.log('  ✓ --woher')
}

// Prozess im Wegwerf-Repo: Exit-Code und Schlusszeile; der Kommentar-Treffer ist rot, der echte grün.
const wurzel = mkdtempSync(join(tmpdir(), 'shared-ungetestet-'))
const git = (...a) => execFileSync('git', a, { cwd: wurzel, windowsHide: true, timeout: 60000, stdio: 'ignore' })
const schreibe = (pfad, text) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), text)
}
const lauf = (...a) => spawnSync(process.execPath, [WERKZEUG, wurzel, ...a], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: '' } })
try {
  git('init', '-q')
  schreibe('shared/a.ts', 'export function alpha() {}\nexport function beta() {}\n')
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":0,"unberuehrt":0,"libGesamt":0,"libUnberuehrt":0}\n')
  schreibe('pipeline/check-a.ts', "// alpha beta\nimport '../shared/a.ts'\n")
  schreibe('pipeline/lib/l.ts', 'export function lalpha() {}\nexport function lbeta() {}\n')
  schreibe('pipeline/check-l.ts', "import { lalpha, lbeta } from './lib/l.ts'\nlalpha(); lbeta()\n")
  git('add', '-A')
  let r = lauf()
  assert.equal(r.status, 1, `Kommentar-Treffer muss rot sein: ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /„gesamt“ steht bei 2 statt höchstens 0/)
  schreibe('pipeline/check-a.ts', "import { alpha, beta } from '../shared/a.ts'\nalpha(); beta()\n")
  r = lauf()
  assert.equal(r.status, 0, `echter Treffer muss grün sein: ${r.stdout}${r.stderr}`)
  assert.match(r.stdout, /0 von 2 exportierten Funktionen/)
  // Festschreiben senkt, erhöht nie.
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":7,"unberuehrt":7,"libGesamt":0,"libUnberuehrt":0}\n')
  r = lauf('--festschreiben')
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(readFileSync(join(wurzel, 'tools/shared-ungetestet-grenzen.json'), 'utf8')), { gesamt: 0, unberuehrt: 0, libGesamt: 0, libUnberuehrt: 0 })
  schreibe('pipeline/check-a.ts', '1\n')
  r = lauf('--festschreiben')
  assert.equal(r.status, 1, 'Festschreiben erhöht nie')
  console.log('  ✓ Prozess')

  // Ausgabe ohne den neuen Schalter bleibt wörtlich wie vor dem Umbau (Zählzeile und --liste), --woher zeigt dieselbe Bewertung je Funktion.
  schreibe('pipeline/check-a.ts', "import { alpha } from '../shared/a.ts'\nalpha()\n")
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":9,"unberuehrt":9,"libGesamt":0,"libUnberuehrt":0}\n')
  r = lauf()
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, 'shared-ungetestet: 1 von 2 exportierten Funktionen in shared/ ohne Test (1 im getesteten Modul, 0 im unberührten), nur sinkend. Gesunken: der nächste Bestandsbau übernimmt es, im PR nicht festschreiben.\nlib-ungetestet: 0 von 2 exportierten Funktionen in pipeline/lib/ ohne Test (0 im getesteten Modul, 0 im unberührten), nur sinkend.\n')
  r = lauf('--liste')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, 'modulGetestet shared/a.ts beta\n')
  r = lauf('--woher')
  assert.equal(r.stdout, 'shared/a.ts alpha getestet 1 Testdateien: pipeline/check-a.ts\nshared/a.ts beta modulGetestet\npipeline/lib/l.ts lalpha getestet 1 Testdateien: pipeline/check-l.ts\npipeline/lib/l.ts lbeta getestet 1 Testdateien: pipeline/check-l.ts\n')
  r = lauf('--woher', 'beta')
  assert.equal(r.stdout, 'shared/a.ts beta modulGetestet\n', 'Filter Funktion; der Filter ist nicht die Wurzel')
  // Filter vor der Wurzel: der Filter darf nicht als Wurzel gelten.
  r = spawnSync(process.execPath, [WERKZEUG, '--woher', 'shared/a.ts', wurzel], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: '' } })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout.trim().split('\n').length, 2, 'Filter Modul, zwei Funktionen')
  r = lauf('--woher', 'pipeline/lib/l.ts')
  assert.equal(r.stdout.trim().split('\n').length, 2, 'Filter Modul in pipeline/lib/')
  r = lauf('--woher', 'gibtsnicht')
  assert.equal(r.status, 1, 'ohne Treffer Exit 1')
  assert.match(r.stderr, /keine exportierte Funktion zu „gibtsnicht“/)
  console.log('  ✓ --woher als Prozess, Ausgabe ohne Schalter unverändert')

  // pipeline/lib/: Kommentar-Treffer ist rot mit eigener Meldung, echter grün; die shared-Grenzen bleiben unberührt (Prozess, beide Bereiche).
  schreibe('pipeline/check-l.ts', "// lalpha lbeta\nimport './lib/l.ts'\n")
  r = lauf()
  assert.equal(r.status, 1, `Kommentar-Treffer in lib muss rot sein: ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /pipeline\/lib\/: Zähler „libGesamt“ steht bei 2 statt höchstens 0/)
  assert.doesNotMatch(r.stderr, /shared\/: Zähler/, 'shared bleibt grün')
  schreibe('pipeline/check-l.ts', "import { lalpha } from './lib/l.ts'\nlalpha()\n")
  r = lauf()
  assert.equal(r.status, 1, 'eine ungetestete lib-Funktion über der Grenze 0 ist rot')
  assert.match(r.stderr, /„libGesamt“ steht bei 1 statt höchstens 0/)
  schreibe('pipeline/lib/u.ts', 'export function uone() {}\nexport const utwo = () => 2\n')
  schreibe('pipeline/check-l.ts', "import { lalpha, lbeta } from './lib/l.ts'\nlalpha(); lbeta()\n")
  r = lauf()
  assert.equal(r.status, 1, 'ein unberührtes lib-Modul ist rot')
  assert.match(r.stderr, /„libUnberuehrt“ steht bei 2 statt höchstens 0/)
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":1,"unberuehrt":0,"libGesamt":2,"libUnberuehrt":2}\n')
  r = lauf('--liste')
  assert.equal(r.stdout, 'modulGetestet shared/a.ts beta\nunberuehrt    pipeline/lib/u.ts uone\nunberuehrt    pipeline/lib/u.ts utwo\n', '--liste zeigt die lib-Funktionen')
  r = lauf('--woher', 'utwo')
  assert.equal(r.stdout, 'pipeline/lib/u.ts utwo unberuehrt\n', '--woher findet lib-Funktionen')
  // Nur lib gesunken: der Hinweis steht an der lib-Zeile, nicht an der shared-Zeile.
  rmSync(join(wurzel, 'pipeline/lib/u.ts'))
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":1,"unberuehrt":0,"libGesamt":5,"libUnberuehrt":5}\n')
  r = lauf()
  assert.equal(r.status, 0, r.stderr)
  const zeilen = r.stdout.trim().split('\n')
  assert.doesNotMatch(zeilen[0], /Gesunken/)
  assert.match(zeilen[1], /^lib-ungetestet: .* nur sinkend\. Gesunken: /)
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":1,"unberuehrt":0,"libGesamt":0,"libUnberuehrt":0}\n')
  schreibe('pipeline/lib/u.ts', 'export function uone() {}\nexport const utwo = () => 2\n')
  rmSync(join(wurzel, 'pipeline/lib/u.ts'))
  r = lauf()
  assert.equal(r.status, 0, `ohne das unberührte Modul wieder grün: ${r.stdout}${r.stderr}`)
  console.log('  ✓ pipeline/lib als Prozess')

  // Ohne exportierte Funktion in shared/ ist der Wächter blind: Exit 1 mit Meldung, auch bei --woher.
  const leer = mkdtempSync(join(tmpdir(), 'shared-ungetestet-leer-'))
  try {
    execFileSync('git', ['init', '-q'], { cwd: leer, windowsHide: true, timeout: 60000, stdio: 'ignore' })
    writeFileSync(join(leer, 'README.md'), 'x\n')
    for (const schalter of [[], ['--woher']]) {
      r = spawnSync(process.execPath, [WERKZEUG, leer, ...schalter], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: '' } })
      assert.equal(r.status, 1, `blinder Wächter muss rot sein: ${r.stdout}${r.stderr}`)
      assert.match(r.stderr, /0 exportierte Funktionen in shared\/ gefunden/)
    }
    // Nur shared/ vorhanden, pipeline/lib/ leer: der lib-Teil wäre blind (Meldung nennt pipeline/lib/).
    mkdirSync(join(leer, 'shared'), { recursive: true })
    writeFileSync(join(leer, 'shared/a.ts'), 'export function a() {}\n')
    r = spawnSync(process.execPath, [WERKZEUG, leer], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: '' } })
    assert.equal(r.status, 1, `blinder lib-Teil muss rot sein: ${r.stdout}${r.stderr}`)
    assert.match(r.stderr, /0 exportierte Funktionen in pipeline\/lib\/ gefunden/)
  } finally {
    rmSync(leer, { recursive: true, force: true })
  }

  // PR-Ereignis: Basis ist HEAD^1 des Merge-Commits; eine höhere Grenze als dort ist rot, eine gleiche grün.
  const commit = (nachricht) => git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', nachricht)
  const pr = () => lauf_mit('pull_request')
  function lauf_mit(ereignis) {
    return spawnSync(process.execPath, [WERKZEUG, wurzel], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: ereignis, GITHUB_BASE_REF: '' } })
  }
  schreibe('pipeline/check-a.ts', "import { alpha, beta } from '../shared/a.ts'\nalpha(); beta()\n")
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":0,"unberuehrt":0,"libGesamt":0,"libUnberuehrt":0}\n')
  git('add', '-A')
  commit('basis')
  git('checkout', '-q', '-b', 'seite')
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":5,"unberuehrt":5,"libGesamt":0,"libUnberuehrt":0}\n')
  git('add', '-A')
  commit('seite')
  git('checkout', '-q', '-')
  schreibe('README.md', 'x\n')
  git('add', '-A')
  commit('main weiter')
  git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  r = pr()
  assert.equal(r.status, 1, `höhere Grenze als auf der Basis muss rot sein: ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /höher als auf der Basis \(0\)/)
  assert.equal(lauf_mit('').status, 0, 'ohne PR-Ereignis gilt nur die Grenzdatei')
  console.log('  ✓ Basis im PR-Ereignis')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('shared-ungetestet.test: ok')
