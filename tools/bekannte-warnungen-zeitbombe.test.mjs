// Zeitbomben-Wächter (N-438, 17.12.2026): kein Test liest tools/bekannte-warnungen.json mit echter Uhr. Zuerst feste Texte
// (darunter die Form von tools/laeufe-abruf.test.mjs vor PR 7088), dann das ganze Repo. Aufruf: node tools/bekannte-warnungen-zeitbombe.test.mjs
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { leserNamen, maskiere, pruefeRepo, zeitbombenFunde } from './bekannte-warnungen-zeitbombe.mjs'

const LESER = ['bekannte-warnungen.mjs', 'laeufe-aufraeumen.mjs']
const funde = (zeilen) => zeitbombenFunde(zeilen.join('\n'), LESER)
const zeilen = (text) => funde(text).map((f) => f.zeile)
const ersetze = (text, nr, neu) => text.map((z, i) => (i === nr - 1 ? neu : z))
const ohne = (text, ...nrn) => text.filter((_, i) => !nrn.includes(i + 1))

// Alte Form (tools/laeufe-abruf.test.mjs vor PR 7088, Zeilen 51 und 57-63 sowie bekanntLauf gekürzt): `lauf` startet die
// Wache mit echter Datei und echter Uhr, `bekanntLauf` hat Schalter und feste Uhr.
const ALT = [
  "const werkzeug = fileURLToPath(new URL('./laeufe-aufraeumen.mjs', import.meta.url))",
  'const ohneGhKarg = (extra) => ohneGh(extra, { umgebung: {}, pfad: dirname(process.execPath) })',
  'const lauf = (...args) =>',
  "  spawnSync(process.execPath, ['--import', vorlauf, werkzeug, ...SL, ...args], {",
  "    encoding: 'utf8',",
  '    timeout: 60_000,',
  "    env: ohneGhKarg({ LAUF_TOKEN: '' }),",
  '  })',
  "const trocken = lauf('--trocken')",
  'const bekanntLauf = (notiz) => {',
  '  const stub =',
  '    `Date.now=()=>Date.parse("2026-11-26T00:00:00Z");` +',
  '    `globalThis.fetch=async(u,o)=>new Response("{}",{status:200})`',
  "  return spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(stub)}`, werkzeug], {",
  "    env: ohneGhKarg({ LAUF_TOKEN: 'T0K', BEKANNTE_WARNUNGEN_DATEI: BEKANNT_DATEI }),",
  '  })',
  '}',
]
assert.deepEqual(funde(ALT), [{ zeile: 4, art: 'prozess' }], 'alte Form: Start in lauf (Zeile 4) ist ein Fund, der Aufruf von lauf zählt nicht doppelt')
const NEU = ersetze(ALT, 2, "const ohneGhKarg = (extra) => ohneGh({ BEKANNTE_WARNUNGEN_DATEI: LEERE_BEKANNTE, ...extra }, { umgebung: {}, pfad: dirname(process.execPath) })")
assert.deepEqual(funde(NEU), [], 'Form aus PR 7088 (Schalter in der Hülle der Umgebung): kein Fund')
assert.deepEqual(zeilen(ersetze(ALT, 15, "    env: ohneGhKarg({ LAUF_TOKEN: 'T0K' }),")), [4], 'feste Uhr allein schützt')
assert.deepEqual(zeilen(ohne(ALT, 12)), [4], 'Schalter allein schützt (ohne Date.now=)')
assert.deepEqual(zeilen(ersetze(ohne(ALT, 12), 14, "    env: ohneGhKarg({ LAUF_TOKEN: 'T0K' }),")), [4, 13], 'weder Schalter noch feste Uhr: zwei Funde')

// Hülle, die den Leser als Argument bekommt (Form von tools/schreiblast-verdrahtung.test.mjs): der Aufruf ist der Fund.
const HUELLE = [
  'const tools = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url))',
  "const lauf = (skript, args, env) => spawnMitLimit(process.execPath, [tools(skript), ...args], { encoding: 'utf8', env })",
  "test('Wachphase', () => {",
  "  const r = lauf('laeufe-aufraeumen.mjs', ['--trocken'], env)",
  "  const s = lauf('tageskennzahlen.mjs', ['--schreiblast'], env)",
  "  const t = lauf('laeufe-aufraeumen.mjs', ['--trocken', '--x'], env)",
  '})',
]
assert.deepEqual(zeilen(HUELLE), [4, 6], 'Hülle: beide Aufrufe mit Leser, nicht der mit anderem Werkzeug')
assert.deepEqual(zeilen(ersetze(HUELLE, 4, "  const r = lauf('laeufe-aufraeumen.mjs', ['--trocken'], { ...env, BEKANNTE_WARNUNGEN_DATEI: LEER })")), [6], 'Hülle: Schalter am Aufruf')

