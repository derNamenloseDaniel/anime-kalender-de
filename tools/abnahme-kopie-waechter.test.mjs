/**
 * Test zu tools/abnahme-kopie-waechter.mjs (N-176): keine neue Eigenerkennung der Abnahme außerhalb von tools/abnahme-freigabe.mjs.
 * 1 Echter Bestand: jede Fundstelle steht in tools/abnahme-kopie-waechter-bekannt.json, kein Eintrag ohne Fund, jeder mit Begründung,
 *   die Liste darf nur sinken (GRENZE fest hier). 2 Fixture-Wurzel mit vier eingeschleusten Kopien (A, B, C, Workflow) und je mindestens zwei
 *   sauberen Gliedern (Import, Kommentar, Test, Erlaubte, ohne Abnahme). 3 Basisbeleg: Kopien der echten Bekannt-Dateien plus eine Probekopie → rot.
 * Erwartete Werte stehen fest hier. Fixtures liegen in einem Wegwerf-Ordner im Klon und werden mit fs.rmSync geräumt.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dateien, findeInText, findeKopien, urteil } from './abnahme-kopie-waechter.mjs'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const GRENZE = 3 // Bekannt-Liste darf nur sinken: beim Streichen eines Eintrags diese Zahl mit senken

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}
const gleich = (name, ist, soll) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)

// --- Fundregeln je Art, Randfälle ---
const arten = (text) => findeInText(text).map((f) => `${f.zeile}${f.art}`)
gleich('A: Regex mit Abnahme Dirigent', arten("const r = /^## Nachtrag \\(Abnahme Dirigent/"), ['1A'])
gleich('A: String mit Abnahme (Dirigent', arten("x.startsWith('## Nachtrag (Abnahme (Dirigent')"), ['1A'])
gleich('A: Bezeichner abnahmeDirigent ist keine Erkennung', arten('const abnahmeDirigent = false'), [])
gleich('B: abnahme und Hex-Muster in einer Zeile', arten('const abnahmeKopf = text.match(/\\b[0-9a-f]{9,40}\\b/)'), ['1B'])
gleich('B: abnahme und Hex-Muster in getrennten Zeilen zählt nicht', arten('const abnahme = 1\nconst h = /[0-9a-f]{9}/'), [])
gleich('C: Kopf [0-9a-f] mit abnahme im Code derselben Datei', arten('const a = abnahme\nconst k = /Kopf ([0-9a-f]{9})/'), ['2C'])
gleich('C: Kopf [0-9a-f] ohne abnahme im Code zählt nicht', arten('const k = /Kopf ([0-9a-f]{9})/'), [])
gleich('C: abnahme nur im Kommentar zählt nicht als Kombination', arten('// abnahme\nconst k = /Kopf ([0-9a-f]{9})/'), [])
gleich('Kommentarzeilen (//, *, /*, #) zählen nie', arten('// Abnahme Dirigent\n * Abnahme Dirigent\n/* Abnahme Dirigent */\n# Abnahme Dirigent'), [])
gleich('Zahl der Fundstellen: zwei Zeilen zwei Funde', arten("a('Abnahme Dirigent')\nb('Abnahme (Dirigent')"), ['1A', '2A'])

// --- Urteil ---
const BEK = [{ datei: 'tools/a.mjs', grund: 'Begründung mit mehr als zwanzig Zeichen.' }, { datei: 'tools/b.mjs', grund: 'kurz' }]
gleich('Urteil: neu, veraltet, ohneGrund getrennt', urteil({ 'tools/a.mjs': [{}], 'tools/c.mjs': [{}] }, BEK), { neu: ['tools/c.mjs'], veraltet: ['tools/b.mjs'], ohneGrund: ['tools/b.mjs'] })
gleich('Urteil: alles bekannt → leer', urteil({ 'tools/a.mjs': [{}] }, [BEK[0]]), { neu: [], veraltet: [], ohneGrund: [] })

