/**
 * Tests für tools/modul-umzug-anker.mjs und den Aufruf in tools/modul-umzug.mjs `namen` (N-195, 12.12.2026): Macht der Umzug Mutationsanker tot oder lässt er sie
 * eine andere Stelle treffen (Importeure bekommen eine Zeile mehr, die Quelle verliert Zeilen), meldet er sie mit Liste, Mutant und Nachzieh-Befehl und endet mit
 * Exit 1, ohne eine Liste umzuschreiben. Nur verschobene Zeilen und schon vorher tote Anker bleiben Exit 0. Die Prozessfälle fahren das echte Werkzeug in einem
 * Wegwerf-Ordner.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ankerMeldung, ankerStand, mitAnkerPruefung, neueBefunde } from './modul-umzug-anker.mjs'

const WERKZEUG = fileURLToPath(new URL('./modul-umzug.mjs', import.meta.url))
const fehler = []
const pruefe = (name, ok, zusatz = '') => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${zusatz ? `\n${zusatz}` : ''}`)
}

// ---- reine Funktion ----
pruefe('ankerMeldung: ohne Befund leer', ankerMeldung({ tot: [], stellen: [], dateien: [] }).length === 0)
const meldung = ankerMeldung({ tot: ['l.json: „neu1“: nicht gefunden (b.ts: …)'], stellen: [{ liste: 'm.json', name: 'neu2', datei: 'c.ts', soll: 7, ist: 8 }], dateien: ['b.ts', 'c.ts'] }).join('\n')
pruefe('ankerMeldung: Zahl, beide Arten, je Datei ein Befehl und „nichts umgeschrieben“', meldung.includes('2 Mutationsanker') && meldung.includes('„neu1“: nicht gefunden') && meldung.includes('m.json: „neu2“: c.ts: gemeint ist Zeile 7, getroffen wird Zeile 8') && meldung.includes('--ankern b.ts\n') && meldung.endsWith('--ankern c.ts') && meldung.includes('nichts umgeschrieben'), meldung)

// ---- mitAnkerPruefung mit Wegwerf-Ordner ----
function ordner(dateien) {
  const w = mkdtempSync(join(tmpdir(), 'modul-umzug-anker-'))
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(w, pfad)), { recursive: true })
    writeFileSync(join(w, pfad), inhalt)
  }
  return w
}
const liste = (...anker) => JSON.stringify(anker.map(([name, datei, suche, zeile]) => ({ name, datei, suche, ersetze: 'X', zeile })))
const gesammelt = () => {
  const z = []
  const f = (t) => z.push(t)
  f.z = z
  return f
}
{
  // „drei“ steht auf 2 und 4, „eins“ einmal; `t` ist schon vorher tot
  const w = ordner({ 'q.ts': 'eins\ndrei\nx\ndrei\n', 'tools/mutationen/l.json': liste(['a', 'q.ts', 'eins', 1], ['b', 'q.ts', 'drei', 4], ['t', 'q.ts', 'drei', 9]) })
  try {
    let lief = false
    const aus = gesammelt()
    const exit = mitAnkerPruefung(w, () => { lief = true }, aus)
    pruefe('mitAnkerPruefung: Aufgabe ändert nichts, ein Anker war schon tot = Exit 0, keine Ausgabe', exit === 0 && lief && aus.z.length === 0, aus.z.join('\n'))
    const nur = gesammelt()
    pruefe('mitAnkerPruefung: nur der eindeutige Anker verschoben = Exit 0, keine Ausgabe', mitAnkerPruefung(w, () => writeFileSync(join(w, 'q.ts'), 'eins\ndrei\nx\ndrei\nunten\n'), nur) === 0 && nur.z.length === 0, nur.z.join('\n'))
    const aus2 = gesammelt()
    const exit2 = mitAnkerPruefung(w, () => writeFileSync(join(w, 'q.ts'), 'neu\neins\ndrei\nx\ndrei\n'), aus2)
    pruefe('mitAnkerPruefung: mehrdeutiger Anker danach ohne Treffer auf seiner Nummer = Exit 1, Meldung mit Befehl, nur dieser', exit2 === 1 && aus2.z.join('\n').includes('1 Mutationsanker') && aus2.z.join('\n').includes('„b“: nicht gefunden') && aus2.z.join('\n').includes('--ankern q.ts') && !aus2.z.join('\n').includes('„t“'), aus2.z.join('\n'))
    writeFileSync(join(w, 'q.ts'), 'eins\ndrei\nx\ndrei\n')
    const aus3 = gesammelt()
    const exit3 = mitAnkerPruefung(w, () => writeFileSync(join(w, 'q.ts'), 'neu\nneu\neins\ndrei\nx\ndrei\n'), aus3)
    pruefe('mitAnkerPruefung: die alte Nummer trifft danach den Nachbarn = Exit 1 mit gemeinter und getroffener Zeile', exit3 === 1 && aus3.z.join('\n').includes('„b“: q.ts: gemeint ist Zeile 6, getroffen wird Zeile 4') && aus3.z.join('\n').includes('--ankern q.ts'), aus3.z.join('\n'))
    const eigene = ankerStand(w)
    writeFileSync(join(w, 'tools/mutationen/neu.json'), liste(['n', 'q.ts', 'drei', 7]))
    pruefe('neueBefunde: toter Anker in einer Liste, die es vorher nicht gab', neueBefunde(eigene, ankerStand(w)).tot.length === 1 && neueBefunde(eigene, ankerStand(w)).dateien.join() === 'q.ts')
    rmSync(join(w, 'tools/mutationen/neu.json'))
    let geworfen = false
    try {
      mitAnkerPruefung(w, () => { throw new Error('Umzug kaputt') }, gesammelt())
    } catch {
      geworfen = true
    }
    pruefe('mitAnkerPruefung: wirft die Aufgabe, wirft der Aufruf weiter (kein Exit 0 vortäuschen)', geworfen)
    const aus4 = gesammelt()
    const exit4 = mitAnkerPruefung(w, () => writeFileSync(join(w, 'tools/mutationen/l.json'), '{ kaputt'), aus4)
    pruefe('mitAnkerPruefung: Liste erst nach dem Umzug unlesbar = Warnung, Exit 0', exit4 === 0 && aus4.z.length === 1 && aus4.z[0].startsWith('⚠') && aus4.z[0].includes('l.json'), aus4.z.join('\n'))
    const aus5 = gesammelt()
    pruefe('mitAnkerPruefung: Liste schon vorher unlesbar = keine Warnung, Exit 0', mitAnkerPruefung(w, () => {}, aus5) === 0 && aus5.z.length === 0, aus5.z.join('\n'))
    pruefe('ankerStand: unlesbare Liste landet in `unlesbar`, nicht in `listen`', ankerStand(w).unlesbar.length === 1 && ankerStand(w).listen.length === 0)
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}
{
  const w = ordner({ 'tools/mutationen/l.json': liste(['weg', 'fehlt.ts', 'eins', 3]) })
  try {
    const stand = ankerStand(w)
    pruefe('ankerStand: Quelldatei eines Ankers fehlt = kein Wurf, Liste lesbar, kein neuer Befund', stand.listen.length === 1 && stand.unlesbar.length === 0 && neueBefunde(stand, stand).tot.length === 0)
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}
{
  const w = ordner({ 'q.ts': 'x\n' })
  try {
    const stand = ankerStand(w)
    pruefe('ankerStand: ohne tools/mutationen nichts zu prüfen', stand.listen.length === 0 && stand.unlesbar.length === 0 && mitAnkerPruefung(w, () => {}, gesammelt()) === 0)
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}

// ---- Prozess: das echte Werkzeug ----
const BASIS = { module: 'esnext', moduleResolution: 'bundler', allowImportingTsExtensions: true, jsx: 'react-jsx', strict: true, noEmit: true }
const QUELLE = 'export function e1() {\n  return 1\n}\nexport const bleibt = 2\n'
// Importeur A: der Import zerfällt in zwei Zeilen (+1), die Anker darunter rutschen. B: gleiche Folge. C: importiert nur, was bleibt (unberührt).
const IMP_A = "import { e1, bleibt } from './q.ts'\nconst a = e1()\nconst b = bleibt\nexport const ra = a + b\n"
const IMP_B = "import { e1, bleibt } from './q.ts'\nexport const rb = e1() + bleibt\n"
const IMP_C = "import { bleibt } from './q.ts'\nconst c = bleibt\nexport const rc = c\n"
// D: der ganze Importsatz wandert in eine Zeile (Zeilenzahl gleich): keine Folge.
const IMP_D = "import { e1 } from './q.ts'\nconst d = e1()\nexport const rd = d\n"

function prozess(dateien, namenListe = 'e1') {
  const w = ordner({ 'tsconfig.json': JSON.stringify({ compilerOptions: BASIS }), 'worker/tsconfig.json': JSON.stringify({ compilerOptions: BASIS }), ...dateien })
  try {
    const lauf = spawnSync(process.execPath, [WERKZEUG, 'namen', join(w, 'web/src/q.ts'), join(w, 'web/src/q2.ts'), namenListe], { encoding: 'utf8', timeout: 60000, cwd: w })
    return { lauf, listeNachher: readFileSync(join(w, 'tools/mutationen/l.json'), 'utf8') }
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}

{
  // „bleibt“ steht in ia.ts auf 1 und 3, danach auf 1 und 4: a2 ist tot, b1 („e1“ auf 2) trifft in ib.ts danach den Import. a1 und c1 sind eindeutig.
  const l = liste(['a1', 'web/src/ia.ts', 'const a = e1()', 2], ['a2', 'web/src/ia.ts', 'bleibt', 3], ['b1', 'web/src/ib.ts', 'e1', 2], ['c1', 'web/src/ic.ts', 'const c = bleibt', 2])
  const r = prozess({ 'web/src/q.ts': QUELLE, 'web/src/ia.ts': IMP_A, 'web/src/ib.ts': IMP_B, 'web/src/ic.ts': IMP_C, 'tools/mutationen/l.json': l })
  const err = r.lauf.stderr
  pruefe('Prozess: Importeure bekommen eine Zeile mehr, zwei Anker treffen nicht mehr = Exit 1', r.lauf.status === 1 && err.includes('2 Mutationsanker'), `Exit ${r.lauf.status}\n${err}`)
  pruefe('Prozess: toter Anker und Nachbartreffer mit Datei und Befehl', err.includes('„a2“') && err.includes('„b1“') && err.includes('--ankern web/src/ia.ts') && err.includes('--ankern web/src/ib.ts'), err)
  pruefe('Prozess: nur verschobener Anker (a1) und unberührter Importeur (c1) bleiben unerwähnt', !err.includes('„a1“') && !err.includes('ic.ts'), err)
  pruefe('Prozess: nichts automatisch umgeschrieben (Liste byte-gleich)', r.listeNachher === l)
  pruefe('Prozess: der Umzug selbst lief durch (Zählung steht auf stdout)', r.lauf.stdout.includes('Importeur(e) umgeschrieben'), r.lauf.stdout)
}
{
  const l = liste(['d1', 'web/src/id.ts', 'const d = e1()', 2], ['d2', 'web/src/id.ts', 'export const rd', 3], ['c1', 'web/src/ic.ts', 'const c = bleibt', 2], ['c2', 'web/src/ic.ts', 'export const rc', 3])
  const r = prozess({ 'web/src/q.ts': QUELLE, 'web/src/id.ts': IMP_D, 'web/src/ic.ts': IMP_C, 'tools/mutationen/l.json': l })
  pruefe('Prozess: Umzug ohne Zeilenverschiebung in den Importeuren = Exit 0, keine Meldung', r.lauf.status === 0 && r.lauf.stderr === '', `Exit ${r.lauf.status}\n${r.lauf.stderr}`)
}
{
  const l = liste(['v1', 'web/src/ic.ts', 'const c = bleibt', 5], ['v2', 'web/src/ic.ts', 'export const rc', 9], ['d1', 'web/src/id.ts', 'const d = e1()', 2], ['d2', 'web/src/id.ts', 'export const rd', 3])
  const r = prozess({ 'web/src/q.ts': QUELLE, 'web/src/id.ts': IMP_D, 'web/src/ic.ts': IMP_C, 'tools/mutationen/l.json': l })
  pruefe('Prozess: überholte Nummern (v1, v2) und ein Umzug ohne Folgen = Exit 0', r.lauf.status === 0 && r.lauf.stderr === '', `Exit ${r.lauf.status}\n${r.lauf.stderr}`)
}

{
  // Drei Argumente, aber nicht `namen`: der Zweig `aufraeumen` muss laufen (Mutant „&& → ||“ schickte es in `namen`).
  const w = ordner({ 'tsconfig.json': JSON.stringify({ compilerOptions: BASIS }), 'a.ts': 'export const a = 1\n', 'b.ts': 'export const b = 2\n', 'c.ts': 'export const c = 3\n' })
  try {
    const lauf = spawnSync(process.execPath, [WERKZEUG, 'aufraeumen', join(w, 'a.ts'), join(w, 'b.ts'), join(w, 'c.ts')], { encoding: 'utf8', timeout: 60000, cwd: w })
    pruefe('Prozess: aufraeumen mit drei Dateien läuft (nicht als namen gelesen) = Exit 0', lauf.status === 0, `Exit ${lauf.status}\n${lauf.stderr}`)
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}

if (fehler.length) {
  console.error(`✗ modul-umzug-anker: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ modul-umzug-anker: alle Fälle grün')