// Kommentare zählen nie; Zeichenketten zählen (Kulissen stehen dort).
const KOMMENTAR = [
  "const aufraeumen = fileURLToPath(new URL('./laeufe-aufraeumen.mjs', import.meta.url))",
  '// BEKANNTE_WARNUNGEN_DATEI und Date.now= stehen hier nur im Kommentar',
  "const r = spawnSync(process.execPath, [aufraeumen, '--trocken'], {",
  "  env: { ...process.env, LAUF_TOKEN: '' }, /* BEKANNTE_WARNUNGEN_DATEI */",
  '})',
  "const q = execFileSync(process.execPath, [aufraeumen], { env: { ...process.env } }) // Date.now=()=>0",
]
assert.deepEqual(zeilen(KOMMENTAR), [3, 6], 'Schalter oder Uhr nur im Kommentar: Fund')
assert.deepEqual(zeilen(['const quelle = readFileSync(new URL(\'./laeufe-aufraeumen.mjs\', import.meta.url), \'utf8\')', "const r = spawnSync(process.execPath, [andere, '--x'], { env: process.env })"]), [], 'Leser nur gelesen, Start eines anderen Werkzeugs: kein Fund')
assert.deepEqual(zeilen(['const r = spawnSync(process.execPath, [andere], { env: process.env })', "// node tools/laeufe-aufraeumen.mjs --trocken"]), [], 'Leser nur im Kommentar: kein Fund')
const URL_IM_STUB = [
  "const stub = 'globalThis.fetch=async()=>fetch(\"https://x.de/a\");Date.now=()=>0'",
  "const r = spawnSync(process.execPath, ['--import', stub, './laeufe-aufraeumen.mjs'], {})",
]
assert.deepEqual(zeilen(URL_IM_STUB), [], '// in einer Zeichenkette ist kein Kommentar')
const FORTGESETZT = [
  "const stub = 'globalThis.fetch=async()=>new Response(\"[]\",{status:200})'",
  "  + ';Date.now=()=>0'",
  "const r = spawnSync(process.execPath, ['--import', stub, './laeufe-aufraeumen.mjs'], {})",
  "const v = 'if(Date.now===f)throw 1'",
  "const s = spawnSync(process.execPath, ['--import', v, './laeufe-aufraeumen.mjs'], {})",
]
assert.deepEqual(zeilen(FORTGESETZT), [5], 'Zeile mit + davor setzt die Bindung fort; Date.now=== ist keine feste Uhr')
const REGEX = ["assert.match(x, /it's \"(/)", "const r = fork('./laeufe-aufraeumen.mjs', [], { env: process.env })", 'const y = a / b / c', "const s = execSync('node tools/laeufe-aufraeumen.mjs')"]
assert.deepEqual(zeilen(REGEX), [2, 4], 'Regex mit Anführungszeichen und Klammer, Division: Starts danach gefunden')

// Gleichnamige Bindungen: es gilt die nächste davor, sonst die nächste danach.
const ZWEI = [
  "const werkzeug = fileURLToPath(new URL('./laeufe-aufraeumen.mjs', import.meta.url))",
  'function fest() {',
  "  const stub = 'Date.now=()=>0;globalThis.fetch=async()=>new Response(\"[]\")'",
  "  return spawnSync(process.execPath, ['--import', stub, werkzeug], { env: process.env })",
  '}',
  'function echt() {',
  "  const stub = 'globalThis.fetch=async()=>new Response(\"[]\",{status:200})'",
  "  return spawnSync(process.execPath, ['--import', stub, werkzeug], { env: process.env })",
  '}',
]
assert.deepEqual(zeilen(ZWEI), [8], 'stub der eigenen Funktion, nicht der erste gleichen Namens')
assert.deepEqual(zeilen(['const lauf = () => spawnSync(process.execPath, [werkzeug], { env: process.env })', "const werkzeug = fileURLToPath(new URL('./laeufe-aufraeumen.mjs', import.meta.url))"]), [1], 'Bindung erst nach der Stelle')
const TIEF = ["const a = './laeufe-aufraeumen.mjs'", 'const b = [a]', 'const c = [b]', 'const d = [c]', 'const r = spawnSync(process.execPath, d, {})', 'const e = [d]', 'const s = spawnSync(process.execPath, e, {})']
assert.deepEqual(zeilen(TIEF), [5], 'Tiefe 4 reicht bis zum Leser, Tiefe 5 nicht')

