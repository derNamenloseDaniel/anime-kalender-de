/**
 * Test für tools/netflix-dialog-bild.mjs (Bild der Netflix-Prüfliste mit den echten Zuständen aus `melder.js`): Das Werkzeug läuft
 * mit seinem echten Quelltext in einer Wegwerf-Wurzel (Arbeitsverzeichnis), die Kopien der Erweiterungsdateien und eine erfundene
 * Titelliste `offene-netflix.js` trägt (statt des erzeugten Bestands). Soll-Ausgabe von Hand aus der Fixture abgeleitet:
 * höchstens fünf Titel, nach Zahl der Pillen absteigend, Filme ohne Pille; S1 E1 von „Serie Drei“ ist gemeldet, S3 dort Wiedervorlage.
 * Läuft headless, Netz gesperrt; ohne Playwright-Browser „übersprungen“ (browser-weiche).
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { browserDa } from './browser-weiche.mjs'
import { REPO, kopiere, laufe, raeumeAuf, schreibe, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'

if (!browserDa('netflix-dialog-bild.test', chromium)) process.exit()

const st = "const st = (nr, folgen, o = {}) => ({ nr, folgen, erste: 1, film: false, offen: true, zustand: 'melden', ...o })\n"
const TITEL = `${st}globalThis.AK_OFFENE_TITEL = {
  '80090673': { titel: 'Serie Drei', staffeln: [st(1, 3), st(2, 4), st(3, 2)] },
  '70000002': { titel: 'Serie Eins', staffeln: [st(1, 2)] },
  '70000003': { titel: 'Serie Vier', staffeln: [st(1, 2), st(2, 2), st(3, 2), st(4, 3)] },
  '70000004': { titel: 'Serie Zwei', staffeln: [st(1, 2, { offen: false, zustand: 'belegt', am: '2026-09-01' }), st(2, 2)] },
  '70000005': { titel: 'Serie Fuenf', staffeln: [st(1, 1), st(2, 1), st(3, 1), st(4, 1), st(5, 1)] },
  '70000006': { titel: 'Nur Film', staffeln: [st(1, 1, { film: true }), st(2, 1, { film: true })] },
}
`
const OHNE_WIEDERVORLAGE = TITEL.replace("'80090673'", "'70000001'")

const SOLL = `Serie Fuenf
  S1  ✓ —  |  zu melden 1  |  ↻ —
  S2  ✓ —  |  zu melden 1  |  ↻ —
  S3  ✓ —  |  zu melden 1  |  ↻ —
  S4  ✓ —  |  zu melden 1  |  ↻ —
  S5  ✓ —  |  zu melden 1  |  ↻ —
Serie Vier
  S1  ✓ —  |  zu melden 1-2  |  ↻ —
  S2  ✓ —  |  zu melden 1-2  |  ↻ —
  S3  ✓ —  |  zu melden 1-2  |  ↻ —
  S4  ✓ —  |  zu melden 1-3  |  ↻ —
Serie Drei
  S1  ✓ 1  |  zu melden 2-3  |  ↻ —
  S2  ✓ —  |  zu melden 1-4  |  ↻ —
  S3  ✓ —  |  zu melden —  |  ↻ 1-2
Serie Zwei
  S1  ✓ 1-2  |  zu melden —  |  ↻ —
  S2  ✓ —  |  zu melden 1-2  |  ↻ —
Serie Eins
  S1  ✓ —  |  zu melden 1-2  |  ↻ —

  Bild: docs/netflix-dialog.png
`

const skript = join(REPO, 'tools/netflix-dialog-bild.mjs')
const wurzel = wegwerfWurzel('netflix-dialog-bild-test')
try {
  const DATEIEN = ['melder.css', 'netflix-liste.css', 'melder.js', 'netflix-staffelwahl.js', 'netflix-erinnern.js', 'netflix-liste-ansicht.js']
  for (const d of DATEIEN) kopiere(wurzel, `extension/${d}`)
  schreibe(wurzel, 'extension/offene-netflix.js', TITEL)

  const gut = laufe(skript, [], { cwd: wurzel })
  assert.equal(gut.code, 0, gut.aus)
  assert.equal(gut.stdout, SOLL)
  const bild = join(wurzel, 'docs/netflix-dialog.png')
  assert.ok(existsSync(bild) && statSync(bild).size > 2000, 'Bild fehlt oder ist leer')

  // Ohne den Titel mit der Wiedervorlage-Kulisse läuft das Werkzeug trotzdem durch, es gibt nur keine ↻-Zeile.
  schreibe(wurzel, 'extension/offene-netflix.js', OHNE_WIEDERVORLAGE)
  const ohne = laufe(skript, [], { cwd: wurzel })
  assert.equal(ohne.code, 0, ohne.aus)
  assert.ok(!ohne.stdout.includes('↻ 1-2'), ohne.stdout)
  assert.ok(ohne.stdout.includes('Serie Drei\n  S1  ✓ —  |  zu melden 1-3'), ohne.stdout)

  // Fehlt eine der geschnittenen Funktionen in melder.js, bricht es mit Namen ab (Reihenfolge der Liste im Werkzeug).
  schreibe(wurzel, 'extension/offene-netflix.js', TITEL)
  kopiere(wurzel, 'extension/melder.js', [['function staffelnVon(', 'function staffelnVonX('], ['function datumKurz(', 'function datumKurzX(']])
  const fehlt = laufe(skript, [], { cwd: wurzel })
  assert.equal(fehlt.code, 1, fehlt.aus)
  assert.equal(fehlt.stderr.trim(), 'Nicht im Quelltext: staffelnVon, datumKurz')
  assert.equal(fehlt.stdout, '')
} finally {
  raeumeAuf(wurzel)
}
console.log('netflix-dialog-bild.test: ok')
