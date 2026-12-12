/**
 * Tests für tools/modul-umzug-anker.mjs und den Aufruf in tools/modul-umzug.mjs `namen` (N-195, 12.12.2026): Verrutschen durch den Umzug Mutationsanker
 * (Importeure bekommen eine Zeile mehr, die Quelle verliert Zeilen), meldet der Umzug sie mit Liste, Mutant und Nachzieh-Befehl und endet mit Exit 1,
 * ohne eine Liste umzuschreiben. Ein Umzug ohne Folgen und schon vorher verrutschte Anker bleiben Exit 0. Die Prozessfälle fahren das echte Werkzeug
 * in einem Wegwerf-Ordner.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ankerMeldung, ankerStand, mitAnkerPruefung, neueStellen, nachziehBefehle } from './modul-umzug-anker.mjs'

const WERKZEUG = fileURLToPath(new URL('./modul-umzug.mjs', import.meta.url))
const fehler = []
const pruefe = (name, ok, zusatz = '') => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${zusatz ? `\n${zusatz}` : ''}`)
}
const st = (liste, name, datei, soll, ist) => ({ liste, name, datei, soll, ist })

// ---- reine Funktionen ----
const vor = { stellen: [st('l.json', 'alt', 'a.ts', 4, 5)], unlesbar: [] }
const nach = { stellen: [st('l.json', 'alt', 'a.ts', 4, 5), st('l.json', 'neu1', 'b.ts', 2, 3), st('m.json', 'neu2', 'b.ts', 7, 8)], unlesbar: [] }
const neu = neueStellen(vor, nach)
pruefe('neueStellen: nur die Anker, die vorher nicht verrutscht waren (zwei neue, einer alt)', neu.length === 2 && neu.every((v) => v.datei === 'b.ts'))
pruefe('neueStellen: gleicher Anker mit anderem Ist zählt als neu', neueStellen(vor, { stellen: [st('l.json', 'alt', 'a.ts', 4, 6)], unlesbar: [] }).length === 1)
pruefe('neueStellen: nichts Neues = leer', neueStellen(nach, nach).length === 0)
pruefe('nachziehBefehle: gleicher Abstand → --schieben mit kleinster Soll-Zeile und Abstand', nachziehBefehle(neu).join('|') === 'node tools/mutationsanker.mjs --schieben b.ts 2 1')
pruefe('nachziehBefehle: Abstand negativ bleibt negativ', nachziehBefehle([st('l.json', 'x', 'c.ts', 9, 7), st('l.json', 'y', 'c.ts', 12, 10)]).join('|') === 'node tools/mutationsanker.mjs --schieben c.ts 9 -2')
pruefe('nachziehBefehle: verschiedene Abstände → --ankern; zwei Dateien = zwei Befehle, sortiert', nachziehBefehle([st('l.json', 'x', 'z.ts', 1, 2), st('l.json', 'y', 'z.ts', 5, 7), st('l.json', 'w', 'a.ts', 3, 4)]).join('|') === 'node tools/mutationsanker.mjs --schieben a.ts 3 1|node tools/mutationsanker.mjs --ankern z.ts')
pruefe('nachziehBefehle: drei Dateien in umgekehrter Eingabe-Reihenfolge kommen sortiert', nachziehBefehle([st('l.json', 'x', 'c.ts', 1, 2), st('l.json', 'y', 'b.ts', 1, 2), st('l.json', 'w', 'a.ts', 1, 2)]).map((b) => b.split(' ')[3]).join('|') === 'a.ts|b.ts|c.ts')
pruefe('ankerMeldung: ohne neue Anker leer', ankerMeldung([]).length === 0)
const meldung = ankerMeldung(neu).join('\n')
pruefe('ankerMeldung: Zahl, beide Listen, Mutanten, Befehl und „nichts umgeschrieben“', meldung.includes('2 Mutationsanker') && meldung.includes('l.json: „neu1“: b.ts: zeile 2, Anker steht auf 3') && meldung.includes('m.json: „neu2“: b.ts: zeile 7, Anker steht auf 8') && meldung.includes('--schieben b.ts 2 1') && meldung.includes('nichts umgeschrieben') && meldung.indexOf('Nachziehen mit:') > meldung.indexOf('m.json') && meldung.indexOf('Nachziehen mit:') < meldung.indexOf('node tools/mutationsanker.mjs'), meldung)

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
  const w = ordner({ 'q.ts': 'eins\nzwei\ndrei\n', 'tools/mutationen/l.json': liste(['a', 'q.ts', 'zwei', 2], ['b', 'q.ts', 'drei', 3]) })
  try {
    let lief = false
    const aus = gesammelt()
    const exit = mitAnkerPruefung(w, () => { lief = true }, aus)
    pruefe('mitAnkerPruefung: Aufgabe unverändert, Anker passen = Exit 0, keine Ausgabe', exit === 0 && lief && aus.z.length === 0)
    const aus2 = gesammelt()
    const exit2 = mitAnkerPruefung(w, () => writeFileSync(join(w, 'q.ts'), 'neu\neins\nzwei\ndrei\n'), aus2)
    pruefe('mitAnkerPruefung: Aufgabe schiebt die Quelle (zwei Anker) = Exit 1 und Meldung', exit2 === 1 && aus2.z.join('\n').includes('2 Mutationsanker') && aus2.z.join('\n').includes('--schieben q.ts 2 1'), aus2.z.join('\n'))
    const aus3 = gesammelt()
    const exit3 = mitAnkerPruefung(w, () => writeFileSync(join(w, 'q.ts'), 'neu\nnoch\neins\nzwei\ndrei\n'), aus3)
    pruefe('mitAnkerPruefung: schon vorher verrutschte Anker (Ist 3/4, Soll 2/3) sind nicht neu, der geänderte Abstand schon', exit3 === 1 && aus3.z.join('\n').includes('„a“: q.ts: zeile 2, Anker steht auf 4'))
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
    pruefe('ankerStand: unlesbare Liste landet in `unlesbar`, nicht in `stellen`', ankerStand(w).unlesbar.length === 1 && ankerStand(w).stellen.length === 0)
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}
{
  const w = ordner({ 'tools/mutationen/l.json': liste(['weg', 'fehlt.ts', 'eins', 3]) })
  try {
    const stand = ankerStand(w)
    pruefe('ankerStand: Quelldatei eines Ankers fehlt = kein Wurf, kein Treffer, Liste lesbar', stand.stellen.length === 0 && stand.unlesbar.length === 0, JSON.stringify(stand))
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}
{
  const w = ordner({ 'q.ts': 'x\n' })
  try {
    const stand = ankerStand(w)
    pruefe('ankerStand: ohne tools/mutationen nichts zu prüfen', stand.stellen.length === 0 && stand.unlesbar.length === 0 && mitAnkerPruefung(w, () => {}, gesammelt()) === 0)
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
  const l = liste(['a1', 'web/src/ia.ts', 'const a = e1()', 2], ['a2', 'web/src/ia.ts', 'const b = bleibt', 3], ['b1', 'web/src/ib.ts', 'export const rb', 2], ['c1', 'web/src/ic.ts', 'const c = bleibt', 2], ['c2', 'web/src/ic.ts', 'export const rc', 3])
  const r = prozess({ 'web/src/q.ts': QUELLE, 'web/src/ia.ts': IMP_A, 'web/src/ib.ts': IMP_B, 'web/src/ic.ts': IMP_C, 'tools/mutationen/l.json': l })
  const err = r.lauf.stderr
  pruefe('Prozess: Importeure bekommen eine Zeile mehr = Exit 1', r.lauf.status === 1, `Exit ${r.lauf.status}\n${err}`)
  pruefe('Prozess: Meldung nennt beide verrutschten Importeur-Anker (a1, a2) mit Soll und Ist', err.includes('l.json: „a1“: web/src/ia.ts: zeile 2, Anker steht auf 3') && err.includes('l.json: „a2“: web/src/ia.ts: zeile 3, Anker steht auf 4'), err)
  pruefe('Prozess: Meldung nennt den Anker im zweiten Importeur (b1)', err.includes('„b1“: web/src/ib.ts: zeile 2, Anker steht auf 3'), err)
  pruefe('Prozess: Befehle je Datei mit kleinster Soll-Zeile und Abstand', err.includes('node tools/mutationsanker.mjs --schieben web/src/ia.ts 2 1') && err.includes('node tools/mutationsanker.mjs --schieben web/src/ib.ts 2 1'), err)
  pruefe('Prozess: unberührter Importeur (c1, c2) bleibt unerwähnt', !err.includes('ic.ts'), err)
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
  pruefe('Prozess: schon vorher verrutschte Anker (v1, v2) und ein Umzug ohne Folgen = Exit 0', r.lauf.status === 0 && r.lauf.stderr === '', `Exit ${r.lauf.status}\n${r.lauf.stderr}`)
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
