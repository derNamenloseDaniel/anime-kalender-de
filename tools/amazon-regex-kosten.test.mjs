/** Test zu `tools/amazon-regex-kosten.js` (Messskript): Aufruf `node tools/amazon-regex-kosten.test.mjs`. Prüft den festen Teil (gebaute Testseiten, Aufbau der Ausgabe), nicht die Zeiten. Ein Lauf dauert gut 6 s. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WERKZEUG = join(dirname(fileURLToPath(import.meta.url)), 'amazon-regex-kosten.js')
const r = spawnSync(process.execPath, [WERKZEUG], { encoding: 'utf8', timeout: 120_000, windowsHide: true })
assert.equal(r.status, 0, r.stderr)
assert.equal(r.stderr, '')
const zeilen = r.stdout.split('\n')
let faelle = 0
const ok = (name) => {
  faelle += 1
  console.log(`  ✓ ${name}`)
}

// Kopfzeilen: Länge, spitze Klammern und titleID-Fundstellen der gebauten Seiten (Tausenderpunkte der Ortsdarstellung entfernt).
const koepfe = zeilen.filter((z) => z.startsWith('=== ')).map((z) => z.replace(/(\d)\.(?=\d{3})/g, '$1'))
assert.deepEqual(koepfe, [
  '=== mit HTML-Tags (realistisch) — 2200576 Zeichen, 33043 spitze Klammern, 735 titleID-Fundstellen ===',
  '=== mit HTML-Tags (realistisch) — 994541 Zeichen, 14935 spitze Klammern, 332 titleID-Fundstellen ===',
  '=== reine JSON-Fracht — 994372 Zeichen, 4 spitze Klammern, 300 titleID-Fundstellen ===',
])
ok('drei gebaute Seiten: Zeichen, spitze Klammern, titleID-Fundstellen')

// Messzeilen: je Seite 13 Muster in fester Reihenfolge, Name auf 58 Zeichen aufgefüllt, Zeit mit drei Nachkommastellen.
const MUSTER = [
  'seitenTitel() ALT (bis 1.9): faules Zählquantiv',
  'seitenTitel() NEU (ab 2.0): Anker, dann 120 Zeichen zurück',
  'seitenTitel(): pageTitle-Rückfall',
  'spuren(): 2 matchAll gespreizt + 2 exec',
  'zugangsart(): 5 Muster ohne Anker',
  'abos(): matchAll benefitId gespreizt + Set',
  'asinAusSeite(): ein exec, gecacht',
  'staffelAusSeite(): matchAll faul + 900-Zeichen-Fenster',
  'seitenLage(): 4 Muster über sichtbar+Quelltext',
  'regionFolgenAusDom(): includes-Wächter',
  'leser ausSeite(): [...matchAll(/titleID/g)] gespreizt',
  'leser ausSeite(): episodePages 20k-Ausschnitt + replace',
  'leser abschnittsFinger(): indexOf + 2k-Ausschnitt + exec',
]
const messzeile = /^(.{58}) +(\d+\.\d{3}) ms$/
const gemessen = zeilen.map((z) => messzeile.exec(z)).filter(Boolean)
assert.equal(gemessen.length, 3 * 13 + 1)
for (const m of gemessen) assert.equal(m[0].length, 58 + 1 + 9 + 3, `Zeilenbreite 58 + Leerzeichen + 9 + " ms": ${m[0]}`)
for (let seite = 0; seite < 3; seite++) {
  assert.deepEqual(gemessen.slice(seite * 13, seite * 13 + 13).map((m) => m[1].trimEnd()), MUSTER, `Seite ${seite + 1}: Muster und Reihenfolge`)
}
assert.equal(gemessen[39][1].trimEnd(), 'offeneZahl(): 85 Listenzeilen × 300 Meldungen')
ok('13 Muster je Seite in fester Reihenfolge, dazu die Listen-Rechnung')

// Ordnung der Ausgabe: je Seite Leerzeile, Kopf, 13 Messzeilen; am Ende Leerzeile und die Listen-Rechnung.
const kopfStellen = zeilen.map((z, i) => (z.startsWith('=== ') ? i : -1)).filter((i) => i >= 0)
assert.deepEqual(kopfStellen, [1, 16, 31])
assert.equal(zeilen[0], '')
assert.equal(zeilen[15], '')
assert.equal(zeilen[30], '')
assert.equal(zeilen[45], '')
assert.match(zeilen[46], /^offeneZahl\(\)/)
assert.equal(zeilen[47], '')
assert.equal(zeilen.length, 48)
ok('Aufbau der Ausgabe: Leerzeilen, Köpfe an festen Stellen, Listen-Rechnung zuletzt')

// Der Gewinn der neuen Fassung: ALT braucht deutlich länger als NEU (gemessen am 25.08.2026 etwa 80- bis 130-fach; hier nur „mehr als doppelt“).
for (let seite = 0; seite < 3; seite++) {
  const alt = Number(gemessen[seite * 13][2])
  const neu = Number(gemessen[seite * 13 + 1][2])
  assert.ok(alt > 2 * neu, `Seite ${seite + 1}: ALT ${alt} ms gegen NEU ${neu} ms`)
}
ok('ALT-Muster langsamer als NEU (Faktor > 2)')

console.log(`amazon-regex-kosten.test: ${faelle} Gruppen ok`)
