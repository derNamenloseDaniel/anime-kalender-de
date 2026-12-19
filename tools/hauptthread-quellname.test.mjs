/**
 * Test für tools/hauptthread-quellname.mjs (Quellname namenloser Funktionen aus der Quellkarte): echte Quellkarte und Bündeltext eines
 * Mini-Baus (Fixture hauptthread-quellname-bundel.txt und -karte.json, erzeugt mit
 * `esbuild <mini>.js --bundle --minify --sourcemap --format=esm`; die Quelle steckt als sourcesContent in der Karte).
 * Positionen sind die, die V8 im Profil nennt: Beginn der Funktion (bei „function“ bzw. am Parameter/der Klammer der Pfeilfunktion).
 * Soll: benannte Funktion, Pfeilfunktion an einer Konstante und useCallback-Rückgabe an einer Konstante lösen auf ihren Quellnamen
 * auf; ein anonymes Argument, eine Stelle ohne Funktion und eine Stelle außerhalb des Textes bleiben undefined (nie ein erfundener Name);
 * die Ausgabe zählt unaufgelöste Einträge.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TraceMap } from '@jridgewell/trace-mapping'
import { anonymeZaehlen, bericht, funktionsName } from './hauptthread-auswertung.mjs'
import { kennungsName, offsetAn, quellName } from './hauptthread-quellname.mjs'

const text = readFileSync(new URL('./hauptthread-quellname-bundel.txt', import.meta.url), 'utf8')
const karte = new TraceMap(JSON.parse(readFileSync(new URL('./hauptthread-quellname-karte.json', import.meta.url), 'utf8')))
/** Spalte (Zeile 1) der ersten Stelle von `muster` im Bündeltext; ohne Treffer fällt der Test. */
const spalte = (muster) => { const i = text.indexOf(muster); assert.ok(i >= 0, muster); return i }

// --- Fixture ist einzeilig (Zeile 1 = Bündelzeile, dann folgt der Kartenverweis)
assert.equal(text.split('\n')[0].length, spalte('\n'))
assert.equal(offsetAn('ab\ncd\nef', 2, 1), 7, 'Zeile und Spalte → Zeichenabstand')
assert.equal(offsetAn('ab\ncd', 5, 0), -1, 'Zeile jenseits des Textes')

// --- Fall 1: benannte Funktion (Position auf „function“, Name steht dahinter; im Bündel minifiziert „r“)
assert.equal(quellName(karte, text, 1, spalte('function c(')), 'berechneSumme')
assert.equal(quellName(karte, text, 1, spalte('function l(')), 'nutzeHaken')

// --- Fall 2: Pfeilfunktion an einer Konstante (Position an der Klammer, Name davor)
assert.equal(quellName(karte, text, 1, spalte('(e,n)=>(console.log("verdopple"')), 'verdopple')
assert.equal(quellName(karte, text, 1, spalte('e=>e.map(')), 'verarbeite', 'Pfeil ohne Klammer')

// --- Fall 2b: Pfeilfunktion als Eigenschaft (nicht umbenannt: die Karte hat keinen names-Eintrag, die Kennung im Quelltext gleicht)
assert.equal(quellName(karte, text, 1, spalte('e=>e+1')), 'zeige')
assert.equal(quellName(karte, text, 1, spalte('e=>e-1')), undefined, 'Schlüssel in Anführungszeichen: kein Kennungswort im Quelltext, nicht belegt')

// --- Fall 3: useCallback-Rückgabe an einer Konstante (Position an der Klammer der Pfeilfunktion im Aufruf)
assert.equal(quellName(karte, text, 1, spalte('()=>(console.log("messen"')), 'messen')

// --- Fall 4: kein Treffer → undefined, kein erfundener Name
assert.equal(quellName(karte, text, 1, spalte('n=>n+1')), undefined, 'anonymes Argument von map')
assert.equal(quellName(karte, text, 1, spalte('return{messen')), undefined, 'Stelle ohne Funktion')
assert.equal(quellName(karte, text, 1, 3), undefined, 'Mitten im Wort')
assert.equal(quellName(karte, text, 9, 0), undefined, 'Zeile jenseits des Textes')
assert.equal(quellName(karte, text, 1, text.length + 50), undefined, 'Spalte jenseits des Textes')
assert.equal(quellName(karte, 'a=b.map(x=>x)', 1, 8), undefined, 'ohne Quellkarten-Eintrag nie raten')
// Kennung im Bündeltext → Quellname (names-Eintrag genau an dieser Stelle)
assert.equal(kennungsName(karte, text, spalte('o(()=>(console.log("messen"')), 'useCallback', 'Aufruf trägt den Quellnamen useCallback')
assert.equal(kennungsName(karte, text, spalte('c([1,2])')), 'berechneSumme', 'Aufrufstelle einer umbenannten Funktion')
assert.equal(kennungsName(karte, text, spalte('(e,n)=>(')), undefined, 'kein Bezeichner an der Stelle')

