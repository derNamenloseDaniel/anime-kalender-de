/**
 * Test für tools/hauptthread-messen.mjs (Hauptthread-Last ohne Server): prüft die reine Auswertung in hauptthread-auswertung.mjs mit
 * Fixture-Daten in der Form der Chrome-Schnittstellen (Long-Task-Einträge [start, dauer], Profiler.stop-Profil, takePreciseCoverage),
 * ohne Browser und ohne Netz. Der Browserteil (Routen, Drosselung, Beobachter) ist mit einem echten Lauf im PR belegt.
 * Soll: TBT zählt nur Long Tasks ab FCP und nur den Teil über 50 ms; Phasen trennen an der ersten Liste; Median/Spanne;
 * Eigenzeit je Funktion nur im Fenster ab FCP, Leerlauf ausgenommen; Quellkarte bildet Bündelstelle auf Datei:Zeile ab;
 * Aufrufzähler summiert nach Bündel- oder Quellname; Kommandozeile lehnt Unsinn ab.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TraceMap, originalPositionFor } from '@jridgewell/trace-mapping'
import {
  argsLesen, aufrufZaehler, bericht, blockZeit, eigenzeiten, funktionsName, laeufeZusammen, laufKennzahlen, median, nameOffset, offsetZuStelle,
  phasen, profileMedian, quelleKurz, routeHash, spanne, spitzen, tbt,
} from './hauptthread-auswertung.mjs'
import { speicherBeschreibung, speicherPruefen, speicherSetzen } from './hauptthread-speicher.mjs'

// --- TBT und Blockierzeit
assert.equal(blockZeit(49), 0)
assert.equal(blockZeit(50), 0)
assert.equal(blockZeit(51), 1)
const lt = [[100, 300], [150, 60], [200, 120], [1500, 80], [2500, 51]]
assert.equal(tbt(lt, 150), 10 + 70 + 30 + 1, 'Start genau auf FCP zählt mit, davor nicht')
assert.equal(tbt(lt, 0), 250 + 10 + 70 + 30 + 1)
assert.equal(tbt(lt, 150, 1500), 80, 'bis ist ausschließlich')
assert.equal(tbt([], 0), 0)

// --- Median und Spanne
assert.equal(median([5, 1, 3]), 3)
assert.equal(median([4, 1, 3, 10]), 3.5)
assert.equal(median([]), 0)
assert.deepEqual(spanne([4, 1, 3]), [1, 4])
assert.deepEqual(spanne([]), [0, 0])

// --- Phasen: Start bis erste Liste, danach Nachladen
assert.deepEqual(phasen(lt, 150, 1500), { start: 80, nachladen: 31 }, 'Task genau auf der Grenze gehört zum Nachladen')
assert.deepEqual(phasen(lt, 150, 1000), { start: 80, nachladen: 31 })
assert.deepEqual(phasen(lt, 150, 0), { start: 111, nachladen: 0 }, 'Liste nie erschienen: alles Start')
assert.deepEqual(phasen(lt, 150, null), { start: 111, nachladen: 0 })

// --- Lauf und mehrere Läufe
const l1 = laufKennzahlen({ langeAufgaben: lt, fcp: 150, ersteListe: 1000 })
assert.deepEqual(l1, { fcp: 150, ersteListe: 1000, tbt: 111, start: 80, nachladen: 31, anzahl: 4, laengster: 120 })
assert.equal(laufKennzahlen({ langeAufgaben: lt, fcp: 150, ersteListe: 0 }).ersteListe, null)
const l2 = laufKennzahlen({ langeAufgaben: [[300, 90]], fcp: 200, ersteListe: 250 })
const l3 = laufKennzahlen({ langeAufgaben: [[300, 70], [900, 200]], fcp: 100, ersteListe: 500 })
const z = laeufeZusammen([l1, l2, l3])
assert.equal(z.laeufe, 3)
assert.deepEqual(z.tbt, { median: 111, spanne: [40, 170] })
assert.deepEqual(z.nachladen.spanne, [31, 150])
assert.equal(z.anzahl.median, 2)

// --- Quellkarte: Bündelstelle → Datei:Zeile Name (echte TraceMap, handgeschriebene Karte: Zeile 1 Spalte 0 → ../shared/a.ts:1 „addDays“)
const karte = new TraceMap({ version: 3, sources: ['../shared/a.ts', '../../node_modules/react-dom/x.js'], names: ['addDays'], mappings: 'AAAAA;ACCA', file: 'i.js' })
const nachschlagen = (datei, line, column) => (datei === '/assets/i.js' ? originalPositionFor(karte, { line, column }) : null)
assert.equal(quelleKurz('../../node_modules/react-dom/x.js'), 'npm:react-dom/x.js')
assert.equal(quelleKurz('../shared/a.ts'), 'shared/a.ts')
assert.equal(funktionsName({ url: 'http://anime.test/assets/i.js?v=1', functionName: 'Ne', lineNumber: 0, columnNumber: 0 }, nachschlagen), 'shared/a.ts:1 addDays')
assert.equal(funktionsName({ url: 'http://anime.test/assets/i.js', functionName: 'Zz', lineNumber: 1, columnNumber: 0 }, nachschlagen), 'npm:react-dom/x.js:2 Zz', 'ohne Namen in der Karte bleibt der Bündelname')
assert.equal(funktionsName({ url: 'http://anime.test/assets/andere.js', functionName: 'f', lineNumber: 6, columnNumber: 3 }, nachschlagen), 'andere.js:7 f', 'ohne Karte: Bündelstelle')
assert.equal(funktionsName({ url: 'http://anime.test/assets/i.js', functionName: 'q', lineNumber: 9, columnNumber: 0 }, nachschlagen), 'i.js:10 q', 'Stelle ohne Eintrag in der Karte: Bündelstelle')
assert.equal(funktionsName({ url: '', functionName: 'appendChild' }, nachschlagen), '(nativ) appendChild')
assert.equal(funktionsName({ url: '', functionName: '' }, nachschlagen), '(nativ) (anonym)')

// --- V8-Profil → Eigenzeit je Funktion im Fenster (Form von Profiler.stop: nodes, samples, timeDeltas in µs)
const profil = {
  startTime: 1_000_000,
  endTime: 1_006_000,
  nodes: [
    { id: 1, callFrame: { functionName: '(root)', url: '' } },
    { id: 2, callFrame: { functionName: 'Ne', url: 'http://anime.test/assets/i.js', lineNumber: 0, columnNumber: 0 } },
    { id: 3, callFrame: { functionName: 'g', url: 'http://anime.test/assets/andere.js', lineNumber: 4, columnNumber: 1 } },
    { id: 4, callFrame: { functionName: '(idle)', url: '' } },
  ],
  samples: [2, 3, 2, 4, 3],
  timeDeltas: [1000, 2000, 1000, 1000, 1000],
}
// Profil endet bei Seitenzeit 106 → Start 100; Proben bei 101 (Ne, 2 ms bis zur nächsten), 103 (g), 104 (Ne), 105 (idle), 106 (g)
const alle = eigenzeiten(profil, 106, nachschlagen)
assert.deepEqual([...alle], [['shared/a.ts:1 addDays', 3], ['andere.js:5 g', 2]], 'Leerlauf zählt nicht, Dauer = Abstand zur nächsten Probe')
const ab = eigenzeiten(profil, 106, nachschlagen, 104)
assert.deepEqual([...ab], [['shared/a.ts:1 addDays', 1], ['andere.js:5 g', 1]], 'Fenster ab 104: die Probe bei 104 zählt mit, davor nicht')
assert.equal(eigenzeiten(profil, 106, nachschlagen, 0, 104).get('shared/a.ts:1 addDays'), 2, 'bis ist ausschließlich')
const ab102 = eigenzeiten(profil, 106, nachschlagen, 102)
assert.deepEqual([ab102.get('shared/a.ts:1 addDays'), ab102.get('andere.js:5 g')], [1, 2], 'Probe bei 101 liegt vor dem Fenster ab 102 (Zeit = Summe der Abstände bis zu ihr)')
assert.deepEqual(spitzen(new Map([['b', 5], ['a', 5], ['c', 9], ['d', 1]]), 3), [['c', 9], ['a', 5], ['b', 5]], 'gleich → nach Name')
const med = profileMedian([new Map([['a', 10], ['b', 4]]), new Map([['a', 20]]), new Map([['a', 30], ['b', 6]])])
assert.deepEqual([...med], [['a', 20], ['b', 4]], 'fehlt ein Lauf, zählt er als 0')

// --- Precise Coverage → Aufrufzähler
const text = 'var x=1;\nfunction Ne(t){return t}\nconst y=2'
assert.equal(nameOffset(text, 9), 18, 'springt hinter „function “')
assert.equal(nameOffset('async function*  Q(){}', 0), 17)
assert.equal(nameOffset(text, 0), 0, 'keine Deklaration: Offset bleibt')
// Pfeilfunktionen: Offset zeigt auf Parameter/Klammer/async, Ziel ist der Beginn der Kennung davor (Soll-Literale = Bündelform von vite)
const pf = 'var a;const qc=t=>{return t},Ab=(x,y)=>x+y,Cd=async(z)=>z,Ef=async z=>z;o={gh:(a=f(1))=>a,ij:t=>t};k(t=>t);let lm = (q) => q'
const stelle = (s) => pf.indexOf(s)
assert.equal(nameOffset(pf, stelle('t=>{return')), stelle('qc='), 'const-Pfeil ohne Klammer: auf die Kennung')
assert.equal(nameOffset(pf, stelle('(x,y)')), stelle('Ab='), 'const-Pfeil mit Klammer')
assert.equal(nameOffset(pf, stelle('async(z)')), stelle('Cd='), 'async-Pfeil mit Klammer (Offset auf async)')
assert.equal(nameOffset(pf, stelle('async z')), stelle('Ef='), 'async-Pfeil ohne Klammer')
assert.equal(nameOffset(pf, stelle('(a=f(1))')), stelle('gh:'), 'Eigenschaft, verschachtelte Klammer im Parameter')
assert.equal(nameOffset(pf, stelle('t=>t}')), stelle('ij:'), 'Eigenschaft ohne Klammer')
assert.equal(nameOffset(pf, stelle('(q) =>')), stelle('lm ='), 'let mit Leerzeichen um = und =>')
assert.equal(nameOffset(pf, stelle('t=>t);')), stelle('t=>t);'), 'anonym (Argument) bleibt anonym')
assert.equal(nameOffset(pf, stelle('var a')), stelle('var a'), 'keine Pfeilfunktion: Offset bleibt')
assert.equal(nameOffset('u=(1)+2', 2), 2, 'Klammer nach = ohne Pfeil: Offset bleibt')
assert.deepEqual(offsetZuStelle(text, 18), { line: 1, column: 9 })
assert.deepEqual(offsetZuStelle(text, 3), { line: 0, column: 3 })
const abdeckung = [
  { url: '', functions: [{ functionName: 'addDays', ranges: [{ startOffset: 0, endOffset: 5, count: 99 }] }] },
  {
    url: 'http://anime.test/assets/i.js',
    functions: [
      { functionName: 'Ne', ranges: [{ startOffset: 0, endOffset: 5, count: 7 }] },
      { functionName: 'addDays', ranges: [{ startOffset: 0, endOffset: 5, count: 3 }] },
      { functionName: 'Ne', ranges: [{ startOffset: 0, endOffset: 5, count: 0 }] },
      { functionName: '', ranges: [{ startOffset: 0, endOffset: 5, count: 50 }] },
      { functionName: 'andere', ranges: [{ startOffset: 40, endOffset: 5, count: 4 }] },
    ],
  },
]
const zaehler = aufrufZaehler(abdeckung, ['addDays', 'andere', 'fehlt'], nachschlagen, (u, o) => ({ line: o === 0 ? 0 : 5, column: 0 }))
assert.deepEqual(zaehler.map((e) => [e.name, e.aufrufe]), [['addDays', 10], ['andere', 4], ['fehlt', 0]], 'Quellname und Bündelname zählen, count 0, leerer Name und leere Adresse nicht')
assert.equal(zaehler[0].stellen.length, 2)
assert.equal(aufrufZaehler(abdeckung, ['Ne'], () => null, () => null)[0].aufrufe, 7, 'Bündelname genügt ohne Karte')

// --- Kommandozeile
const e = argsLesen(['dist'])
assert.deepEqual([e.dist, e.route, e.laeufe, e.drossel, e.profilLaeufe, e.json, e.zaehle], ['dist', 'kalender', 5, 4, 1, false, []])
const e2 = argsLesen(['d', '--laeufe', '3', '--drossel', '6', '--zaehle', 'a, b,,c', '--json', '--route', 'datenbank', '--grenze', '900'])
assert.deepEqual([e2.laeufe, e2.drossel, e2.zaehle, e2.json, e2.route, e2.grenze], [3, 6, ['a', 'b', 'c'], true, 'datenbank', 900])
assert.match(argsLesen([]).fehler, /dist/)
assert.match(argsLesen(['d', '--unsinn']).fehler, /unbekannter Schalter/)
assert.match(argsLesen(['d', '--laeufe']).fehler, /braucht einen Wert/)
assert.match(argsLesen(['d', '--laeufe', 'x']).fehler, /Zahl erwartet/)
assert.match(argsLesen(['d', '--laeufe', '-1']).fehler, /Zahl erwartet/)
assert.match(argsLesen(['d', '--laeufe', '0']).fehler, /mindestens 1/)
assert.match(argsLesen(['d', 'e']).fehler, /zu viele/)
assert.match(argsLesen(['d', '--route', 'titel']).fehler, /--titel/)
assert.equal(routeHash('kalender'), '#/woche')
assert.equal(routeHash('datenbank'), '#/datenbank')
assert.equal(routeHash('titel', 'a b'), '#/datenbank?t=a%20b')
assert.equal(routeHash('#/news'), '#/news')
assert.equal(routeHash('saison'), '#/saison')

// --- Bericht
const text2 = bericht({
  route: '#/woche',
  drossel: 4,
  listeSelektor: '.ak-oeffnen',
  profilLaeufe: 1,
  zusammen: z,
  ersteListeMedian: 500,
  top: [['shared/a.ts:1 addDays', 12.4]],
  zaehler: [{ name: 'addDays', aufrufe: 15813, stellen: [] }],
  fremdAbgebrochen: 3,
})
for (const teil of ['3 Läufe', '4× gedrosselt', 'TBT nach FCP', '111 ms', '40–170', 'Phase Start', 'Phase Nachladen', 'shared/a.ts:1 addDays', '15813  addDays', 'nach außen gegangen: 0', 'Median 500 ms']) {
  assert.ok(text2.includes(teil), `Bericht enthält „${teil}“`)
}
assert.ok(bericht({ route: 'r', drossel: 1, listeSelektor: 's', profilLaeufe: 0, zusammen: z, ersteListeMedian: null, top: [], zaehler: [], fremdAbgebrochen: 0 }).includes('nie erschienen'))

// --- Speicher eines wiederkehrenden Besuchers (--speicher)
assert.equal(argsLesen(['d']).speicher, null, 'ohne Schalter: leerer Speicher')
assert.equal(argsLesen(['d', '--speicher', 'x.json']).speicher, 'x.json')
assert.match(argsLesen(['d', '--speicher']).fehler, /braucht einen Wert/)
assert.deepEqual(speicherPruefen('{"a":"1","_n":"Anmerkung","b":"[1,2]"}').paare, [['a', '1'], ['b', '[1,2]']], '_-Schlüssel sind Anmerkungen')
assert.match(speicherPruefen('{kaputt', 'k.json').fehler, /^k\.json: kein gültiges JSON/)
assert.match(speicherPruefen('[]').fehler, /erwartet ein Objekt/)
assert.match(speicherPruefen('null').fehler, /erwartet ein Objekt/)
assert.match(speicherPruefen('{"a":[1]}').fehler, /Wert von „a“ muss ein Text sein .*bekam object/)
assert.match(speicherPruefen('{"a":null}').fehler, /bekam null/)
assert.match(speicherPruefen('{"":"x"}').fehler, /leerer Schlüssel/)
assert.match(speicherPruefen('{"_n":"x"}').fehler, /kein Schlüssel zu setzen/)
assert.match(speicherPruefen(JSON.stringify({ a: 'x'.repeat(200_001) })).fehler, /zu groß/)
assert.match(speicherPruefen(JSON.stringify(Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`k${i}`, 'x'])))).fehler, /201 Schlüssel/)
assert.equal(speicherPruefen(JSON.stringify(Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`k${i}`, 'x'])))).paare.length, 200, 'genau 200 Schlüssel gehen noch')
assert.equal(speicherPruefen(JSON.stringify({ a: 'x'.repeat(200_000) })).paare.length, 1, 'genau 200000 Zeichen gehen noch')
assert.equal(speicherBeschreibung('x.json', null), null)
assert.deepEqual(speicherBeschreibung('x.json', [['a', '1'], ['b', '2']]), { datei: 'x.json', schluessel: ['a', 'b'] })
{
  const ablage = new Map([['vorhanden', 'alt']])
  globalThis.localStorage = { getItem: (k) => ablage.get(k) ?? null, setItem: (k, v) => void ablage.set(k, v) }
  speicherSetzen([['vorhanden', 'neu'], ['frisch', 'x']])
  assert.deepEqual([...ablage], [['vorhanden', 'alt'], ['frisch', 'x']], 'setzt nur fehlende Schlüssel, überschreibt nichts')
  globalThis.localStorage = { getItem: () => { throw new Error('gesperrt') }, setItem: () => undefined }
  speicherSetzen([['a', '1']]) // wirft nicht
  delete globalThis.localStorage
}
const vorlage = speicherPruefen(readFileSync(new URL('./hauptthread-speicher-wiederkehrer.json', import.meta.url), 'utf8'), 'Vorlage')
assert.ok(!vorlage.fehler, `Vorlage gültig: ${vorlage.fehler}`)
const vp = Object.fromEntries(vorlage.paare.filter(([k]) => k !== 'theme').map(([k, v]) => [k, JSON.parse(v)]))
assert.ok(Object.keys(vp.gesehenBis).length >= 30, 'Vorlage: mindestens 30 „gesehen“-Einträge')
assert.ok(vp.favorites.length >= 10 && vp.favorites.every((id) => id in vp.gesehenBis), 'Vorlage: 10 Favoriten, alle auch gesehen')
assert.ok(vp.hidden.every((id) => !vp.favorites.includes(id)), 'Vorlage: keine Kennung zugleich ausgeblendet und Favorit')
assert.ok(Object.keys(vp['favorites:seit']).every((id) => vp.favorites.includes(Number(id))), 'Datum nur zu Favoriten')
assert.ok(bericht({ route: 'r', drossel: 1, listeSelektor: 's', profilLaeufe: 0, zusammen: z, ersteListeMedian: 1, top: [], zaehler: [], fremdAbgebrochen: 0, speicher: { datei: 'v.json', schluessel: ['a', 'b'] } }).includes('Speicher: v.json (2 Schlüssel: a, b)'))
assert.ok(bericht({ route: 'r', drossel: 1, listeSelektor: 's', profilLaeufe: 0, zusammen: z, ersteListeMedian: 1, top: [], zaehler: [], fremdAbgebrochen: 0, speicher: null }).includes('Speicher: leer'))

console.log('hauptthread-messen.test: ok')

// --- Verdrahtung des Browserteils (Quelltext): nutzt die getestete Auswertung, kein Server, kein Fenster, kein Netz nach außen
const quelle = readFileSync(new URL('./hauptthread-messen.mjs', import.meta.url), 'utf8').replace(/^\/\*\*[\s\S]*?\*\/\n/, '').replace(/^\s*\/\/.*$/gm, '')
assert.match(quelle, /from '\.\/hauptthread-auswertung\.mjs'/, 'hauptthread-messen.mjs rechnet nur über die Auswertung')
assert.match(quelle, /addInitScript\(speicherSetzen, einst\.paare\)/, 'der geprüfte Speicher wird vor dem ersten Laden gesetzt')
assert.match(quelle, /page\.route\('\*\*\/\*'/)
assert.match(quelle, /headless: true/)
assert.match(quelle, /route\.abort\(\)/, 'fremde Adressen werden abgebrochen')
assert.doesNotMatch(quelle, /\.listen\(|createServer|headless: false|\bfetch\(/, 'kein Server, kein Fenster, kein eigener Abruf')
console.log('hauptthread-messen.test: Verdrahtung ok')
