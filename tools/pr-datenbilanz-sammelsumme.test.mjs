/**
 * Fahrt-Sammelzeilen (Zug-Halt 18.12.2026, Kette 50291267486): PR 7146 trug „Bilanz: 423 Titel verlieren Händler-Weg“, die Fahrt maß 423 Titel mit
 * verlorenem Weg und stand mit 421 unerklärten Titeln rot. In der Fahrt zählt die SUMME der Sammelzeilen aller Unter-PRs je Art und Richtung.
 * Aufruf: node tools/pr-datenbilanz-sammelsumme.test.mjs
 */
import assert from 'node:assert/strict'
import { berichtText } from './pr-datenbilanz-bericht.mjs'
import { erklaere, frachtSammelSummen } from './pr-datenbilanz-erklaeren.mjs'

const rec = (id, art, r) => ({ id, slug: `titel-${id}x`, namen: [], arten: { [art]: { richtung: r } } })
/** Fahrt vom 18.12.: 423 Titel verlieren einen Weg, 2 Termine sind im PR-Text einzeln genannt. */
const fahrtDaten = () => [...Array.from({ length: 423 }, (_, i) => rec(1000 + i, 'weg', '-')), rec(9001, 'termin', '+'), rec(9002, 'termin', '+')]
const FAHRT_TEXT = 'Sammelfahrt. titel-9001x und titel-9002x: neue Termine.'
const sammel7146 = { nr: 7146, text: 'Amazon-EAN-Suche entfällt.\nBilanz: 423 Titel verlieren Händler-Weg' }
const andere = { nr: 7000, text: 'Nur Code, keine Daten.' }

// Basis-Beleg: mit Fix grün
const u = erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [sammel7146, andere] })
assert.equal(u.rest, 0, 'Fahrt vom 18.12.: Summe 423 = gemessen 423 → alles erklärt')
assert.equal(u.zeilen[0].grund.weg, 'PR 7146 (Sammelzeile)', '„Erklärt durch“ nennt den PR')
assert.equal(u.frachtSammel[0].passt, true)
assert.equal(u.frachtSammel[0].summe, 423)

// Ohne Sammelzeile in der Fracht bleibt es rot wie bisher (Gegenprobe zum Fix)
assert.equal(erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [andere] }).rest, 423, 'ohne Sammelzeile 423 offen')
assert.equal(erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [] }).rest, 423, 'ohne Fracht (Einzel-PR) gilt die Sammelzeile der Fahrt nicht')

// Zwei Unter-PRs: Summe zählt, beide werden genannt
const zwei = erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [{ nr: 11, text: 'Bilanz: 400 Titel verlieren Händler-Weg' }, { nr: 12, text: 'Bilanz: 23 Titel verlieren Händler-Weg' }] })
assert.equal(zwei.rest, 0, '400 + 23 = 423')
assert.equal(zwei.zeilen[0].grund.weg, 'PR 11, PR 12 (Sammelzeile)')

// Summe passt nicht: rot, Bericht nennt Zahl der Unter-PRs und gemessene Zahl
const falsch = erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [{ nr: 11, text: 'Bilanz: 400 Titel verlieren Händler-Weg' }, { nr: 12, text: 'Bilanz: 20 Titel verlieren Händler-Weg' }] })
assert.equal(falsch.rest, 423, '420 ≠ 423 → rot wie bisher')
assert.equal(falsch.frachtSammel[0].passt, false)
const bericht = berichtText(falsch)
assert.ok(bericht.includes('2 Zeilen aus 2 Unter-PRs (PR 11, PR 12), Summe 420, gemessen 423, davon offen 423: passt NICHT'), bericht)

// Richtung und Art zählen: „gewinnen“ erklärt keinen Wegfall, „Termin“ keinen Weg
assert.equal(erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [{ nr: 5, text: 'Bilanz: 423 Titel gewinnen Händler-Weg' }] }).rest, 423, 'Richtung falsch')
assert.equal(erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [{ nr: 5, text: 'Bilanz: 423 Titel ändern Termin' }] }).rest, 423, 'Art falsch')

// „oder der noch offenen“: 3 Titel einzeln genannt, Sammelzeile zählt nur den Rest
const einzelnGenannt = erklaere(fahrtDaten(), { text: `${FAHRT_TEXT} titel-1000x titel-1001x titel-1002x`, fracht: [{ nr: 7, text: 'Bilanz: 420 Titel verlieren Händler-Weg' }] })
assert.equal(einzelnGenannt.rest, 0, '420 = offene')