// --- Fixture-Wurzel ---
const FIX = join(wurzel, `.abnahme-kopie-test-${process.pid}`)
const schreibe = (rel, text) => {
  mkdirSync(dirname(join(FIX, rel)), { recursive: true })
  writeFileSync(join(FIX, rel), text)
}
try {
  const SAUBER = "import { abnahmeFrei } from './abnahme-freigabe.mjs'\nexport const f = (k, h) => abnahmeFrei(k, h)\n"
  // Kopien (vier, je eine Art; zwei davon gleicher Art in verschiedenen Wurzeln)
  schreibe('tools/kopie-a.mjs', "export const r = /^## Nachtrag \\(Abnahme Dirigent/\n")
  schreibe('tools/kopie-b.mjs', 'export const abnahmeKopf = (t) => t.match(/\\b[0-9a-f]{9,40}\\b/)\n')
  schreibe('pipeline/kopie-c.ts', 'const abnahme = true\nexport const k = /Kopf ([0-9a-f]{9})/\n')
  schreibe('.github/workflows/kopie-w.yml', "if: startsWith(github.event.comment.body, '## Nachtrag (Abnahme Dirigent')\n")
  // Saubere Glieder
  schreibe('tools/sauber-1.mjs', SAUBER)
  schreibe('pipeline/sauber-2.ts', SAUBER)
  schreibe('tools/kommentar.mjs', "// Abnahme Dirigent steht nur im Kommentar\n/**\n * Abnahme (Dirigent) und Kopf [0-9a-f]\n */\nexport const x = 1\n")
  schreibe('tools/ohne-abnahme.mjs', 'export const k = /Kopf ([0-9a-f]{7,40})/\n')
  schreibe('tools/eigener.test.mjs', "export const t = 'Abnahme Dirigent'\n")
  schreibe('tools/mutationen/liste.mjs', "export const t = 'Abnahme Dirigent'\n")
  schreibe('tools/abnahme-freigabe.mjs', "export const PRAEFIX = '## Nachtrag (Abnahme Dirigent'\n")
  schreibe('tools/notiz.md', 'Abnahme Dirigent\n')
  schreibe('tools/daten.json', '{"x":"Abnahme Dirigent"}\n')

  const liste = dateien(FIX)
  gleich('Dateiliste: Tests, Mutationen, Erlaubte, Markdown, JSON fehlen', liste, [
    '.github/workflows/kopie-w.yml', 'pipeline/kopie-c.ts', 'pipeline/sauber-2.ts', 'tools/kommentar.mjs', 'tools/kopie-a.mjs', 'tools/kopie-b.mjs', 'tools/ohne-abnahme.mjs', 'tools/sauber-1.mjs',
  ].sort())
  const funde = findeKopien(FIX)
  gleich('Fixture: genau die vier Kopien werden gefunden', Object.keys(funde), ['.github/workflows/kopie-w.yml', 'pipeline/kopie-c.ts', 'tools/kopie-a.mjs', 'tools/kopie-b.mjs'])
  gleich('Fixture ohne Bekannt-Liste: vier neu', urteil(funde, []).neu.length, 4)
  const zweiBekannt = [
    { datei: 'tools/kopie-a.mjs', grund: 'Begründung mit mehr als zwanzig Zeichen.' },
    { datei: 'pipeline/kopie-c.ts', grund: 'Begründung mit mehr als zwanzig Zeichen.' },
  ]
  gleich('Fixture mit zwei Bekannten: die anderen zwei bleiben neu', urteil(funde, zweiBekannt).neu, ['.github/workflows/kopie-w.yml', 'tools/kopie-b.mjs'])
  gleich('Fixture: Bekannt-Eintrag auf sauberer Datei ist veraltet', urteil(funde, [{ datei: 'tools/sauber-1.mjs', grund: 'Begründung mit mehr als zwanzig Zeichen.' }]).veraltet, ['tools/sauber-1.mjs'])
} finally {
  rmSync(FIX, { recursive: true, force: true })
}

