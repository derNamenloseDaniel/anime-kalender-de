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
  ['Geldbetrag', 'Budget $ 40,00', 'Zeile mit $HOME'],
  // A1: weitere Pfadformen, URL-kodiert
  ['Windows-Benutzerpfad', 'Datei /c/Users/wer/x.md', 'Datei /c/code/ai/x.md'],
  ['Windows-Benutzerpfad', 'Datei /Users/wer/x.md', 'Datei docs/Users/wer/x.md'],
  ['Windows-Benutzerpfad', 'Datei /home/wer/x.md', 'Datei src/home/wer/x.md'],
  ['Windows-Benutzerpfad', 'Datei C%3A%5CUsers%5Cwer%5Cx.md', 'Datei C%3A%5Ccode%5Cx.md'],
  ['Windows-Benutzerpfad', 'Datei %2FUsers%2Fwer', 'Datei %2Ftmp%2Fwer'],
  ['Windows-Benutzerpfad', 'Datei %2Fhome%2Fwer%2Fx', 'Datei %ZZhome kaputt'],
  // A2: Mail kodiert
  ['Mailadresse', 'max%40beispiel.de', 'kontakt%40anime-kalender.de'],
  ['Mailadresse', 'max＠beispiel.de', 'kontakt＠anime-kalender.de'],
  // A3: Falsch-Positive
  ['Geldbetrag', 'kostet $12.50', 'sed s/x/$1/ und $1 im Text'],
  ['Geldbetrag', 'kostet $1,299.00', 'Muster ^\\d+$ endet'],
  ['Geldbetrag', 'kostet 1.299 $', 'Hinweis: $2 ist ein Rückverweis'],
  ['lange Zeichenfolge', `Wert ${'aB3'.repeat(14)}`, 'Name getAnimeTitelFuerKalenderEintragMitStaffel2Und3Und4'],
  ['lange Zeichenfolge', `Wert ${'aB3'.repeat(14)}`, `Pfad ${'pipeline/lib/Ab1/'.repeat(5)}`],
  ['Token', 'Authorization: Bearer abc123def456', 'Bearer authentication genügt hier'],
  // A4: JWT und AWS
  ['Token', 'jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl', 'zwei Teile eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0 nur'],
  ['Windows-Benutzerpfad', 'Datei /home/wer/x', 'Ordner /home/ und /Users/ allein'],
  ['Mailadresse', 'max％４０beispiel.de', 'kontakt％４０anime-kalender.de'],
  ['Geldbetrag', 'Preis €12', 'Das Zeichen € steht allein'],
  ['Mailadresse', 'max%EF%BC%A0beispiel.de', 'Gr%E4%DFe ohne Adresse'],
  ['lange Zeichenfolge', 'Wert abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMN1234', 'Name getAnimeTitelFuerKalenderEintragMitStaffel2Und3Und4'],
  ['lange Zeichenfolge', `Wert ${'aB3'.repeat(14)}`, 'Name git-commit-Ab1-pipeline-Cd2-lib-Ef3-wissen-Gh4-docs-Ij5-x_y_Kl6'],
  ['Token', 'Key AKIAIOSFODNN7EXAMPLE', 'Key AKIAIOSFODNN7EXAMPL'],
  ['Token', 'Key ASIAIOSFODNN7EXAMPLE', 'Key AKIAIOSFODNN7EXAMPLE9X'],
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

// Kaputte Prozentfolge (ungültiges UTF-8) lässt die Prüfung weiterlaufen.
assert.deepEqual(pruefePrivat('Gr%E4%DFe max@beispiel.de'), ['Mailadresse'])

// Die Ausgabe nennt nur die Art, nie den Text.
assert.ok(!JSON.stringify(pruefePrivat('max@beispiel.de ghp_abcdefghijklmnop1234')).includes('beispiel'))
console.log('privat-pruefung: ok')
