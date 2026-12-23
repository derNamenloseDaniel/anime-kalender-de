/* global sessionStorage */
/**
 * Browserseite für `tools/seiten-bedienung.mjs`: liefert `dist/` über `page.route` unter `http://ak.test` aus (kein Server, kein Port) und
 * beantwortet jeden fremden Host selbst — nichts geht an die Live-Seite oder den Dienst. Wirkungen eines Klicks (Fenster, Teilen,
 * Zwischenablage, Druck) zählt ein Init-Skript in `window.__akWirkung`.
 */
import { existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'

/** Chromium: der zu Playwright passende, sonst der vorinstallierte der Cloud-Sitzung. */
export function browserPfad() {
  if (existsSync(chromium.executablePath())) return chromium.executablePath()
  return existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined
}

/** Kein Name löst auf und kein Proxy: Was `page.route` nicht beantwortet (Rahmen fremder Seiten), verlässt den Rechner nicht. */
export const starteBrowser = () => chromium.launch({ executablePath: browserPfad(), args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND'] })

export const URSPRUNG = 'http://ak.test'

const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' }
const PUNKT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

async function ausDist(route, dist) {
  const url = new URL(route.request().url())
  if (url.origin !== URSPRUNG) {
    const bild = route.request().resourceType() === 'image'
    return route.fulfill(bild ? { status: 200, contentType: 'image/png', body: PUNKT } : { status: 200, contentType: 'application/json', body: '{}' })
  }
  let datei = path.join(dist, decodeURIComponent(url.pathname))
  if (existsSync(datei) && statSync(datei).isDirectory()) datei = path.join(datei, 'index.html')
  if (!existsSync(datei)) {
    if (path.extname(url.pathname)) return route.fulfill({ status: 404, body: '' })
    datei = path.join(dist, 'index.html')
  }
  return route.fulfill({ status: 200, contentType: TYPEN[path.extname(datei)] ?? 'application/octet-stream', body: await readFile(datei) })
}

/** Läuft in der Seite vor jedem Skript. */
function wirkungZaehlen() {
  window.__akWirkung = 0
  const zaehle = () => { window.__akWirkung += 1 }
  window.open = () => { zaehle(); return null }
  window.print = zaehle
  Object.defineProperty(navigator, 'share', { configurable: true, value: async () => zaehle() })
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => zaehle(), write: async () => zaehle() } })
}

/**
 * Neuer Kontext je Breite und Thema. `speicher` wird nur beim ersten Laden gesetzt (nicht bei jedem Neuladen, sonst verdeckte es den Merk-Test).
 * `fehler` sammelt Konsolenfehler und Abstürze der Seite.
 */
export async function neueSeite(browser, { dist, breite, thema = 'light', speicher }) {
  const beruehrung = breite < 1024
  const kontext = await browser.newContext({
    viewport: { width: breite, height: beruehrung ? 844 : 900 },
    hasTouch: beruehrung,
    isMobile: breite < 600,
    colorScheme: thema,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    locale: 'de-DE',
    acceptDownloads: true,
  })
  await kontext.addInitScript(wirkungZaehlen)
  if (speicher)
    await kontext.addInitScript((werte) => {
      /* `about:blank` hat keinen Speicher. */
      if (location.protocol !== 'http:' || sessionStorage.getItem('__akGesetzt')) return
      sessionStorage.setItem('__akGesetzt', '1')
      for (const [k, v] of Object.entries(werte)) localStorage.setItem(k, v)
    }, speicher)
  const seite = await kontext.newPage()
  seite.setDefaultTimeout(5000)
  const fehler = []
  seite.on('pageerror', (e) => fehler.push(e.message))
  seite.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()) })
  await kontext.route('**/*', (route) => ausDist(route, dist))
  return { kontext, seite, fehler }
}

/** Ein Warten oder Klicken, das scheitern darf: auf stderr vermerken, stdout bleibt den Verstößen. */
export const vermerkt = (was) => (e) => console.error(`${was}: ${e.message.split('\n')[0]}`)

/** Lädt die Adresse frisch und wartet, bis Netz und Ladeanzeige ruhen. */
export async function laden(seite, adresse) {
  await seite.goto('about:blank')
  await seite.goto(`${URSPRUNG}/${adresse}`)
  await ruhe(seite)
}

export async function ruhe(seite) {
  await seite.waitForLoadState('networkidle').catch(vermerkt('Netz nicht ruhig'))
  await seite.waitForFunction(() => !document.querySelector('.ak-ladeschirm, [data-panel-platzhalter]'), null, { timeout: 5000 }).catch(vermerkt('Ladeanzeige bleibt'))
}

/** Einfahrende Panels sind sonst halb außerhalb des Fensters und zählten als Überstand; endlose Animationen werden nicht abgewartet. */
export async function animationenFertig(seite) {
  /* Zwei Bilder abwarten: Vorher ist die Einfahr-Animation oft noch nicht angemeldet. */
  await seite.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))).catch(vermerkt('kein Bild abgewartet'))
  await seite.evaluate(() => Promise.race([Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((f) => setTimeout(f, 1000))])).catch(vermerkt('Animation nicht abgewartet'))
}
