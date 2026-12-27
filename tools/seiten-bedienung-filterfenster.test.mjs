/**
 * Test für `tools/seiten-bedienung/filterfenster.mjs`: ein Filterfenster als Kulisse, einmal richtig gebaut und einmal so, dass jedes Schließen
 * einen Schritt zurückgeht und den Filter verliert (Stand bis 27.12.2026). Echter Browser, ohne Server. Dazu das Urteil je Bedingung und der
 * Aufruf aus `tools/seiten-bedienung.mjs`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { pruefeFilterBleibt, urteile } from './seiten-bedienung/filterfenster.mjs'
import { browserPfad, starteBrowser } from './seiten-bedienung/seite.mjs'

/* Die Datenbank führt ihren Filter in der Adresse, die Woche nur im Speicher, wie die Seite. */
const KULISSE = (behaelt) => `<!doctype html><html lang="de"><meta name="viewport" content="width=device-width"><body style="margin:0;height:800px">
<div role="toolbar" style="position:fixed;bottom:0"><button aria-controls="ak-filter" aria-label="Filter" style="height:44px">Filter</button></div>
<script>
const knopf = document.querySelector('button'), woche = location.hash.startsWith('#/woche')
let gemerkt = false, vorher = '', wahl = ''
const zeichne = () => knopf.setAttribute('aria-label', (woche ? gemerkt : /fsk=12/.test(location.hash)) ? 'Filter (1)' : 'Filter')
const weg = () => { document.querySelector('#ak-filter')?.remove(); document.querySelector('i')?.remove() }
const schliesse = () => {
  if (!document.querySelector('#ak-filter')) return
  weg()
  if (${behaelt} && location.href !== vorher) history.replaceState(null, '')
  else history.back()
}
knopf.onclick = () => {
  vorher = wahl = location.href
  history.replaceState({ vor: 1 }, '')
  history.pushState({ fenster: 1 }, '')
  document.body.insertAdjacentHTML('beforeend', '<i style="position:fixed;inset:0 0 200px"></i><div id="ak-filter" style="position:fixed;bottom:60px"><button>ab 6</button><button>ab 12 7</button><button>Fertig</button></div>')
  const [, chip, fertig] = document.querySelectorAll('#ak-filter button')
  chip.onclick = () => { if (woche) gemerkt = true; else history.replaceState(history.state, '', '#/datenbank?fsk=12'); wahl = location.href; zeichne() }
  fertig.onclick = schliesse
  document.querySelector('i').onclick = schliesse
}
onkeydown = (e) => { if (e.key === 'Escape' && (${behaelt} || !woche)) schliesse() }
onpopstate = () => {
  if (${behaelt} && history.state?.vor && document.querySelector('#ak-filter')) history.replaceState(history.state, '', wahl)
  weg()
  zeichne()
}
zeichne()
</script></body></html>`

const urteilJeBedingung = () => {
  const vorher = { adresse: '/datenbank/', filter: 0, offen: false }
  const gewaehlt = { adresse: '/datenbank/#?fsk=12', filter: 1, offen: true }
  const gut = { vorher, gewaehlt, zu: { ...gewaehlt, offen: false }, danach: vorher }
  const texte = (mehr) => urteile('Datenbank', 'Fertig', { ...gut, ...mehr }).map((f) => `${f.art}: ${f.text}`)
  assert.deepEqual(texte({}), [])
  assert.deepEqual(texte({ danach: undefined }), [])
  assert.deepEqual(texte({ gewaehlt: { ...gewaehlt, filter: 0 } }), ['Werkzeug: Filterfenster Datenbank: die Wahl zählt nicht, nichts geprüft'])
  assert.deepEqual(texte({ zu: gewaehlt }), ['Merken: Filterfenster Datenbank: nach Fertig noch offen'])
  assert.deepEqual(texte({ zu: { ...gut.zu, filter: 0 } }), ['Merken: Filterfenster Datenbank: Filter nach Fertig weg (1 → 0, /datenbank/#?fsk=12 → /datenbank/#?fsk=12)'])
  assert.deepEqual(texte({ zu: { ...gut.zu, adresse: '/datenbank/' } }), ['Merken: Filterfenster Datenbank: Filter nach Fertig weg (1 → 1, /datenbank/#?fsk=12 → /datenbank/)'])
  assert.deepEqual(texte({ danach: { ...vorher, adresse: '/news/' } }), ['Merken: Filterfenster Datenbank: Zurück nach Fertig führt auf /news/ statt /datenbank/'])
  assert.deepEqual(texte({ danach: { ...vorher, filter: 1 } }), ['Merken: Filterfenster Datenbank: Zurück nach Fertig führt auf /datenbank/ statt /datenbank/'])
}

/** Ein `dist/` mit der Kulisse als Startseite und leerem Bestand. */
function kulisse(wurzel, name, behaelt) {
  const dist = join(wurzel, name)
  mkdirSync(join(dist, 'data'), { recursive: true })
  writeFileSync(join(dist, 'index.html'), KULISSE(behaelt))
  for (const datei of ['titles', 'events', 'releases']) writeFileSync(join(dist, 'data', `${datei}.json`), '[]')
  return dist
}

async function imBrowser() {
  if (!browserDa('seiten-bedienung-filterfenster.test', { executablePath: () => browserPfad() ?? chromium.executablePath() })) return
  const wurzel = mkdtempSync(join(tmpdir(), 'ak-filter-bleibt-'))
  try {
    const browser = await starteBrowser()
    try {
      assert.deepEqual(await pruefeFilterBleibt(browser, kulisse(wurzel, 'gut', true)), [])
      const ohneFenster = await pruefeFilterBleibt(browser, join(wurzel, 'fehlt'), { Datenbank: 'gibtsnicht.html' })
      assert.equal(ohneFenster.length, 4)
      assert.match(ohneFenster[0].text, /^Filterfenster Datenbank, Fertig: page\.goto: .*$/)
      assert.equal(ohneFenster[0].art, 'Werkzeug')
    } finally {
      await browser.close()
    }
    /* Der echte Aufruf: In der Woche steht der Filter nicht in der Adresse und bleibt, dort schließt nur Escape nicht. */
    const lauf = spawnSync(process.execPath, [join(import.meta.dirname, 'seiten-bedienung.mjs'), '--dist', kulisse(wurzel, 'schlecht', false), '--nur', 'Filterfenster', '--json', join(wurzel, 'lauf.json')], { encoding: 'utf8', timeout: 90_000, windowsHide: true })
    assert.equal(lauf.status, 1, lauf.stderr)
    const zeilen = lauf.stdout.trim().split('\n')
    assert.equal(zeilen.length, 6, lauf.stdout)
    assert.ok(zeilen.includes('Merken: Filterfenster Woche: nach Escape noch offen — Filterfenster 390'))
    for (const weg of ['Fertig', 'Tippen daneben', 'Escape', 'Zurück']) assert.ok(zeilen.some((z) => z.startsWith(`Merken: Filterfenster Datenbank: Filter nach ${weg} weg (1 → 0`)), weg)
    assert.ok(zeilen.some((z) => z.includes('Zurück nach Fertig führt auf') && z.endsWith('— Filterfenster 390')))
    assert.deepEqual(JSON.parse(readFileSync(join(wurzel, 'lauf.json'), 'utf8')).zaehler, { 'Filterfenster|390': { geprueft: 1, funde: 6 } })
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

urteilJeBedingung()
await imBrowser()
console.log('ok seiten-bedienung-filterfenster')
