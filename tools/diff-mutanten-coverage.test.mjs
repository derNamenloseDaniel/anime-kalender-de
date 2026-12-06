/** Tests für tools/diff-mutanten-coverage.mjs: V8-Bereiche, Source-Map-Punkte, Kopien, Vorfilter und echte Coverage-Läufe (.mjs, .ts über tsx). */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { TIMEOUT_SEK, alleProzesseGeschrieben, auswertungAusOrdner, coverageVorfilter, dekodiereKarte, fahreMitCoverage, ohneUngetestete, vereine, zaehlerAusBereichen, zeilenAusEintrag, zeilenAuswertung } from './diff-mutanten-coverage.mjs'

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
const z = zaehlerAusBereichen([{ functionName: 'f', ranges: [{ startOffset: 4, endOffset: 6, count: 0 }] }, { ranges: [{ startOffset: 0, endOffset: 10, count: 1 }, { startOffset: 7, endOffset: 9, count: 5 }] }], 10)
pruefe('Zähler: äußerer 1, innerer 0 bei 4–5, innerster 5 bei 7–8', [...z].join() === '1,1,1,1,0,0,1,5,5,1')
pruefe('Zähler: Bereich über das Ende hinaus wird gekappt', zaehlerAusBereichen([{ ranges: [{ startOffset: 0, endOffset: 99, count: 1 }] }], 3).length === 3)
// gleicher Anfang: der längere (äußere) Bereich zuerst, sonst überschriebe er den inneren
pruefe('Zähler: gleicher Anfang, innerer Bereich (kürzer) steht in der Liste zuerst', [...zaehlerAusBereichen([{ functionName: 'f', ranges: [{ startOffset: 0, endOffset: 3, count: 0 }] }, { ranges: [{ startOffset: 0, endOffset: 6, count: 1 }] }], 6)].join() === '0,0,0,1,1,1')
// Nie gerufene namenlose Funktion (Rückruf): kann als Text anderswo laufen (Playwright `evaluate`), nie gerufene benannte nicht
const funktion = (functionName, startOffset, endOffset, count) => ({ functionName, ranges: [{ startOffset, endOffset, count }] })
const huelle = funktion('', 0, 20, 1)
pruefe('Zähler: nie gerufener Rückruf (namenlos) in gerufener Funktion gilt als ausgeführt', [...zaehlerAusBereichen([huelle, funktion('lauf', 2, 18, 1), funktion('', 5, 10, 0)], 20)].join('') === '11111111111111111111')
pruefe('Zähler: nie gerufene benannte Funktion bleibt 0', [...zaehlerAusBereichen([huelle, funktion('nie', 5, 10, 0)], 20)].slice(4, 11).join('') === '1000001')
pruefe('Zähler: nie gerufener Rückruf in nie gerufener benannter Funktion bleibt 0', [...zaehlerAusBereichen([huelle, funktion('nie', 2, 18, 0), funktion('', 5, 10, 0)], 20)][7] === 0)
pruefe('Zähler: nie gerufener Rückruf neben (nicht in) einer nie gerufenen benannten Funktion gilt als ausgeführt', [...zaehlerAusBereichen([huelle, funktion('nie', 2, 8, 0), funktion('', 10, 15, 0)], 20)].slice(1, 16).join('') === '100000011111111')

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
// switch: V8 rechnet das Label einer nie genommenen Klausel zum Bereich ohne Aufruf
const schalter = zeilenAusEintrag(roh([{ ranges: [{ startOffset: 0, endOffset: 40, count: 1 }, { startOffset: 14, endOffset: 40, count: 0 }] }]), undefined, 'sw(x)\n  case 1: ab()\n  default: c()\n  d()\n')
pruefe('Eintrag: Zeilen mit `case`/`default` gelten als ausgeführt, der Rumpf der Klausel nicht', liste(schalter.ausgefuehrt) === '1,2,3' && liste(schalter.bekannt) === '1,2,3,4')
const wort = zeilenAusEintrag(roh([{ ranges: [{ startOffset: 0, endOffset: 30, count: 1 }, { startOffset: 4, endOffset: 30, count: 0 }] }]), undefined, 'x()\ncasex()\nmehr()\n')
pruefe('Eintrag: „casex()“ ist kein case-Label', liste(wort.ausgefuehrt) === '1')
pruefe('.ts ohne Source-Map: keine Aussage (null)', zeilenAusEintrag(roh([], 'file:///x/a.ts'), undefined, text) === null)
// erzeugter Text: Zeile 0 mit 9 Zeichen (Offset 0–8, Umbruch bei 9), Zeile 1 beginnt bei Offset 10; Bereich ohne Aufruf ab 10
const bereiche = [{ ranges: [{ startOffset: 0, endOffset: 15, count: 1 }, { startOffset: 10, endOffset: 15, count: 0 }] }]
const karteneintrag = { lineLengths: [9, 4], data: { mappings: 'AAAA,SAEA;AACA', sources: ['a.ts'] } }
const mitKarte = zeilenAusEintrag(roh(bereiche, 'file:///x/a.ts'), karteneintrag, '')
pruefe('Eintrag mit Karte: Punkte bei Offset 0 (Zeile 1), 9 (Zeile 3, letztes Zeichen vor dem Bereich) und 10 (Zeile 4, erstes danach)', liste(mitKarte.ausgefuehrt) === '1,3' && liste(mitKarte.bekannt) === '1,3,4')
const ohneZeile = zeilenAusEintrag(roh(bereiche, 'file:///x/a.ts'), karteneintrag, 'x\n  case 9: y\nz\nw\n')
pruefe('Eintrag mit Karte: `case`-Zeile ohne Zuordnung (Zeile 2) wird nicht „ausgeführt“ gemeldet', liste(ohneZeile.ausgefuehrt) === '1,3' && !ohneZeile.bekannt.has(2))
pruefe('Eintrag mit Karte aus zwei Quellen: keine Aussage (null), der Quellenindex wird nicht gelesen', zeilenAusEintrag(roh(bereiche, 'file:///x/a.ts'), { ...karteneintrag, data: { ...karteneintrag.data, sources: ['a.ts', 'b.ts'] } }, '') === null)
pruefe('Eintrag mit Karte ohne Quellenliste: keine Aussage (null)', zeilenAusEintrag(roh(bereiche, 'file:///x/a.ts'), { ...karteneintrag, data: { mappings: karteneintrag.data.mappings } }, '') === null)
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
  schreibe('coverage-3.json', [eintrag('file:///repo/node_modules/p/x.mjs', 3, [0, 3]), eintrag('file:///repo/tools/anders.mjs', 13)])
  const ok = auswertungAusOrdner(wurzel, new Set([ziel]), lies)
  pruefe('Ordner: Original (Zeile 2 ohne Aufruf) und Kopie (Zeile 3 ohne Aufruf) werden vereinigt: alle drei Zeilen ausgeführt', liste(ok.get(ziel).ausgefuehrt) === '1,2,3' && liste(ok.get(ziel).bekannt) === '1,2,3' && ok.size === 1)
  schreibe('coverage-2.json', [eintrag(kopieUrl, 40, [8, 12])])
  pruefe('Ordner: Kopie anderer Länge: Datei unsicher (null)', auswertungAusOrdner(wurzel, new Set([ziel]), lies).get(ziel) === null)
  schreibe('coverage-2.json', [])
  schreibe('coverage-1.json', [eintrag(kopieUrl, 40, [8, 12]), eintrag(ziel, 12, [4, 8])])
  pruefe('Ordner: unsicherer Eintrag steht vor dem guten: bleibt unsicher', auswertungAusOrdner(wurzel, new Set([ziel]), lies).get(ziel) === null)
  schreibe('coverage-1.json', [eintrag(ziel, 12, [4, 8]), eintrag(kopieUrl, 40, [8, 12])])
  pruefe('Ordner: unsicherer Eintrag steht nach dem guten: bleibt unsicher', auswertungAusOrdner(wurzel, new Set([ziel]), lies).get(ziel) === null)
  schreibe('coverage-1.json', [eintrag(ziel, 12, [4, 8])])
  schreibe('coverage-2.json', [eintrag(kopieUrl, 12, [8, 12])], { [kopieUrl]: { lineLengths: [11], data: { mappings: 'AAAA', sources: ['x'] } } })
  pruefe('Ordner: Kopie mit Source-Map gleicher Länge: unsicher (Zeilen nicht vergleichbar)', auswertungAusOrdner(wurzel, new Set([ziel]), lies).get(ziel) === null)
  schreibe('coverage-2.json', [eintrag(kopieUrl, 12, [8, 12])])
  pruefe('Ordner: zwei Ziele gleichen Namens: Kopie nicht zuzuordnen, beide unsicher', [...auswertungAusOrdner(wurzel, new Set([ziel, 'file:///repo/web/x.mjs']), lies).values()].filter((v) => v === null).length === 2)
  const fremd = auswertungAusOrdner(wurzel, new Set(['file:///repo/tools/y.mjs']), () => 'langer als zwölf Zeichen')
  pruefe('Ordner: Datei, die kein Test lädt, fehlt in der Karte', fremd.size === 0)
  // umbenannte Kopie gleicher Länge (Test kopiert nach <tmp>/werkzeug.mjs): zählt, ohne dass das Original je geladen wird
  schreibe('coverage-1.json', [eintrag('file:///tmp/zufall/werkzeug.mjs', 12, [4, 12])])
  schreibe('coverage-2.json', [])
  const umbenannt = auswertungAusOrdner(wurzel, new Set([ziel]), lies).get(ziel)
  pruefe('Ordner: umbenannte Kopie gleicher Länge zählt für die Zieldatei', liste(umbenannt.ausgefuehrt) === '1' && liste(umbenannt.bekannt) === '1,2,3')
  schreibe('coverage-1.json', [eintrag('file:///tmp/zufall/werkzeug.mjs', 13, [4, 12])])
  pruefe('Ordner: umbenannte Datei anderer Länge zählt nicht', auswertungAusOrdner(wurzel, new Set([ziel]), lies).size === 0)
  // tsx lädt per tsImport dieselbe Datei unter ?tsx-namespace=…: dieselbe Datei, eigene Karte
  const tsZiel = 'file:///repo/pipeline/t.ts'
  const tsUrl = `${tsZiel}?tsx-namespace=1`
  schreibe('coverage-1.json', [{ url: tsUrl, functions: bereiche }], { [tsUrl]: karteneintrag })
  const mitAnhang = auswertungAusOrdner(wurzel, new Set([tsZiel]), lies).get(tsZiel)
  pruefe('Ordner: Modul unter ?tsx-namespace= zählt für die Zieldatei (mit seiner eigenen Karte)', liste(mitAnhang.ausgefuehrt) === '1,3' && liste(mitAnhang.bekannt) === '1,3,4')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Vorlauf-Liste: jeder eingetragene Prozess muss eine Coverage-Datei hinterlassen haben
