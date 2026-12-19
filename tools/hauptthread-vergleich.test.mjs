/**
 * Test für tools/hauptthread-vergleich.mjs (Wechselbetrieb A/B der Hauptthread-Messung): prüft die reine Rechnung in
 * hauptthread-vergleich-rechnen.mjs gegen Soll-Literale, ohne Browser. Jede Urteilsart (besser, schlechter, Rauschen, Gleichstand)
 * ist mit TBT und mit zwei Funktionen belegt. Der Browserteil (Läufe von hauptthread-messen) ist mit einem echten Paar im PR belegt.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { argsLesen, bericht, eigenzeitSumme, kennzahlen, messArgs, paarWerte, reihenfolge, schwelle, urteil, vergleiche } from './hauptthread-vergleich-rechnen.mjs'

// --- Reihenfolge wechselt je Paar
assert.deepEqual(reihenfolge(0), ['a', 'b'])
assert.deepEqual(reihenfolge(1), ['b', 'a'])
assert.deepEqual(reihenfolge(2), ['a', 'b'])
assert.deepEqual(reihenfolge(5), ['b', 'a'])

// --- Schwelle des Vorzeichentests (einseitig, p <= 1/16): 6 von 7 ist die Vorgabe
assert.equal(schwelle(3), null, 'bei 3 Paaren ist kein Urteil möglich')
assert.equal(schwelle(4), 4)
assert.equal(schwelle(5), 5)
assert.equal(schwelle(6), 6)
assert.equal(schwelle(7), 6)
assert.equal(schwelle(8), 7)
assert.equal(schwelle(9), 8)
assert.equal(schwelle(10), 8)

// --- Urteil aus den Differenzen B−A
assert.equal(urteil([-5, -5, -5, -5, -5, -5, 100]), 'besser', '6 von 7 reichen')
assert.equal(urteil([-5, -5, -5, -5, -5, 3, 100]), 'im Rauschen', '5 von 7 reichen nicht')
assert.equal(urteil([-5, -5, -5, -5, -5, -5, 0]), 'besser', 'ein Gleichstand zählt nicht gegen, aber auch nicht dafür')
assert.equal(urteil([-5, -5, -5, -5, -5, 0, 0]), 'im Rauschen')
assert.equal(urteil([7, 7, 7, 7, 7, 7, -1]), 'schlechter')
assert.equal(urteil([7, 7, 7, 7, 7, 0, -1]), 'im Rauschen')
assert.equal(urteil([0, 0, 0, 0, 0, 0, 0]), 'im Rauschen')
assert.equal(urteil([-1, -1, -1]), 'im Rauschen', 'zu wenige Paare')
assert.equal(urteil([]), 'im Rauschen')

// --- Eigenzeit je Funktion: Summe über alle Stellen mit gleichem Namen (Zeilen unterscheiden sich je Bau)
const top = [['src/a.ts:10 messen', 100], ['src/b.ts:50 messen', 20], ['src/c.ts:1 messenX', 5], ['src/d.ts:3 jetztBerlin', 7], ['(nativ) (anonym)', 2]]
assert.equal(eigenzeitSumme(top, 'messen'), 120)
assert.equal(eigenzeitSumme(top, 'jetztBerlin'), 7)
assert.equal(eigenzeitSumme(top, 'fehlt'), 0)
assert.equal(eigenzeitSumme([['messen', 4], ['x.ts:1 messen', 6]], 'messen'), 10, 'Name ohne Stelle zählt auch')
assert.equal(eigenzeitSumme(top, 'src/a.ts:10 messen'), 100, 'ganzer Schlüssel zählt auch')
const namenlos = [['home/x/web/reihen-spur.tsx:37 (anonym)', 76], ['home/x/web/reihen-spur.tsx:79 (anonym)', 4], ['home/x/web/andere.tsx:5 (anonym)', 9], ['home/x/web/xreihen-spur.tsx:1 (anonym)', 3]]
assert.equal(eigenzeitSumme(namenlos, 'reihen-spur.tsx (anonym)'), 80, 'Datei und Name ohne Zeile, nur ganze Dateinamen')
assert.equal(eigenzeitSumme(namenlos, '(anonym)'), 92, 'nur der Name: alle Dateien')
assert.equal(eigenzeitSumme(namenlos, 'andere.tsx (anonym)'), 9)
assert.equal(eigenzeitSumme([['x/messen', 5]], 'messen'), 0, 'ein Pfad ohne Stelle ist kein Funktionsname')

// --- Messergebnis von hauptthread-messen --json → Werte eines Laufs
const erg = (tbtMedian, topListe) => ({ zusammen: { tbt: { median: tbtMedian, spanne: [0, 9] } }, top: topListe })
assert.deepEqual(paarWerte(erg(812, top), ['messen', 'jetztBerlin']), { tbt: 812, funktionen: { messen: 120, jetztBerlin: 7 } })
assert.deepEqual(paarWerte(erg(0, []), []), { tbt: 0, funktionen: {} })

// --- Fixtures: 7 Paare, je Reihe a (Bau A) und b (Bau B)
const paare = (tbtA, tbtB, messenA, messenB, jetztA, jetztB) =>
  tbtA.map((t, i) => ({ a: { tbt: t, funktionen: { messen: messenA[i], jetztBerlin: jetztA[i] } }, b: { tbt: tbtB[i], funktionen: { messen: messenB[i], jetztBerlin: jetztB[i] } } }))
const A1 = [1000, 1100, 900, 1200, 1000, 1050, 980]
const B1 = [600, 700, 650, 800, 500, 900, 950]
const M_A = [167, 209, 180, 190, 170, 200, 175]
const M_B = [5, 6, 4, 5, 6, 3, 5]
const J_A = [76, 127, 90, 100, 80, 110, 95]
const J_B = [16, 18, 15, 17, 16, 18, 14]

// klar besser: alle drei Kennzahlen in allen 7 Paaren B<A
const besser = vergleiche(paare(A1, B1, M_A, M_B, J_A, J_B))
assert.deepEqual(besser[0], { name: 'TBT', diffs: [-400, -400, -250, -400, -500, -150, -30], median: -400, spanne: [-500, -30], besser: 7, schlechter: 0, gleich: 0, paare: 7, urteil: 'besser' })
assert.equal(besser[1].name, 'messen')
assert.deepEqual(besser[1].diffs, [-162, -203, -176, -185, -164, -197, -170])
assert.equal(besser[1].median, -176)
assert.deepEqual(besser[1].spanne, [-203, -162])
assert.equal(besser[1].urteil, 'besser')
assert.equal(besser[2].name, 'jetztBerlin')
assert.equal(besser[2].median, -81)
assert.equal(besser[2].besser, 7)
assert.equal(besser[2].urteil, 'besser')

// klar schlechter: Rollen vertauscht → Vorzeichen gedreht
const schlechter = vergleiche(paare(B1, A1, M_B, M_A, J_B, J_A))
assert.deepEqual(schlechter[0], { name: 'TBT', diffs: [400, 400, 250, 400, 500, 150, 30], median: 400, spanne: [30, 500], besser: 0, schlechter: 7, gleich: 0, paare: 7, urteil: 'schlechter' })
assert.equal(schlechter[1].median, 176)
assert.equal(schlechter[1].urteil, 'schlechter')
assert.equal(schlechter[2].median, 81)
assert.equal(schlechter[2].urteil, 'schlechter')

// Rauschen: Vorzeichen gemischt
const R_A = [100, 200, 300, 400, 500, 600, 700]
const R_B = [90, 210, 290, 410, 490, 610, 700]
const rauschen = vergleiche(paare(R_A, R_B, R_A, R_B, R_B, R_A))
assert.deepEqual(rauschen[0], { name: 'TBT', diffs: [-10, 10, -10, 10, -10, 10, 0], median: 0, spanne: [-10, 10], besser: 3, schlechter: 3, gleich: 1, paare: 7, urteil: 'im Rauschen' })
assert.equal(rauschen[1].urteil, 'im Rauschen')
assert.equal(rauschen[2].urteil, 'im Rauschen')
assert.equal(rauschen[2].median, 0)

// Gleichstand: überall gleich
const gleich = vergleiche(paare(R_A, R_A, R_A, R_A, R_A, R_A))
assert.deepEqual(gleich[0], { name: 'TBT', diffs: [0, 0, 0, 0, 0, 0, 0], median: 0, spanne: [0, 0], besser: 0, schlechter: 0, gleich: 7, paare: 7, urteil: 'im Rauschen' })
assert.equal(gleich[1].gleich, 7)
assert.equal(gleich[2].urteil, 'im Rauschen')

// Der Anlass: die TBT-Spannen beider Reihen überlappen weit, Paar für Paar ist B aber besser (PR 7377: 2810/5438 gegen 2131/2400)
const A2 = [2810, 5438, 3000, 6000, 4000, 7000, 3500]
const B2 = [2131, 2400, 2500, 5000, 3000, 6000, 2900]
const anlass = vergleiche(paare(A2, B2, M_A, M_B, J_A, J_B))
assert.equal(Math.max(...B2) > Math.min(...A2), true, 'Spannen überlappen')
assert.deepEqual(anlass[0].diffs, [-679, -3038, -500, -1000, -1000, -1000, -600])
assert.equal(anlass[0].median, -1000)
assert.equal(anlass[0].urteil, 'besser')

// gerade Paarzahl: Median aus den beiden mittleren Werten; 6 von 6 reichen
const sechs = vergleiche([1, 2, 3, 4, 5, 6].map((i) => ({ a: { tbt: 100 + i, funktionen: {} }, b: { tbt: 100 + i - i * 10, funktionen: {} } })))
assert.deepEqual(sechs[0].diffs, [-10, -20, -30, -40, -50, -60])
assert.equal(sechs[0].median, -35)
assert.equal(sechs[0].urteil, 'besser')
assert.equal(sechs.length, 1, 'ohne Funktionen nur TBT')
assert.deepEqual(kennzahlen([]), ['TBT'])
assert.deepEqual(kennzahlen([{ a: { tbt: 1, funktionen: { x: 1, y: 2 } }, b: { tbt: 1, funktionen: { x: 1, y: 2 } } }]), ['TBT', 'x', 'y'])

// --- Kommandozeile
const e = argsLesen(['dist-a', 'dist-b', '--route', 'titel', '--titel', 'x-1', '--paare', '7', '--funktion', 'messen, jetztBerlin', '--json'])
assert.equal(e.distA, 'dist-a')
assert.equal(e.distB, 'dist-b')
assert.equal(e.route, 'titel')
assert.equal(e.titel, 'x-1')
assert.equal(e.paare, 7)
assert.deepEqual(e.funktion, ['messen', 'jetztBerlin'])
assert.equal(e.json, true)
const std = argsLesen(['a', 'b'])
assert.equal(std.paare, 7)
assert.equal(std.route, 'kalender')
assert.deepEqual(std.funktion, [])
assert.equal(std.json, false)
assert.match(argsLesen(['a']).fehler, /zwei dist-Ordner/)
assert.match(argsLesen(['a', 'b', 'c']).fehler, /zu viele Angaben: c/)
assert.match(argsLesen(['a', 'b', '--paare', '0']).fehler, /--paare mindestens 1/)
assert.match(argsLesen(['a', 'b', '--paare', '-1']).fehler, /Zahl erwartet/)
assert.match(argsLesen(['a', 'b', '--paare', 'x']).fehler, /--paare: Zahl erwartet, bekam „x“/)
assert.match(argsLesen(['a', 'b', '--route', 'titel']).fehler, /Route titel braucht --titel/)
assert.match(argsLesen(['a', 'b', '--paare']).fehler, /--paare braucht einen Wert/)
assert.match(argsLesen(['a', 'b', '--zufall']).fehler, /unbekannter Schalter --zufall/)

// --- Aufruf des Messwerkzeugs: ein Lauf plus ein Profil, volle Liste, JSON
assert.deepEqual(messArgs('/x/dist', { route: 'titel', titel: 'x-1', drossel: 4, dauer: 9000, speicher: null }),
  ['tools/hauptthread-messen.mjs', '/x/dist', '--route', 'titel', '--titel', 'x-1', '--drossel', '4', '--dauer', '9000', '--laeufe', '1', '--profil-laeufe', '1', '--top', '100000', '--json'])
assert.deepEqual(messArgs('d', { route: 'kalender', titel: null, drossel: 2, dauer: 5000, speicher: 's.json' }),
  ['tools/hauptthread-messen.mjs', 'd', '--route', 'kalender', '--drossel', '2', '--dauer', '5000', '--speicher', 's.json', '--laeufe', '1', '--profil-laeufe', '1', '--top', '100000', '--json'])

// --- Bericht
const text = bericht({ route: '#/datenbank?t=x-1', drossel: 4, paare: 7, kennzahlen: besser })
assert.match(text, /Hauptthread-Vergleich · #\/datenbank\?t=x-1 · 7 Paare \(A,B · B,A · A,B · B,A · A,B · B,A · A,B\) · CPU 4× gedrosselt/)
assert.match(text, /TBT\s+-400 ms\s+-500 … -30 ms\s+7\/7\s+besser/)
assert.match(text, /messen\s+-176 ms\s+-203 … -162 ms\s+7\/7\s+besser/)
assert.match(text, /Regel: besser = B kleiner als A in mindestens 6 von 7 Paaren/)
const textR = bericht({ route: 'x', drossel: 4, paare: 7, kennzahlen: rauschen })
assert.match(textR, /TBT\s+0 ms\s+-10 … 10 ms\s+3\/7\s+im Rauschen/)
assert.match(bericht({ route: 'x', drossel: 4, paare: 3, kennzahlen: [] }), /Regel: mit 3 Paaren ist kein Urteil möglich/)

// --- Aufrufer tools/hauptthread-vergleich.mjs: Fehlerwege ohne Browser (Exit 2, Text auf stderr)
const aufruf = (...args) => spawnSync(process.execPath, ['tools/hauptthread-vergleich.mjs', ...args], { encoding: 'utf8', timeout: 30_000 })
const ohneAngabe = aufruf()
assert.equal(ohneAngabe.status, 2)
assert.match(ohneAngabe.stderr, /hauptthread-vergleich: zwei dist-Ordner nötig/)
const keinBau = aufruf('gibt-es-nicht-a', 'gibt-es-nicht-b')
assert.equal(keinBau.status, 2)
assert.match(keinBau.stderr, /Bau A .*gibt-es-nicht-a: kein dist-Ordner mit index.html/)
assert.equal(aufruf('a', 'b', '--paare', '0').status, 2)

console.log('hauptthread-vergleich.test: ok')