// Direkt: ladeBekannte() ohne Pfad zusammen mit echter Uhr.
const DIREKT = ["import { ladeBekannte, wendeBekannteAn } from './bekannte-warnungen.mjs'", 'const x = 1', 'const echt = ladeBekannte()', 'const r = wendeBekannteAn(echt, [], Date.now())']
assert.deepEqual(funde(DIREKT), [{ zeile: 3, art: 'direkt' }], 'ladeBekannte() mit Date.now()')
assert.deepEqual(zeilen(ersetze(DIREKT, 4, 'const r = wendeBekannteAn(echt, [], new Date().getTime())')), [3], 'ladeBekannte() mit new Date()')
assert.deepEqual(zeilen(ersetze(DIREKT, 4, "const r = wendeBekannteAn(echt, [], Date.parse('2026-12-02T12:00:00Z'))")), [], 'feste Uhr: kein Fund (Form von tools/bekannte-warnungen.test.mjs)')
assert.deepEqual(zeilen(ersetze(DIREKT, 3, 'const echt = ladeBekannte(DATEI)')), [], 'eigener Pfad: kein Fund')
assert.deepEqual(zeilen(ersetze(DIREKT, 4, "const r = wendeBekannteAn(echt, [], new Date('2026-12-02').getTime())")), [], 'new Date mit Argument ist keine echte Uhr')
assert.deepEqual(zeilen(ersetze(DIREKT, 4, "const r = wendeBekannteAn(echt, [], 0) // nie Date.now()")), [], 'echte Uhr nur im Kommentar: kein Fund')
assert.deepEqual(zeilen(ersetze(DIREKT, 4, "const r = wendeBekannteAn(echt, [], 0, 'Date.now()')")), [], 'echte Uhr nur in einer Zeichenkette (Kulisse für ein Kind): kein direkter Fund')

// Maske: Kommentare leer in beiden, Zeichenketten-Inhalt nur in `code`, Code in ${…} bleibt, Länge und Umbrüche gleich.
const roh = "a // b\n'c', /d'/, `x${y}z` /* q */ e / f"
const m = maskiere(roh)
assert.equal(m.ohne, "a     \n'c', /d'/, `x${y}z`         e / f")
assert.equal(m.code, "a     \n' ', /  /, ` ${y} `         e / f")
// Escapes in Zeichenketten und Regex, Block über Zeilen, Klasse mit / und ', verschachtelte {} und Regex in ${…}, Division.
const roh2 = [
  String.raw`x = 'it\'s' + "a\"b"`,
  '/* block',
  '   über */ y',
  String.raw`r = /a\/'/.test(s) || /[/']/.test(s)`,
  "t = `p${ {a: 1}.a }q${/'/.source}r`",
  'z = a / b / c',
].join('\n')
const m2 = maskiere(roh2)
assert.deepEqual(m2.code.split('\n'), [
  `x = '     ' + "    "`,
  '        ',
  '           y',
  'r = /    /.test(s) || /    /.test(s)',
  't = ` ${ {a: 1}.a } ${/ /.source} `',
  'z = a / b / c',
])
assert.deepEqual(m2.ohne.split('\n'), [roh2.split('\n')[0], '        ', '           y', ...roh2.split('\n').slice(3)])
assert.deepEqual(zeilen(["const w = './laeufe-aufraeumen.mjs'; const z = 'Date.now=()=>0'", 'const r = spawnSync(process.execPath, [w], {})']), [2], '; beendet die Bindung: die feste Uhr der Nachbarbindung zählt nicht')

// Leser: nennt bekannte-warnungen.json/.mjs im Code (nicht im Kommentar) oder importiert einen Leser, auch dynamisch, bis zum Fixpunkt.
const texte = new Map([
  ['tools/f.mjs', "const m = await import('./b.mjs')"],
  ['tools/a.mjs', "import x from './bekannte-warnungen.mjs'"],
  ['tools/b.mjs', "import { y } from './a.mjs'"],
  ['tools/c.mjs', '// bekannte-warnungen.json nur im Kommentar\nconst z = 1'],
  ['tools/d.mjs', "const t = 'a.mjs wird nur genannt'"],
  ['tools/e.mjs', "const p = 'tools/bekannte-warnungen.json'"],
])
assert.deepEqual(leserNamen(texte), ['a.mjs', 'b.mjs', 'e.mjs', 'f.mjs'])

// Das Repo: kein Test liest die echte Liste mit echter Uhr.
const wurzel = fileURLToPath(new URL('..', import.meta.url))
const repo = pruefeRepo(wurzel)
assert.ok(repo.leser.includes('laeufe-aufraeumen.mjs') && repo.leser.includes('bekannte-warnungen.mjs'), `Leser nicht gefunden: ${repo.leser.join(', ')}`)
assert.ok(repo.mitLeser >= 20, `nur ${repo.mitLeser} Tests nennen einen Leser (erwartet mindestens 20): Suche kaputt?`)
assert.deepEqual(
  repo.funde.map((f) => `${f.datei}:${f.zeile} (${f.art})`),
  [],
  `Tests lesen tools/bekannte-warnungen.json mit echter Uhr; BEKANNTE_WARNUNGEN_DATEI in die Umgebung des Starts setzen (Form aus PR 7088, Leerliste tools/testdaten/bekannte-warnungen-leer.json) oder die Uhr festlegen`,
)
console.log(`bekannte-warnungen-zeitbombe: ok (Leser ${repo.leser.join(', ')}; ${repo.tests} Tests, ${repo.mitLeser} nennen einen Leser, 0 Funde)`)