const w1 = mkdtempSync(join(tmpdir(), 'diff-mutanten-cov-liste-'))
try {
  pruefe('Prozessliste fehlt (Vorlauf lief nie): nichts zu prüfen, vollständig', alleProzesseGeschrieben(w1) === true)
  writeFileSync(join(w1, 'gestartet.txt'), '11\n22\n')
  writeFileSync(join(w1, 'coverage-11-1795957850600-0.json'), '{}')
  pruefe('Prozessliste: Prozess 22 ohne Coverage-Datei: unvollständig', alleProzesseGeschrieben(w1) === false)
  writeFileSync(join(w1, 'coverage-22-1795957850601-0.json'), '{}')
  pruefe('Prozessliste: beide Prozesse haben geschrieben: vollständig', alleProzesseGeschrieben(w1) === true)
} finally {
  rmSync(w1, { recursive: true, force: true })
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
  const ergebnis = await filter({ t1: new Map([[url, auswertung([1], [1, 2, 3])]]) })
  pruefe('Vorfilter: Zeile 2 und 3 bekannt, nicht ausgeführt: Mutanten entfallen (je Zeile einmal gemeldet), Zeile 1 und unbekannte Zeile 4 laufen', ergebnis.fahren.map((m) => m.name).join() === 'tools/x.mjs:1,tools/x.mjs:4' && ergebnis.ungetestet.join() === 'tools/x.mjs:2,tools/x.mjs:3')
  pruefe('Vorfilter: Meldungen nach Zeile numerisch sortiert (2 vor 10)', (await filter({ t1: new Map([[url, auswertung([], [10, 2])]]) }, [mutant(10), mutant(2)])).ungetestet.join() === 'tools/x.mjs:2,tools/x.mjs:10')
  pruefe('Vorfilter: roter Coverage-Lauf (null): alle Mutanten laufen', (await filter({ t1: null })).fahren.length === 5)
  pruefe('Vorfilter: Datei unsicher (null in der Karte): alle laufen', (await filter({ t1: new Map([[url, null]]) })).fahren.length === 5)
  pruefe('Vorfilter: Test lädt die Datei nie: alle laufen (die Sonde meldet ABBRUCH)', (await filter({ t1: new Map() })).fahren.length === 5)
  const zwei = [mutant(2, ['t1', 't2'])]
  pruefe('Vorfilter: zwei Tests, einer führt die Zeile aus: Mutant läuft', (await filter({ t1: new Map([[url, auswertung([1], [1, 2])]]), t2: new Map([[url, auswertung([2], [1, 2])]]) }, zwei)).fahren.length === 1)
  pruefe('Vorfilter: zwei Tests, keiner führt aus: entfällt', (await filter({ t1: new Map([[url, auswertung([1], [1, 2])]]), t2: new Map([[url, auswertung([1], [1, 2])]]) }, zwei)).fahren.length === 0)
  pruefe('Vorfilter: ein Test ohne Aussage (null): Mutant läuft, auch wenn der andere die Zeile nicht ausführt', (await filter({ t1: null, t2: new Map([[url, auswertung([1], [1, 2])]]) }, zwei)).fahren.length === 1)
  pruefe('Vorfilter: ein Test mit unsicherer Datei (null), der andere mit Daten: Mutant läuft', (await filter({ t1: new Map([[url, null]]), t2: new Map([[url, auswertung([1], [1, 2])]]) }, zwei)).fahren.length === 1)
  // Q9e: Gruppentest (zweiter Test) deckt, was der Namenstest (erster) nicht ausführt; je zwei Zeilen mit und ohne Deckung
  const gruppe = [mutant(2, ['t1', 't2']), mutant(3, ['t1', 't2']), mutant(1, ['t1', 't2']), mutant(4, ['t1', 't2'])]
  const gruppenErg = await filter({ t1: new Map([[url, auswertung([1], [1, 2, 3, 4])]]), t2: new Map([[url, auswertung([2, 3], [1, 2, 3, 4])]]) }, gruppe)
  pruefe('Gruppe: Zeile 2 und 3 nur vom Gruppentest gedeckt: laufen und nennen den Test', gruppenErg.fahren.map((m) => m.name).join() === 'tools/x.mjs:2,tools/x.mjs:3,tools/x.mjs:1' && gruppenErg.gedecktVon.join() === 'tools/x.mjs:2 <- t2,tools/x.mjs:3 <- t2')
  pruefe('Gruppe: Zeile 4 von keinem Test gedeckt bleibt ungetestet, Zeile 1 (vom Namenstest) wird nicht als Gruppendeckung genannt', gruppenErg.ungetestet.join() === 'tools/x.mjs:4' && !gruppenErg.gedecktVon.some((e) => e.startsWith('tools/x.mjs:1 ') || e.startsWith('tools/x.mjs:4 ')))
  pruefe('Gruppe: ein einzelner Test (Zeile 1 ausgeführt, Zeile 4 unbekannt) nennt keine Gruppendeckung', ergebnis.gedecktVon.length === 0)
  const gezaehlt = []
  await coverageVorfilter(fahrbar, w2, (befehl) => (gezaehlt.push(befehl), new Map()))
  pruefe('Vorfilter: jeder Testbefehl wird nur einmal gefahren', gezaehlt.join() === 't1')
  const ohneTests = { name: 'ohne', aenderungen: [{ datei: 'tools/x.mjs', zeile: 2 }] }
  const gemischt = await ohneUngetestete([mutant(1), mutant(2), ohneTests], w2, () => new Map([[url, auswertung([1], [1, 2])]]))
  pruefe('ohneUngetestete: Mutant ohne `tests` bleibt, ungetestete Zeile entfällt, Mutant auf ausgeführter Zeile bleibt', gemischt.liste.map((m) => m.name).join() === 'tools/x.mjs:1,ohne' && gemischt.ungetestet.join() === 'tools/x.mjs:2')
  const gruppeMut = [mutant(2, ['t1', 't2']), mutant(3, ['t1', 't2'])]
  const ueberOhne = await ohneUngetestete(gruppeMut, w2, (befehl) => new Map([[url, befehl === 't1' ? auswertung([1], [1, 2, 3]) : auswertung([2], [1, 2, 3])]]))
  pruefe('ohneUngetestete reicht gedecktVon durch (Zeile 2 vom Gruppentest, Zeile 3 ungetestet)', ueberOhne.gedecktVon.join() === 'tools/x.mjs:2 <- t2' && ueberOhne.ungetestet.join() === 'tools/x.mjs:3' && ueberOhne.liste.length === 1)
} finally {
  rmSync(w2, { recursive: true, force: true })
}

