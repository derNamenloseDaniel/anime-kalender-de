/**
 * Gegenprobe zu tools/uhr-in-tests.mjs: jede Form der echten Uhr macht rot (auch ohne Klammern und Leerzeichen),
 * Strings, Kommentare, Datum mit Argument und Zuweisung zählen nicht, `uhr-echt:` gilt nur als Kommentar mit Grund,
 * erfasst werden getrackte `*.test.*` und die Liste von check:logic (nicht untracked, nicht node_modules), `--festschreiben`
 * senkt und erhöht nie, und tools/commit-data.sh schreibt die Grenze auf main fest.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { main } from './uhr-in-tests.mjs'

const tools = dirname(fileURLToPath(import.meta.url))
const werkzeug = join(tools, 'uhr-in-tests.mjs')
const ordner = mkdtempSync(join(tmpdir(), 'uhr-in-tests-'))

const prozess = (quelle, grenzen, ...optionen) => spawnSync(process.execPath, [werkzeug, '--quelle', quelle, '--grenzen', grenzen, ...optionen], { encoding: 'utf8', windowsHide: true, timeout: 60_000 })

/**
 * Derselbe Aufruf im eigenen Prozess (22.12.2026): `main()` liest `process.argv` und liefert den Exit-Code. Ein Kind je Fall lud jedes Mal Node und
 * TypeScript neu; der Test hielt damit im Deploy den längsten Teil von `check:workflows` auf. Die Kommandozeile selbst prüfen die Fälle mit `prozess`.
 */
function lauf(quelle, grenzen, ...optionen) {
  const vorher = { argv: process.argv, log: console.log, error: console.error }
  const ausgabe = { stdout: '', stderr: '' }
  process.argv = [process.execPath, werkzeug, '--quelle', quelle, '--grenzen', grenzen, ...optionen]
  console.log = (text) => { ausgabe.stdout += `${text}\n` }
  console.error = (text) => { ausgabe.stderr += `${text}\n` }
  try {
    return { status: main(), ...ausgabe }
  } finally {
    process.argv = vorher.argv
    console.log = vorher.log
    console.error = vorher.error
  }
}
const git = (wurzel, ...args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', windowsHide: true })

function schreibe(wurzel, dateien) {
  for (const [pfad, text] of Object.entries(dateien)) {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), text)
  }
}

/** Git-Ordner: `dateien` getrackt, `ungetrackt` nur auf der Platte. */
function baum(name, dateien, ungetrackt = {}) {
  const wurzel = join(ordner, name)
  mkdirSync(wurzel, { recursive: true })
  assert.equal(git(wurzel, 'init', '-q').status, 0)
  schreibe(wurzel, dateien)
  assert.equal(git(wurzel, 'add', '-A').status, 0)
  schreibe(wurzel, ungetrackt)
  return wurzel
}

const grenzen = (n, indirekt = 99, vorgabe = 99, laufzeit = 99, pipeline = 99, intern = 99) => {
  const datei = join(ordner, `grenzen-${n}-${indirekt}-${vorgabe}-${laufzeit}-${pipeline}-${intern}.json`)
  writeFileSync(datei, JSON.stringify({ erlaubt: n, erlaubtIndirekt: indirekt, erlaubtVorgabe: vorgabe, erlaubtLaufzeit: laufzeit, erlaubtPipeline: pipeline, erlaubtIntern: intern }))
  return datei
}

let zaehler = 0
/** Anzahl der Fundstellen einer einzelnen Quelltext-Zeile (Grenze 99, damit nur --liste zählt). */
const funde = (text, datei = 'a.test.ts') => {
  const wurzel = baum(`f${zaehler++}`, { [datei]: text })
  const antwort = lauf(wurzel, grenzen(99), '--liste')
  assert.equal(antwort.status, 0, antwort.stderr)
  return antwort.stdout.split('\n').filter(Boolean)
}