// Zu große Summe passt nicht (430 ≠ 423), gemischte Richtungen derselben Art werden nicht zusammengezählt
assert.equal(erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [{ nr: 5, text: 'Bilanz: 430 Titel verlieren Händler-Weg' }] }).rest, 423, 'Summe zu groß')
assert.equal(erklaere(fahrtDaten(), { text: FAHRT_TEXT, fracht: [{ nr: 5, text: 'Bilanz: 400 Titel verlieren Händler-Weg' }, { nr: 6, text: 'Bilanz: 23 Titel gewinnen Händler-Weg' }] }).rest, 423, 'Richtungen getrennt')

// Summe = alle Betroffenen gilt auch, wenn einzelne schon im Text genannt sind
assert.equal(erklaere(fahrtDaten(), { text: `${FAHRT_TEXT} titel-1000x titel-1001x titel-1002x`, fracht: [sammel7146] }).rest, 0, 'Summe = alle, drei davon einzeln genannt')

// Summenbildung allein
assert.deepEqual(frachtSammelSummen([{ nr: 1, text: 'Bilanz: 0 Titel verlieren Händler-Weg' }]), [], 'Null zählt nicht')
assert.equal(frachtSammelSummen([{ nr: 1, text: 'Bilanz: 3 Titel verlieren Händler-Weg\nBilanz: 4 Titel verlieren Händler-Weg' }])[0].summe, 7, 'zwei Zeilen eines PR')
assert.deepEqual(frachtSammelSummen([{ nr: 1, text: 'Bilanz: 3 Titel verlieren Händler-Weg\nBilanz: 4 Titel verlieren Händler-Weg' }])[0].prs, [1], 'ein PR nur einmal genannt')

// Nachträge (Zug-Halt 20.12.2026, PR 7503): Die Beschreibung gilt für ihre Art; alte Zahlen und Zitate in Kommentaren zählen nicht mit
const b7503 = 'Bilanz: 295 Titel ändern Sprache'
const k7503 = [b7503, 'Bilanz: 294 Titel ändern die Sprache', '- „Bilanz: 294 Titel ändern die Sprache“: passt NICHT', b7503].join('\n\n')
const nachtrag = frachtSammelSummen([{ nr: 7503, beschreibung: b7503, text: k7503 }])
assert.deepEqual(nachtrag.map((g) => [g.art, g.summe, g.zeilen]), [['sprache', 295, 1]], 'Beschreibung 295 gilt, Kommentare mit 294/295 zählen nicht')
// Seit 20.12.2026 (pr-datenbilanz-zitat.test.mjs) zählt das Zitat „Bilanz: 294 …“ aus dem Bot-Bericht nicht mehr: 295 + 294 + 295 statt 1178.
assert.equal(frachtSammelSummen([{ nr: 7503, text: k7503 }])[0].summe, 884, 'ohne Beschreibung (alte Form) bleibt die Summe aller eigenen Zeilen, ohne Zitat')
assert.deepEqual(frachtSammelSummen([{ nr: 1, beschreibung: 'Bilanz: 5 Titel ändern Sprache', text: 'Bilanz: 5 Titel ändern Sprache\n\nBilanz: 3 Titel verlieren Händler-Weg' }]).map((g) => [g.art, g.summe]), [['sprache', 5], ['weg', 3]], 'Kommentar mit anderer Art zählt weiter')
assert.equal(frachtSammelSummen([{ nr: 1, beschreibung: 'Nur Code.', text: 'Nur Code.\n\nBilanz: 4 Titel verlieren Händler-Weg' }])[0].summe, 4, 'Beschreibung ohne Sammelzeile: der Kommentar zählt')
assert.equal(frachtSammelSummen([{ nr: 1, beschreibung: 'Bilanz: 3 Titel verlieren Händler-Weg\nBilanz: 4 Titel verlieren Händler-Weg', text: 'x' }])[0].summe, 7, 'zwei Zeilen der Beschreibung zählen zusammen')
assert.equal(frachtSammelSummen([{ nr: 1, beschreibung: 'Bilanz: 3 Titel verlieren Händler-Weg', text: 'Bilanz: 3 Titel gewinnen Händler-Weg' }]).length, 2, 'andere Richtung im Kommentar zählt weiter')

console.log('pr-datenbilanz-sammelsumme.test.mjs: ok')
