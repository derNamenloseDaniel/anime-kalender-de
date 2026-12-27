#!/usr/bin/env node
/**
 * Prüft das × am Such-Chip der Datenbank (Daniel, 13.10.2026) in `dist/`, am Rechner (Filterfeld unten) und am Handy (Filterfenster):
 *  - mit `?q=…` steht der Chip „Suche: …" da
 *  - ein Klick auf × leert Adresse (`q`), Suchfeld und Chip
 *  - „Alle zurücksetzen" räumt gesetzte Filter und lässt die Suche stehen (Daniel, 29.09.2026)
 *  - ohne gesetzten Filter fehlt der Knopf, auch bei stehender Suche (27.12.2026): Er täte nichts
 * Aufruf: node tools/such-chip-messen.mjs     (Teil von `npm run check:panel`)
 */
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { distPruefen } from './dist-frisch.mjs'

const WURZEL = path.resolve(import.meta.dirname, '..')
const DIST = path.join(WURZEL, 'dist')
const EIN_PUNKT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
const BEGRIFF = 'the-new-chronicles-of-extraordinary-beings'
const rot = []
const ist = (ok, text) => {
  console.log(`  ${ok ? 'ok' : '✕'} ${text}`)
  if (!ok) rot.push(text)
}

async function beantworte(route) {
  const url = new URL(route.request().url())
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return route.continue()
  if (url.hostname !== 'ak.test') return route.fulfill({ status: 200, contentType: 'image/png', body: EIN_PUNKT })
  const datei = path.join(DIST, url.pathname === '/' ? '/index.html' : url.pathname)
  if (!datei.startsWith(DIST) || !existsSync(datei)) return route.fulfill({ status: 404, body: '' })
  return route.fulfill({ status: 200, contentType: TYPEN[path.extname(datei)] ?? 'application/octet-stream', body: await readFile(datei) })
}

const chip = (seite) => seite.getByRole('button', { name: `Suche: ${BEGRIFF} entfernen` })
const adresse = (seite) => new URLSearchParams(seite.url().split('?')[1] ?? '')
const adresseQ = (seite) => adresse(seite).get('q')
const zuruecksetzen = (seite) => seite.getByRole('button', { name: 'Alle zurücksetzen' })
/** Ein Einschluss und ein Ausschluss, wie sie ein geteilter Link trägt. */
const FILTER = '&fsk=12&xg=Ecchi'
const filterChips = (seite) => seite.getByRole('list', { name: 'Gesetzte Filter' }).getByRole('button', { name: /^(?!Suche:).* entfernen$/ })

/** Seit Filterkonzept S5 (23.11.2026) stehen die gesetzten Filter als Chipzeile über der Liste, Handy und Rechner; das Filterfenster muss nicht mehr geöffnet werden. */
async function oeffne(seite, filter = '') {
  await seite.goto('about:blank')
  await seite.goto(`http://ak.test/#/datenbank?q=${BEGRIFF}${filter}`, { waitUntil: 'networkidle' })
  await chip(seite).waitFor({ state: 'visible', timeout: 20_000 })
}

/** „Alle zurücksetzen" räumt die Filter, die Suche bleibt in der Adresse (Daniel, 29.09.2026). */
async function pruefeZuruecksetzen(seite, art) {
  await oeffne(seite)
  ist(adresseQ(seite) === BEGRIFF, `${art}: mit ?q= steht der Such-Chip da`)
  ist((await zuruecksetzen(seite).count()) === 0, `${art}: ohne Filter steht kein „Alle zurücksetzen" da`)
  await oeffne(seite, FILTER)
  const vorher = await filterChips(seite).count()
  const knopf = (await zuruecksetzen(seite).count()) > 0
  ist(vorher === 2 && knopf, `${art}: zwei Filter stehen als Chips da (${vorher}), daneben „Alle zurücksetzen"`)
  if (!knopf) return
  await zuruecksetzen(seite).first().click()
  await seite.waitForTimeout(400)
  const uebrig = ['fsk', 'xg'].filter((k) => adresse(seite).has(k))
  ist(uebrig.length === 0 && (await filterChips(seite).count()) === 0, `${art}: „Alle zurücksetzen" nimmt beide Filter weg (Adresse: ${uebrig.join(', ') || 'leer'})`)
  ist((await zuruecksetzen(seite).count()) === 0 && (await chip(seite).count()) > 0, `${art}: … danach fehlt der Knopf, der Such-Chip bleibt`)
  ist(adresseQ(seite) === BEGRIFF, `${art}: „Alle zurücksetzen" lässt die Suche in der Adresse stehen`)
}

async function pruefeKreuz(seite, art) {
  await oeffne(seite)
  await chip(seite).click()
  await seite.waitForTimeout(400)
  ist(adresseQ(seite) === null, `${art}: × leert die Adresse (q=${adresseQ(seite)})`)
  ist((await chip(seite).count()) === 0, `${art}: × entfernt den Chip`)
  const feld = seite.getByRole('searchbox').first()
  const wert = (await feld.count()) ? await feld.inputValue() : ''
  ist(wert === '', `${art}: × leert das Suchfeld ("${wert}")`)
}

async function pruefe(seite, mobil) {
  const art = mobil ? 'Handy' : 'Rechner'
  await pruefeZuruecksetzen(seite, art)
  await pruefeKreuz(seite, art)
}

async function main() {
  if (!distPruefen(WURZEL)) return
  const browser = await chromium.launch()
  for (const mobil of [false, true]) {
    const seite = await browser.newPage(mobil ? { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 900 } })
    await seite.route('**/*', beantworte)
    await pruefe(seite, mobil)
    await seite.close()
  }
  await browser.close()
  if (rot.length) process.exitCode = 1
}

await main()