try {
  // Jede Form der echten Uhr zählt genau einmal, mit der richtigen Zeile.
  for (const form of [
    'new Date()',
    'new Date( )',
    'new Date',
    'new Date(\n)',
    'Date.now()',
    'Date.now ()',
    'Date.now',
    'Date["now"]()',
    'new globalThis.Date()',
    'globalThis.Date.now()',
    'Date()',
    "globalThis['Date'].now()",
    "new globalThis['Date']()",
    'globalThis["Date"]()',
    'Reflect.construct(Date, [])',
    'Reflect.construct(Date)',
    'Reflect.construct(globalThis.Date, [])',
  ]) {
    assert.deepEqual(funde(`const x = 1\nconst t = ${form}\n`), ['a.test.ts:2'], `zählt: ${JSON.stringify(form)}`)
  }
  // Eingepackte Date-Verweise zählen wie die nackten.
  for (const form of ['new (Date)()', '(Date as any).now()', 'new (Date as any)()', '(<any>Date).now()', '(globalThis as any).Date.now()', "(globalThis)['Date']()", 'Reflect.construct((Date), [])']) {
    assert.deepEqual(funde(`const x = 1\nconst t = ${form}\n`), ['a.test.ts:2'], `zählt eingepackt: ${JSON.stringify(form)}`)
  }
  // Alias: die Bindung zählt einmal, der spätere Aufruf unter dem neuen Namen nicht noch einmal.
  for (const alias of ['const D = Date', 'const D = globalThis.Date', "const D = globalThis['Date']", 'const { now } = Date', 'let D = Date, y = 1', 'const D = Date as any', 'const D = (Date)', 'const D = <any>Date', 'const D = Date!', 'const D = Date satisfies unknown', 'const D = ((globalThis as any).Date)']) {
    assert.deepEqual(funde(`const x = 1\n${alias}\nconst t = D.now()\n`), ['a.test.ts:2'], `Alias zählt: ${JSON.stringify(alias)}`)
  }
  assert.deepEqual(funde('const echteUhr = Date.now\nconst t = echteUhr()\n'), ['a.test.ts:1'], 'Verweis auf Date.now ohne Aufruf zählt (die Aufrufstelle selbst nicht)')
  assert.deepEqual(funde('const x = [Date.now(), new Date()]\n'), ['a.test.ts:1', 'a.test.ts:1'], 'zwei Vorkommen in einer Zeile zählen zweimal')

  assert.deepEqual(funde('const x = <b>{Date.now()}</b>\n', 'a.test.tsx'), ['a.test.tsx:1'], 'JSX in .tsx')
  for (const form of ['new D\\u0061te()', "globalThis['D\\x61te'].now()", "globalThis['D\\ate'].now()", 'todayI\\u0073o()', 'perform\\u0061nce.now()']) {
    assert.deepEqual(funde(`const x = 1\nconst t = ${form}\n`), ['a.test.ts:2'], `der Textfilter übersieht keine Escape-Schreibweise: ${form}`)
  }
  assert.deepEqual(funde('const x = <b>{Date.now()}</b>\n', 'a.test.jsx'), ['a.test.jsx:1'], 'JSX in .jsx')
  assert.deepEqual(funde('function f<T>(x: T) { return Date.now() }\n', 'a.test.mts'), ['a.test.mts:1'], 'TypeScript in .mts')

  // Das zählt nicht.
  for (const form of [
    "new Date('2026-10-12T12:00:00Z')",
    'new Date(2026, 9, 12)',
    'new Date(ms)',
    'Date.UTC(2026, 9, 12)',
    'Date.parse("2026-10-12")',
    "'new Date()'",
    '`${1} Date.now()`',
    '/* new Date() */ 1',
    '// new Date()',
    'Date.now = () => 1',
    'globalThis.Date = Echt',
    'const Date2 = 1; Date2.now()',
    'neu.Date()',
    'zeit.now()',
    'globalThis.fetch()',
    "globalThis['fetch']()",
    'new globalThis.Intl()',
    "neu['Date']()",
    'Reflect.construct(Date, [0])',
    'Reflect.construct(Foo, [])',
    'Reflect.construct(Foo)',
    'Reflect.apply(Date.UTC, undefined, [])',
    'Foo.construct(Date, [])',
    'Reflect.other(Date, [])',
    'Reflect.construct()',
    'Reflect.construct(Date, [1], Foo)',
    'globalThis[Date]()',
    "'globalThis'.Date()",
    "'globalThis'['Date']()",
    "'Reflect'.construct(Date, [])",
    'Reflect.construct(Date, args)',
  ]) {
    assert.deepEqual(funde(`const t = ${form}\n`), [], `zählt nicht: ${JSON.stringify(form)}`)
  }

  for (const bindung of ['const D = Foo', 'const D = Foo as any', 'const D = (Foo)', 'const D = (Foo as any).Date', 'const D = Date.UTC(1)', 'const D = fn(Date)', 'const D', 'const { y } = globalThis.fetch', 'const o = { a: Date }', 'function f(D = Date) {}']) {
    assert.deepEqual(funde(`${bindung}\n`), [], `Bindung zählt nicht: ${JSON.stringify(bindung)}`)
  }

  // Ausnahme nur als Kommentar mit Grund.
  assert.deepEqual(funde('const t = Date.now() // uhr-echt: misst die Wartezeit\n'), [], 'Kommentar mit Grund am Zeilenende')
  assert.deepEqual(funde('const t = new Date() /* uhr-echt: Alter einer Datei */\n'), [], 'Blockkommentar mit Grund')
  assert.deepEqual(funde('try {\n  go(Date.now()) // uhr-echt: letzte Anweisung im Block\n} finally {}\n'), [], 'Kommentar hinter der letzten Anweisung eines Blocks')
  assert.deepEqual(funde('const t = Date.now() // uhr-echt:\n'), ['a.test.ts:1'], 'ohne Grund zählt die Stelle')
  assert.deepEqual(funde('const t = Date.now() // uhr-echt:   \n'), ['a.test.ts:1'], 'Leerzeichen sind kein Grund')
  assert.deepEqual(funde('const t = /* uhr-echt: Grund */ Date.now()\n'), [], 'Blockkommentar vor der Stelle')
  assert.deepEqual(funde('const t = /* uhr-echt: Grund\n weiter */ Date.now()\n'), [], 'Blockkommentar über zwei Zeilen, Stelle in der letzten')
  assert.deepEqual(funde('const t = Date.now() /* uhr-echt: Grund\n weiter */\n'), [], 'Blockkommentar über zwei Zeilen, Stelle in der ersten')
  assert.deepEqual(funde('const t =\n  Date.now()\n'), ['a.test.ts:2'], 'gezählt wird die Zeile, in der die Stelle beginnt')
  assert.deepEqual(funde('const t = Date.now() /* uhr-echt: */\n'), ['a.test.ts:1'], 'leerer Blockkommentar')
  assert.deepEqual(funde('const t = [Date.now(), "uhr-echt: Grund"]\n'), ['a.test.ts:1'], 'im String gilt es nicht')
  assert.deepEqual(funde('const t = Date.now(), s = `uhr-echt: Grund`\n'), ['a.test.ts:1'], 'im Template gilt es nicht')
  assert.deepEqual(funde('// uhr-echt: Grund\nconst t = Date.now()\n'), ['a.test.ts:2'], 'Kommentar in der Zeile davor befreit nicht')

  // Uhr über shared/time.ts (Lücke 01.12.2026): todayIso()/nowHhMm() ohne Argument lesen intern new Date().
  for (const form of ['todayIso()', 'nowHhMm()', 'zeit.todayIso()', 'zeit.nowHhMm()', '(todayIso as any)()', 'addDays(todayIso(), -3)', 'todayIso( )']) {
    assert.deepEqual(funde(`const x = 1\nconst t = ${form}\n`), ['a.test.ts:2'], `Uhr über time.ts zählt: ${JSON.stringify(form)}`)
  }
  assert.deepEqual(funde("import { todayIso as heute } from '../shared/time.ts'\nconst t = heute()\n"), ['a.test.ts:1'], 'Import unter anderem Namen zählt einmal an der Bindung')
  assert.deepEqual(funde('const a = todayIso(), b = nowHhMm()\n'), ['a.test.ts:1', 'a.test.ts:1'], 'zwei Aufrufe in einer Zeile zählen zweimal')
  // Feste Uhr ist in Ordnung, jede Gegenform davon nicht.
  for (const form of [
    "'2026-11-26'",
    "addDays('2026-11-26', 1)",
    "toIsoDate(new Date('2026-11-26T12:00:00Z'))",
    'todayIso',
    "'todayIso()'",
    '`${1} nowHhMm()`',
    '/* todayIso() */ 1',
    'todayIso(x)',
    "import('x').todayIso",
    'meineTodayIso()',
    'nowHhMm2()',
  ]) {
    assert.deepEqual(funde(`const t = ${form}\n`), [], `feste Uhr zählt nicht: ${JSON.stringify(form)}`)
  }
  for (const einfuehrung of ["import { todayIso } from '../shared/time.ts'", "import { todayIso as todayIso } from '../shared/time.ts'", "import { addDays as heute } from '../shared/time.ts'", "import { todayIso as heute } from '../shared/time.ts' // uhr-echt: misst den Tag"]) {
    assert.deepEqual(funde(`${einfuehrung}\n`), [], `Import zählt nicht: ${JSON.stringify(einfuehrung)}`)
  }
  assert.deepEqual(funde('const t = todayIso() // uhr-echt: misst den Berliner Tag\n'), [], 'Kommentar mit Grund befreit auch die Uhr über time.ts')
  assert.deepEqual(funde('const t = todayIso() // uhr-echt:\n'), ['a.test.ts:1'], 'ohne Grund zählt die Stelle')

  // Reichweite: getrackte Testnamen aller Endungen und die Liste von check:logic; sonst nichts.
  const liste = 'const t = Date.now()\n'
  const wurzel = baum(
    'reichweite',
    {
      'a.test.ts': liste,
      'b.test.mts': liste,
      'c.test.js': liste,
      'd.test.tsx': liste,
      'e.test.cts': liste,
      'f.test.jsx': liste,
      'g.test.cjs': liste,
      'h.test.mjs': liste,
      'pipeline/check-x.ts': liste,
      'pipeline/check-nicht-in-liste.ts': liste,
      'tools/check-logic-liste.txt': '# Kommentar\n\npipeline/check-x.ts\npipeline/gibt-es-nicht.ts\n',
    },
    { 'neu.test.ts': liste, 'node_modules/x/e.test.ts': liste, '_wt-fremd/f.test.ts': liste, '.claude/worktrees/w/g.test.ts': liste },
  )
  const antwort = lauf(wurzel, grenzen(99), '--liste')
  assert.deepEqual(antwort.stdout.split('\n').filter(Boolean).sort(), ['a.test.ts:1', 'b.test.mts:1', 'c.test.js:1', 'd.test.tsx:1', 'e.test.cts:1', 'f.test.jsx:1', 'g.test.cjs:1', 'h.test.mjs:1', 'pipeline/check-x.ts:1'], antwort.stderr)

  // Grenze: an der Grenze grün, darunter grün, darüber rot, fehlendes Feld rot.
  const grund = { 'a.test.ts': 'const t = Date.now()\n', 'b.test.mjs': 'const t = 1\n' }
  assert.equal(lauf(baum('grund', grund), grenzen(1)).status, 0, 'genau an der Grenze grün')
  assert.equal(lauf(baum('grund', grund), grenzen(2)).status, 0, 'unter der Grenze grün')
  assert.equal(lauf(baum('grund', grund), grenzen(0)).status, 1, 'ein Vorkommen über der Grenze rot')
  // Die Kommandozeile als echter Prozess: gleicher Exit-Code und gleiche Ausgabe wie `main()` im eigenen Prozess, grün, rot und mit --liste.
  for (const [n, soll, ...optionen] of [[1, 0], [0, 1], [99, 0, '--liste']]) {
    const kind = prozess(baum('grund', grund), grenzen(n), ...optionen)
    assert.deepEqual([kind.status, kind.stdout, kind.stderr], [soll, ...['stdout', 'stderr'].map((k) => lauf(baum('grund', grund), grenzen(n), ...optionen)[k])], `Prozess wie main(): Grenze ${n} ${optionen}`)
  }
  const kaputt = join(ordner, 'kaputt.json')
  writeFileSync(kaputt, '{}')
  assert.equal(lauf(baum('grund', grund), kaputt).status, 1, 'Grenzdatei ohne Zahl: rot statt stillschweigend 0')

  // Eigene Grenze für die Uhr über time.ts: unabhängig von der direkten, fehlendes Feld rot.
  const indirekt = { 'a.test.ts': 'const t = todayIso()\n', 'b.test.mjs': 'const t = nowHhMm()\n', 'c.test.mjs': "const t = '2026-11-26'\n" }
  assert.equal(lauf(baum('indirekt', indirekt), grenzen(0, 2)).status, 0, 'indirekt genau an der Grenze grün')
  assert.equal(lauf(baum('indirekt', indirekt), grenzen(0, 3)).status, 0, 'indirekt unter der Grenze grün')
  const zuviel = lauf(baum('indirekt', indirekt), grenzen(0, 1))
  assert.equal(zuviel.status, 1, 'ein indirektes Vorkommen über der Grenze rot')
  assert.match(zuviel.stderr, /shared\/time\.ts.*2 statt höchstens 1/s, 'Meldung nennt die indirekte Grenze')
  assert.equal(lauf(baum('indirekt', indirekt), grenzen(1, 2)).status, 0, 'direkte Grenze 1 ohne direkten Fund grün')
  assert.equal(lauf(baum('grund', grund), grenzen(0, 99)).status, 1, 'direkte Grenze gilt weiter neben der indirekten')
  const ohneFeld = join(ordner, 'ohne-indirekt.json')
  writeFileSync(ohneFeld, JSON.stringify({ erlaubt: 5 }))
  const fehlt = lauf(baum('indirekt', indirekt), ohneFeld)
  assert.equal(fehlt.status, 1, 'ohne erlaubtIndirekt: rot statt stillschweigend ungeprüft')
  assert.match(fehlt.stderr, /erlaubtIndirekt/)
  const nurIndirekt = join(ordner, 'nur-indirekt.json')
  writeFileSync(nurIndirekt, JSON.stringify({ erlaubtIndirekt: 5 }))
  const ohneDirekt = lauf(baum('indirekt', indirekt), nurIndirekt)
  assert.equal(ohneDirekt.status, 1, 'ohne erlaubt: rot')
  assert.match(ohneDirekt.stderr, /„erlaubt“/)

  // Funktionen mit Uhr-Vorgabe: Testaufrufe ohne das Argument zählen, eigene Grenze `erlaubtVorgabe`.
  const quellen = {
    // Jede Spielart der Uhr-Vorgabe in einer eigenen Quelle, damit die Vorfilter des Bestandslesers einzeln gebraucht werden.
    'lib/heute.ts': [
      'export const heuteTag = (x: string, y = 1, heute = todayIso()) => x + y + heute',
      'export const uhrzeit = function (zone: string, jetzt = nowHhMm()) { return zone + jetzt }',
    ].join('\n') + '\n',
    'lib/jetzt.ts': 'export function stempel(jetzt = Date.now()): number { return jetzt }\n',
    'lib/zwei-a.ts': 'export function doppelt(a: number, jetzt = new Date()) { return a + +jetzt }\n',
    'lib/zwei-b.ts': 'export function doppelt(a: number, jetzt: Date = new Date()) { return a - +jetzt }\n',
    'lib/zeit.ts': [
      'export function istErschienen(e: number, jetzt: Date = new Date()) { return e < +jetzt }',
      'export const tabelle = { fruehestens: (x: number, jetzt = new Date()) => x + +jetzt }',
      'export function ohneUhr(a: number, b = 2) { return a + b }',
      'export function wartezeit(a: number, frist = 5) { return a + frist }',
      'export function zweideutig(a: number, jetzt = new Date()) { return a + +jetzt }',
      'export function unbenannt(a: number, { jetzt = Date.now() } = {}) { return a + jetzt }',
      'export const holer: Record<string, unknown> = {}',
      'holer.dazu = (a: number, jetzt = new Date()) => a + +jetzt',
      'let spaet: (a: number) => number',
      'spaet = (a: number, jetzt = Date.now()) => a + jetzt',
      'export function ueberladen(a: number): number',
      'export function ueberladen(a: number, jetzt = new Date()) { return a + +jetzt }',
    ].join('\n') + '\n',
    // Sortiert nach lib/zeit.ts: Stünde die Definition ohne Uhr zuerst, fiele ein Wächter nicht auf, der nur die erste Position nimmt.
    'lib/zz-anderes.ts': 'export function zweideutig(a: number) { return a }\n',
  }
  const treffer = [
    'istErschienen(5)',
    'zeit.istErschienen(5)',
    'heuteTag("a")',
    'heuteTag("a", 3)',
    'stempel()',
    'uhrzeit("x")',
    'tabelle.fruehestens(1)',
    'ueberladen(1)',
    'holer.dazu(1)',
    'spaet(1)',
    'doppelt(1)',
    ';(istErschienen)(6)',
  ].join('\n') + '\n'
  const keinTreffer = [
    'istErschienen(5, new Date("2026-01-01"))',
    'heuteTag("a", 3, "2026-01-01")',
    'stempel(1000)',
    'uhrzeit("x", "08:00")',
    'tabelle.fruehestens(1, new Date("2026-01-01"))',
    'ohneUhr(1)',
    'wartezeit(1)',
    'zweideutig(1)',
    'unbenannt(1)',
    'istErschienen(...args)',
    'const f = [1].map(istErschienen)',
    '// istErschienen(5) steht nur im Kommentar',
    'const s = "stempel()"',
    'istErschienen(5) // uhr-echt: misst die Gegenwart bewusst',
  ].join('\n') + '\n'
  const vorgabeFunde = (tests) => {
    const antwort = lauf(baum(`v${zaehler++}`, { ...quellen, ...tests }), grenzen(99), '--liste')
    assert.equal(antwort.status, 0, antwort.stderr)
    return antwort.stdout.split('\n').filter(Boolean)
  }
  assert.deepEqual(
    vorgabeFunde({ 'a.test.ts': treffer }),
    ['a.test.ts:1', 'a.test.ts:2', 'a.test.ts:3', 'a.test.ts:4', 'a.test.ts:5', 'a.test.ts:6', 'a.test.ts:7', 'a.test.ts:8', 'a.test.ts:9', 'a.test.ts:10', 'a.test.ts:11', 'a.test.ts:12'],
    'jeder Aufruf ohne Uhr-Argument zählt einmal, mit richtiger Zeile (auch als x.f(…), auch mit Argument vor der Uhr-Position)',
  )
  assert.deepEqual(vorgabeFunde({ 'b.test.ts': keinTreffer }), [], 'Aufruf mit Argument, Funktion ohne Uhr-Vorgabe, zweideutiger Name, Spread, Wert, Kommentar, String, uhr-echt zählen nicht')
  assert.deepEqual(
    vorgabeFunde({ 'c.test.ts': 'function stempel() { return 1 }\nstempel()\nistErschienen(5, 7)\n' }),
    [],
    'ein in der Testdatei selbst definierter Name ist kein Aufruf der Uhr-Funktion',
  )
  assert.deepEqual(
    vorgabeFunde({ 'd.test.ts': 'export function istErschienen(e: number, jetzt = 1) { return e < jetzt }\nistErschienen(5)\nstempel(1)\n', 'e.test.ts': 'stempel()\nistErschienen(5)\n' }),
    ['e.test.ts:1', 'e.test.ts:2'],
    'die eigene Definition in einer Testdatei macht den Namen nur dort frei und macht ihn nicht zweideutig; andere Testdateien bleiben im Blick',
  )
  const vorgabeBaum = { ...quellen, 'a.test.ts': treffer, 'b.test.ts': keinTreffer }
  assert.equal(lauf(baum('vg', vorgabeBaum), grenzen(0, 0, 12)).status, 0, 'Vorgabe genau an der Grenze grün')
  assert.equal(lauf(baum('vg', vorgabeBaum), grenzen(0, 0, 13)).status, 0, 'Vorgabe unter der Grenze grün')
  const vorgabeRot = lauf(baum('vg', vorgabeBaum), grenzen(99, 99, 11))
  assert.equal(vorgabeRot.status, 1, 'ein Vorgabe-Vorkommen über der Grenze rot')
  assert.match(vorgabeRot.stderr, /Uhr-Vorgabe.*12 statt höchstens 11/s, 'Meldung nennt die Vorgabe-Grenze')
  assert.equal(lauf(baum('vg', vorgabeBaum), grenzen(0, 0, 12), '--liste').stdout.split('\n').filter(Boolean).length, 12, '--liste nennt die Vorgabe-Funde')
  const ohneVorgabe = join(ordner, 'ohne-vorgabe.json')
  writeFileSync(ohneVorgabe, JSON.stringify({ erlaubt: 5, erlaubtIndirekt: 5 }))
  const vorgabeFehlt = lauf(baum('vg', vorgabeBaum), ohneVorgabe)
  assert.equal(vorgabeFehlt.status, 1, 'ohne erlaubtVorgabe: rot statt stillschweigend ungeprüft')
  assert.match(vorgabeFehlt.stderr, /erlaubtVorgabe/)
  const vorgabeDatei = grenzen(5, 5, 14)
  assert.equal(lauf(baum('vg', vorgabeBaum), vorgabeDatei, '--festschreiben').status, 0)
  assert.equal(JSON.parse(readFileSync(vorgabeDatei, 'utf8')).erlaubtVorgabe, 12, '--festschreiben senkt die Vorgabe-Grenze auf den Bestand')
  assert.equal(lauf(baum('vg', { ...vorgabeBaum, 'f.test.ts': 'stempel()\n' }), vorgabeDatei, '--festschreiben').status, 1, '--festschreiben erhöht die Vorgabe-Grenze nie')
  assert.equal(JSON.parse(readFileSync(vorgabeDatei, 'utf8')).erlaubtVorgabe, 12)

  // --festschreiben senkt, erhöht nie.
  const datei = grenzen(5)
  assert.equal(lauf(baum('grund', grund), datei, '--festschreiben').status, 0)
  assert.equal(JSON.parse(readFileSync(datei, 'utf8')).erlaubt, 1, '--festschreiben senkt auf den Bestand')
  assert.equal(JSON.parse(readFileSync(datei, 'utf8')).erlaubtIndirekt, 0, '--festschreiben senkt auch die indirekte Grenze')
  const hoch = baum('hoch', { 'a.test.ts': 'Date.now()\nDate.now()\n' })
  assert.equal(lauf(hoch, datei, '--festschreiben').status, 1, '--festschreiben erhöht nie')
  assert.equal(JSON.parse(readFileSync(datei, 'utf8')).erlaubt, 1)
  const hochIndirekt = baum('hoch-indirekt', { 'a.test.ts': 'todayIso()\ntodayIso()\n' })
  assert.equal(lauf(hochIndirekt, datei, '--festschreiben').status, 1, '--festschreiben erhöht die indirekte Grenze nie')
  assert.equal(JSON.parse(readFileSync(datei, 'utf8')).erlaubtIndirekt, 0)

  // Laufzeitmessung (10.12.2026, PR 6420): performance.now/process.hrtime, eigene Grenze `erlaubtLaufzeit`, Ausnahme nur mit `laufzeit-echt:`.
  for (const form of [
    'performance.now()',
    "performance['now']()",
    'globalThis.performance.now()',
    "globalThis['performance'].now()",
    '(performance as any).now()',
    'process.hrtime()',
    'process.hrtime.bigint()',
    "process['hrtime']()",
    'globalThis.process.hrtime([0, 0])',
    'const f = performance.now',
    'const p = performance',
    'const { now } = performance',
    'const { now: jetzt } = performance',
    'const { hrtime } = process',
  ]) {
    assert.deepEqual(funde(`const x = 1\nconst t = ${form}\n`), ['a.test.ts:2'], `Laufzeit zählt: ${JSON.stringify(form)}`)
  }
  for (const imp of ["import { hrtime } from 'node:process'", "import { hrtime as h } from 'process'"]) {
    assert.deepEqual(funde(`const x = 1\n${imp}\nconst t = h\n`, 'a.test.mts'), ['a.test.mts:2'], `Laufzeit-Import zählt: ${JSON.stringify(imp)}`)
  }
  assert.deepEqual(funde('const d = performance.now() - process.hrtime.bigint()\n'), ['a.test.ts:1', 'a.test.ts:1'], 'zwei Messungen in einer Zeile zählen zweimal')
  assert.deepEqual(funde('const t =\n  performance.now()\n'), ['a.test.ts:2'], 'gezählt wird die Zeile der Stelle')
  for (const form of [
    "'performance.now()'",
    '`${1} process.hrtime()`',
    '// performance.now()',
    '/* process.hrtime() */ 1',
    'performance.mark("x")',
    'performance.timeOrigin',
    'process.env.HOME',
    'process.argv.includes("--x")',
    'const { env } = process',
    'const { mark } = performance',
    'neu.performance.now()',
    'zeit.hrtime()',
    'Foo.now()',
    'perf.now()',
    "'globalThis'.performance.now()",
  ]) {
    assert.deepEqual(funde(`const t = ${form}\n`), [], `Laufzeit zählt nicht: ${JSON.stringify(form)}`)
  }
  assert.deepEqual(funde("import { hrtime } from './eigen.mjs'\nimport { x } from 'node:process'\n", 'a.test.mjs'), [], 'hrtime aus fremdem Modul und anderer Name aus process zählen nicht')
  // Ausnahme nur als Kommentar `laufzeit-echt: <Grund>`; `uhr-echt:` befreit die Laufzeit nicht, `laufzeit-echt:` nicht die Uhr.
  assert.deepEqual(funde('const t = performance.now() // laufzeit-echt: Tempo-Tor misst Zeit\n'), [], 'Kommentar mit Grund am Zeilenende')
  assert.deepEqual(funde('const t = process.hrtime.bigint() /* laufzeit-echt: Wartezeit */\n'), [], 'Blockkommentar mit Grund')
  assert.deepEqual(funde('const t = /* laufzeit-echt: Grund */ performance.now()\n'), [], 'Blockkommentar vor der Stelle')
  assert.deepEqual(funde('const t = performance.now() // laufzeit-echt:\n'), ['a.test.ts:1'], 'ohne Grund zählt die Stelle')
  assert.deepEqual(funde('const t = performance.now() // uhr-echt: Grund\n'), ['a.test.ts:1'], 'uhr-echt befreit die Laufzeit nicht')
  assert.deepEqual(funde('const t = Date.now() // laufzeit-echt: Grund\n'), ['a.test.ts:1'], 'laufzeit-echt befreit die Uhr nicht')
  assert.deepEqual(funde('const t = [performance.now(), "laufzeit-echt: Grund"]\n'), ['a.test.ts:1'], 'im String gilt es nicht')
  assert.deepEqual(funde('// laufzeit-echt: Grund\nconst t = performance.now()\n'), ['a.test.ts:2'], 'Kommentar in der Zeile davor befreit nicht')
  assert.deepEqual(funde('const t = performance.now() // laufzeit-echt: Grund\nconst u = process.hrtime()\n'), ['a.test.ts:2'], 'die Ausnahme gilt nur für ihre Zeile')

  // Grenze `erlaubtLaufzeit`: zwei Treffer, zwei Ausnahmen, zwei saubere Dateien.
  const laufBaum = {
    'a.test.ts': 'const t0 = performance.now()\nconst dauer = performance.now() - t0\n',
    'b.test.mjs': 'const n = process.hrtime.bigint()\n',
    'c.test.mjs': 'const t = performance.now() // laufzeit-echt: Tempo-Tor misst Zeit\n',
    'd.test.ts': 'const t = process.hrtime() /* laufzeit-echt: echtes Warten */\n',
    'e.test.ts': "const x = 'performance.now()'\n",
    'f.test.mjs': 'const x = 1\n',
  }
  assert.equal(lauf(baum('laufzeit', laufBaum), grenzen(0, 0, 0, 3)).status, 0, 'Laufzeit genau an der Grenze grün (3 Treffer)')
  assert.equal(lauf(baum('laufzeit', laufBaum), grenzen(0, 0, 0, 4)).status, 0, 'Laufzeit unter der Grenze grün')
  const laufRot = lauf(baum('laufzeit', laufBaum), grenzen(0, 0, 0, 2))
  assert.equal(laufRot.status, 1, 'ein Laufzeit-Vorkommen über der Grenze rot')
  assert.match(laufRot.stderr, /Laufzeitmessung.*3 statt höchstens 2/s, 'Meldung nennt die Laufzeit-Grenze')
  assert.match(laufRot.stderr, /laufzeit-echt: Grund/, 'Meldung nennt die Ausnahme')
  assert.equal(lauf(baum('laufzeit', laufBaum), grenzen(0, 0, 0, 3), '--liste').stdout.split('\n').filter(Boolean).length, 3, '--liste nennt die Laufzeit-Funde')
  assert.equal(lauf(baum('laufzeit', laufBaum), grenzen(0, 99, 99, 0)).status, 1, 'direkte, indirekte und Vorgabe-Grenze 99 verdecken die Laufzeit nicht')
  const ohneLaufzeit = join(ordner, 'ohne-laufzeit.json')
  writeFileSync(ohneLaufzeit, JSON.stringify({ erlaubt: 5, erlaubtIndirekt: 5, erlaubtVorgabe: 5 }))
  const laufFehlt = lauf(baum('laufzeit', laufBaum), ohneLaufzeit)
  assert.equal(laufFehlt.status, 1, 'ohne erlaubtLaufzeit: rot statt stillschweigend ungeprüft')
  assert.match(laufFehlt.stderr, /erlaubtLaufzeit/)
  const laufDatei = grenzen(5, 5, 5, 9)
  assert.equal(lauf(baum('laufzeit', laufBaum), laufDatei, '--festschreiben').status, 0)
  assert.equal(JSON.parse(readFileSync(laufDatei, 'utf8')).erlaubtLaufzeit, 3, '--festschreiben senkt die Laufzeit-Grenze auf den Bestand')
  assert.equal(lauf(baum('laufzeit', { ...laufBaum, 'g.test.ts': 'performance.now()\n' }), laufDatei, '--festschreiben').status, 1, '--festschreiben erhöht die Laufzeit-Grenze nie')
  assert.equal(JSON.parse(readFileSync(laufDatei, 'utf8')).erlaubtLaufzeit, 3)

  // Uhr-Vorgabe in der Pipeline (12.12.2026, PR 6583): Aufrufe aus Nicht-Test-Quellen unter pipeline/ ohne das Uhr-Argument einer exportierten
  // Funktion aus web/src/ oder shared/. Zwei Glieder je Rolle: Funktion mit/ohne Vorgabe (exportiert/nicht), Aufruf mit/ohne Uhr.
  const pipelineBaum = {
    'web/src/lib/zeit.ts':
      'export function stand(x: number, jetzt: Date = new Date()) { return x + +jetzt }\n' +
      'export const alter = (jetzt = Date.now()) => jetzt\n' +
      'export function ohneVorgabe(x: number, jetzt: Date) { return x + +jetzt }\n' +
      'function intern(jetzt = new Date()) { return jetzt }\n' +
      'export const nutzt = () => intern()\n' +
      'export const spaet = function (jetzt = new Date()) { return jetzt }\n',
    'shared/s.ts': 'export function schluss(a: number, jetzt = new Date()) { return a + +jetzt }\n',
    'pipeline/bau.ts':
      "const JETZT = new Date('2026-10-10T12:00:00Z')\n" +
      'stand(1)\n' + // 2: Treffer
      'stand(1, JETZT)\n' + // 3: Uhr gereicht
      'alter()\n' + // 4: Treffer
      'alter(5)\n' + // 5: Uhr gereicht
      'ohneVorgabe(1)\n' + // 6: Funktion ohne Vorgabe
      'intern()\n' + // 7: nicht exportiert
      'x.schluss(1)\n' + // 8: Treffer (Methodenform, shared/)
      'schluss(1, JETZT)\n' + // 9: Uhr gereicht
      'spaet()\n', // 10: Treffer (Funktionsausdruck)
    'pipeline/ausnahme.ts': 'stand(1) // uhr-echt: Bestandsprüfung gegen den echten Tag\n',
    'web/src/lib/andere.ts': 'stand(1)\n',
  }
  const pipelineLauf = (pipelineGrenze, ...optionen) => lauf(baum(`pipeline${zaehler++}`, pipelineBaum), grenzen(99, 99, 99, 99, pipelineGrenze), ...optionen)
  assert.equal(pipelineLauf(4).status, 0, 'vier Treffer genau an der Grenze grün')
  const pipelineRot = pipelineLauf(3)
  assert.equal(pipelineRot.status, 1, 'ein Treffer über der Grenze rot')
  assert.match(pipelineRot.stderr, /pipeline\/.*4 statt höchstens 3/s, 'Meldung nennt die Pipeline-Grenze')
  assert.deepEqual(pipelineLauf(4, '--liste').stdout.split('\n').filter(Boolean), ['pipeline/bau.ts:2', 'pipeline/bau.ts:4', 'pipeline/bau.ts:8', 'pipeline/bau.ts:10'], '--liste nennt genau die Aufrufe ohne Uhr; gereichte, ausgenommene und web-Aufrufe zählen nicht')
  // Definiert pipeline/ denselben Namen noch einmal ohne Vorgabe, ist der Name nicht zuzuordnen (wie bei Tests): kein Treffer.
  const zweideutig = { ...pipelineBaum, 'pipeline/lokal.ts': 'function stand(x: number) { return x }\nstand(1)\n' }
  assert.deepEqual(lauf(baum(`pipeline${zaehler++}`, zweideutig), grenzen(99), '--liste').stdout.split('\n').filter(Boolean), ['pipeline/bau.ts:4', 'pipeline/bau.ts:8', 'pipeline/bau.ts:10'], 'zweideutiger Name zählt nicht, die übrigen schon')
  const ohnePipeline = join(ordner, 'ohne-pipeline.json')
  writeFileSync(ohnePipeline, JSON.stringify({ erlaubt: 5, erlaubtIndirekt: 5, erlaubtVorgabe: 5, erlaubtLaufzeit: 5 }))
  const pipelineFehlt = lauf(baum(`pipeline${zaehler++}`, pipelineBaum), ohnePipeline)
  assert.equal(pipelineFehlt.status, 1, 'ohne erlaubtPipeline: rot statt stillschweigend ungeprüft')
  assert.match(pipelineFehlt.stderr, /erlaubtPipeline/)
  const pipelineDatei = grenzen(5, 5, 5, 5, 9)
  assert.equal(lauf(baum(`pipeline${zaehler++}`, pipelineBaum), pipelineDatei, '--festschreiben').status, 0)
  assert.equal(JSON.parse(readFileSync(pipelineDatei, 'utf8')).erlaubtPipeline, 4, '--festschreiben senkt die Pipeline-Grenze auf den Bestand')
  assert.equal(lauf(baum(`pipeline${zaehler++}`, { ...pipelineBaum, 'pipeline/neu.ts': 'alter()\n' }), pipelineDatei, '--festschreiben').status, 1, '--festschreiben erhöht die Pipeline-Grenze nie')
  assert.equal(JSON.parse(readFileSync(pipelineDatei, 'utf8')).erlaubtPipeline, 4)
  // Eine Prüfung aus der check:logic-Liste ist eine Testdatei: sie zählt unter erlaubtVorgabe, nicht doppelt unter erlaubtPipeline.
  const inListe = { ...pipelineBaum, 'pipeline/check-x.ts': 'stand(1)\n', 'tools/check-logic-liste.txt': 'pipeline/check-x.ts\n' }
  assert.equal(lauf(baum(`pipeline${zaehler++}`, inListe), grenzen(99, 99, 99, 99, 4)).status, 0, 'Listen-Prüfung zählt nicht unter Pipeline')
  assert.equal(lauf(baum(`pipeline${zaehler++}`, inListe), grenzen(99, 99, 0, 99, 4)).status, 1, 'sondern unter Vorgabe')

  // Uhr im Rumpf (12.12.2026, Vorschlag N-166): Funktionen aus web/src/ oder shared/ OHNE Uhr-Parameter, die im Rumpf new Date()/Date.now() lesen,
  // und Aufrufe aus pipeline/. Zwei Glieder je Rolle: Funktion mit/ohne Uhr im Rumpf (exportiert/nicht, Parameter/Vorgabe), Aufrufer pipeline/ vs. andere.
  const internBaum = {
    'web/src/lib/stand.ts':
      'export function jetztStand(x: number) { return x + +new Date() }\n' +
      'export const alterJetzt = () => Date.now()\n' +
      'export function reinesStand(x: number, jetzt: Date) { return x + +jetzt }\n' +
      'export function mitVorgabe(x: number, jetzt: Date = new Date()) { return x + +jetzt + +new Date() }\n' +
      'export function festesDatum() { return new Date(0) }\n' +
      'function privat() { return new Date() }\n' +
      'export const ruftPrivat = () => privat()\n' +
      'export function doppelt() { return new Date() }\n',
    'shared/s.ts': 'export function schluss() { return new Date().getFullYear() }\n',
    'shared/time.ts': 'export function todayIso() { return new Date().toISOString() }\n',
    'tools/doppelt.ts': 'export function doppelt() { return 1 }\ndoppelt()\n',
    'tools/uhr.ts': 'export function werkzeugJetzt() { return Date.now() }\n',
    'pipeline/lib/eigen.ts': 'export function eigenJetzt() { return Date.now() }\n',
    'pipeline/bau.ts':
      'jetztStand(1)\n' + // 1: Treffer
      'jetztStand(1, JETZT)\n' + // 2: Treffer (auch ein überzähliges Argument legt die Uhr nicht fest)
      'alterJetzt()\n' + // 3: Treffer (Pfeilfunktion, Date.now)
      'x.schluss()\n' + // 4: Treffer (Methodenform, shared/)
      'reinesStand(1, JETZT)\n' + // 5: Funktion ohne Uhr im Rumpf
      'mitVorgabe(1)\n' + // 6: Uhr-Vorgabe, zählt unter erlaubtPipeline
      'festesDatum()\n' + // 7: Date mit Argument
      'ruftPrivat()\n' + // 8: Uhr erst in einer Hilfsfunktion, nicht erfasst
      'privat()\n' + // 9: nicht exportiert
      'doppelt()\n' + // 10: Name in tools/ ohne Uhr noch einmal definiert, nicht zuzuordnen
      'todayIso()\n' + // 11: gewollte Uhrquelle (zählt in Tests unter erlaubtIndirekt)
      'werkzeugJetzt()\n' + // 12: Definition in tools/, nicht web/src oder shared
      'eigenJetzt()\n', // 13: Definition in pipeline/ selbst
    'pipeline/ausnahme.ts': 'jetztStand(1) // uhr-echt: Bestandsprüfung gegen den echten Tag\n',
    'pipeline/lokal.ts': 'function alterJetzt() { return Date.now() }\nalterJetzt()\n', // eigene Definition: der Aufruf hier meint sie, nicht die aus web/src
    'pipeline/bau.test.ts': 'jetztStand(1)\n',
    'pipeline/check-y.ts': 'alterJetzt()\n',
    'tools/check-logic-liste.txt': 'pipeline/check-y.ts\n',
    'web/src/lib/andere.ts': 'jetztStand(1)\nalterJetzt()\n',
    'tools/werkzeug.mjs': 'jetztStand(1)\n',
  }
  const internLauf = (internGrenze, ...optionen) => lauf(baum(`intern${zaehler++}`, internBaum), grenzen(99, 99, 99, 99, 99, internGrenze), ...optionen)
  assert.equal(internLauf(5).status, 0, 'fünf Treffer genau an der Grenze grün')
  const internRot = internLauf(4)
  assert.equal(internRot.status, 1, 'ein Treffer über der Grenze rot')
  assert.match(internRot.stderr, /im Rumpf die echte Uhr lesen.*5 statt höchstens 4/s, 'Meldung nennt die Grenze Uhr im Rumpf')
  assert.deepEqual(
    internLauf(5, '--liste').stdout.split('\n').filter(Boolean),
    ['pipeline/bau.ts:6', 'pipeline/bau.ts:1', 'pipeline/bau.ts:2', 'pipeline/bau.ts:3', 'pipeline/bau.ts:4', 'pipeline/check-y.ts:1'],
    '--liste nennt (Zeile 6 zuerst: Uhr-Vorgabe, die Grenze erlaubtPipeline) genau die Aufrufe aus pipeline/; Funktion ohne Uhr, Hilfsfunktion, Ausnahme, eigene Definition, Definition außerhalb web/src und shared, Testdatei und web/tools zählen nicht',
  )
  const ohneIntern = join(ordner, 'ohne-intern.json')
  writeFileSync(ohneIntern, JSON.stringify({ erlaubt: 5, erlaubtIndirekt: 5, erlaubtVorgabe: 5, erlaubtLaufzeit: 5, erlaubtPipeline: 5 }))
  const internFehlt = lauf(baum(`intern${zaehler++}`, internBaum), ohneIntern)
  assert.equal(internFehlt.status, 1, 'ohne erlaubtIntern: rot statt stillschweigend ungeprüft')
  assert.match(internFehlt.stderr, /erlaubtIntern/)
  const internDatei = grenzen(5, 5, 5, 5, 9, 9)
  assert.equal(lauf(baum(`intern${zaehler++}`, internBaum), internDatei, '--festschreiben').status, 0)
  assert.equal(JSON.parse(readFileSync(internDatei, 'utf8')).erlaubtIntern, 5, '--festschreiben senkt die Grenze Uhr im Rumpf auf den Bestand')
  assert.equal(lauf(baum(`intern${zaehler++}`, { ...internBaum, 'pipeline/neu.ts': 'schluss()\n' }), internDatei, '--festschreiben').status, 1, '--festschreiben erhöht die Grenze nie')
  assert.equal(JSON.parse(readFileSync(internDatei, 'utf8')).erlaubtIntern, 5)
  assert.equal(lauf(baum(`intern${zaehler++}`, internBaum), grenzen(0, 0, 0, 0, 1, 5)).status, 0, 'die anderen Grenzen verdecken nichts: Uhr im Rumpf steht für sich')

  // Der Wächter in tools/commit-data.sh (läuft auf main): Zeilenpaar „festschreiben → hinzu“.
  const zeilen = readFileSync(join(tools, 'commit-data.sh'), 'utf8').split('\n').map((z) => z.trim())
  const i = zeilen.indexOf('if node tools/uhr-in-tests.mjs --festschreiben > /dev/null 2>&1; then')
  assert.ok(i >= 0, 'commit-data.sh ruft uhr-in-tests.mjs --festschreiben auf')
  assert.equal(zeilen[i + 1], 'hinzu tools/uhr-in-tests-grenzen.json', 'und stagt danach die Grenzdatei')

  // Der echte Bestand liegt in der Grenze; im Hauptordner (mit fremden Worktrees auf der Platte) kommt dieselbe Zahl heraus.
  const echt = spawnSync(process.execPath, [werkzeug], { encoding: 'utf8', windowsHide: true })
  // Exit 3 = main nicht holbar (PR nach zug, tools/ratsche-main.mjs): kein Urteil. Der Test endet dann selbst mit 3 (nicht prüfbar, Netz),
  // statt ein Assertion-Rot zu werfen; tests-alle wiederholt ihn einmal. Jedes andere Ergebnis wird wie bisher geprüft.
  if (echt.status === 3) {
    console.error(echt.stderr)
    process.exitCode = 3
  } else {
    assert.equal(echt.status, 0, `der echte Bestand liegt in der Grenze: ${echt.stderr}`)
    assert.match(echt.stdout, /^Uhr in Tests in Ordnung: \d+ Vorkommen, höchstens \d+ erlaubt\.$/m)
    console.log('Alle Prüfungen grün.')
  }
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
