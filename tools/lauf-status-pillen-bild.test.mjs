/**
 * Test für tools/lauf-status-pillen-bild.mjs (Bild und Farbzählung der Pillen der Statusanzeige): Die Anzeige liegt außerhalb des
 * Repos (feste Windows-Adresse), deshalb läuft das Werkzeug als Kopie in einer Wegwerf-Wurzel, mit zwei festen Ersetzungen:
 * Adresse der Seite = Fixture-Seite in der Wurzel; die abgefangene Antwort bekommt einen CORS-Kopf (die Fixture liegt unter file://).
 * Der feste Stand (fünf Anbieter) kommt aus dem Werkzeug selbst. Soll: Exit 0 ab vier verschiedenen Randfarben, darunter Exit 1.
 * Läuft headless, kein Netz; ohne Playwright-Browser „übersprungen“ (browser-weiche).
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { browserDa } from './browser-weiche.mjs'
import { kopiere, laufe, raeumeAuf, schreibe, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'

if (!browserDa('lauf-status-pillen-bild.test', chromium)) process.exit()

const FARBEN = { primevideo: '0,168,225', netflix: '229,9,20', disneyplus: '17,60,207', crunchyroll: '244,117,33', suchadressen: '120,120,120' }

/** Fixture-Anzeige: zeichnet je Anbieter eine Pille `pille p-<plattform>`; `farben` setzt den Rand je Plattform, `anzahl` begrenzt die Pillen. */
function anzeige(farben, anzahl = 5) {
  const regeln = Object.entries(farben).map(([p, rgb]) => `.p-${p}{border-color:rgb(${rgb})}`).join('')
  return `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#111;color:#eee;font:14px sans-serif}
.pille{display:inline-block;border:2px solid rgb(9,9,9);padding:2px 8px;margin:3px}${regeln}</style>
<div id="pruefliste"></div>
<script>
fetch('https://worker.test/lauf?stand=1').then((r) => r.json()).then((s) => {
  for (const a of s.anbieter.slice(0, ${anzahl})) {
    const el = document.createElement('span')
    el.className = 'pille p-' + a.plattform
    el.textContent = a.name + ' ' + a.titel
    document.getElementById('pruefliste').appendChild(el)
  }
})
</script>`
}

const wurzel = wegwerfWurzel('lauf-status-pillen-bild-test')
try {
  const seite = join(wurzel, 'anzeige/index.html').replaceAll('\\', '/')
  const skript = kopiere(wurzel, 'tools/lauf-status-pillen-bild.mjs', [
    ["const SEITE = 'C:/code/ai/__assets/tools/lauf-status/index.html'", `const SEITE = ${JSON.stringify(seite)}`],
    ["contentType: 'application/json', body: JSON.stringify(STAND)", "contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(STAND)"],
  ])
  const lauf = (farben, anzahl) => {
    schreibe(wurzel, 'anzeige/index.html', anzeige(farben, anzahl))
    return laufe(skript, [], { cwd: wurzel, frist: 60_000 })
  }

  // Fünf verschiedene Farben: Exit 0, die Pillen in der Reihenfolge des Stands, Bild unter docs/.
  const gut = lauf(FARBEN)
  assert.equal(gut.code, 0, gut.aus)
  const zeilen = gut.stdout.split('\n').filter((z) => z.startsWith('  ') && z.includes(' Rand '))
  assert.deepEqual(zeilen.map((z) => z.replace(/\s+/g, ' ').trim()), [
    'Amazon 5 pille p-primevideo Rand rgb(0, 168, 225)',
    'Netflix 5 pille p-netflix Rand rgb(229, 9, 20)',
    'Disney+ 3 pille p-disneyplus Rand rgb(17, 60, 207)',
    'Crunchyroll 6 pille p-crunchyroll Rand rgb(244, 117, 33)',
    'Suchadressen 6 pille p-suchadressen Rand rgb(120, 120, 120)',
  ])
  assert.ok(gut.stdout.includes('5 verschiedene Randfarben bei 5 Pillen'), gut.stdout)
  assert.ok(gut.stdout.includes('Bild: docs/lauf-status-pillen.png'), gut.stdout)
  const bild = join(wurzel, 'docs/lauf-status-pillen.png')
  assert.ok(existsSync(bild) && statSync(bild).size > 500, 'Bild fehlt')

  // Genau vier verschiedene Farben (zwei Anbieter teilen eine): noch in Ordnung.
  const vier = lauf({ ...FARBEN, suchadressen: FARBEN.netflix })
  assert.equal(vier.code, 0, vier.aus)
  assert.ok(vier.stdout.includes('4 verschiedene Randfarben bei 5 Pillen'), vier.stdout)

  // Drei verschiedene Farben: Exit 1 mit Hinweis auf die Anbieterregeln.
  const drei = lauf({ ...FARBEN, suchadressen: FARBEN.netflix, crunchyroll: FARBEN.primevideo })
  assert.equal(drei.code, 1, drei.aus)
  assert.ok(drei.stdout.includes('3 verschiedene Randfarben bei 5 Pillen'), drei.stdout)
  assert.ok(drei.stderr.includes('Zu wenige verschiedene Farben — die Anbieterregeln greifen nicht.'), drei.stderr)

  // Keine Anbieterregel greift: eine Farbe, Exit 1.
  const eine = lauf({})
  assert.equal(eine.code, 1, eine.aus)
  assert.ok(eine.stdout.includes('1 verschiedene Randfarben bei 5 Pillen'), eine.stdout)

  // Nur vier Pillen gezeichnet: das Werkzeug wartet auf fünf und bricht nach der Frist ab (kein Bild, Exit ≠ 0).
  const wenige = lauf(FARBEN, 4)
  assert.notEqual(wenige.code, 0, wenige.aus)
  assert.match(wenige.stderr, /Timeout 10000ms exceeded/)
} finally {
  raeumeAuf(wurzel)
}
console.log('lauf-status-pillen-bild.test: ok')