// Echte Läufe: .mjs direkt, .ts über tsx, roter Test, Kopie im Wegwerf-Repo
const w3 = mkdtempSync(join(tmpdir(), 'diff-mutanten-cov-lauf-'))
try {
  symlinkSync(join(fileURLToPath(new URL('..', import.meta.url)), 'node_modules'), join(w3, 'node_modules'), 'junction')
  mkdirSync(join(w3, 'tools'))
  const quelle = ['export function benutzt(a) {', '  return a > 1 ? 1 : 2', '} // Prüfung', '', 'export function unbenutzt(a) {', '  return a && 3', '}', ''].join('\n')
  writeFileSync(join(w3, 'tools/m.mjs'), quelle)
  writeFileSync(join(w3, 'tools/m.test.mjs'), "import { benutzt } from './m.mjs'\nif (benutzt(2) !== 1) process.exit(1)\n")
  const u = (datei) => pathToFileURL(join(w3, datei)).href
  const fahre = (befehl, datei, sek = TIMEOUT_SEK) => fahreMitCoverage(befehl, w3, new Set([u(datei)]), sek)
  const lauf = await fahre('node tools/m.test.mjs', 'tools/m.mjs')
  const m = lauf?.get(u('tools/m.mjs'))
  pruefe('Lauf .mjs: benutzte Funktion ausgeführt (Zeile 2), Rumpf der unbenutzten (Zeile 6) bekannt und nicht ausgeführt', Boolean(m) && m.ausgefuehrt.has(2) && m.bekannt.has(6) && !m.ausgefuehrt.has(6))
  const ts = quelle.replace('(a)', '(a: number): number').replace('(a) {\n  return a &&', '(a: number): number {\n  const b: number = a\n  return b &&')
  mkdirSync(join(w3, 'pipeline'))
  writeFileSync(join(w3, 'pipeline/t.ts'), ts)
  writeFileSync(join(w3, 'pipeline/check-t.ts'), "import { benutzt } from './t.ts'\nif (benutzt(2) !== 1) process.exit(1)\n")
  const tsLauf = await fahre('node node_modules/tsx/dist/cli.mjs pipeline/check-t.ts', 'pipeline/t.ts')
  const t = tsLauf?.get(u('pipeline/t.ts'))
  pruefe('Lauf .ts über tsx: Zeilen der Originaldatei (Zeile 2 ausgeführt, Zeilen 6–7 im Rumpf der unbenutzten Funktion nicht)', Boolean(t) && t.ausgefuehrt.has(2) && t.bekannt.has(7) && !t.ausgefuehrt.has(7) && !t.ausgefuehrt.has(6))
  writeFileSync(join(w3, 'tools/rot.test.mjs'), "import './m.mjs'\nprocess.exit(1)\n")
  pruefe('Lauf mit rotem Test: null (kein Filter)', (await fahre('node tools/rot.test.mjs', 'tools/m.mjs')) === null)
  mkdirSync(join(w3, 'wegwerf/tools'), { recursive: true })
  writeFileSync(join(w3, 'wegwerf/tools/run.mjs'), "import { benutzt } from './m.mjs'\nif (benutzt(2) !== 1) process.exit(1)\n")
  writeFileSync(join(w3, 'tools/kind.test.mjs'), "import { spawnSync } from 'node:child_process'\nimport { copyFileSync } from 'node:fs'\ncopyFileSync('tools/m.mjs', 'wegwerf/tools/m.mjs')\nprocess.exit(spawnSync(process.execPath, ['wegwerf/tools/run.mjs']).status)\n")
  const kopie = (await fahre('node tools/kind.test.mjs', 'tools/m.mjs'))?.get(u('tools/m.mjs'))
  pruefe('Lauf: nur die Kopie im Kindprozess läuft: ihre Zeilen zählen für die Zieldatei', Boolean(kopie) && kopie.ausgefuehrt.has(2) && !kopie.ausgefuehrt.has(6))
  // Vorfilter mit dem echten Coverage-Weg (Standardfunktion)
  const echt = (zeile, datei = 'tools/m.mjs', test = 'node tools/m.test.mjs') => ({ name: `${datei}:${zeile}`, aenderungen: [{ datei, zeile }], tests: [test] })
  const vorfilter = await coverageVorfilter([echt(2), echt(6)], w3)
  pruefe('Vorfilter mit echtem Lauf: Zeile 2 läuft, Zeile 6 entfällt als ungetestet', vorfilter.fahren.map((x) => x.name).join() === 'tools/m.mjs:2' && vorfilter.ungetestet.join() === 'tools/m.mjs:6')

  // Fälle der Prüfer-Runde 1 (PR 5367): die Zielzeile eines Handmutanten muss laufen
  const ab = ['export function a(x) {', '  return x + 1', '}', 'export function b(x) {', '  return x > 1 ? "j" : "n"', '}', ''].join('\n')
  const bleibt = async (datei, test, zeile) => (await coverageVorfilter([echt(zeile, datei, test)], w3)).ungetestet.length === 0
  // A1: ein Rückruf, der als Text woanders läuft (Playwright `evaluate`)
  writeFileSync(join(w3, 'tools/cb.mjs'), ['export function lauf(ev) {', '  return ev((x) => {', '    return x > 1 ? "gross" : "klein"', '  }, 2)', '}', ''].join('\n'))
  writeFileSync(join(w3, 'tools/cb.test.mjs'), "import { lauf } from './cb.mjs'\nconst ev = (fn, a) => new Function('return (' + fn.toString() + ')')()(a)\nif (lauf(ev) !== 'gross') process.exit(1)\n")
  pruefe('A1 Rückruf als Text ausgeführt (evaluate): Mutant auf Zeile 3 läuft', await bleibt('tools/cb.mjs', 'node tools/cb.test.mjs', 3))
  // A3: Label einer nie genommenen switch-Klausel
  writeFileSync(join(w3, 'tools/sw.mjs'), ['export function f(x) {', '  switch (x) {', '    case 5: return "a"', '    case 1: return "b"', '    default: return "c"', '  }', '}', ''].join('\n'))
  writeFileSync(join(w3, 'tools/sw.test.mjs'), "import { f } from './sw.mjs'\nif (f(0) !== 'c') process.exit(1)\n")
  pruefe('A3 switch: Mutant auf dem Label `case 1` (Zeile 4) läuft', await bleibt('tools/sw.mjs', 'node tools/sw.test.mjs', 4))
  const rumpf = await coverageVorfilter([echt(3, 'tools/sw.mjs', 'node tools/sw.test.mjs')], w3)
  pruefe('A3 switch: gerufene Funktion, die Klausel `case 5` mit Rumpf auf einer Zeile gilt als ausgeführt', rumpf.fahren.length === 1)
  // A2: ein Kind, das per Frist endet, schreibt keine Coverage: der Vorlauf bemerkt es, der Lauf ist unsicher, der Mutant läuft
  writeFileSync(join(w3, 'tools/kid.mjs'), `${ab}if (process.argv[2] === 'b') {\n  console.log(b(5))\n  setInterval(() => {}, 1000)\n}\n`)
  writeFileSync(join(w3, 'tools/kid.test.mjs'), "import { spawnSync } from 'node:child_process'\nimport { a } from './kid.mjs'\nif (a(1) !== 2) process.exit(1)\nconst r = spawnSync(process.execPath, ['tools/kid.mjs', 'b'], { encoding: 'utf8', timeout: 1500 })\nif (r.stdout.trim() !== 'j') process.exit(1)\n")
  const kid = await coverageVorfilter([echt(5, 'tools/kid.mjs', 'node tools/kid.test.mjs')], w3)
  pruefe('A2: ein per Frist getötetes Kind schreibt keine Coverage: der Lauf gilt als unsicher, der Mutant auf Zeile 5 läuft', kid.fahren.length === 1 && kid.ungetestet.length === 0)
  // A4a: tsx lädt dieselbe Datei per tsImport unter ?tsx-namespace=
  writeFileSync(join(w3, 'pipeline/u.ts'), ab.replace('(x)', '(x: number)').replace('(x) {\n  return x >', '(x: number) {\n  return x >'))
  writeFileSync(join(w3, 'pipeline/check-u.ts'), "import { tsImport } from 'tsx/esm/api'\nimport { a } from './u.ts'\nif (a(1) !== 2) process.exit(1)\nconst m = await tsImport('./u.ts', import.meta.url)\nif (m.b(5) !== 'j') process.exit(1)\n")
  pruefe('A4a tsImport: Mutant auf Zeile 5 läuft', await bleibt('pipeline/u.ts', 'node node_modules/tsx/dist/cli.mjs pipeline/check-u.ts', 5))
  // A4b: direkter Import plus umbenannte Kopie in einem Wegwerf-Ordner
  writeFileSync(join(w3, 'tools/rn.mjs'), ab)
  writeFileSync(join(w3, 'tools/rn.test.mjs'), "import { spawnSync } from 'node:child_process'\nimport { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'\nimport { tmpdir } from 'node:os'\nimport { join } from 'node:path'\nimport { a } from './rn.mjs'\nif (a(1) !== 2) process.exit(1)\nconst d = mkdtempSync(join(tmpdir(), 'rn-'))\ncopyFileSync('tools/rn.mjs', join(d, 'werkzeug.mjs'))\nwriteFileSync(join(d, 'run.mjs'), \"import { b } from './werkzeug.mjs'\\nconsole.log(b(5))\\n\")\nconst r = spawnSync(process.execPath, [join(d, 'run.mjs')], { encoding: 'utf8' })\nrmSync(d, { recursive: true, force: true })\nif (r.stdout.trim() !== 'j') process.exit(1)\n")
  pruefe('A4b umbenannte Kopie neben direktem Import: Mutant auf Zeile 5 läuft', await bleibt('tools/rn.mjs', 'node tools/rn.test.mjs', 5))

  // Lauf-Einstellungen: Umgebung des Aufrufers, Ausgabe wird nicht gepuffert, Frist samt Kindprozess, Aufräumen
  writeFileSync(join(w3, 'tools/env.test.mjs'), "import './m.mjs'\nif (process.env.COV_PROBE !== 'ja') process.exit(1)\n")
  process.env.COV_PROBE = 'ja'
  pruefe('Lauf: Umgebung des Aufrufers bleibt erhalten', (await fahre('node tools/env.test.mjs', 'tools/m.mjs')) !== null)
  delete process.env.COV_PROBE
  writeFileSync(join(w3, 'tools/gross.test.mjs'), "import './m.mjs'\nprocess.stdout.write('x'.repeat(3000000))\n")
  pruefe('Lauf: 3 MB Ausgabe des Tests sprengen keinen Puffer', (await fahre('node tools/gross.test.mjs', 'tools/m.mjs')) !== null)
  writeFileSync(join(w3, 'tools/schlaf.test.mjs'), "import { writeFileSync } from 'node:fs'\nimport './m.mjs'\nwriteFileSync('pid.txt', String(process.pid))\nsetTimeout(() => {}, 20000)\n")
  mkdirSync(join(w3, 'tmp'))
  const aufraeumen = { TMPDIR: process.env.TMPDIR, TEMP: process.env.TEMP, TMP: process.env.TMP }
  process.env.TMPDIR = process.env.TEMP = process.env.TMP = join(w3, 'tmp')
  pruefe('A6 Lauf: Test über der Frist (1 s statt 20 s Schlaf): null', (await fahre('node tools/schlaf.test.mjs', 'tools/m.mjs', 1)) === null)
  const pid = Number(readFileSync(join(w3, 'pid.txt'), 'utf8'))
  let lebt = true
  for (let i = 0; i < 30 && lebt; i++) {
    try {
      process.kill(pid, 0)
      await new Promise((fertig) => setTimeout(fertig, 100))
    } catch {
      lebt = false
    }
  }
  pruefe('A6 Frist beendet den Prozessbaum: der schlafende Kindprozess lebt nicht mehr', !lebt)
  pruefe('A6/A7 Lauf räumt sein Coverage-Verzeichnis auch nach der Frist auf (TMPDIR, TEMP und TMP gesetzt)', leer(join(w3, 'tmp')))
  for (const [name, wert] of Object.entries(aufraeumen)) {
    if (wert === undefined) delete process.env[name]
    else process.env[name] = wert
  }
  pruefe('Frist je Coverage-Lauf: zwischen 1 und 10 Minuten', TIMEOUT_SEK >= 60 && TIMEOUT_SEK <= 600)
  // Der Aufrufer behält seinen Wert (oder bleibt ohne), auch nach der Frist
  const eigenerWert = process.env.NODE_V8_COVERAGE
  delete process.env.NODE_V8_COVERAGE
  await fahre('node tools/m.test.mjs', 'tools/m.mjs')
  pruefe('Lauf: war NODE_V8_COVERAGE nicht gesetzt, ist sie es danach nicht', !('NODE_V8_COVERAGE' in process.env))
  process.env.NODE_V8_COVERAGE = 'vorher-wert'
  await fahre('node tools/m.test.mjs', 'tools/m.mjs')
  pruefe('Lauf: ein vorhandener Wert von NODE_V8_COVERAGE wird zurückgesetzt', process.env.NODE_V8_COVERAGE === 'vorher-wert')
  if (eigenerWert === undefined) delete process.env.NODE_V8_COVERAGE
  else process.env.NODE_V8_COVERAGE = eigenerWert
} finally {
  rmSync(w3, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`\n${fehler.length} Fehler`)
  process.exit(1)
}
console.log('diff-mutanten-coverage.test: alle Fälle grün')