// --- Lesefehler: fehlende Wurzel wird übersprungen, jeder andere Fehler bricht ab (kein stilles Überspringen) ---
const LESE = join(wurzel, `.abnahme-kopie-lese-${process.pid}`)
const fehlercode = (f) => { try { f(); return null } catch (e) { return e.code ?? String(e) } }
try {
  // Glied 1/2: nur `tools` vorhanden, `pipeline` und `.github` fehlen (ENOENT) → keine Ausnahme, die vorhandene Wurzel wird gelesen
  mkdirSync(join(LESE, 'a/tools'), { recursive: true })
  writeFileSync(join(LESE, 'a/tools/x.mjs'), 'export const x = 1\n')
  mkdirSync(join(LESE, 'b/tools'), { recursive: true })
  writeFileSync(join(LESE, 'b/tools/y.mjs'), 'export const y = 2\n')
  gleich('Lesefehler: fehlende Wurzeln pipeline und .github (ENOENT) werden übersprungen', dateien(join(LESE, 'a')), ['tools/x.mjs'])
  gleich('Lesefehler: zweite Wurzel ohne pipeline, gleiches Ergebnis', dateien(join(LESE, 'b')), ['tools/y.mjs'])
  // Glied 1/2: Wurzel `tools` ist eine Datei statt Ordner (ENOTDIR) → Abbruch statt Überspringen
  mkdirSync(join(LESE, 'c'), { recursive: true })
  writeFileSync(join(LESE, 'c/tools'), 'keine Ordner\n')
  gleich('Lesefehler: unlesbare Wurzel (ENOTDIR) bricht ab', fehlercode(() => dateien(join(LESE, 'c'))), 'ENOTDIR')
  // Glied 2/2: `tools` heil, aber `pipeline` ist eine Datei → ebenfalls Abbruch
  mkdirSync(join(LESE, 'd/tools'), { recursive: true })
  writeFileSync(join(LESE, 'd/pipeline'), 'keine Ordner\n')
  gleich('Lesefehler: auch eine spätere unlesbare Wurzel (pipeline) bricht ab', fehlercode(() => dateien(join(LESE, 'd'))), 'ENOTDIR')
} finally {
  rmSync(LESE, { recursive: true, force: true })
}

// --- Echter Bestand gegen die Bekannt-Liste ---
const bekannt = JSON.parse(readFileSync(join(wurzel, 'tools/abnahme-kopie-waechter-bekannt.json'), 'utf8'))
const echt = urteil(findeKopien(wurzel), bekannt)
gleich('Bestand: keine Fundstelle außerhalb der Bekannt-Liste (neue Kopie? Import aus abnahme-freigabe.mjs nutzen)', echt.neu, [])
gleich('Bestand: kein Bekannt-Eintrag ohne Fund (streichen, Liste darf nur sinken)', echt.veraltet, [])
gleich('Bestand: jeder Bekannt-Eintrag mit Begründung', echt.ohneGrund, [])
pruefe(`Bekannt-Liste höchstens ${GRENZE} Einträge (nur sinken)`, bekannt.length <= GRENZE, `${bekannt.length}`)
pruefe('Bekannt-Liste ohne Dubletten', new Set(bekannt.map((b) => b.datei)).size === bekannt.length)

// --- Basisbeleg: Stand mit eingeschleuster Kopie ist rot ---
const PROBE = join(wurzel, `.abnahme-kopie-probe-${process.pid}`)
try {
  for (const b of bekannt) {
    mkdirSync(dirname(join(PROBE, b.datei)), { recursive: true })
    cpSync(join(wurzel, b.datei), join(PROBE, b.datei))
  }
  const ohne = urteil(findeKopien(PROBE), bekannt)
  gleich('Basis: Kopien der Bekannten allein sind grün', [ohne.neu, ohne.veraltet], [[], []])
  mkdirSync(join(PROBE, 'tools'), { recursive: true })
  writeFileSync(join(PROBE, 'tools/neue-kopie.mjs'), "export const ist = (t) => t.startsWith('## Nachtrag (Abnahme Dirigent')\n")
  const mit = urteil(findeKopien(PROBE), bekannt)
  gleich('Basis: eingeschleuste Probekopie wird als neu gemeldet', mit.neu, ['tools/neue-kopie.mjs'])
} finally {
  rmSync(PROBE, { recursive: true, force: true })
}

if (fehler) {
  console.error(`${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`✓ abnahme-kopie-waechter: ${anzahl} Fälle (Fundarten A/B/C, Kommentar, Urteil, Fixture-Wurzel, Bestand gegen Bekannt-Liste, Basisbeleg)`)
