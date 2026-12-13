/**
 * Einzelfälle für `tools/untersucher-logik.mjs` (Mutationsliste `tools/mutationen/untersucher-logik.json`): jede Entscheidung der reinen
 * Funktionen mit festen Eingaben und festen Erwartungen. Die Protokoll-Tests (`untersucher-schluessel.test.mjs`) prüfen die echten Läufe,
 * hier stehen die Grenzen, die diese Läufe nicht berühren (Farbcodes, Zeilenkopf, ⚠-Block, Leerraum, Länge der Lauf-Nummern, Schlüssellänge).
 */
import assert from 'node:assert/strict'
import { laufNummern, lesbar, normalisiere, offenesIssue, protokollZeilen, schluesselAusProtokoll, ursachenZeile, PR_FRIST_MS } from './untersucher-logik.mjs'

const KOPF = 'bauen\tSchritt\t2026-10-12T10:17:23.4035703Z '

// protokollZeilen: Farbcodes und Kopf weg, CRLF und LF trennen, nichts anderes ändert sich.
assert.deepEqual(protokollZeilen(`${KOPF}  ✖ x\x1b[0m\r\nohne Kopf\n`), ['  ✖ x', 'ohne Kopf', ''])
assert.deepEqual(protokollZeilen('\x1b[31;1mrot\x1b[0m'), ['rot'], 'Farbcode mit zwei Parametern fällt ganz weg')

// ursachenZeile: Reihenfolge Zusicherung, FEHLER:, ##[error], ⚠-Block.
assert.equal(ursachenZeile(['##[error]boom', 'FEHLER: f', '  ✖ z']), '  ✖ z', 'Zusicherung vor FEHLER und ##[error]')
assert.equal(ursachenZeile(['##[error]boom', '  ✗ z2']), '  ✗ z2', '✗ gilt wie ✖')
assert.equal(ursachenZeile(['##[error]boom', 'FEHLER: f']), 'FEHLER: f', 'FEHLER vor ##[error]')
assert.equal(ursachenZeile(['✖ ohne Einrückung', '##[error]boom']), 'boom', 'Zusicherung braucht Einrückung')
assert.equal(ursachenZeile(['x ✖ y', ' ✖z', '##[error]boom']), 'boom', 'Marker mitten in der Zeile oder ohne Leerzeichen danach zählt nicht')
assert.equal(ursachenZeile(['vorn FEHLER: f', '##[error]boom']), 'boom', 'FEHLER: nur am Zeilenanfang')
assert.equal(ursachenZeile(['##[error]Process completed with exit code 1.', '##[error]boom']), 'boom', 'allgemeine Meldung wird übersprungen')
assert.equal(ursachenZeile(['##[error]Process completed with exit code 1.']), '', 'nur allgemeine Meldung: keine Ursache')
assert.equal(ursachenZeile(['nichts']), '', 'ohne jede Meldung leer')
// Ohne Anker darf nichts weiterlaufen: bei Meldungen == [] ist `anker` undefined.
assert.doesNotThrow(() => ursachenZeile([]))
// Zusicherungsmeldung nennt die Ursache nicht: der ⚠-Block davor (bis Index 0, der früheste Eintrag), nur mit [pipeline]-Kopf.
const ZUS = '##[error]Der gebaute Bestand verletzt eine Zusicherung.'
assert.equal(ursachenZeile([ZUS]), '', 'ohne ⚠-Block bleibt die Zusicherungsmeldung leer')
assert.equal(ursachenZeile(['[pipeline] ⚠ a', '[pipeline] ⚠ b', ZUS]), '[pipeline] ⚠ a', 'ganzer Block bis Index 0, der erste Eintrag gilt')
assert.equal(ursachenZeile(['x', '⚠ c', '[pipeline] ⚠ a', ZUS]), '[pipeline] ⚠ a', '⚠ ohne [pipeline]-Kopf endet den Block')
assert.equal(ursachenZeile(['[pipeline] ⚠ a', 'dazwischen', '[pipeline] ⚠ b', ZUS]), '[pipeline] ⚠ b', 'Block endet an der ersten Nicht-⚠-Zeile')

// lesbar: jeder Schritt einzeln.
assert.equal(lesbar('[pipeline]  Fund'), 'Fund', '[pipeline]-Kopf')
assert.equal(lesbar('  ✖ Fund'), 'Fund', 'Marker ✖ samt Einrückung')
assert.equal(lesbar('✗ Fund'), 'Fund', 'Marker ✗')
assert.equal(lesbar('[pipeline] ⚠ Fund'), 'Fund', 'Marker ⚠ hinter [pipeline]')
assert.equal(lesbar('Fund   — gefunden: [1, 2]'), 'Fund', 'Fundliste')
assert.equal(lesbar('a \t  b'), 'a b', 'Leerraum zusammengezogen')
assert.equal(lesbar('  Fund  '), 'Fund', 'trim ohne Marker')

// normalisiere: jede Zahl ein N, nicht jede Ziffer.
assert.equal(normalisiere('Fund 10013220 in 7'), 'Fund N in N')

// Schlüssel: sha1 des normalisierten Texts, genau 10 Zeichen.
const s = schluesselAusProtokoll('  ✖ a 12\n')
assert.deepEqual(s, { text: 'a N', lesbar: 'a 12', schluessel: '3012500d5f' })
assert.equal(schluesselAusProtokoll('  ✖ \n'), null, 'Zeile ohne Text nach Marker: kein Schlüssel')

// offenesIssue: Marker nötig, kleinste Nummer, sonst null (nicht Infinity).
const marker = '<!-- untersucher-schluessel: k -->'
assert.equal(offenesIssue([{ number: 7, body: `a ${marker}` }, { number: 3, body: marker }, { number: 1, body: 'ohne' }, { number: 2 }], 'k'), 3)
assert.equal(offenesIssue([{ number: 1, body: 'ohne' }], 'k'), null)
assert.equal(offenesIssue([], 'k'), null)

// laufNummern: 10 bis 12 Ziffern, ohne Dubletten, in Reihenfolge des ersten Auftretens.
assert.deepEqual(laufNummern(['1234567890 und 123456789012', 'wieder 1234567890', '123456789 kurz 1234567890123 lang']), ['1234567890', '123456789012'])
assert.deepEqual(laufNummern(['kein Lauf']), [])

assert.equal(PR_FRIST_MS, 21_600_000, 'sechs Stunden')

console.log('untersucher-logik.test: ok')