assert.equal(kennungsName(karte, text, spalte('n=o(()=>(console.log("messen"') + 1), undefined, 'Segment beginnt nicht genau hier (hinter der Kennung)')
const mitText = (alt, neu) => { assert.ok(text.includes(alt), alt); return text.replace(alt, neu) }
const t2 = mitText('zeige:e=>e+1', 'zeigX:e=>e+1')
assert.equal(kennungsName(karte, t2, t2.indexOf('zeigX')), undefined, 'Bündeltext weicht vom Quelltext ab: nie raten')
assert.equal(kennungsName(karte, text, text.indexOf('zeige:')), 'zeige', 'dieselbe Stelle unverändert')
// useCallback-Weg: nur eine Funktion als erstes Argument und nur der Aufruf „useCallback“
const t3 = mitText('o(()=>(console.log("messen"', 'o(zzz+(console.log("messen"')
assert.equal(quellName(karte, t3, 1, t3.indexOf('zzz+(')), undefined, 'erstes Argument ist keine Funktion')
const t4 = mitText('p=e=>e.map(n=>n+1)', 'p=e(n=>n+1)')
assert.equal(quellName(karte, t4, 1, t4.indexOf('n=>n+1')), undefined, 'Aufruf heißt in der Karte nicht useCallback')

// --- Einbindung in funktionsName: aufgelöst statt „(anonym)“, sonst weiter „(anonym)“
const nachschlagen = (datei, zeile1, sp) => {
  const name = quellName(karte, text, zeile1, sp)
  return { source: '../mini.js', line: 17, name }
}
const stelle = (muster) => ({ url: 'http://anime.test/assets/x.js', functionName: '', lineNumber: 0, columnNumber: spalte(muster) })
assert.equal(funktionsName(stelle('()=>(console.log("messen"'), nachschlagen), 'mini.js:17 messen')
assert.equal(funktionsName(stelle('n=>n+1'), nachschlagen), 'mini.js:17 (anonym)', 'unaufgelöst bleibt „(anonym)“')

// --- Zählung unaufgelöster Einträge und Zeile im Bericht
const top = [['a.js:1 messen', 90], ['a.js:2 (anonym)', 50], ['b.js:3 (anonym)', 20], ['(nativ) (anonym)', 5], ['c.js:4 verdopple', 1]]
assert.equal(anonymeZaehlen(top), 2, 'native Einträge zählen nicht')
assert.equal(anonymeZaehlen([]), 0)
const z = { median: 1, spanne: [1, 1] }
const zusammen = { fcp: z, tbt: z, start: z, nachladen: z, anzahl: z, laengster: z, laeufe: 1 }
const basis = { route: 'r', drossel: 1, listeSelektor: 's', profilLaeufe: 1, zusammen, ersteListeMedian: 1, zaehler: [], fremdAbgebrochen: 0 }
assert.ok(bericht({ ...basis, top }).includes('Unaufgelöst: 2 von 5 Einträgen stehen als „(anonym)“ da'))
assert.ok(bericht({ ...basis, top: [['a.js:1 messen', 90]] }).includes('Unaufgelöst: 0 von 1 Einträgen stehen als „(anonym)“ da'))
assert.ok(!bericht({ ...basis, top: [] }).includes('Unaufgelöst'), 'ohne Profil keine Zeile')

// --- Verdrahtung: der Kartenleser des Messwerkzeugs löst über quellName auf (der Browserteil selbst läuft nicht in der Kette)
const messen = readFileSync(new URL('./hauptthread-messen.mjs', import.meta.url), 'utf8')
assert.match(messen, /import \{ quellName \} from '\.\/hauptthread-quellname\.mjs'/)
assert.match(messen, /quellName\(k\.karte, k\.text, line, column\)/, 'der Kartenleser fragt quellName mit Karte, Bündeltext und Position')
console.log('hauptthread-quellname.test: ok')
