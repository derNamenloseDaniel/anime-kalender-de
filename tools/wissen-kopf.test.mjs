// Test zu tools/wissen-kopf.mjs. Erwartete Zeilennummern stehen als Zahl im Test (nicht aus dem Prüfling berechnet).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ANFANG, DATEIEN, ENDE, kopfBefund, kopfFehler, verzeichnisNeu } from './wissen-kopf.mjs'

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

// 3. Veraltet: eine eingefügte Überschrift davor ist nur Warnung (neuer Abschnitt fehlt, Nummern verrutscht), nie rot; Neuerzeugung heilt es.
const alt = erst.replace('## Erster', '## Neu\n\n## Erster')
assert.deepEqual(kopfFehler(alt), [])
assert.deepEqual(kopfBefund(alt).warnungen, ['Inhaltsverzeichnis ohne 1 Abschnitt(e) (z. B. „Neu“): node tools/wissen-kopf.mjs --schreiben'])
assert.deepEqual(kopfBefund(erst), { fehler: [], warnungen: [] }, 'frisch erzeugt: weder Fehler noch Warnung')
// gleichnamige Abschnitte zählen einzeln: einer von zwei „Doppelt“ gelöscht → ein Eintrag zeigt ins Leere
const doppelt = verzeichnisNeu([...kopf, '## Doppelt', 'a', '## Doppelt', 'b'].join('\n'))
assert.deepEqual(kopfBefund(doppelt), { fehler: [], warnungen: [] })
assert.equal(kopfBefund(doppelt.replace('## Doppelt\nb', 'b')).fehler.length, 1)
// ein zweiter neuer Abschnitt: Zahl zählt mit
assert.deepEqual(kopfBefund(alt.replace('## Zweiter', '## Noch einer\n\n## Zweiter')).warnungen, ['Inhaltsverzeichnis ohne 2 Abschnitt(e) (z. B. „Neu“): node tools/wissen-kopf.mjs --schreiben'])
// nur Text eingefügt (gleiche Abschnitte, Nummern verrutscht): Warnung, nicht rot
const verrutscht = erst.replace('Text\n\n## Zweiter', 'Text\nmehr Text\nnoch mehr\n\n## Zweiter')
assert.deepEqual(kopfBefund(verrutscht), { fehler: [], warnungen: ['Inhaltsverzeichnis: Zeilennummern verrutscht: node tools/wissen-kopf.mjs --schreiben'] })
assert.deepEqual(kopfBefund(erst.replace('Text\n\n## Zweiter', 'Text\n\n\n\n## Zweiter')).fehler, [])
// Abschnitt gelöscht oder umbenannt: Eintrag zeigt ins Leere → rot (ein und zwei Einträge)
const geloescht = erst.replace('## Erster\nText\n', '')
assert.deepEqual(kopfBefund(geloescht).fehler, ['Inhaltsverzeichnis nennt 1 Abschnitt(e), die es nicht gibt (z. B. „Erster“): node tools/wissen-kopf.mjs --schreiben'])
assert.deepEqual(kopfBefund(geloescht).warnungen, [], 'nur gelöscht: keine zusätzliche Verrutscht-Warnung')
const beide = geloescht.replace('## Zweiter mit `code`', '## Anders')
assert.deepEqual(kopfBefund(beide).fehler, ['Inhaltsverzeichnis nennt 2 Abschnitt(e), die es nicht gibt (z. B. „Erster“): node tools/wissen-kopf.mjs --schreiben'])
assert.equal(kopfBefund(beide).warnungen.length, 1, 'neuer Titel „Anders“ zusätzlich als Warnung')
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
assert.deepEqual(kopfFehler(['# T', '', '## A'].join('\n')), ['Kurzlage fehlt in den ersten 10 Zeilen', 'Inhaltsverzeichnis fehlt (Marken): node tools/wissen-kopf.mjs --schreiben'])
const fuell = (n) => Array.from({ length: n }, (_, i) => `Zeile ${i}`)
assert.deepEqual(kopfFehler(verzeichnisNeu([...fuell(9), '**Kurzlage:** x', '', '## A'].join('\n'))), [], 'Kurzlage in Zeile 10 ist in Ordnung')
assert.equal(kopfFehler(verzeichnisNeu([...fuell(10), '**Kurzlage:** x', '', '## A'].join('\n')))[0], 'Kurzlage fehlt in den ersten 10 Zeilen', 'Zeile 11 ist zu spät')

// 7. Marke ohne Ende: kein Urteil, nie Text verschlucken.
assert.equal(verzeichnisNeu([...kopf, ANFANG, '- 1 X', ...rumpf].join('\n')), null)

