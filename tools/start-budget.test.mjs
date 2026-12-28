/** Tests für tools/start-budget.mjs: Kulissen-`dist/` mit unkomprimierbaren Dateien (Zufallsbytes), damit die gzip-Größe feststeht. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bewerte, GRENZE, GRENZE_CODE, messe, startDateien, startSchriften, WARNLUFT } from './start-budget.mjs'
import { WOCHE_START_GRENZE } from '../shared/wochen-teil.ts'

// Je Gruppe drei Kandidaten, der geprüfte in der Mitte (Bundler legt mehrere Skripte, Vorab-Chunks und Stylesheets an).
const KALENDER = '[["","woche","monat"],["/assets/Kalender-K.js","/assets/Werkzeug-W.js"]]'
const html = (teil = '["meta","woche-start"]') => `<html><head>
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/icons/apple.png" />
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="alternate" type="application/rss+xml" title="News" href="/data/feeds/news.xml" />
<link rel="canonical" href="https://beispiel.de/" />
<script type="module" crossorigin src="/assets/index-A.js"></script>
<script type="module" crossorigin src="/assets/index-B.js"></script>
<link rel="modulepreload" crossorigin href="/assets/vendor-C.js">
<link rel="modulepreload" crossorigin href="/assets/vendor-D.js">
<link rel="modulepreload" crossorigin href="/assets/vendor-E.js">
<link rel="stylesheet" crossorigin href="/assets/index-F.css">
<link rel="stylesheet" crossorigin href="/assets/index-G.css">
<link rel="stylesheet" crossorigin href="/assets/index-H.css">
<script>var voll = ["meta","titles-core"], teil = ${teil}, pakete = [[["saison"],["/assets/Saison-S.js"]],${KALENDER},[["news"],["/assets/News-N.js"]]], nimm = voll;</script></head></html>`

const face = (datei) => `@font-face{font-family:F;src:url(/${datei}) format("woff2")}`
// Schriften gibt es im Start nicht mehr (Schrift E): Stylesheets ohne woff2; die Fälle mit Schrift stehen unten.
const cssF = 'a{color:red}'
const cssG = 'b{color:blue}'
const cssH = 'c{color:green}'

/** Kulisse mit je einer Zufallsdatei; auch Dateien, die NICHT zum Start gehören (müssen unbeachtet bleiben). */
function kulisse(groessen, indexHtml = html(), css = { F: cssF, G: cssG, H: cssH }, wurzel = mkdtempSync(join(tmpdir(), 'start-budget-'))) {
  const dist = join(wurzel, 'dist')
  mkdirSync(join(dist, 'assets'), { recursive: true })
  mkdirSync(join(dist, 'data'))
  writeFileSync(join(dist, 'index.html'), indexHtml)
  for (const [pfad, n] of Object.entries(groessen)) {
    const buchstabe = /index-([FGH])\.css$/.exec(pfad)?.[1]
    writeFileSync(join(dist, pfad), buchstabe ? Buffer.concat([Buffer.from(css[buchstabe]), randomBytes(n)]) : randomBytes(n))
  }
  return dist
}
const alle = {
  'assets/index-A.js': 1000,
  'assets/index-B.js': 1500,
  'assets/vendor-C.js': 2000,
  'assets/vendor-D.js': 2500,
  'assets/vendor-E.js': 3000,
  'assets/Kalender-K.js': 1200,
  'assets/Werkzeug-W.js': 800,
  'assets/index-F.css': 3000,
  'assets/index-G.css': 3500,
  'assets/index-H.css': 4000,
  'data/meta.json': 4000,
  'data/woche-start.json': 5000,

  'data/titles-core.json': 400000, // volle Ansicht, nicht Teil des Wochenstarts
  'assets/Dialog-D.js': 400000, // dynamisch geladen
  'assets/News-N.js': 400000, // Paket eines anderen Reiters
  'assets/Saison-S.js': 400000,
}
const lauf = (dist, cwd) => spawnSync(process.execPath, [join(import.meta.dirname, 'start-budget.mjs'), ...(cwd ? [] : [dist])], { encoding: 'utf8', cwd })
const aufraeumen = (dist) => rmSync(join(dist, '..'), { recursive: true, force: true })
const IMMER = ['index.html', 'assets/index-A.js', 'assets/index-B.js', 'assets/vendor-C.js', 'assets/vendor-D.js', 'assets/vendor-E.js', 'assets/Kalender-K.js', 'assets/Werkzeug-W.js', 'assets/index-F.css', 'assets/index-G.css', 'assets/index-H.css', 'data/meta.json', 'data/woche-start.json']

