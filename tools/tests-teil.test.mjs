/**
 * Prüft die Aufteilung von `tools/tests-alle.mjs` auf CI-Jobs (`tools/tests-teil.mjs`):
 * die reine Auswahl (disjunkt, vollständig, langsame Tests abwechselnd), die Verdrahtung im echten Läufer (Wegwerf-Repo mit vier Attrappe-Tests)
 * und die Verdrahtung in package.json und pr-pruefung.yml (jede Hälfte läuft in der Kette, `check:vor-commit` hat dieselben Hälften).
 * Aufruf: `node tools/tests-teil.test.mjs`
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parse } from 'yaml'
import { workflowOhneZweitversuch } from './checkout-zweitversuch.mjs'
import { dauerVon, langsteZuerst, leseDauern, leseTeil, STANDARD_DAUER, VORN_AB, waehleTeil } from './tests-teil.mjs'

const WURZEL = resolve(import.meta.dirname, '..')

// 1. Argumente
assert.equal(leseTeil(['node', 'x']), null, 'ohne --teil: null (alle Tests)')
assert.deepEqual(leseTeil(['node', 'x', '--teil', '2/3']), { k: 2, n: 3 })
for (const falsch of [[], ['0/2'], ['3/2'], ['a/b'], ['1/'], ['1-2']]) {
  assert.throws(() => leseTeil(['node', 'x', '--teil', ...falsch]), /--teil verlangt k\/n/, `--teil ${falsch[0] ?? '(leer)'} wird abgewiesen`)
}

// 2. Auswahl: disjunkt, vollständig, Reihenfolge erhalten, langsame abwechselnd
const namen = Array.from({ length: 23 }, (_, i) => `t${String(i).padStart(2, '0')}.test.mjs`)
const langsam = ['t20.test.mjs', 't05.test.mjs', 't11.test.mjs', 'fehlt.test.mjs']
for (const n of [1, 2, 3, 5]) {
  const teile = Array.from({ length: n }, (_, i) => waehleTeil(namen, { k: i + 1, n }, langsam))
  assert.deepEqual(teile.flat().sort(), namen, `n=${n}: Teile ergeben zusammen genau alle Tests, ohne Doppelte`)
  for (const t of teile) assert.deepEqual(t, namen.filter((x) => t.includes(x)), `n=${n}: Reihenfolge wie in der Eingabe`)
}
const [eins, zwei] = [1, 2].map((k) => waehleTeil(namen, { k, n: 2 }, langsam))
assert.deepEqual([eins.includes('t20.test.mjs'), zwei.includes('t05.test.mjs'), eins.includes('t11.test.mjs')], [true, true, true], 'langsame Tests wechseln die Hälfte: t20, t05, t11 -> 1, 2, 1')
assert.deepEqual([eins.length, zwei.length], [12, 11], 'Größen 12 und 11')
assert.deepEqual(waehleTeil(namen, { k: 1, n: 1 }, langsam), namen, 'n=1: alle')
// Der erste langsame Test belegt Platz 0 (Teil 1); ein unbekannter langsamer Name davor belegt keinen Platz (Rest ungerade: ein Verschieben um 1 kehrt die Teile um)
const sechs = ['a.test.mjs', 'b.test.mjs', 'c.test.mjs', 'd.test.mjs', 'e.test.mjs', 'f.test.mjs']
assert.deepEqual(waehleTeil(sechs, { k: 1, n: 2 }, ['d.test.mjs']), ['b.test.mjs', 'd.test.mjs', 'e.test.mjs'], 'd auf Platz 0 (Teil 1), dann a, b, c, e, f abwechselnd: b und e in Teil 1')
assert.deepEqual(waehleTeil(sechs, { k: 2, n: 2 }, ['d.test.mjs']), ['a.test.mjs', 'c.test.mjs', 'f.test.mjs'], 'Teil 2 gegenüber')
assert.deepEqual(waehleTeil(sechs, { k: 1, n: 2 }, ['unbekannt.test.mjs', 'd.test.mjs']), ['b.test.mjs', 'd.test.mjs', 'e.test.mjs'], 'ein unbekannter langsamer Name belegt keinen Platz')
assert.notDeepEqual(waehleTeil(namen, { k: 1, n: 2 }, []), eins, 'die Liste der langsamen Tests ändert die Aufteilung (Kontrolle)')

// 2b. Nach Messdauer (17.12.2026): disjunkt und vollständig bei jeder Tabelle, ausgeglichen (LPT), deterministisch, unbekannte Namen mit STANDARD_DAUER
let saat = 7
const zufall = () => ((saat = (saat * 1103515245 + 12345) % 2147483648) / 2147483648)
for (let runde = 0; runde < 40; runde += 1) {
  const dauer = Object.fromEntries(namen.filter(() => zufall() < 0.8).map((t) => [t, Math.round(zufall() * 300) / 10]))
  for (const n of [1, 2, 3, 5]) {
    const teile = Array.from({ length: n }, (_, i) => waehleTeil(namen, { k: i + 1, n }, langsam, dauer))
    assert.deepEqual(teile.flat().sort(), namen, `Dauer, Runde ${runde}, n=${n}: Teile ergeben genau alle Tests`)
    for (const t of teile) assert.deepEqual(t, namen.filter((x) => t.includes(x)), `Dauer, n=${n}: Reihenfolge wie in der Eingabe`)
    const summen = teile.map((t) => t.reduce((s, x) => s + dauerVon(dauer, x), 0))
    const groesste = Math.max(...namen.map((x) => dauerVon(dauer, x)))
    assert.ok(Math.max(...summen) - Math.min(...summen) <= groesste + 1e-9, `Dauer, n=${n}: Summen ${summen.map((s) => s.toFixed(1))} liegen höchstens eine größte Dauer auseinander`)
    assert.deepEqual(waehleTeil([...namen], { k: 1, n }, [], { ...dauer }), teile[0], 'deterministisch: gleiche Eingabe, gleicher Teil')
  }
}
const vier = ['a.test.mjs', 'b.test.mjs', 'c.test.mjs', 'd.test.mjs']
assert.deepEqual(waehleTeil(vier, { k: 1, n: 2 }, [], { 'd.test.mjs': 50, 'c.test.mjs': 40 }), ['d.test.mjs'], 'd (50 s) allein in Teil 1')
assert.deepEqual(waehleTeil(vier, { k: 2, n: 2 }, [], { 'd.test.mjs': 50, 'c.test.mjs': 40 }), ['a.test.mjs', 'b.test.mjs', 'c.test.mjs'], 'c (40 s) und die unbekannten a, b (je 1 s) in Teil 2')
assert.deepEqual(waehleTeil(vier, { k: 1, n: 2 }, [], {}), ['a.test.mjs', 'c.test.mjs'], 'leere Tabelle: alle gleich schwer, abwechselnd')
assert.equal(dauerVon({ x: -3, y: 'zehn', z: Infinity, w: 0 }, 'x'), STANDARD_DAUER, 'negative Dauer gilt als Standard')
assert.deepEqual(['y', 'z', 'w', 'fehlt'].map((n) => dauerVon({ y: 'zehn', z: Infinity, w: 0 }, n)), [STANDARD_DAUER, STANDARD_DAUER, 0, STANDARD_DAUER], 'Text, unendlich, fehlend: Standard; 0 bleibt 0')
// Reihenfolge im Pool: nur gemessene ab VORN_AB, längste zuerst, Gleichstand nach Eingabe
assert.deepEqual(langsteZuerst(vier, { 'b.test.mjs': VORN_AB, 'c.test.mjs': 90, 'd.test.mjs': VORN_AB - 0.1, 'a.test.mjs': VORN_AB }), [2, 0, 1], 'c (90 s) vor a und b (je VORN_AB), d darunter nicht vorn')
assert.deepEqual(langsteZuerst(vier, null), [], 'ohne Tabelle: keine Vorziehung')
// Tabelle lesen: fehlt oder kaputt → null (alte Teilung), sonst die Art
const tabellenOrdner = mkdtempSync(join(tmpdir(), 'pruef-dauern-'))
try {
  mkdirSync(join(tabellenOrdner, 'tools'))
  assert.equal(leseDauern(tabellenOrdner, 'tests'), null, 'ohne Datei: null')
  writeFileSync(join(tabellenOrdner, 'tools', 'pruef-dauern.json'), '{kaputt')
  assert.equal(leseDauern(tabellenOrdner, 'tests'), null, 'kaputte Datei: null')
  writeFileSync(join(tabellenOrdner, 'tools', 'pruef-dauern.json'), JSON.stringify({ tests: { 'a.test.mjs': 3 }, logik: [1] }))
  assert.deepEqual(leseDauern(tabellenOrdner, 'tests'), { 'a.test.mjs': 3 }, 'Art tests gelesen')
  assert.equal(leseDauern(tabellenOrdner, 'logik'), null, 'Art als Liste statt Objekt: null')
} finally {
  rmSync(tabellenOrdner, { recursive: true, force: true })
}
// Die Tabelle im Repo ist lesbar und hat für beide Arten Werte (sonst fiele die Kette still auf die alte Teilung zurück)
for (const art of ['tests', 'logik']) {
  const werte = leseDauern(WURZEL, art)
  assert.ok(werte && Object.keys(werte).length > 10, `tools/pruef-dauern.json: Art ${art} mit Werten`)
  assert.ok(Object.values(werte).every((s) => typeof s === 'number' && s >= 1), `tools/pruef-dauern.json: ${art} nur Zahlen ab 1 s`)
}

// 3. Läufer: Wegwerf-Repo mit vier Attrappe-Tests (alle Nicht-Test-Dateien aus tools/ kopiert)
const ordner = mkdtempSync(join(tmpdir(), 'tests-teil-'))
try {
  mkdirSync(join(ordner, 'tools'))
  mkdirSync(join(ordner, '.claude', 'hooks'), { recursive: true })
  for (const f of readdirSync(join(WURZEL, 'tools'), { withFileTypes: true })) {
    if (f.isFile() && !f.name.includes('.test.') && /\.(mjs|cjs)$/.test(f.name)) copyFileSync(join(WURZEL, 'tools', f.name), join(ordner, 'tools', f.name))
  }
  for (const n of ['a', 'b', 'c', 'd']) writeFileSync(join(ordner, 'tools', `${n}.test.mjs`), `console.log('${n}-lief')\n`)
  writeFileSync(join(ordner, 'package.json'), '{"type":"module"}\n')
  writeFileSync(join(ordner, '.gitignore'), 'node_modules\n')
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: ordner, stdio: 'ignore', timeout: 60000 })
  git('init', '-q')
  git('add', '.')
  git('commit', '-q', '-m', 'a')
  const lauf = (...args) => spawnSync(process.execPath, [join(ordner, 'tools', 'tests-alle.mjs'), ...args], { cwd: ordner, encoding: 'utf8', timeout: 120000 })
  for (const [k, soll, fehlt] of [[1, ['a', 'c'], ['b', 'd']], [2, ['b', 'd'], ['a', 'c']]]) {
    const r = lauf('--teil', `${k}/2`)
    assert.equal(r.status, 0, `Teil ${k}/2: Exit ${r.status}\n${r.stdout}\n${r.stderr}`)
    for (const n of soll) assert.match(r.stdout, new RegExp(`\\[tests-alle\\] tools/${n}\\.test\\.mjs \\(\\d+\\.\\d s\\)\\n${n}-lief`), `Teil ${k}/2 fährt ${n} (Zeile mit Laufzeit)`)
    for (const n of fehlt) assert.ok(!r.stdout.includes(`${n}-lief`), `Teil ${k}/2 fährt ${n} nicht`)
    assert.match(r.stdout, /tests-alle: Teil \d\/2, 2 von 4 Tests\./, `Teil ${k}/2 nennt seine Größe`)
    assert.match(r.stdout, /tests-alle: 2 von 2 Tests grün\./, `Teil ${k}/2: Schlusszeile`)
  }
  // Mit Messdauern im Repo (tools/pruef-dauern.json): der Läufer teilt danach, d (50 s) allein in Teil 1
  writeFileSync(join(ordner, 'tools', 'pruef-dauern.json'), JSON.stringify({ tests: { 'd.test.mjs': 50, 'c.test.mjs': 40 } }))
  for (const [k, soll, fehlt] of [[1, ['d'], ['a', 'b', 'c']], [2, ['a', 'b', 'c'], ['d']]]) {
    const r = lauf('--teil', `${k}/2`)
    assert.equal(r.status, 0, `Dauer, Teil ${k}/2: Exit ${r.status}\n${r.stdout}\n${r.stderr}`)
    for (const n of soll) assert.ok(r.stdout.includes(`${n}-lief`), `Dauer, Teil ${k}/2 fährt ${n}`)
    for (const n of fehlt) assert.ok(!r.stdout.includes(`${n}-lief`), `Dauer, Teil ${k}/2 fährt ${n} nicht`)
  }
  rmSync(join(ordner, 'tools', 'pruef-dauern.json'))
  const ganz = lauf()
  assert.equal(ganz.status, 0, ganz.stderr)
  assert.match(ganz.stdout, /tests-alle: 4 von 4 Tests grün\./, 'ohne --teil laufen alle vier')
  writeFileSync(join(ordner, '.claude', 'hooks', 'h-test.mjs'), "console.log('h-lief')\n")
  const mitHook = lauf()
  assert.equal(mitHook.status, 0, mitHook.stderr)
  assert.match(mitHook.stdout, /tests-alle: 5 von 5 Tests grün\./, 'Hook-Test unter .claude/hooks zählt mit')
  assert.ok(mitHook.stdout.includes('h-lief'), 'Hook-Test läuft wirklich (Aufruf in tests-alle)')
  const falsch = lauf('--teil', '3/2')
  assert.notEqual(falsch.status, 0, '--teil 3/2: Exit ungleich 0')
  assert.match(falsch.stderr, /--teil verlangt k\/n/, '--teil 3/2: Meldung')
  assert.ok(!falsch.stdout.includes('-lief'), '--teil 3/2: kein Test lief')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}

// 4. package.json und Kette: dieselben Hälften in check:vor-commit und in pr-pruefung.yml, check:workflows (Deploy) bleibt vollständig
const { scripts } = JSON.parse(readFileSync(join(WURZEL, 'package.json'), 'utf8'))
const halbe = Object.entries(scripts).filter(([name]) => /^check:tests-\d+$/.test(name))
assert.deepEqual(halbe.map(([name, befehl]) => [name, befehl]), [['check:tests-1', 'node tools/tests-alle.mjs --teil 1/2'], ['check:tests-2', 'node tools/tests-alle.mjs --teil 2/2']], 'package.json: genau die zwei Hälften 1/2 und 2/2')
assert.equal(scripts['check:workflows'], 'npm run check:wachen && node tools/tests-alle.mjs', 'check:workflows (Deploy, lokal): Wachen und alle Tests')
const vorCommit = scripts['check:vor-commit']
for (const name of ['check:wachen', 'check:tests-1', 'check:tests-2']) assert.ok(vorCommit.includes(`npm run ${name} `), `check:vor-commit enthält ${name}`)
assert.ok(!vorCommit.includes('check:workflows'), 'check:vor-commit nennt check:workflows nicht mehr (sonst liefen die Tests doppelt)')
const { jobs } = workflowOhneZweitversuch(parse(readFileSync(join(WURZEL, '.github/workflows/pr-pruefung.yml'), 'utf8')))
const laeufe = (id) => (jobs[id]?.steps ?? []).map((s) => s.run).filter(Boolean)
assert.deepEqual(laeufe('workflows'), ['npm run check:wachen', 'npm run check:tests-1'], 'Job "Kette – Workflows": Wachen und erste Hälfte')
assert.deepEqual(laeufe('workflows2'), ['npm run check:tests-2'], 'Job "Kette – Workflows 2": zweite Hälfte')
assert.ok(jobs.kette.needs.includes('workflows2'), 'Sammeljob wartet auf Workflows 2')
console.log('tests-teil.test: ok (Auswahl n=1,2,3,5, Läufer Teil 1/2 und 2/2, Verdrahtung package.json und Kette)')
