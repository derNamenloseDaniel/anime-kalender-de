/**
 * Sammelzeilen nur als eigenes „Bilanz:“, nie aus Zitaten (Zug-Halt 20.12.2026, Probekette 50678807148): Fix-PR 7627 zitierte in seiner Beschreibung
 * „Datenbilanz: 290 Titel unerklärt (sprache)“; die Fahrt las daraus 290 Titel Sprache und summierte mit PR 7503 zu 585 statt 295.
 */
import assert from 'node:assert/strict'
import { sammelzeilen, frachtSammelSummen } from './pr-datenbilanz-erklaeren.mjs'

const BESCHREIBUNG_7627 =
  '## Anlass\n\nSeit 20.12.2026 19:55 steht der Zug, weil die Fahrt 853fae90c rot ist: „Datenbilanz: 290 Titel unerklärt (sprache)“. Die Fahrt misst 295 Titel mit geänderter Sprache. Das ist genau die Zahl in der Sammelzeile von PR 7503 („Bilanz: 295 Titel ändern Sprache“).\n'
const BESCHREIBUNG_7503 = '## Bilanz\n\nBilanz: 295 Titel ändern Sprache\n'
const zahlen = (text) => sammelzeilen(text).map((s) => `${s.n} ${s.art}`)

assert.deepEqual(zahlen(BESCHREIBUNG_7627), [], 'Zitate in der Beschreibung von 7627 sind keine Sammelzeilen')
assert.deepEqual(zahlen('Datenbilanz: 290 Titel unerklärt (sprache)'), [], '„Datenbilanz:“ ist kein eigenes „Bilanz:“')
assert.deepEqual(zahlen('::error::Datenbilanz: 306 Titel ändern Sprache'), [], 'Fehlermeldung der Bilanz zählt nicht')
assert.deepEqual(zahlen('> Bilanz: 294 Titel ändern Sprache'), [], 'Markdown-Zitatzeile zählt nicht')
assert.deepEqual(zahlen('Der Bot schrieb "Bilanz: 294 Titel ändern Sprache"'), [], 'Zitat in Anführungszeichen zählt nicht')
for (const davor of ['x', 'ä', '7', '_', '„', '“', '"', "'", '`', '(', '«', '»', '‚', '‘']) {
  assert.deepEqual(zahlen(`Text ${davor}Bilanz: 5 Titel ändern Sprache`), [], `„${davor}“ direkt vor Bilanz macht ein Zitat`)
}

assert.deepEqual(zahlen(BESCHREIBUNG_7503), ['295 sprache'], 'Sammelzeile am Zeilenanfang zählt')
assert.deepEqual(zahlen('- Bilanz: 12 Titel verlieren Weg'), ['12 weg'], 'Sammelzeile als Listenpunkt zählt')
assert.deepEqual(zahlen('Nachtrag: Bilanz: 3 Titel verlieren Händler-Weg'), ['3 weg'], 'Sammelzeile nach „Nachtrag:“ zählt weiter')
assert.deepEqual(zahlen('Kennungen: 1000, 1001. Bilanz: 58 Titel verlieren Händler-Weg'), ['58 weg'], 'Sammelzeile nach Satzende zählt weiter')
assert.deepEqual(zahlen('> Zitat\nBilanz: 7 Titel ändern Sprache'), ['7 sprache'], 'Zeile nach einer Zitatzeile zählt')
assert.deepEqual(zahlen('Ergebnis -> Bilanz: 9 Titel ändern Sprache'), ['9 sprache'], '„>“ mitten in der Zeile macht keine Zitatzeile')

const summen = frachtSammelSummen([
  { nr: 7503, text: BESCHREIBUNG_7503, beschreibung: BESCHREIBUNG_7503 },
  { nr: 7627, text: BESCHREIBUNG_7627, beschreibung: BESCHREIBUNG_7627 },
])
assert.deepEqual(summen.map((g) => `${g.art} ${g.summe} ${g.prs.join('+')}`), ['sprache 295 7503'], 'Fahrt mit 7503 und 7627: Summe 295, nicht 585')

console.log('pr-datenbilanz-zitat.test: ok')
