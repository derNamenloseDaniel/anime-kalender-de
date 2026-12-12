/**
 * Test für die Weiche `--dist` der vier Tempo-Messungen (filter-tempo, handy-tempo, leerlauf-tempo, bereich-auge-messen):
 * Mit `--dist <Ordner>` darf nichts aus dem Netz kommen, was der Build nicht hat (N-38, 10.12.2026: ein Mutant lud die Live-Seite).
 * Die Messung läuft als eigener Prozess gegen einen Wegwerf-Build (eine Seite mit allen Bedienelementen, die die Werkzeuge antippen),
 * der eine Datei verlangt, die es dort nicht gibt. Erwartet: die Datei wird abgebrochen und gezählt, Exit 1, die Meldungszeile nennt sie.
 * Fällt die Weiche (`if (DIST)`), lädt das Werkzeug die Live-Seite: die Zeile fehlt und der Test wird rot.
 * Die Seite lädt außerdem ein Bild von image.tmdb.org: erwartet wird eine Zeile «Fremdhosts abgefangen», Zähler 1 je Kontext, kein Netz, kein Fehler (N-84).
 * Aufruf: `node tools/dist-weiche.test.mjs [werkzeug …]` (ohne Angabe alle vier; die Mutationsliste ruft je Werkzeug einzeln auf).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'

const tools = import.meta.dirname
const WERKZEUGE = {
  'filter-tempo': ['--n', '1'],
  'handy-tempo': ['--n', '1'],
  'leerlauf-tempo': ['--dauer', '2'],
  'bereich-auge-messen': [],
}
const FEHLT = '/fehlt-im-build.js'
/** Bild eines Fremdhosts auf der Seite: darf nie ins Netz (Proxy blockte je Lauf rund 20 Abrufe), wird abgefangen und gezählt. */
const FREMDBILD = 'https://image.tmdb.org/t/p/w185/fremd.jpg'
/** Anfragen je Lauf: das Leerlauf-Werkzeug öffnet drei Kontexte (zwei Ansichten, Leck-Wache), die anderen einen. */
const ANZAHL = { 'leerlauf-tempo': 3 }

/** Seite mit allem, was die vier Werkzeuge antippen oder messen; `mitFehlender` hängt die Anfrage an, die der Build nicht liefert. */
function seite(mitFehlender) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>[data-bereich-auge]::after{content:"";display:inline-block;width:44px;height:44px}</style></head><body>
<div role="toolbar"><button>Monat</button><button>Woche</button><button aria-label="Nächster Zeitraum">&gt;</button><button aria-label="Voriger Zeitraum">&lt;</button><button aria-controls="ak-filter">Filter</button></div>
<button aria-pressed="false" aria-label="TV: aus">TV</button><button aria-pressed="false" aria-label="Disc: aus">Disc</button>
<button data-bereich-auge="fernsehen">Im Fernsehen</button><button data-bereich-auge="handel">Im Handel</button>
<div style="width:120px;height:60px"><div class="ak-oeffnen">Karte</div></div><button>Schließen</button>
${mitFehlender ? `<script src="${FEHLT}"></script>` : ''}<img src="${FREMDBILD}" alt=""></body></html>`
}

/** Die Meldungszeile über abgefangene Fremdhost-Anfragen (N-84), leer, wenn das Werkzeug sie nicht ausgibt. */
function fremdZeile(ausgabe) {
  const z = ausgabe.split('\n').find((x) => x.includes('Fremdhosts abgefangen (nicht ins Netz): ')) ?? ''
  return z.slice(z.indexOf('Fremdhosts'))
}

/** Die Meldungszeile der Messung (leer, wenn das Werkzeug sie nicht ausgibt). */
function fehlendZeile(ausgabe) {
  const z = ausgabe.split('\n').find((x) => x.includes('Fehlend im Build (abgebrochen, nicht ins Netz): ')) ?? ''
  return z.slice(z.indexOf('Fehlend'))
}

function laufe(werkzeug, dist) {
  const r = spawnSync(process.execPath, [join(tools, `${werkzeug}.mjs`), '--dist', dist, ...WERKZEUGE[werkzeug]], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 240000,
    windowsHide: true,
  })
  return { exit: r.status, aus: `${r.stdout}\n${r.stderr}` }
}

const gewaehlt = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(WERKZEUGE)
for (const w of gewaehlt) assert.ok(WERKZEUGE[w], `unbekanntes Werkzeug ${w}`)

if (browserDa('dist-weiche.test', chromium)) {
  const mit = mkdtempSync(join(tmpdir(), 'dist-weiche-mit-'))
  const ohne = mkdtempSync(join(tmpdir(), 'dist-weiche-ohne-'))
  try {
    writeFileSync(join(mit, 'index.html'), seite(true))
    writeFileSync(join(ohne, 'index.html'), seite(false))
    for (const w of gewaehlt) {
      const r = laufe(w, mit)
      assert.equal(fehlendZeile(r.aus), `Fehlend im Build (abgebrochen, nicht ins Netz): ${ANZAHL[w] ?? 1} (${FEHLT})`, `${w}: die fehlende Datei wird abgebrochen und gezählt\n${r.aus.slice(-800)}`)
      assert.equal(r.exit, 1, `${w}: eine abgebrochene Anfrage macht die Messung rot`)
      assert.equal(fremdZeile(r.aus), `Fremdhosts abgefangen (nicht ins Netz): ${ANZAHL[w] ?? 1} (image.tmdb.org)`, `${w}: der Fremdhost wird abgefangen und gezählt\n${r.aus.slice(-800)}`)
    }
    // Kontrolle: ohne fehlende Datei zählt das Werkzeug 0 und Exit 0 (die Zählung ist nicht immer rot).
    if (gewaehlt.includes('bereich-auge-messen')) {
      const r = laufe('bereich-auge-messen', ohne)
      assert.equal(fehlendZeile(r.aus), 'Fehlend im Build (abgebrochen, nicht ins Netz): 0', `Kontrolle\n${r.aus.slice(-800)}`)
      assert.equal(r.exit, 0, 'Kontrolle: nichts fehlt, Messung grün')
      assert.equal(fremdZeile(r.aus), 'Fremdhosts abgefangen (nicht ins Netz): 1 (image.tmdb.org)', 'Kontrolle: ein abgefangener Fremdhost ist kein Fehler')
    }
  } finally {
    rmSync(mit, { recursive: true, force: true })
    rmSync(ohne, { recursive: true, force: true })
  }
  console.log(`dist-weiche.test: ok (${gewaehlt.join(', ')})`)
}
