/**
 * Ladeausfall des Skript-Bündels (Deploy-Lücke 03.12.2026): das Inline-Skript in `web/index.html` lädt genau einmal neu
 * und zeigt danach eine Meldung mit Knopf; ein normaler Start lädt nie neu und zeigt nichts.
 * Echtes Chromium (headless) gegen die echte `web/index.html`, Netz und Bündel sind abgefangen.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { browserDa } from './browser-weiche.mjs'

const { chromium } = createRequire(import.meta.url)('playwright')

if (!browserDa('ladeausfall', chromium)) process.exit()

const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8').replace(
  '<script type="module" src="/src/main.tsx"></script>',
  '<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/schrift-test.woff2"><script type="module" src="/assets/index-test.js"></script>',
)
let verletzt = 0
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

/** Das Bündel lädt schon im Kopf vor (`/datenbank/`); ein Stylesheet hält den Rest der Seite so lange auf, dass der Fehler vor dem Körper da ist. */
const VORGELADEN = html.replace('</head>', '<link rel="modulepreload" href="/assets/index-test.js"><link rel="stylesheet" href="/langsam.css"><script>1</script></head>')

async function lauf(buendel, schrift = 'da', seite = html) {
  const browser = await chromium.launch({ executablePath: process.env.AK_CHROMIUM || undefined })
  const page = await browser.newPage()
  const zaehler = { seite: 0, buendel: 0 }
  // 'gestartet': die App startet kurz nach dem Fehlschlag, während der frische Abruf noch läuft.
  if (buendel === 'gestartet') await page.addInitScript(() => setTimeout(() => document.documentElement.classList.remove('ak-laedt'), 400))
  await page.route('**/*', async (route) => {
    const adresse = new URL(route.request().url())
    if (adresse.host !== 'ak.test') return route.abort() // nie ins echte Netz
    const pfad = adresse.pathname
    if (pfad === '/') {
      zaehler.seite++
      return route.fulfill({ status: 200, contentType: 'text/html', body: seite })
    }
    if (pfad.endsWith('.woff2')) return schrift === 'fehlt' ? route.fulfill({ status: 404, contentType: 'text/html', body: 'nicht da' }) : route.fulfill({ status: 200, contentType: 'font/woff2', body: 'x' })
    if (pfad === '/langsam.css') {
      await new Promise((f) => setTimeout(f, 400))
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' })
    }
    zaehler.buendel++
    if (buendel === 'gestartet') {
      if (zaehler.buendel > 1) await new Promise((r) => setTimeout(r, 1200))
      return route.fulfill({ status: 404, contentType: 'text/html', body: 'nicht da' })
    }
    // Die Deploy-Lücke: 404 als HTML, ein Jahr cachebar.
    if (buendel === 'fehlt') return route.fulfill({ status: 404, contentType: 'text/html', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, body: 'nicht da' })
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: "document.documentElement.classList.remove('ak-laedt')" })
  })
  await page.goto('http://ak.test/')
  await page.waitForTimeout(buendel === 'da' ? 1500 : 3500)
  const meldung = await page.evaluate(() => {
    const m = document.getElementById('ak-fehler')
    return m && { rolle: m.getAttribute('role'), knopf: m.querySelector('button')?.textContent, fokus: document.activeElement?.tagName }
  })
  const riegel = await page.evaluate(() => globalThis.sessionStorage.getItem('ak-ladefehler'))
  const vorKnopf = zaehler.seite
  if (meldung) await page.click('#ak-fehler button')
  await page.waitForTimeout(800)
  await browser.close()
  return { zaehler, meldung, riegel, vorKnopf, nachKnopf: zaehler.seite }
}

console.log('\nBündel fehlt (404 als HTML)')
{
  const r = await lauf('fehlt')
  pruefe('genau ein Neuladen: die Seite wurde zweimal geholt', r.vorKnopf === 2, r.vorKnopf)
  pruefe('danach eine Meldung mit role=alert und Knopf „Neu laden“', r.meldung?.rolle === 'alert' && r.meldung?.knopf === 'Neu laden', r.meldung)
  pruefe('der Knopf hat den Fokus', r.meldung?.fokus === 'BUTTON', r.meldung)
  pruefe('der Riegel steht', r.riegel === '1', r.riegel)
  pruefe('der Knopf lädt neu', r.nachKnopf === 3, r.nachKnopf)
}

console.log('\nVorgeladenes Bündel fehlt, bevor der Körper der Seite da ist')
{
  const r = await lauf('fehlt', 'da', VORGELADEN)
  pruefe('genau ein Neuladen', r.vorKnopf === 2, r.vorKnopf)
  pruefe('danach dieselbe Meldung', r.meldung?.rolle === 'alert' && r.meldung?.knopf === 'Neu laden', r.meldung)
}

console.log('\nNormaler Start')
{
  const r = await lauf('da')
  pruefe('kein Neuladen', r.vorKnopf === 1, r.vorKnopf)
  pruefe('keine Meldung', r.meldung === null, r.meldung)
  pruefe('kein Riegel', r.riegel === null, r.riegel)
}

console.log('\nVorgeladene Schrift fehlt (404), Bündel ist da')
{
  const r = await lauf('da', 'fehlt')
  pruefe('kein Neuladen', r.vorKnopf === 1, r.vorKnopf)
  pruefe('keine Meldung', r.meldung === null, r.meldung)
  pruefe('kein Riegel', r.riegel === null, r.riegel)
}

console.log('\nApp startet, während das Heilen noch holt')
{
  const r = await lauf('gestartet')
  pruefe('kein Neuladen nach dem Start', r.vorKnopf === 1, r.vorKnopf)
}

if (verletzt) {
  console.error(`\n${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlles grün')
