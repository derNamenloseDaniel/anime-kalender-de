/**
 * Tests für tools/modul-umzug.mjs `namen` (02.12.2026): Importeure der Quelle werden aufs Ziel umgeschrieben, was das Ziel aus der
 * Quelle braucht wird importiert (und dort exportiert), die Zählung nennt alle verschobenen Deklarationen. Eigene Datei, damit die
 * Fälle in der PR-Kette laufen (`modul-umzug.test.mjs` läuft nachts, `tools/pruefung-ort.json`).
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const WERKZEUG = fileURLToPath(new URL('./modul-umzug.mjs', import.meta.url))
const fehler = []
let bestanden = 0

function baum(dateien) {
  const wurzel = mkdtempSync(join(tmpdir(), 'modul-umzug-imp-'))
  const schreibe = (pfad, inhalt) => {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), inhalt)
  }
  const basis = { module: 'esnext', moduleResolution: 'bundler', allowImportingTsExtensions: true, jsx: 'react-jsx', strict: true, noEmit: true }
  schreibe('tsconfig.json', JSON.stringify({ compilerOptions: { ...basis, paths: { '@shared/*': ['shared/*'] } } }))
  schreibe('worker/tsconfig.json', JSON.stringify({ compilerOptions: basis }))
  for (const [pfad, inhalt] of Object.entries(dateien)) schreibe(pfad, inhalt)
  return wurzel
}

const lies = (wurzel, pfad) => readFileSync(join(wurzel, pfad), 'utf8')
const gleich = (ist, soll) => (ist === soll ? '' : `erwartet:\n${soll}\n--- erhalten:\n${ist}`)

function namen(wurzel, quelle, ziel, liste) {
  const lauf = spawnSync(process.execPath, [WERKZEUG, 'namen', join(wurzel, quelle), join(wurzel, ziel), liste], { encoding: 'utf8', timeout: 60000, cwd: wurzel })
  if (lauf.status !== 0) throw new Error(`Exit ${lauf.status}\n${lauf.stderr}`)
  return lauf
}

/** Ein Rückgabetext der Aufgabe ist der Fehler. */
function pruefe(name, dateien, aufgabe) {
  const wurzel = baum(dateien)
  try {
    const meldung = aufgabe(wurzel)
    if (meldung) throw new Error(meldung)
    bestanden++
    console.log(`  ✓ ${name}`)
  } catch (e) {
    fehler.push(name)
    console.error(`  ✗ ${name} — ${e.message}`)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

/** Typfehler des echten Typprüfers in den genannten Dateien. */
function typfehler(w, dateien) {
  const konfig = ts.readConfigFile(join(w, 'tsconfig.json'), ts.sys.readFile)
  const geparst = ts.parseJsonConfigFileContent(konfig.config, ts.sys, w)
  const p = ts.createProgram(geparst.fileNames, { ...geparst.options, skipLibCheck: true })
  const gesucht = dateien.map((d) => join(w, d).replaceAll('\\', '/'))
  return p
    .getSemanticDiagnostics()
    .filter((d) => d.file && gesucht.includes(d.file.fileName))
    .map((d) => `${d.file.fileName}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`)
}

const GEMEINSAM = [
  'export function e1() { return 1 }',
  'export function e2() { return 2 }',
  'export const e3 = 3',
  'export function bleibt() { return e1() }',
  'export default function standardQ() { return 0 }',
  '',
].join('\n')
const IMPORTEURE = {
  'shared/sub/q.ts': GEMEINSAM,
  'web/src/benannt.ts': "import { e1, bleibt } from '@shared/sub/q.ts'\nexport const wb = e1() + bleibt()\n",
  'web/src/benannt2.ts': "import { e2, e3 } from '@shared/sub/q.ts'\nexport const wb2 = e2() + e3\n",
  'web/src/typ.ts': "import type { e1 } from '@shared/sub/q.ts'\nexport type T1 = typeof e1\n",
  'worker/src/rel.ts': "import { e1 } from '../../shared/sub/q.ts'\nexport const wr = e1()\n",
  'pipeline/p1.ts': "import { e2 } from '../shared/sub/q.ts'\nexport const pp = e2()\n",
  'tools/m1.mjs': "import { e3 } from '../shared/sub/q.ts'\nexport const mm = e3\n",
  'web/src/ohne.ts': "import { bleibt } from '@shared/sub/q.ts'\nexport const wo = bleibt()\n",
  'web/src/std.ts': "import Std, { e2 } from '@shared/sub/q.ts'\nexport const ws = Std() + e2()\n",
  'web/src/zwei.ts': "import { e1 } from '@shared/sub/q.ts'\nimport { e2 } from '@shared/sub/q.ts'\nexport const wz = e1() + e2()\n",
  'web/src/fremd.ts': "import { e1 } from './q.ts'\nexport const wf = e1() // gleicher Name, andere Datei\n",
  'web/src/q.ts': 'export const e1 = () => 9\n',
}

pruefe('Importeure: benannte Importe wandern aufs Ziel (Alias bleibt Alias, relativ bleibt relativ), Rest und Unbeteiligte bleiben', IMPORTEURE, (w) => {
  const lauf = namen(w, 'shared/sub/q.ts', 'shared/sub/q2.ts', 'e1,e2,e3')
  const erwartet = {
    'web/src/benannt.ts': "import { bleibt } from '@shared/sub/q.ts'\nimport { e1 } from '@shared/sub/q2.ts'\nexport const wb = e1() + bleibt()\n",
    'web/src/benannt2.ts': "import { e2, e3 } from '@shared/sub/q2.ts'\nexport const wb2 = e2() + e3\n",
    'web/src/typ.ts': "import type { e1 } from '@shared/sub/q2.ts'\nexport type T1 = typeof e1\n",
    'worker/src/rel.ts': "import { e1 } from '../../shared/sub/q2.ts'\nexport const wr = e1()\n",
    'pipeline/p1.ts': "import { e2 } from '../shared/sub/q2.ts'\nexport const pp = e2()\n",
    'tools/m1.mjs': "import { e3 } from '../shared/sub/q2.ts'\nexport const mm = e3\n",
    'web/src/std.ts': "import Std from '@shared/sub/q.ts'\nimport { e2 } from '@shared/sub/q2.ts'\nexport const ws = Std() + e2()\n",
    'web/src/zwei.ts': "import { e1, e2 } from '@shared/sub/q2.ts'\nexport const wz = e1() + e2()\n",
    'web/src/ohne.ts': IMPORTEURE['web/src/ohne.ts'],
    'web/src/fremd.ts': IMPORTEURE['web/src/fremd.ts'],
  }
  for (const [pfad, soll] of Object.entries(erwartet)) {
    const m = gleich(lies(w, pfad), soll)
    if (m) return `${pfad}:\n${m}`
  }
  if (!lauf.stdout.includes('8 Importeur(e) umgeschrieben')) return `Zählung der Importeure:\n${lauf.stdout}`
  const f = typfehler(w, ['web/src/benannt.ts', 'web/src/benannt2.ts', 'web/src/typ.ts', 'shared/sub/q.ts', 'shared/sub/q2.ts'])
  if (f.length) return `Typfehler:\n${f.join('\n')}`
})

pruefe('Importeure: Standardimport wandert allein, ein benannter Import derselben Zeile bleibt; zwei Importeure', {
  'web/src/dq.ts': 'export default function dflt() { return 1 }\nexport function dx() { return 2 }\nexport const bleibt = 1\n',
  'web/src/di.ts': "import Dflt, { dx } from './dq.ts'\nexport const r = Dflt() + dx()\n",
  'web/src/di2.ts': "import Anders from './dq.ts'\nexport const r2 = Anders()\n",
}, (w) => {
  const lauf = namen(w, 'web/src/dq.ts', 'web/src/dq2.ts', 'dflt')
  const d1 = gleich(lies(w, 'web/src/di.ts'), "import { dx } from './dq.ts'\nimport Dflt from './dq2.ts'\nexport const r = Dflt() + dx()\n")
  const d2 = gleich(lies(w, 'web/src/di2.ts'), "import Anders from './dq2.ts'\nexport const r2 = Anders()\n")
  if (d1 || d2) return `${d1}\n${d2}`
  if (!lauf.stdout.includes('2 Importeur(e) umgeschrieben')) return `Zählung:\n${lauf.stdout}`
})

pruefe('Namensraum-Import der Quelle wird gewarnt, nicht umgeschrieben', {
  'web/src/nq.ts': 'export const n1 = () => 1\nexport const n2 = 2\n',
  'web/src/ni.ts': "import * as Q from './nq.ts'\nexport const k = Q.n1()\n",
  'web/src/ni2.ts': "import * as Q from './nq.ts'\nexport const k2 = Q.n2\n",
}, (w) => {
  const lauf = namen(w, 'web/src/nq.ts', 'web/src/nq2.ts', 'n1')
  if (lies(w, 'web/src/ni.ts') !== "import * as Q from './nq.ts'\nexport const k = Q.n1()\n") return `Namensraum verändert:\n${lies(w, 'web/src/ni.ts')}`
  if (!lauf.stderr.includes('Namensraum-Import') || !lauf.stderr.includes('ni.ts')) return `Warnung fehlt:\n${lauf.stderr}`
})

const RUECK = [
  'interface Cfg { n: number }',
  'const basis = 3',
  'function intern() { return basis }',
  'export function m1(c: Cfg) { return intern() + basis + c.n }',
  'export function m2() { return intern() }',
  'export function bleibt(c: Cfg) { return basis + intern() + c.n }',
  '',
].join('\n')

pruefe('Rückbezug: das Ziel importiert, was in der Quelle bleibt; die Quelle exportiert es; der Typprüfer ist zufrieden', { 'web/src/r.ts': RUECK }, (w) => {
  namen(w, 'web/src/r.ts', 'web/src/r2.ts', 'm1,m2')
  const ziel = lies(w, 'web/src/r2.ts')
  const importZeile = ziel.split('\n').find((z) => z.endsWith("from './r.ts'")) ?? ''
  for (const n of ['intern', 'basis', 'type Cfg']) if (!importZeile.includes(n)) return `Import ${n} fehlt im Ziel:\n${ziel}`
  const quelle = lies(w, 'web/src/r.ts')
  for (const k of ['export interface Cfg', 'export const basis', 'export function intern']) if (!quelle.includes(k)) return `${k} fehlt in der Quelle:\n${quelle}`
  const f = typfehler(w, ['web/src/r.ts', 'web/src/r2.ts'])
  if (f.length) return `Typfehler:\n${f.join('\n')}`
})

pruefe('Zählung: verschobene und mitgenommene Deklarationen zählen, auch wenn die Quelle sie nicht mehr braucht', {
  'web/src/z.ts': 'const nurV = () => 1\nexport const v1 = nurV()\nexport const v2 = 2\nexport const v3 = 3\nexport const anderes = 4\n',
}, (w) => {
  const lauf = namen(w, 'web/src/z.ts', 'web/src/z2.ts', 'v1,v2,v3')
  if (!lauf.stdout.includes('4 Deklaration(en) nach')) return `Zählung falsch:\n${lauf.stdout}`
  if (!lauf.stdout.includes('mitgenommen (nur von den verschobenen Teilen benutzt): nurV')) return `Meldung zum Mitgenommenen fehlt:\n${lauf.stdout}`
  if (!lauf.stdout.includes('v1, v2, v3, nurV')) return `Namensliste unvollständig:\n${lauf.stdout}`
  const quelle = lies(w, 'web/src/z.ts')
  if (quelle.includes('nurV') || !quelle.includes('export const anderes')) return `Quelle:\n${quelle}`
})

if (fehler.length) {
  console.error(`modul-umzug-importeure.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log(`modul-umzug-importeure.test: ${bestanden} Fälle (Importeure, Rückbezug, Zählung) ok.`)