// Dateiauswahl: alle Skripte, alle Vorab-Chunks, alle Stylesheets, Wochendaten, index.html — Icons, Manifest, Feed, Canonical nicht.
const start = startDateien(html())
assert.deepEqual(start.dateien, IMMER)
assert.deepEqual(start.woche, ['data/woche-start.json'])
assert.deepEqual(startDateien(html('["meta","woche-kacheln"]')).woche, ['data/woche-kacheln.json'], 'die Basis eines PR kennt noch den alten Namen')
// Ohne eigenes Paket (Bau vor dem 27.12.2026, Basis eines PR) steckt der Kalender im Bündel: dieselbe Liste ohne seine Dateien.
const OHNE_KALENDER = IMMER.filter((d) => !/Kalender|Werkzeug/.test(d))
assert.deepEqual(startDateien(html().replace(`${KALENDER},`, '')).dateien, OHNE_KALENDER)
assert.deepEqual(startDateien(html().replace(/ pakete = .*\]\], nimm/, ' nimm')).dateien, OHNE_KALENDER)
assert.match(startDateien('<html></html>').fehler, /Einstiegsskript/)
assert.match(startDateien(html().replace(/<link rel="stylesheet"[^>]*>/g, '')).fehler, /Stylesheet/)
assert.match(startDateien(html().replace(/teil = \[[^\]]*\]/, '')).fehler, /Vorlade-Skript/)

