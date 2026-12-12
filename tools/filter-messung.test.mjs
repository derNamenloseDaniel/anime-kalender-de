/**
 * Test für tools/filter-messung.mjs (misst die Blockade je Filter-Handlung in der Datenbank-Ansicht, im echten Browser).
 * Das Werkzeug liefert `dist` aus einer fest eingebauten Wurzel `C:/code/ai/anime-kalender-de/dist` aus; unter Linux ist das ein relativer
 * Pfad. Der Test fährt es deshalb als Kindprozess in einer Wegwerf-Wurzel unter `os.tmpdir()`, in der genau dieser Pfad mit einer kleinen
 * Fixture-Seite angelegt ist (Checkbox, Knopf „Favoriten“, Auswahlfeld; Skript als Modul, Stil als Datei). Auf Windows zeigt der Pfad auf
 * den echten Ordner, dort läuft der Test nicht.
 * Fälle: Grundfall (alle fünf Messzeilen in fester Reihenfolge, Schlusszeile, Exit 0); gemessene Dauer entspricht einer absichtlich 400 ms
 * blockierenden Handlung (Favoriten-Klick), die übrigen bleiben darunter; ohne Favoriten-Knopf / ohne Auswahlfeld fehlen genau deren Zeilen;
 * verschwindet die Checkbox nach dem Sortieren, entfällt „Katalog-Toggle aus“; Dateitypen der Auslieferung (Modul-Skript und Stil kommen
 * an: Skript hängt die Handler an, Stil versteckt das erste Auswahlfeld).
 * Die Dauergrenzen des Grundfalls (Favoriten ≥ 400 ms, übrige unter 400 ms) gelten je Versuch; bis zu drei Versuche (Last-Rauschen, N-160).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { ersterGelungener } from './zeit-wiederholung.mjs'

if (process.platform === 'win32') {
  console.log('filter-messung.test: übersprungen (feste Windows-Wurzel im Werkzeug)')
  process.exit(0)
}
if (!browserDa('filter-messung.test', chromium)) process.exit(process.exitCode ?? 0)

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'filter-messung.mjs')
const wurzeln = new Set()
process.on('exit', () => wurzeln.forEach((w) => rmSync(w, { recursive: true, force: true })))

/** Dateitypen, die die Auslieferung des Werkzeugs je Endung setzen soll (Soll aus der Absicht: gängige Typen; unbekannte Endung → Bytestrom). */
const TYPEN = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
  '.xyz': 'application/octet-stream',
}

/** Fixture-Seite: `opt` schaltet Teile ab. */
function seite(opt = {}) {
  const html = `<!doctype html><html><head><meta charset="utf-8">${opt.stil ? '<link rel="stylesheet" href="/stil.css">' : ''}</head><body>
<input type="checkbox" id="k">
${opt.ohneFavoriten ? '' : '<button id="fav">Favoriten</button>'}
${opt.ohneAuswahl ? '' : '<select id="s"><option>a</option><option>b</option></select>'}
<script type="module" src="/app.js"></script></body></html>`
  /* Die Seite prüft selbst, wie der Server ausliefert: je Endung der Dateityp, unbekannte Endung, unbekannter Pfad (Rückfall auf index.html). Nur wenn alles stimmt, blockiert der Favoriten-Klick. */
  const js = `
const SOLL = ${JSON.stringify(TYPEN)}
let stimmt = true
for (const [endung, typ] of Object.entries(SOLL)) {
  const r = await fetch('/t' + endung)
  if (r.headers.get('content-type') !== typ) stimmt = false
}
const fall = await fetch('/gibt/es/nicht')
if (fall.headers.get('content-type') !== 'text/html' || !(await fall.text()).includes('<!doctype html>')) stimmt = false
const fav = document.getElementById('fav')
if (fav) fav.addEventListener('click', () => { if (!stimmt) return; const t = Date.now(); while (Date.now() - t < 400); })
const s = document.getElementById('s')
if (s) s.addEventListener('change', () => { if (s.selectedIndex === 1) { ${opt.checkboxWeg ? "document.getElementById('k').remove()" : ''} } })
`
  const dateien = { 'index.html': html, 'app.js': js, 'stil.css': 'select { display: none }' }
  for (const endung of Object.keys(TYPEN)) dateien['t' + endung] = 'x'
  return dateien
}

