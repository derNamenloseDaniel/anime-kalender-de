/**
 * Woche-Fahne am Handy (360 und 375 px), gemessen in der gebauten App an einer echten Fahne der Wochenkacheln:
 * der Text „Neu bei Prime Video“ darf nicht umbrechen (Höhe wie bei einem kurzen Text; PR 4436, A3).
 * Die Fahne wird vor Ort mit beiden Texten befüllt (gleiche Klassen, gleiche Spalte) und danach zurückgesetzt.
 * Regel als reine Funktion in `fahne-urteil.mjs`. Ohne Server: `page.route()` liefert `dist/`.
 * Aufruf allein: `node tools/ansicht-fahne.mjs [--dist <ordner>]`; in `ansicht-bild.mjs --handy` als Zusatzprüfung.
 */
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { montagDerWoche, urteilFahne, urteilFahneMass, wocheAb } from './fahne-urteil.mjs'

const WURZEL = path.resolve(import.meta.dirname, '..')
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' }
const COVER_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300"><rect width="200" height="300" fill="#4a5a80"/></svg>'
export const BREITEN = [360, 375]
export const THEMEN = ['dark', 'light']
/** Ab dem Montag der laufenden Woche (Berlin) werden so viele Wochen nach einer Kachel mit Fahne abgesucht. */
const WOCHEN_SUCHE = 16
const FAHNE = 'span[class*="rounded-2xl"][class*="uppercase"][class*="font-extrabold"][class*="leading-tight"]'

function antworter(dist) {
  return async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== 'ak.test') return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: COVER_SVG })
    const datei = path.join(dist, url.pathname === '/' ? '/index.html' : url.pathname)
    if (!existsSync(datei)) return route.fulfill({ status: 404, body: '' })
    return route.fulfill({ status: 200, contentType: TYPEN[path.extname(datei)] ?? 'application/octet-stream', body: await readFile(datei) })
  }
}

/**
 * Referenzschrift: Liberation Sans hat die Maße von Arial und liegt nahe an Segoe UI und Roboto, den Schriften der Handys. Der CI-Läufer
 * nähme DejaVu Sans (rund 15 % breiter), bei der jede Fahne dieser Länge umbricht; das sagt nichts über die Seite auf einem Handy.
 */
const REFERENZ_CSS = ":root{--ak-schrift-text:'Liberation Sans',Arial,sans-serif!important}"

/** Setzt die erste Fahne auf die Texte, misst die Höhe je Text und stellt den Text wieder her. Läuft im Browser. */
function messeFahne({ selektor, kurz, lang }) {
  const fahne = document.querySelector(selektor)
  if (!fahne) return null
  const breiteIn = (rest) => {
    const c = document.createElement('canvas').getContext('2d')
    c.font = `800 11px "Liberation Sans", ${rest}`
    return c.measureText(lang).width
  }
  const schriftDa = breiteIn('monospace') === breiteIn('serif')
  const vorher = fahne.textContent
  const hoehe = (text) => {
    fahne.textContent = text
    return Math.round(fahne.getBoundingClientRect().height * 10) / 10
  }
  const ergebnis = { schriftDa, kurzHoehe: hoehe(kurz), langHoehe: hoehe(lang), spalte: Math.round(fahne.parentElement.getBoundingClientRect().width) }
  // Maße der Fahne mit dem langen Text (steht nach `hoehe(lang)` noch drin): Breite gegen die Karte, berechnete Schrift.
  ergebnis.langBreite = Math.round(fahne.getBoundingClientRect().width)
  ergebnis.kartenBreite = Math.round((fahne.closest('article') ?? fahne.parentElement).getBoundingClientRect().width)
  ergebnis.schriftPx = parseFloat(getComputedStyle(fahne).fontSize)
  fahne.textContent = vorher
  return ergebnis
}

async function lade(seite, datum) {
  await seite.goto('about:blank')
  await seite.goto(`http://ak.test/#/woche?d=${datum}`, { waitUntil: 'networkidle' })
  await seite.locator('header').first().waitFor({ state: 'visible', timeout: 20_000 })
  await seite.waitForTimeout(2000)
}

async function neueSeite(browser, breite, dist, thema) {
  const kontext = await browser.newContext({ viewport: { width: breite, height: 812 }, isMobile: true, hasTouch: true, colorScheme: thema })
  await kontext.addInitScript(() => {
    localStorage.setItem('kennung:ak1', '1')
    localStorage.setItem('kennung:umleitung', '999999')
  })
  const seite = await kontext.newPage()
  await seite.route('**/*', antworter(dist))
  await seite.addInitScript((css) => {
    const hang = () => document.documentElement.appendChild(Object.assign(document.createElement('style'), { textContent: css }))
    if (document.documentElement) hang()
    else document.addEventListener('DOMContentLoaded', hang)
  }, REFERENZ_CSS)
  return seite
}

/** Misst bei einer Breite in der ersten Woche mit Fahne; `null`, wenn keine Woche eine trägt. */
async function messeBreite(browser, breite, dist, thema) {
  const seite = await neueSeite(browser, breite, dist, thema)
  for (let n = 0; n < WOCHEN_SUCHE; n++) {
    const datum = wocheAb(montagDerWoche(Date.now()), n)
    await lade(seite, datum)
    const m = await seite.evaluate(messeFahne, { selektor: FAHNE, kurz: 'Neu', lang: 'Neu bei Prime Video' })
    if (m) {
      await seite.context().close()
      return { breite, datum, ...m }
    }
  }
  await seite.context().close()
  return null
}

/** Prüft beide Breiten; gibt je Breite Messwerte und Fehler zurück (`fehler` leer = in Ordnung). */
export async function pruefeFahne(dist) {
  const browser = await chromium.launch()
  try {
    const ergebnisse = []
    for (const thema of THEMEN) {
      for (const breite of BREITEN) {
        const m = await messeBreite(browser, breite, dist, thema)
        if (!m) ergebnisse.push({ breite, thema, fehler: [`${breite} px (${thema}): keine Wochenkachel mit Fahne in ${WOCHEN_SUCHE} Wochen (Messung hätte nichts gemessen)`] })
        else ergebnisse.push({ ...m, thema, fehler: [...urteilFahne({ ...m, breite }), ...urteilFahneMass({ ...m, breite })].map((f) => `${f} (${thema})`) })
      }
    }
    return ergebnisse
  } finally {
    await browser.close()
  }
}

/** Schreibt das Ergebnis; wahr, wenn rot. */
export function meldeFahne(ergebnisse) {
  const rot = ergebnisse.some((e) => e.fehler.length)
  console.log(`\nWoche-Fahne „Neu bei Prime Video“ einzeilig (360/375 px): ${rot ? '' : 'ok'}`)
  for (const e of ergebnisse) {
    if (e.kurzHoehe !== undefined) console.log(`  ${e.breite} px ${e.thema}: Woche ${e.datum}, Spalte ${e.spalte} px, Höhe ${e.langHoehe} px (kurz ${e.kurzHoehe} px), Breite ${e.langBreite} von ${e.kartenBreite} px Karte, Schrift ${e.schriftPx} px`)
    for (const f of e.fehler) console.log(`  ✕ ${f}`)
  }
  return rot
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--dist')
  const dist = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(WURZEL, 'dist')
  process.exit(meldeFahne(await pruefeFahne(dist)) ? 1 : 0)
}
