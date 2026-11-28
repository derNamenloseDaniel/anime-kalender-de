/** Test für `tools/privat-pruefung.mjs`: je Muster ein Treffer und ein Nicht-Treffer, PRIVAT_MUSTER gesetzt und leer. */
import assert from 'node:assert/strict'
import { pruefePrivat } from './privat-pruefung.mjs'

const faelle = [
  ['Mailadresse', 'Schreib an max@beispiel.de', 'Kontakt: kontakt@anime-kalender.de'],
  ['Mailadresse', 'x Max.Muster@Mail.Example.com y', 'Kontakt: KONTAKT@anime-kalender.de'],
  ['Windows-Benutzerpfad', 'Datei C:\\Users\\wer\\x.md', 'Datei C:/code/ai/x.md'],
  ['Windows-Benutzerpfad', 'Datei d:/users/wer', 'Datei tools/users.mjs'],
  ['Token', 'ghp_abcdefghijklmnop1234', 'ghp_ kurz'],
  ['Token', 'gho_abcdefghijklmnop1234', 'gho_x'],
  ['Token', 'github_pat_11ABCDEFG0123456789', 'github_pat_ nur Wort'],
  ['Token', 'Schlüssel sk-abcdefghijklmnop1234', 'task-abc ist ein Name'],
  ['Token', 'Authorization: Bearer abc123def456', 'Bearer-Token-Regel im Text'],
  ['Token', `Hash ${'a1'.repeat(21)}`, `Commit ${'a1'.repeat(20)}`],
  ['lange Zeichenfolge', `Wert ${'aB3'.repeat(14)}`, `Pfad ${'tools/'.repeat(10)}`],
  ['Geldbetrag', 'kostet 12,50 €', 'Schritt 12, dann 13'],
  ['Geldbetrag', 'Budget $ 40', 'Zeile mit $HOME'],
  ['Geldbetrag', 'zahlt 5 Euro', 'Euro-Raum ohne Zahl'],
  ['Geldbetrag', 'USD 30 pro Monat', 'USDA-Norm'],
]
for (const [art, treffer, sauber] of faelle) {
  assert.ok(pruefePrivat(treffer).includes(art), `Treffer ${art}: ${treffer}`)
  assert.ok(!pruefePrivat(sauber).includes(art), `Nicht-Treffer ${art}: ${sauber}`)
}

assert.deepEqual(pruefePrivat(`Wert ${'xyZ'.repeat(15)}`), [], 'lange Folge ohne Ziffer ist Prosa, kein Schlüssel')

// PRIVAT_MUSTER: gesetzt trifft (wörtlich, ohne Groß-/Kleinschreibung), leer oder fehlend nicht.
assert.deepEqual(pruefePrivat('Der Zugang zu Geheimprojekt X', 'geheimprojekt, anderes'), ['eigenes Muster'])
assert.deepEqual(pruefePrivat('Der Zugang zu Geheimprojekt X', ''), [])
assert.deepEqual(pruefePrivat('Der Zugang zu Geheimprojekt X'), [])
assert.deepEqual(pruefePrivat('a.b', 'a.b,'), ['eigenes Muster'], 'wörtlich: Punkt ist kein Regex')
assert.deepEqual(pruefePrivat('axb', 'a.b'), [])
assert.deepEqual(pruefePrivat('nichts Auffälliges', ' , '), [], 'leere Einträge zählen nicht')

// Die Ausgabe nennt nur die Art, nie den Text.
assert.ok(!JSON.stringify(pruefePrivat('max@beispiel.de ghp_abcdefghijklmnop1234')).includes('beispiel'))
console.log('privat-pruefung: ok')
