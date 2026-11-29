/** Tests für tools/diff-mutanten-coverage.mjs: V8-Bereiche, Source-Map-Punkte, Kopien, Vorfilter und echte Coverage-Läufe (.mjs, .ts über tsx). */
import { mkdirSync, mkdtempSync, realpathSync, rmdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { TIMEOUT_SEK, auswertungAusOrdner, coverageVorfilter, dekodiereKarte, fahreMitCoverage, vereine, zaehlerAusBereichen, zeilenAusEintrag, zeilenAuswertung } from './diff-mutanten-coverage.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
/** Ordner ist leer: `rmdirSync` ohne `recursive` scheitert an Inhalt (kein Verzeichnis-Lesen, das die Nachrechnen-Leserregel als Ordnerleser wertet). */
const leer = (ordnerPfad) => {
  try {
    rmdirSync(ordnerPfad)
    return true
  } catch {
    return false
  }
}
const liste = (menge) => [...menge].sort((a, b) => a - b).join()

// Source-Map: Base64-VLQ, Zeilen relativ zur vorigen Zuordnung
const karte = dekodiereKarte('AAEA;AADA,CAAC')
pruefe('Karte: relative Originalzeilen (+2, dann −1) und Spalten', karte.map((p) => `${p.erzeugtZeile}:${p.erzeugtSpalte}=${p.zeile}`).join() === '0:0=3,1:0=2,1:1=2')
pruefe('Karte: Segment ohne Original (1 Feld) zählt nicht', dekodiereKarte('A,AAAA').length === 1)

// V8-Bereiche: der innere Bereich überschreibt den äußeren, auch wenn er in der Liste zuerst steht
const z = zaehlerAusBereichen([{ ranges: [{ startOffset: 4, endOffset: 6, count: 0 }] }, { ranges: [{ startOffset: 0, endOffset: 10, count: 1 }, { startOffset: 7, endOffset: 9, count: 5 }] }], 10)
pruefe('Zähler: äußerer 1, innerer 0 bei 4–5, innerster 5 bei 7–8', [...z].join() === '1,1,1,1,0,0,1,5,5,1')
pruefe('Zähler: Bereich über das Ende hinaus wird gekappt', zaehlerAusBereichen([{ ranges: [{ startOffset: 0, endOffset: 99, count: 1 }] }], 3).length === 3)
// gleicher Anfang: der längere (äußere) Bereich zuerst, sonst überschriebe er den inneren
pruefe('Zähler: gleicher Anfang, innerer Bereich (kürzer) steht in der Liste zuerst', [...zaehlerAusBereichen([{ ranges: [{ startOffset: 0, endOffset: 3, count: 0 }] }, { ranges: [{ startOffset: 0, endOffset: 6, count: 1 }] }], 6)].join() === '0,0,0,1,1,1')

// Zeilen: ein Punkt mit Zähler 0 allein macht die Zeile „bekannt, nicht ausgeführt“; ein ausgeführter Punkt genügt für „ausgeführt“
const a = zeilenAuswertung([{ zeile: 1, offset: 0 }, { zeile: 2, offset: 4 }, { zeile: 2, offset: 7 }, { zeile: 3, offset: 50 }, { zeile: 4, offset: 10 }], z)
pruefe('Auswertung: Zeile 1 ausgeführt, Zeile 2 durch einen ausgeführten Punkt ausgeführt, Offset am und hinter dem Ende unbekannt', liste(a.ausgefuehrt) === '1,2' && liste(a.bekannt) === '1,2')
const roh = (functions, url = 'file:///x/a.mjs') => ({ url, functions })
const text = 'ab()\ncd()\nef()\n'
const e = zeilenAusEintrag(roh([{ ranges: [{ startOffset: 0, endOffset: 15, count: 1 }, { startOffset: 5, endOffset: 10, count: 0 }] }]), undefined, text)
pruefe('Eintrag ohne Karte: Zeile 2 bekannt und nicht ausgeführt', liste(e.bekannt) === '1,2,3' && liste(e.ausgefuehrt) === '1,3')
// Zeilen ohne Karte: Leerzeichen und leere Zeilen sind keine Punkte, ein Einbuchstaben-Anfang schon
const kurz = zeilenAusEintrag(roh([{ ranges: [{ startOffset: 0, endOffset: 11, count: 1 }, { startOffset: 5, endOffset: 11, count: 0 }] }]), undefined, 'a\n\n  b()\n')
pruefe('Eintrag ohne Karte: erste Zeile aus einem Zeichen zählt, leere Zeile nicht, ausgeführte Einrückung vor nicht ausgeführtem Code macht die Zeile nicht ausgeführt', liste(kurz.bekannt) === '1,3' && liste(kurz.ausgefuehrt) === '1')
pruefe('.ts ohne Source-Map: keine Aussage (null)', zeilenAusEintrag(roh([], 'file:///x/a.ts'), undefined, text) === null)
// erzeugter Text: Zeile 0 mit 9 Zeichen (Offset 0–8, Umbruch bei 9), Zeile 1 beginnt bei Offset 10; Bereich ohne Aufruf ab 10
const mitKarte = zeilenAusEintrag(roh([{ ranges: [{ startOffset: 0, endOffset: 15, count: 1 }, { startOffset: 10, endOffset: 15, count: 0 }] }], 'file:///x/a.ts'), { lineLengths: [9, 4], data: { mappings: 'AAAA,SAEA;AACA' } }, '')
pruefe('Eintrag mit Karte: Punkte bei Offset 0 (Zeile 1), 9 (Zeile 3, letztes Zeichen vor dem Bereich) und 10 (Zeile 4, erstes danach)', liste(mitKarte.ausgefuehrt) === '1,3' && liste(mitKarte.bekannt) === '1,3,4')
pruefe('vereine: Vereinigung, null/undefined bleiben der andere', liste(vereine({ ausgefuehrt: new Set([1]), bekannt: new Set([1, 2]) }, { ausgefuehrt: new Set([2]), bekannt: new Set([2, 3]) }).bekannt) === '1,2,3' && vereine(null, 'x') === 'x' && vereine('x', undefined) === 'x')

// Coverage-Ordner: Kopie gleicher Länge zählt, andere Länge macht unsicher, node_modules zählt nicht
const wurzel = mkdtempSync(join(tmpdir(), 'diff-mutanten-cov-test-'))
try {
  const ziel = 'file:///repo/tools/x.mjs'
  const lies = () => 'a()\nb()\nc()\n'
  const eintrag = (url, ende, ...ohneAufruf) => ({ url, functions: [{ ranges: [{ startOffset: 0, endOffset: ende, count: 1 }, ...ohneAufruf.map(([von, bis]) => ({ startOffset: von, endOffset: bis, count: 0 }))] }] })
  const schreibe = (name, result, karten) => writeFileSync(join(wurzel, name), JSON.stringify({ result, ...(karten ? { 'source-map-cache': karten } : {}) }))
  const kopieUrl = 'file:///tmp/wegwerf/tools/x.mjs'
  schreibe('coverage-1.json', [eintrag(ziel, 12, [4, 8])])
  schreibe('coverage-2.json', [eintrag(kopieUrl, 12, [8, 12])])
  schreibe('coverage-3.json', [eintrag('file:///repo/node_modules/p/x.mjs', 3, [0, 3]), eintrag('file:///repo/tools/anders.mjs', 12)])
  const ok = auswertungAusOrdner(wurzel, new Set([ziel]), lies)
  pruefe('Ordner: Original (Zeile 2 ohne Aufruf) und Kopie (Zeile 3 ohne Aufruf) werden vereinigt: alle drei Zeilen ausgeführt', liste(ok.get(ziel).ausgefuehrt) === '1,2,3' && liste(ok.get(ziel).bekannt) === '1,2,3' && ok.size === 1)
  schreibe('coverage-2.json', [eintrag(kopieUrl, 40, [8, 12])])
  pruefe('Ordner: Kopie anderer Länge: Datei unsicher (null)', auswertungAusOrdner(wurzel, new Set([ziel]), lies).get(ziel) === null)
  schreibe('coverage-0.json', [eintrag(kopieUrl, 40, [8, 12])])
  schreibe('coverage-2.json', [eintrag(ziel, 12, [4, 8])])
  pruefe('Ordner: unsicherer Eintrag steht in einer früheren Datei als der gute: bleibt unsicher', auswertungAusOrdner(wurzel, new Set([ziel]), lies).get(ziel) === null)
  rmSync(join(wurzel, 'coverage-0.json'))
  schreibe('coverage-2.json', [eintrag(kopieUrl, 12, [8, 12])], { [kopieUrl]: { lineLengths: [11], data: { mappings: 'AAAA' } } })
  pruefe('Ordner: Kopie mit Source-Map gleicher Länge: unsicher (Zeilen nicht vergleichbar)', auswertungAusOrdner(wurzel, new Set([ziel]), lies).get(ziel) === null)
  schreibe('coverage-2.json', [eintrag(kopieUrl, 12, [8, 12])])
  pruefe('Ordner: zwei Ziele gleichen Namens: Kopie nicht zuzuordnen, beide unsicher', [...auswertungAusOrdner(wurzel, new Set([ziel, 'file:///repo/web/x.mjs']), lies).values()].filter((v) => v === null).length === 2)
  const fremd = auswertungAusOrdner(wurzel, new Set(['file:///repo/tools/y.mjs']), lies)
  pruefe('Ordner: Datei, die kein Test lädt, fehlt in der Karte', fremd.size === 0)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Vorfilter mit eingespeister Coverage: Wegwerf-Dateien, damit realpath greift
const w2 = mkdtempSync(join(tmpdir(), 'diff-mutanten-cov-filter-'))
try {
  mkdirSync(join(w2, 'tools'))
  writeFileSync(join(w2, 'tools/x.mjs'), 'x\n')
  const url = pathToFileURL(realpathSync(join(w2, 'tools/x.mjs'))).href
  const auswertung = (ausgefuehrt, bekannt) => ({ ausgefuehrt: new Set(ausgefuehrt), bekannt: new Set(bekannt) })
  const mutant = (zeile, tests = ['t1']) => ({ name: `tools/x.mjs:${zeile}`, aenderungen: [{ datei: 'tools/x.mjs', zeile }], tests })
  const fahrbar = [mutant(1), mutant(2), mutant(3), mutant(2), mutant(4)]
  const filter = (jeTest, mutanten = fahrbar) => coverageVorfilter(mutanten, w2, (befehl) => jeTest[befehl])
  const ergebnis = filter({ t1: new Map([[url, auswertung([1], [1, 2, 3])]]) })
  pruefe('Vorfilter: Zeile 2 und 3 bekannt, nicht ausgeführt: Mutanten entfallen (je Zeile einmal gemeldet), Zeile 1 und unbekannte Zeile 4 laufen', ergebnis.fahren.map((m) => m.name).join() === 'tools/x.mjs:1,tools/x.mjs:4' && ergebnis.ungetestet.join() === 'tools/x.mjs:2,tools/x.mjs:3')
  pruefe('Vorfilter: Meldungen nach Zeile numerisch sortiert (2 vor 10)', filter({ t1: new Map([[url, auswertung([], [10, 2])]]) }, [mutant(10), mutant(2)]).ungetestet.join() === 'tools/x.mjs:2,tools/x.mjs:10')
  pruefe('Vorfilter: roter Coverage-Lauf (null): alle Mutanten laufen', filter({ t1: null }).fahren.length === 5)
  pruefe('Vorfilter: Datei unsicher (null in der Karte): alle laufen', filter({ t1: new Map([[url, null]]) }).fahren.length === 5)
  pruefe('Vorfilter: Test lädt die Datei nie: alle laufen (die Sonde meldet ABBRUCH)', filter({ t1: new Map() }).fahren.length === 5)
  const zwei = [mutant(2, ['t1', 't2'])]
  pruefe('Vorfilter: zwei Tests, einer führt die Zeile aus: Mutant läuft', filter({ t1: new Map([[url, auswertung([1], [1, 2])]]), t2: new Map([[url, auswertung([2], [1, 2])]]) }, zwei).fahren.length === 1)
  pruefe('Vorfilter: zwei Tests, keiner führt aus: entfällt', filter({ t1: new Map([[url, auswertung([1], [1, 2])]]), t2: new Map([[url, auswertung([1], [1, 2])]]) }, zwei).fahren.length === 0)
  pruefe('Vorfilter: ein Test ohne Aussage (null): Mutant läuft, auch wenn der andere die Zeile nicht ausführt', filter({ t1: null, t2: new Map([[url, auswertung([1], [1, 2])]]) }, zwei).fahren.length === 1)
  pruefe('Vorfilter: ein Test mit unsicherer Datei (null), der andere mit Daten: Mutant läuft', filter({ t1: new Map([[url, null]]), t2: new Map([[url, auswertung([1], [1, 2])]]) }, zwei).fahren.length === 1)
  const gezaehlt = []
  coverageVorfilter(fahrbar, w2, (befehl) => (gezaehlt.push(befehl), new Map()))
  pruefe('Vorfilter: jeder Testbefehl wird nur einmal gefahren', gezaehlt.join() === 't1')
} finally {
  rmSync(w2, { recursive: true, force: true })
}

// Echte Läufe: .mjs direkt, .ts über tsx, roter Test, Kopie im Wegwerf-Repo
const w3 = mkdtempSync(join(tmpdir(), 'diff-mutanten-cov-lauf-'))
try {
  symlinkSync(join(fileURLToPath(new URL('..', import.meta.url)), 'node_modules'), join(w3, 'node_modules'))
  mkdirSync(join(w3, 'tools'))
  const quelle = ['export function benutzt(a) {', '  return a > 1 ? 1 : 2', '} // Prüfung', '', 'export function unbenutzt(a) {', '  return a && 3', '}', ''].join('\n')
  writeFileSync(join(w3, 'tools/m.mjs'), quelle)
  writeFileSync(join(w3, 'tools/m.test.mjs'), "import { benutzt } from './m.mjs'\nif (benutzt(2) !== 1) process.exit(1)\n")
  const u = (datei) => pathToFileURL(join(w3, datei)).href
  const fahre = (befehl, datei, sek = TIMEOUT_SEK) => fahreMitCoverage(befehl, w3, new Set([u(datei)]), sek)
  const lauf = fahre('node tools/m.test.mjs', 'tools/m.mjs')
  const m = lauf?.get(u('tools/m.mjs'))
  pruefe('Lauf .mjs: benutzte Funktion ausgeführt (Zeile 2), Rumpf der unbenutzten (Zeile 6) bekannt und nicht ausgeführt', Boolean(m) && m.ausgefuehrt.has(2) && m.bekannt.has(6) && !m.ausgefuehrt.has(6))
  const ts = quelle.replace('(a)', '(a: number): number').replace('(a) {\n  return a &&', '(a: number): number {\n  const b: number = a\n  return b &&')
  mkdirSync(join(w3, 'pipeline'))
  writeFileSync(join(w3, 'pipeline/t.ts'), ts)
  writeFileSync(join(w3, 'pipeline/check-t.ts'), "import { benutzt } from './t.ts'\nif (benutzt(2) !== 1) process.exit(1)\n")
  const tsLauf = fahre('node node_modules/tsx/dist/cli.mjs pipeline/check-t.ts', 'pipeline/t.ts')
  const t = tsLauf?.get(u('pipeline/t.ts'))
  pruefe('Lauf .ts über tsx: Zeilen der Originaldatei (Zeile 2 ausgeführt, Zeilen 6–7 im Rumpf der unbenutzten Funktion nicht)', Boolean(t) && t.ausgefuehrt.has(2) && t.bekannt.has(7) && !t.ausgefuehrt.has(7) && !t.ausgefuehrt.has(6))
  writeFileSync(join(w3, 'tools/rot.test.mjs'), "import './m.mjs'\nprocess.exit(1)\n")
  pruefe('Lauf mit rotem Test: null (kein Filter)', fahre('node tools/rot.test.mjs', 'tools/m.mjs') === null)
  mkdirSync(join(w3, 'wegwerf/tools'), { recursive: true })
  writeFileSync(join(w3, 'wegwerf/tools/run.mjs'), "import { benutzt } from './m.mjs'\nif (benutzt(2) !== 1) process.exit(1)\n")
  writeFileSync(join(w3, 'tools/kind.test.mjs'), "import { spawnSync } from 'node:child_process'\nimport { copyFileSync } from 'node:fs'\ncopyFileSync('tools/m.mjs', 'wegwerf/tools/m.mjs')\nprocess.exit(spawnSync(process.execPath, ['wegwerf/tools/run.mjs']).status)\n")
  const kopie = fahre('node tools/kind.test.mjs', 'tools/m.mjs')?.get(u('tools/m.mjs'))
  pruefe('Lauf: nur die Kopie im Kindprozess läuft: ihre Zeilen zählen für die Zieldatei', Boolean(kopie) && kopie.ausgefuehrt.has(2) && !kopie.ausgefuehrt.has(6))
  // Vorfilter mit dem echten Coverage-Weg (Standardfunktion)
  const echt = (zeile) => ({ name: `tools/m.mjs:${zeile}`, aenderungen: [{ datei: 'tools/m.mjs', zeile }], tests: ['node tools/m.test.mjs'] })
  const vorfilter = coverageVorfilter([echt(2), echt(6)], w3)
  pruefe('Vorfilter mit echtem Lauf: Zeile 2 läuft, Zeile 6 entfällt als ungetestet', vorfilter.fahren.map((m) => m.name).join() === 'tools/m.mjs:2' && vorfilter.ungetestet.join() === 'tools/m.mjs:6')
  // Lauf-Einstellungen: Umgebung des Aufrufers, Ausgabe wird nicht gepuffert, Frist, Aufräumen
  writeFileSync(join(w3, 'tools/env.test.mjs'), "import './m.mjs'\nif (process.env.COV_PROBE !== 'ja') process.exit(1)\n")
  process.env.COV_PROBE = 'ja'
  pruefe('Lauf: Umgebung des Aufrufers bleibt erhalten', fahre('node tools/env.test.mjs', 'tools/m.mjs') !== null)
  delete process.env.COV_PROBE
  writeFileSync(join(w3, 'tools/gross.test.mjs'), "import './m.mjs'\nprocess.stdout.write('x'.repeat(3000000))\n")
  pruefe('Lauf: 3 MB Ausgabe des Tests sprengen keinen Puffer', fahre('node tools/gross.test.mjs', 'tools/m.mjs') !== null)
  writeFileSync(join(w3, 'tools/schlaf.test.mjs'), "import './m.mjs'\nsetTimeout(() => {}, 20000)\n")
  pruefe('Lauf: Test über der Frist (1 s statt 20 s Schlaf): null', fahre('node tools/schlaf.test.mjs', 'tools/m.mjs', 1) === null)
  mkdirSync(join(w3, 'tmp'))
  const tmpAlt = process.env.TMPDIR
  process.env.TMPDIR = join(w3, 'tmp')
  fahre('node tools/m.test.mjs', 'tools/m.mjs')
  process.env.TMPDIR = tmpAlt
  if (tmpAlt === undefined) delete process.env.TMPDIR
  pruefe('Lauf räumt sein Coverage-Verzeichnis auf', leer(join(w3, 'tmp')))
  pruefe('Frist je Coverage-Lauf: zwischen 1 und 10 Minuten', TIMEOUT_SEK >= 60 && TIMEOUT_SEK <= 600)
} finally {
  rmSync(w3, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`\n${fehler.length} Fehler`)
  process.exit(1)
}
console.log('diff-mutanten-coverage.test: alle Fälle grün')