// 7b. Kurzlage da, Marken fehlen: Ursache „Marken fehlen“, nie „nennt N Abschnitt(e), die es nicht gibt“ (Nachbesserung zu PR 6814).
const MARKEN = ['Inhaltsverzeichnis fehlt (Marken): node tools/wissen-kopf.mjs --schreiben']
assert.deepEqual(kopfBefund([...kopf, ...rumpf].join('\n')), { fehler: MARKEN, warnungen: [] }, 'Kurzlage mit Abschnitten darunter')
assert.deepEqual(kopfBefund([...kopf, '## Eins', 'a', '## Zwei', 'b', '## Drei'].join('\n')), { fehler: MARKEN, warnungen: [] }, 'Kurzlage mit drei Abschnitten')
assert.deepEqual(kopfBefund(kopf.join('\n')), { fehler: MARKEN, warnungen: [] }, 'Kurzlage ohne Abschnitte darunter')
assert.deepEqual(kopfBefund([...kopf, 'Nur Text'].join('\n')), { fehler: MARKEN, warnungen: [] }, 'Kurzlage mit Text, ohne Abschnitt')
assert.deepEqual(kopfBefund([...kopf, ANFANG, '- 1 X', ...rumpf].join('\n')), { fehler: MARKEN, warnungen: [] }, 'Anfangsmarke ohne Ende')

// 8. Die echten Dateien tragen Kurzlage und ein aktuelles Verzeichnis (ohne jeden Fehler).
for (const pfad of DATEIEN) assert.deepEqual(kopfFehler(readFileSync(pfad, 'utf8')), [], pfad)

// 9. `--schreiben --nur <datei>` (N-483): nur diese Datei wird neu geschrieben; Prozess im Wegwerf-Ordner (cwd), zwei Dateien a und b: das Werkzeug läuft als Kopie im Wegwerf-Ordner, deren DATEIEN-Liste nur diese zwei nennt (die echte Liste schrumpft mit jeder aufgeteilten Datei).
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-kopf.mjs')
const lauf = (wurzel, ...args) => spawnSync('node', [join(wurzel, 'wissen-kopf.mjs'), ...args], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-kopf-'))
try {
  mkdirSync(join(wegwerf, 'docs/wissen'), { recursive: true })
  writeFileSync(join(wegwerf, 'wissen-kopf.mjs'), readFileSync(werkzeug, 'utf8').replace(/^export const DATEIEN = .*$/m, "export const DATEIEN = ['docs/wissen/a.md', 'docs/wissen/b.md']"))
  const roh = [...kopf, ...rumpf].join('\n')
  for (const n of ['b', 'a']) writeFileSync(join(wegwerf, `docs/wissen/${n}.md`), roh)
  const gelesen = (n) => readFileSync(join(wegwerf, `docs/wissen/${n}.md`), 'utf8')
  const nurEine = lauf(wegwerf, '--schreiben', '--nur', 'docs/wissen/a.md')
  assert.equal(nurEine.status, 0, nurEine.stdout + nurEine.stderr)
  assert.equal(gelesen('a'), verzeichnisNeu(roh), 'die genannte Datei bekommt ihr Verzeichnis')
  assert.equal(gelesen('b'), roh, 'die andere Datei bleibt unberührt')
  assert.equal(lauf(wegwerf, '--nur', 'docs/wissen/a.md').status, 0, 'Prüfung nur dieser Datei: in Ordnung, obwohl die anderen fehlen')
  assert.equal(lauf(wegwerf, '--nur', 'b.md').status, 1, 'Prüfung nur der anderen Datei (Kurzname): ohne Verzeichnis rot')
  const nurMaengel = lauf(wegwerf, '--nur', 'b.md', '--schreiben')
  assert.equal(nurMaengel.status, 0, 'Reihenfolge der Schalter egal')
  assert.equal(gelesen('b'), verzeichnisNeu(roh), 'jetzt auch die zweite Datei')
  const fremd = lauf(wegwerf, '--schreiben', '--nur', 'docs/wissen/gibtsnicht.md')
  assert.equal(fremd.status, 1, 'Datei, die nicht zu DATEIEN gehört: rot')
  assert.match(fremd.stdout, /nicht in der Liste/, 'Meldung nennt den Grund')
  assert.equal(lauf(wegwerf, '--schreiben', '--nur').status, 1, '--nur ohne Datei: rot, nicht „alle schreiben“')
  assert.equal(gelesen('a'), verzeichnisNeu(roh), 'nach den roten Läufen nichts verändert')
  // ohne --nur: alle Dateien aus DATEIEN; die fehlende (b) ist rot, die vorhandene wird geschrieben
  rmSync(join(wegwerf, 'docs/wissen/b.md'))
  writeFileSync(join(wegwerf, 'docs/wissen/a.md'), roh)
  const alle = lauf(wegwerf, '--schreiben')
  assert.equal(alle.status, 1, 'ohne --nur: fehlende Dateien rot')
  assert.equal(gelesen('a'), verzeichnisNeu(roh), 'ohne --nur schreibt es alle vorhandenen')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('  ✓ --nur: eine Datei schreiben/prüfen, Kurzname, Fremdname und fehlender Wert rot')

console.log('wissen-kopf: Tests in Ordnung')
