/**
 * Tests für tools/erweiterung-leser.mjs (N-834, 20.12.2026): Das Werkzeug listet zu einer Datei unter extension/ alle Leser mit Datei:Zeile
 * (Manifest, tsconfig, eslint, Ladeliste, Quelltext gelesen, Mutationsliste, Workflow, Verweis, Stamm). Die Kulisse ist eine Wegwerf-Wurzel
 * mit je zwei Gliedern je Art und Gegenproben (Kommentar, ähnlicher Name, die Datei selbst); die Prozessfälle fahren das echte Werkzeug.
 * Ein fehlendes Werkzeug lässt den Import und damit jeden Fall rot werden.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ausgabe, findeLeser, jeDatei } from './erweiterung-leser.mjs'

const WERKZEUG = fileURLToPath(new URL('./erweiterung-leser.mjs', import.meta.url))
const REPO = join(dirname(WERKZEUG), '..')
const fehler = []
const pruefe = (name, ok, zusatz = '') => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${zusatz ? `\n${zusatz}` : ''}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'erweiterung-leser-'))
const schreibe = (rel, text) => {
  mkdirSync(dirname(join(wurzel, rel)), { recursive: true })
  writeFileSync(join(wurzel, rel), text)
}

try {
  schreibe('extension/modul.js', "const x = 'modul.js'\n") // die Datei selbst: nennt sich, ist aber kein Leser
  schreibe('extension/manifest.json', '{\n  "content_scripts": [\n    { "js": [\n      "kontext.js",\n      "modul.js"\n    ] },\n    { "js": [\n      "modul.js",\n      "amazon.js"\n    ] }\n  ]\n}\n')
  schreibe('extension/tsconfig.json', '{\n  "include": [\n    "kontext.js",\n    "modul.js"\n  ]\n}\n')
  schreibe('extension/tsconfig.test.json', '{\n  "include": [\n    "modul.js"\n  ]\n}\n')
  schreibe('extension/eslint.config.mjs', "export default [\n  {\n    files: ['**/modul.js'],\n  },\n  {\n    // Die Namen aus `modul.js`, die der Dialog über `with (welt)` erreicht\n    files: ['**/dialog.js'],\n  },\n]\n")
  schreibe('extension/lade-a.test.cjs', "ladeSkripte(kontext, skripteBis('modul.js', { nur: ['kontext.js', 'box.js'] }))\n")
  schreibe('extension/lade-b.test.cjs', "const nur = [...BASIS, 'modul.js']\n")
  schreibe('extension/lies-a.test.cjs', "const q = readFileSync(__dirname + '/modul.js', 'utf8')\n// readFileSync('modul.js') im Kommentar zählt nicht\n")
  schreibe('tools/lies-b.test.mjs', "kopiere(wurzel, 'extension/modul.js')\n")
  schreibe('tools/mutationen/liste-a.json', '[\n  { "name": "a", "aenderungen": [{ "datei": "extension/modul.js", "zeile": 12, "suche": "x", "ersatz": "y" }], "tests": ["node x"] },\n  { "name": "b", "aenderungen": [{ "datei": "extension/modul.js", "zeile": 40, "suche": "x", "ersatz": "y" }], "tests": ["node x"] }\n]\n')
  schreibe('tools/mutationen/liste-b.json', '[\n  { "name": "c", "aenderungen": [{ "datei": "extension/modul.js", "zeile": 7, "suche": "x", "ersatz": "y" }], "tests": ["node x"] }\n]\n')
  schreibe('.github/workflows/eins.yml', 'jobs:\n  a:\n    steps:\n      - run: node tools/x.mjs extension/modul.js\n')
  schreibe('.github/workflows/zwei.yml', 'on: push\nenv:\n  DATEI: "extension/modul.js"\n')
  schreibe('tools/verweis-a.mjs', "const DATEI = 'extension/modul.js'\n")
  schreibe('pipeline/verweis-b.ts', 'const d = `modul.js`\n')
  schreibe('extension/lade-c.test.cjs', "for (const d of ['kontext.js', 'modul.js']) ladeSkript(d)\n")
  schreibe('tools/regex-a.mjs', 'const re = /modul\\.js/\n')
  schreibe('tools/mutationen/liste-c.json', '[\n  {\n    "name": "d",\n    "aenderungen": [\n      {\n        "datei": "extension/modul.js",\n        "zeile": 5,\n        "suche": "x"\n      },\n      {\n        "datei": "extension/modul.js",\n        "zeile": 9,\n        "suche": "y"\n      }\n    ]\n  }\n]\n')
  schreibe('tools/stamm-a.test.mjs', "const DATEIEN = ['kontext', 'modul', 'amazon']\n")
  schreibe('tools/stamm-b.mjs', "const namen = ['modul', 'box']\n")
  schreibe('tools/gegenprobe.mjs', "const a = 'anderes-modul.js'\nconst b = 'modul.js.bak'\n// const c = 'modul.js'\n/* 'modul.js' */\nconst d = 'modul'\n")
  schreibe('tools/mutationen/fremd.json', '[{ "name": "f", "aenderungen": [{ "datei": "extension/anderes.js", "zeile": 3 }] }]\n')

  const funde = findeLeser(wurzel, 'extension/modul.js')
  const ort = (art) => funde.filter((f) => f.art === art).map((f) => `${f.datei}:${f.zeile}`).join(' ')

  pruefe('Manifest: beide Blöcke mit Zeile', ort('Manifest') === 'extension/manifest.json:5 extension/manifest.json:8', ort('Manifest'))
  pruefe('tsconfig: beide Dateien mit Zeile', ort('tsconfig') === 'extension/tsconfig.json:4 extension/tsconfig.test.json:3', ort('tsconfig'))
  pruefe('eslint: Eintrag und Kommentar über dem Eintrag', ort('eslint') === 'extension/eslint.config.mjs:3 extension/eslint.config.mjs:6', ort('eslint'))
  pruefe('Ladeliste: nur-Liste und Dateiliste im Test', ort('Ladeliste') === 'extension/lade-a.test.cjs:1 extension/lade-b.test.cjs:1 extension/lade-c.test.cjs:1', ort('Ladeliste'))
  pruefe('Quelltext gelesen: readFileSync und kopiere', ort('Quelltext gelesen') === 'extension/lies-a.test.cjs:1 tools/lies-b.test.mjs:1', ort('Quelltext gelesen'))
  pruefe('Mutationsliste: beide Listen, jede Zeile mit der Ankerzeile',
    ort('Mutationsliste') === 'tools/mutationen/liste-a.json:2 tools/mutationen/liste-a.json:3 tools/mutationen/liste-b.json:2 tools/mutationen/liste-c.json:6 tools/mutationen/liste-c.json:11' &&
    funde.filter((f) => f.art === 'Mutationsliste').map((f) => f.anker.join()).join('|') === '12|40|7|5|9',
    ort('Mutationsliste'))
  pruefe('Workflow: beide Dateien', ort('Workflow') === '.github/workflows/eins.yml:4 .github/workflows/zwei.yml:3', ort('Workflow'))
  pruefe('Verweis: Werkzeug, Prüfskript und Regex-Schreibweise', ort('Verweis') === 'pipeline/verweis-b.ts:1 tools/regex-a.mjs:1 tools/verweis-a.mjs:1', ort('Verweis'))
  pruefe('Stamm: Name ohne Endung in zwei Listen', ort('Stamm') === 'tools/stamm-a.test.mjs:1 tools/stamm-b.mjs:1', ort('Stamm'))
  pruefe('Gegenproben: Kommentar, ähnlicher Name, Endung dahinter, einzelnes Wort, fremde Datei und die Datei selbst zählen nicht',
    !funde.some((f) => ['tools/gegenprobe.mjs', 'tools/mutationen/fremd.json', 'extension/modul.js'].includes(f.datei)),
    funde.map((f) => `${f.datei}:${f.zeile}`).join(' '))
  pruefe('Art-Reihenfolge: Manifest vor tsconfig vor eslint vor Ladeliste', funde[0].art === 'Manifest' && funde.findIndex((f) => f.art === 'eslint') < funde.findIndex((f) => f.art === 'Ladeliste'))

  const gruppen = jeDatei(funde)
  const ma = gruppen.find((g) => g.datei === 'tools/mutationen/liste-a.json')
  pruefe('jeDatei: eine Zeile je Art und Datei mit allen Zeilen und Ankern', ma.zeilen.join() === '2,3' && ma.anker.join() === '12,40', JSON.stringify(ma))
  const text = ausgabe('extension/modul.js', funde)
  pruefe('Ausgabe: Kopf mit Zahlen, Block je Art, Datei:Zeile', text.startsWith(`Leser von extension/modul.js: ${funde.length} Stellen in ${new Set(funde.map((f) => f.datei)).size} Dateien`) && text.includes('[Ladeliste]') && text.includes('extension/lade-a.test.cjs:1  ') && text.includes('(Anker 12, 40)'))

  // tsconfig ohne die Datei: Hinweis auf die include-Liste
  schreibe('extension/tsconfig.json', '{\n  "include": [\n    "kontext.js"\n  ]\n}\n')
  const ohne = findeLeser(wurzel, 'extension/modul.js').filter((f) => f.art === 'tsconfig' && f.datei === 'extension/tsconfig.json')
  pruefe('tsconfig ohne die Datei: ein Hinweis auf die include-Liste (Zeile 2)', ohne.length === 1 && ohne[0].zeile === 2 && ohne[0].hinweis === true, JSON.stringify(ohne))

  // Prozess
  const lauf = (args) => spawnSync(process.execPath, [WERKZEUG, ...args], { encoding: 'utf8', timeout: 20000 })
  const gut = lauf(['extension/modul.js', '--wurzel', wurzel])
  pruefe('Prozess: Exit 0 und Ausgabe mit Manifest-Zeile', gut.status === 0 && gut.stdout.includes('extension/manifest.json:5,8'), gut.stderr)
  const js = lauf(['extension/modul.js', '--wurzel', wurzel, '--json'])
  let j = null
  try { j = JSON.parse(js.stdout) } catch { /* unten gemeldet */ }
  pruefe('Prozess --json: gültiges JSON mit Datei und Funden', j?.datei === 'extension/modul.js' && Array.isArray(j.funde) && j.funde.length === findeLeser(wurzel, 'extension/modul.js').length, js.stdout.slice(0, 200))
  const ohneArg = lauf([])
  pruefe('Prozess ohne Datei: Exit 2 und Aufruf-Hinweis', ohneArg.status === 2 && ohneArg.stderr.includes('Aufruf:'))
  const fremdOrt = lauf(['tools/erweiterung-leser.mjs', '--wurzel', wurzel])
  pruefe('Prozess mit Datei außerhalb extension/: Exit 2', fremdOrt.status === 2)
  const fehlt = lauf(['extension/gibt-es-nicht.js', '--wurzel', wurzel])
  pruefe('Prozess mit fehlender Datei: Exit 2', fehlt.status === 2 && fehlt.stderr.includes('Datei fehlt'))

  // echtes Repo: melder.js steht im Manifest, die Zeile stimmt
  const manifest = readFileSync(join(REPO, 'extension/manifest.json'), 'utf8').split('\n')
  const echt = findeLeser(REPO, 'extension/melder.js').filter((f) => f.art === 'Manifest')
  pruefe('echtes Repo: melder.js im Manifest, Zeile trägt den Namen', echt.length === 1 && manifest[echt[0].zeile - 1].includes('"melder.js"'), JSON.stringify(echt))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`\n${fehler.length} Fall/Fälle rot.`)
  process.exit(1)
}
console.log('\nerweiterung-leser: alle Fälle grün.')