function fahre(opt) {
  const wurzel = mkdtempSync(join(tmpdir(), 'filter-messung-'))
  wurzeln.add(wurzel)
  const dist = join(wurzel, 'C:/code/ai/anime-kalender-de/dist')
  mkdirSync(dist, { recursive: true })
  for (const [n, inhalt] of Object.entries(seite(opt))) writeFileSync(join(dist, n), inhalt)
  const r = spawnSync(process.execPath, [werkzeug], { cwd: wurzel, encoding: 'utf8', timeout: 90_000 })
  const messzeilen = r.stdout
    .split('\n')
    .map((z) => z.match(/^ +(\d+) ms {3}(.*)$/))
    .filter(Boolean)
    .map((m) => ({ ms: Number(m[1]), was: m[2], zeile: m[0] }))
  return { status: r.status, aus: r.stdout + r.stderr, messzeilen }
}
const namen = (r) => r.messzeilen.map((m) => m.was)

const GRUND = [
  'Katalog-Toggle an (2.771 → ~18.000 Titel)',
  'Filter-Chip „Favoriten"',
  'Filter-Chip „Favoriten" zurück',
  'Sortierung wechseln',
  'Katalog-Toggle aus',
]

/* Die Dauern hängen von der Last des Rechners ab (lange Tasks der CI-Kette, N-160): Last macht Messungen nur länger, nie kürzer. Bis zu drei Versuche; hält
   kein Versuch die Grenzen ein, bleibt der Test rot und meldet den letzten. Grenzen unverändert: Favoriten-Klicks 400 bis 3000 ms, übrige Handlungen unter 400 ms. */
const GRENZE = 400
const dauernOk = (r) => {
  const ms = r.messzeilen.map((m) => m.ms)
  return ms.length === GRUND.length && ms[1] >= GRENZE && ms[2] >= GRENZE && ms[1] < 3000 && ms[2] < 3000 && [ms[0], ms[3], ms[4]].every((d) => d < GRENZE)
}
const gut = ersterGelungener(() => fahre({}), dauernOk).ergebnis
assert.equal(gut.status, 0, gut.aus)
assert.deepEqual(namen(gut), GRUND, gut.aus)
assert.ok(gut.aus.startsWith('Blockade je Handlung in der Datenbank-Ansicht:\n'), gut.aus)
assert.ok(gut.aus.trimEnd().endsWith('Zum Vergleich: ein Tastendruck mit Eingabepuffer kostet 13 ms (median).'), gut.aus)
for (const m of gut.messzeilen) assert.equal(m.zeile, `  ${String(m.ms).padStart(4)} ms   ${m.was}`, 'Zeile: zwei Leerzeichen, Dauer auf vier Stellen, „ ms“, drei Leerzeichen')
/* gemessen wird die echte Blockade: der Favoriten-Klick blockiert 400 ms, die übrigen Handlungen nicht annähernd so lange */
const [toggle, favAn, favAus, sort, toggleAus] = gut.messzeilen.map((m) => m.ms)
assert.ok(favAn >= 400 && favAus >= 400, `Favoriten-Klicks ≥ 400 ms (${favAn}, ${favAus})`)
assert.ok(favAn < 3000 && favAus < 3000, 'Favoriten-Klicks nicht absurd lang')
for (const [was, ms] of [['Toggle an', toggle], ['Sortierung', sort], ['Toggle aus', toggleAus]]) assert.ok(ms < GRENZE, `${was} unter ${GRENZE} ms (${ms})`)

/* ohne Favoriten-Knopf */
const ohneFav = fahre({ ohneFavoriten: true })
assert.equal(ohneFav.status, 0, ohneFav.aus)
assert.deepEqual(namen(ohneFav), [GRUND[0], GRUND[3], GRUND[4]], ohneFav.aus)

/* ohne Auswahlfeld */
const ohneSort = fahre({ ohneAuswahl: true })
assert.equal(ohneSort.status, 0, ohneSort.aus)
assert.deepEqual(namen(ohneSort), [GRUND[0], GRUND[1], GRUND[2], GRUND[4]], ohneSort.aus)

/* Checkbox nach dem Sortieren weg: kein „Toggle aus“, kein Fehler */
const weg = fahre({ checkboxWeg: true })
assert.equal(weg.status, 0, weg.aus)
assert.deepEqual(namen(weg), GRUND.slice(0, 4), weg.aus)

/* Dateitypen: Stil kommt als text/css an und versteckt das Auswahlfeld, also keine Sortier-Zeile; ohne Stil gibt es sie (Grundfall) */
const mitStil = fahre({ stil: true })
assert.equal(mitStil.status, 0, mitStil.aus)
assert.deepEqual(namen(mitStil), [GRUND[0], GRUND[1], GRUND[2], GRUND[4]], mitStil.aus)
/* Modul-Skript kommt als JavaScript an: sonst hinge der Favoriten-Handler nicht und der Klick bliebe unter 400 ms (oben belegt) */

console.log('filter-messung.test: Grundfall, Dauer, ohne Favoriten, ohne Auswahlfeld, Checkbox weg, Stil')