// Zwei Wochen im Skript: Der Besuch lädt eine davon, gezählt wird die größere, und der Code bleibt gleich.
{
  const zwei = html().replace('</script></head>', ' if (heute >= "2026-12-28") { teil = ["meta","woche-start-naechste"]; }</script></head>')
  const beide = startDateien(zwei)
  assert.deepEqual([beide.dateien, beide.woche, beide.naechste], [IMMER, ['data/woche-start.json'], ['data/woche-start-naechste.json']])
  assert.deepEqual(start.naechste, [])
  const urteil = (laufende, naechste) => {
    const dist = kulisse({ ...alle, 'data/woche-start.json': laufende, ...(naechste ? { 'data/woche-start-naechste.json': naechste } : {}) }, zwei)
    const r = bewerte(dist)
    aufraeumen(dist)
    return r
  }
  const [kleiner, groesser] = [urteil(5000, 3000), urteil(3000, 5000)]
  for (const r of [kleiner, groesser]) assert.match(r.text, /^start-budget: 31\.\d KB gzip, .*\(Code 26\.\d von 180[.]0 KB, Woche 4\.9 von/)
  assert.deepEqual([urteil(3000, 11000).code, urteil(11000, 3000).code], [1, 1], 'jede der beiden Wochen hält die Grenze')
  assert.match(urteil(5000).text, /Datei fehlt in .*: data\/woche-start-naechste\.json$/)
}

// Schreibformen: Reihenfolge der Attribute, Anführungszeichen, klassisches Skript, Font-Preload — jede wird gezählt, keine fehlt still.
const form = (alt, neu, erwartet) => assert.deepEqual(startDateien(html().replace(alt, neu)).dateien, erwartet, neu)
form('<link rel="stylesheet" crossorigin href="/assets/index-G.css">', '<link href="/assets/index-G.css" rel="stylesheet">', IMMER)
form('<link rel="stylesheet" crossorigin href="/assets/index-G.css">', '<link rel=stylesheet href=/assets/index-G.css>', IMMER)
form('<link rel="modulepreload" crossorigin href="/assets/vendor-D.js">', '<link crossorigin href="/assets/vendor-D.js" rel="modulepreload">', IMMER)
form('<link rel="modulepreload" crossorigin href="/assets/vendor-D.js">', "<link rel='modulepreload' href='/assets/vendor-D.js'>", IMMER)
form('<script type="module" crossorigin src="/assets/index-B.js"></script>', '<script src="/assets/index-B.js" type="module"></script>', IMMER)
form('<script type="module" crossorigin src="/assets/index-B.js"></script>', '<script src="/assets/index-B.js"></script>', IMMER)
form('<link rel="modulepreload" crossorigin href="/assets/vendor-D.js">', '<link rel="preload" as="font" href="/assets/vendor-D.js">', IMMER)
form('<link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />', '<link rel="icon" href="/icons/icon.svg" type="image/svg+xml" /><script src="/assets/legacy.js"></script>', ['index.html', 'assets/legacy.js', ...IMMER.slice(1)])
form('<link rel="stylesheet" crossorigin href="/assets/index-G.css">', '<link rel="stylesheet" href="/assets/index-G.css?v=7">', IMMER)
form('<link rel="stylesheet" crossorigin href="/assets/index-G.css">', '<link REL="Stylesheet" href="/assets/index-G.css">', IMMER)
// Ein Fragment (#…) gehört nicht zum Dateinamen, so wenig wie die Abfrage.
form('<link rel="stylesheet" crossorigin href="/assets/index-G.css">', '<link rel="stylesheet" href="/assets/index-G.css#start">', IMMER)
// Tag in Großbuchstaben (HTML ist so gültig) wird gelesen.
form('<script type="module" crossorigin src="/assets/index-B.js"></script>', '<SCRIPT TYPE="module" SRC="/assets/index-B.js"></SCRIPT>', IMMER)
form('<link rel="modulepreload" crossorigin href="/assets/vendor-D.js">', '<LINK REL="modulepreload" HREF="/assets/vendor-D.js">', IMMER)
// Alles, was weder gezählt noch ausgenommen ist, ergibt einen Fehler statt stillem Auslassen.
for (const fremd of ['<link rel="prefetch" href="/assets/x.js">', '<link rel="dns-prefetch" href="/x">', '<link href="/assets/x.js">', '<link rel="modulepreload">', '<script src="https://cdn.beispiel.de/x.js"></script>', '<link rel="stylesheet" href="//cdn.beispiel.de/x.css">']) {
  assert.ok(startDateien(html().replace('</head>', `${fremd}</head>`)).fehler, fremd)
}

// gzip-Messung: komprimierbare Datei, genauer gzip-9-Wert (Stufe 1: 47757, Standard: 47294, ungepackt: 228890).
let dist = kulisse({})
let zeilen = ''
for (let i = 0; i < 20000; i++) zeilen += `zeile ${i}\n`
writeFileSync(join(dist, 'assets', 'komprimierbar.js'), zeilen)
assert.deepEqual(messe(dist, ['assets/komprimierbar.js']).zeilen, [{ pfad: 'assets/komprimierbar.js', bytes: 47266 }])
aufraeumen(dist)

// Jede woff2 in jedem Start-Stylesheet wird gefunden, der führende Schrägstrich fällt weg.
{
  const d = kulisse({}, html(), { F: cssF, G: cssG, H: cssH })
  const css = ['assets/index-F.css', 'assets/index-G.css', 'assets/index-H.css']
  for (const [n, c] of [['F', cssF], ['G', cssG], ['H', cssH]]) writeFileSync(join(d, 'assets', `index-${n}.css`), c)
  assert.deepEqual(startSchriften(d, css), [])
  writeFileSync(join(d, 'assets', 'index-F.css'), face('assets/a-X0.woff2'))
  writeFileSync(join(d, 'assets', 'index-H.css'), '@font-face{src:url(/assets/c-X1.woff2)}')
  assert.deepEqual(startSchriften(d, css), ['assets/a-X0.woff2', 'assets/c-X1.woff2'])
  // Angeführte Adressen (url("…"), url('…'), Leerraum in der Klammer) zählen ebenso; vor dem Fix (Commit zum Zitat-Fund) fiel nur die unangeführte Form auf.
  writeFileSync(join(d, 'assets', 'index-F.css'), '@font-face{src:url("/assets/q-A.woff2")}@font-face{src:url(\'assets/q-B.woff2\')}')
  writeFileSync(join(d, 'assets', 'index-G.css'), '@font-face{src:url( /assets/q-C.woff2 )}')
  assert.deepEqual(startSchriften(d, css), ['assets/q-A.woff2', 'assets/q-B.woff2', 'assets/q-C.woff2', 'assets/c-X1.woff2'])
  aufraeumen(d)
}

// Unter der Grenze: Exit 0, Zeile mit Summe und Luft; die Summe zählt genau die Startdateien.
dist = kulisse(alle)
const { zeilen: gemessen } = messe(dist, start.dateien)
const woche = gemessen.at(-1).bytes
const code = gemessen.reduce((s, z) => s + z.bytes, 0) - woche
assert.ok(code > 27000 && code < 28000 && woche > 5000 && woche < 5050, `Code ${code}, Woche ${woche}`)
let r = lauf(dist)
assert.equal(r.status, 0)
assert.match(r.stdout, /^start-budget: 31\.\d KB gzip, 15\d\.\d KB Luft für Code \(Code 26\.\d von 180[.]0 KB, Woche 4\.9 von 10[.]0 KB\)$/m)
// Die Teile stehen fest und ergeben zusammen die alte Grenze.
assert.equal(GRENZE, 190 * 1024)
assert.equal(GRENZE_CODE, 180 * 1024)
assert.equal(GRENZE_CODE + WOCHE_START_GRENZE, GRENZE)
// Grenzwert je Teil: genau die Größe besteht, ein Byte weniger nicht, und ein Teil hilft dem anderen nicht aus.
assert.equal(bewerte(dist, code, woche).code, 0)
const knapp = bewerte(dist, code - 1, woche + 5000)
assert.equal(knapp.code, 1)
assert.match(knapp.text, /^start-budget: Code 0\.0 KB über seinem Teil \(Code 26/m)
const volleWoche = bewerte(dist, code + 5000, woche - 1)
assert.equal(volleWoche.code, 1)
assert.match(volleWoche.text, /^start-budget: Woche 0\.0 KB über seinem Teil \(Code 26/m)
assert.match(bewerte(dist, code - 1, woche - 1).text, /^start-budget: Code 0\.0 KB über seinem Teil, Woche 0\.0 KB über seinem Teil /m)
// Frühwarnung: unter WARNLUFT Luft eine ::warning::-Zeile (Exit 0), ab WARNLUFT keine; 0 Byte Luft warnt.
assert.equal(WARNLUFT, 1024)
for (const [luft, warnt] of [[0, true], [1, true], [WARNLUFT - 1, true], [WARNLUFT, false], [WARNLUFT + 1, false]]) {
  const e = bewerte(dist, code + luft)
  assert.equal(e.code, 0)
  assert.equal(/^::warning::start-budget: nur noch /m.test(e.text), warnt, `Luft ${luft}`)
}
assert.match(bewerte(dist, code + 512).text, /^::warning::start-budget: nur noch 0\.5 KB Luft \(Warnung unter 1\.0 KB\)/m)
assert.doesNotMatch(bewerte(dist, code + 5000, woche).text, /::warning::/, 'eine volle Startdatei der Woche ist der Normalfall und warnt nicht')
assert.doesNotMatch(knapp.text, /::warning::/)
// Ohne Argument misst der Lauf `dist` im aktuellen Ordner.
r = lauf(dist, join(dist, '..'))
assert.equal(r.status, 0)
assert.match(r.stdout, /^start-budget: 31\.\d KB gzip, /m)
aufraeumen(dist)

// Über der Grenze: Exit 1, Aufschlüsselung mit jeder Startdatei auf eigener Zeile.
dist = kulisse({ ...alle, 'assets/index-B.js': GRENZE_CODE })
r = lauf(dist)
assert.equal(r.status, 1)
assert.match(r.stderr, /^start-budget: Code 25\.\d KB über seinem Teil \(Code 205\.\d von 180[.]0 KB, Woche 4\.9 von 10[.]0 KB\)$/m)
for (const pfad of start.dateien) assert.match(r.stderr, new RegExp(`^ +[\\d.]+ KB  ${pfad.replace(/[.]/g, '\\.')}$`, 'm'))
assert.doesNotMatch(r.stderr, /titles-core|Dialog/)
aufraeumen(dist)

// Eine Webschrift im Start-CSS (jedes der drei Stylesheets): Exit 1 mit Dateiname, nie stilles Bestehen.
for (const [name, css] of [['F', { F: face('assets/x-F.woff2'), G: cssG, H: cssH }], ['G', { F: cssF, G: face('assets/x-G.woff2'), H: cssH }], ['H', { F: cssF, G: cssG, H: face('assets/x-H.woff2') }]]) {
  dist = kulisse(alle, html(), css)
  r = lauf(dist)
  assert.equal(r.status, 1)
  assert.match(r.stderr, new RegExp(`^start-budget: Webschrift im Start-CSS \\(nicht gezählt, nicht vorgesehen\\): assets/x-${name}\\.woff2$`, 'm'))
  aufraeumen(dist)
}

// Fehlende Datei, fehlendes index.html, fehlender Ordner: Exit 1, nie stilles Bestehen.
const ohne = { ...alle }
delete ohne['data/woche-start.json']
dist = kulisse(ohne)
r = lauf(dist)
assert.equal(r.status, 1)
assert.match(r.stderr, /^start-budget: Datei fehlt in .*: data\/woche-start\.json$/m)
aufraeumen(dist)
r = lauf(join(tmpdir(), 'start-budget-gibt-es-nicht'))
assert.equal(r.status, 1)
assert.match(r.stderr, /^start-budget: .*index\.html fehlt \(erst bauen\)$/m)
dist = kulisse(alle, '<html></html>')
assert.equal(lauf(dist).status, 1)
aufraeumen(dist)

// Dieselbe Datei als Einstieg und als Vorab-Chunk (Vite listet beides) zählt einmal.
dist = kulisse(alle, html().replace('href="/assets/vendor-D.js"', 'href="/assets/index-A.js"'))
const doppelt = startDateien(readFileSync(join(dist, 'index.html'), 'utf8'))
assert.equal(messe(dist, doppelt.dateien).zeilen.length, doppelt.dateien.length - 1)
aufraeumen(dist)

console.log('start-budget.test: ok')

// Verdrahtung: beide Bau-Skripte rufen den Wächter als eigenen Schritt auf, nach dem Web-Bau (vite build) und vor dem Dateibudget.
const skripte = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'package.json'), 'utf8')).scripts
for (const name of ['build', 'build:schlank']) {
  const schritte = skripte[name].replace(/node tools\/bau-eingaben\.mjs "([^"]*)"/, (_, innen) => innen).split(' && ')
  const i = schritte.indexOf('node tools/start-budget.mjs')
  assert.ok(i > schritte.indexOf('vite build'), `${name}: start-budget nach vite build`)
  assert.equal(schritte[i - 1], 'tsx pipeline/check-teilseiten.ts', `${name}: start-budget direkt nach check-teilseiten`)
  assert.equal(schritte[i + 1], 'tsx tools/dateibudget.ts', `${name}: start-budget direkt vor dateibudget`)
  assert.equal(schritte.filter((s) => s.includes('start-budget')).length, 1, `${name}: genau ein Aufruf`)
}
console.log('start-budget.test: Verdrahtung ok')
