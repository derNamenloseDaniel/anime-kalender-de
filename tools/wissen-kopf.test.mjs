// Test zu tools/wissen-kopf.mjs. Erwartete Zeilennummern stehen als Zahl im Test (nicht aus dem Prüfling berechnet).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ANFANG, DATEIEN, ENDE, kopfFehler, verzeichnisNeu } from './wissen-kopf.mjs'

const kopf = ['# Titel', '', 'Einleitung.', '', '**Kurzlage:** Worum es geht.', '']
const rumpf = ['## Erster', 'Text', '', '## Zweiter mit `code`', 'Text']

// 1. Erste Erzeugung: Verzeichnis nach der Kurzlage, Zeilennummern zeigen auf die echten Überschriften (nach dem Einfügen).
const erst = verzeichnisNeu([...kopf, ...rumpf].join('\n'))
const z = erst.split('\n')
assert.equal(z[6], ANFANG)
assert.equal(z[7], '- 12 Erster')
assert.equal(z[8], '- 15 Zweiter mit code', 'Backticks im Titel entfallen')
assert.equal(z[9], ENDE)
assert.equal(z[10], '')
assert.equal(z[11], '## Erster')
assert.equal(z[14], '## Zweiter mit `code`')
assert.deepEqual(kopfFehler(erst), [])

// 2. Stabil: zweiter Lauf ändert nichts.
assert.equal(verzeichnisNeu(erst), erst)

// 3. Veraltet: eine eingefügte Überschrift davor macht das Verzeichnis falsch, Neuerzeugung heilt es.
const alt = erst.replace('## Erster', '## Neu\n\n## Erster')
assert.deepEqual(kopfFehler(alt), ['Inhaltsverzeichnis veraltet: node tools/wissen-kopf.mjs --schreiben'])
const heil = verzeichnisNeu(alt).split('\n')
assert.equal(heil[7], '- 13 Neu')
assert.equal(heil[8], '- 15 Erster')
assert.equal(heil[9], '- 18 Zweiter mit code')
assert.equal(heil[12], '## Neu')

// 4. Codezaun: `## ` im Zaun ist keine Überschrift.
const zaun = verzeichnisNeu([...kopf, '## Echt', '```', '## Kein Abschnitt', '```'].join('\n'))
assert.equal(zaun.split('\n').filter((s) => s.startsWith('- ')).length, 1)

// 5. Lange Titel werden bei 110 Zeichen mit Auslassung gekürzt.
const lang = verzeichnisNeu([...kopf, `## ${'a'.repeat(200)}`].join('\n')).split('\n')[7]
assert.equal(lang, `- 11 ${'a'.repeat(109)}…`)

// 6. Kurzlage: fehlt oder steht jenseits Zeile 10 → Fehler; Zeile 10 selbst ist erlaubt.
assert.equal(verzeichnisNeu(['# T', '', '## A'].join('\n')), null)
assert.deepEqual(kopfFehler(['# T', '', '## A'].join('\n')), ['Kurzlage fehlt in den ersten 10 Zeilen', 'Inhaltsverzeichnis fehlt (Marken)'])
const fuell = (n) => Array.from({ length: n }, (_, i) => `Zeile ${i}`)
assert.deepEqual(kopfFehler(verzeichnisNeu([...fuell(9), '**Kurzlage:** x', '', '## A'].join('\n'))), [], 'Kurzlage in Zeile 10 ist in Ordnung')
assert.equal(kopfFehler(verzeichnisNeu([...fuell(10), '**Kurzlage:** x', '', '## A'].join('\n')))[0], 'Kurzlage fehlt in den ersten 10 Zeilen', 'Zeile 11 ist zu spät')

// 7. Marke ohne Ende: kein Urteil, nie Text verschlucken.
assert.equal(verzeichnisNeu([...kopf, ANFANG, '- 1 X', ...rumpf].join('\n')), null)

// 8. Die echten Dateien tragen Kurzlage und ein aktuelles Verzeichnis (ohne jeden Fehler).
for (const pfad of DATEIEN) assert.deepEqual(kopfFehler(readFileSync(pfad, 'utf8')), [], pfad)

console.log('wissen-kopf: Tests in Ordnung')
