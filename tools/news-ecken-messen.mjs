#!/usr/bin/env node
/**
 * Kanten der News-Kacheln (27.12.2026): große Kachel, kleine Kacheln, Gesicht des Tages und Rahmen der Tagesausgabe, an Pixeln der gebauten Seite bei
 * 360 und 1280 px, dunkel und hell. Alle Bilder sind einfarbig ersetzt, damit eine Lücke zwischen Bild, Verlauf und Rundung auffällt.
 * Je Kachel: Die vier Ecken zeigen den Grund daneben (rund), die unterste Zeile gehört ganz zur Kachel (der Verlauf reicht bis zur Kante), darunter liegt nichts.
 * Aufruf: `node tools/news-ecken-messen.mjs [--kaputt]` nach dem Bau; `--kaputt` macht die Kacheln absichtlich falsch und muss rot enden.
 */
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { distPruefen } from './dist-frisch.mjs'
import { dateiFuer } from './dist-http.mjs'
import { setzeSichtbarkeitSchwebender } from './kachel-ecken-messen.mjs'

const WURZEL = path.resolve(import.meta.dirname, '..')
const DIST = path.join(WURZEL, 'dist')
const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
/** Kräftig und in keinem Farbtoken: Ein Rest davon an der Kante fällt auf. */
const BILD = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450"><rect width="300" height="450" fill="#ff00ff"/></svg>'
const KAPUTT = '[data-aufmacher],[data-gesicht]>button{border-radius:0!important}[data-aufmacher]>span[aria-hidden],[data-gesicht]>button>span[aria-hidden]{bottom:2px!important}'
const BREITEN = [360, 1280]
/** Von jeder Art höchstens so viele. */
const JE_ART = 6
/** Farbabstand (Summe der Kanäle), ab dem zwei Pixel verschieden sind. Der Verlauf ändert sich über drei Zeilen um weniger. */
const TOLERANZ = 24

/** `rand`: Die unterste Zeile ist eine Rahmenlinie und darf anders aussehen als die Fläche darüber. */
const arten = (breite) => [
  { name: 'große Kachel', selektor: '[data-aufmacher]' },
  breite < 1024
    ? { name: 'kleine Kachel', selektor: '[data-aufmacher] + ul > li > button > span:first-child' }
    : { name: 'kleine Kachel', selektor: '[data-aufmacher] + ul > li > button', rand: true },
  { name: 'Gesicht des Tages', selektor: '[data-gesicht] > button' },
  { name: 'Tagesausgabe', selektor: '[data-ausgabe]', rand: true },
]

/** Die gelesenen Punkte einer Kachel: vier Ecken, je der Grund daneben, dann die Mitte der Unterkante von innen nach außen. */
export function punkte({ x, y, w, h }) {
  const [l, r, o, u, m] = [Math.round(x), Math.round(x + w) - 1, Math.round(y), Math.round(y + h) - 1, Math.round(x + w / 2)]
  return [[l, o], [l - 2, o - 2], [r, o], [r + 2, o - 2], [l, u], [l - 2, u + 2], [r, u], [r + 2, u + 2], [m, u - 3], [m, u], [m, u + 1], [m, u + 3]]
}

const abstand = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0)
const ECKEN = ['oben links', 'oben rechts', 'unten links', 'unten rechts']

/** Fehlertexte einer Kachel aus den Farben ihrer `punkte`. */
export function kantenFehler(farben, rand = false) {
  const fehler = ECKEN.filter((_, i) => abstand(farben[2 * i], farben[2 * i + 1]) > TOLERANZ).map((ecke) => `Ecke ${ecke} nicht rund`)
  const [innen, letzte, darunter, grund] = farben.slice(8)
  if (abstand(letzte, grund) <= TOLERANZ) fehler.push('unterste Zeile sieht aus wie der Grund (Lücke)')
  else if (!rand && abstand(letzte, innen) > TOLERANZ) fehler.push(`unterste Zeile ${letzte} statt ${innen} (Verlauf endet vor der Kante)`)
  if (abstand(darunter, grund) > TOLERANZ) fehler.push(`direkt unter der Kante ${darunter} statt ${grund}`)
  return fehler
}

/** Ergebnis einer Breite und eines Themas; eine Art ohne Kachel ist ein Fehler, sonst bliebe sie still ungemessen. */
export function ergebnis(name, gemessen) {
  const fehler = gemessen.flatMap(({ art, kacheln }) =>
    kacheln.length ? kacheln.flatMap((farben, i) => kantenFehler(farben, art.rand).map((f) => `${name} ${art.name} ${i + 1}: ${f}`)) : [`${name} ${art.name}: keine gefunden, nichts gemessen`],
  )
  const zahlen = gemessen.map(({ art, kacheln }) => `${kacheln.length}x ${art.name}`).join(', ')
  return { fehler, zeile: `News-Kanten ${name}: ${zahlen}, ${fehler.length} Fehler` }
}

async function antworte(route) {
  const url = new URL(route.request().url())
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return route.continue()
  if (url.hostname !== 'ak.test') return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: BILD })
  const datei = dateiFuer(DIST, url.pathname)
  if (!datei || !existsSync(datei)) return route.fulfill({ status: 404, body: '' })
  return route.fulfill({ status: 200, contentType: TYPEN[path.extname(datei)] ?? 'application/octet-stream', body: await readFile(datei) })
}

/** Läuft im Browser: liest Pixel aus dem Bild der ganzen Seite. */
async function lesePixel({ png, stellen }) {
  const bild = new Image()
  bild.src = `data:image/png;base64,${png}`
  await bild.decode()
  const leinwand = Object.assign(document.createElement('canvas'), { width: bild.width, height: bild.height })
  const g = leinwand.getContext('2d', { willReadFrequently: true })
  g.drawImage(bild, 0, 0)
  return stellen.map((reihe) => reihe.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3)))
}

/** Läuft im Browser: einmal durch die Seite, damit alles Nachgeladene da ist. */
async function rolleDurch() {
  for (let y = 0; y < document.documentElement.scrollHeight; y += 500) {
    scrollTo(0, y)
    await new Promise((f) => setTimeout(f, 60))
  }
  scrollTo(0, 0)
  /* Nur Geladenes: `decode()` eines aufgeschobenen Bildes kehrt nie zurück. */
  await Promise.all([...document.images].filter((b) => b.complete && b.naturalWidth > 0).map((b) => b.decode()))
}

/** Die News-Seite in einer Breite und einem Thema, alle Anfragen beantwortet `antwort`. */
async function oeffne(browser, breite, thema, antwort) {
  const seite = await browser.newPage({ viewport: { width: breite, height: 900 }, colorScheme: thema === 'dunkel' ? 'dark' : 'light', reducedMotion: 'reduce' })
  await seite.route('**/*', antwort)
  await seite.goto('http://ak.test/#/news')
  return seite
}

/** Nimmt ein Bild der Seite auf und liest je Art die Farben ihrer Kacheln. */
async function lies(seite, liste, fullPage) {
  await seite.evaluate(setzeSichtbarkeitSchwebender, 'hidden')
  const png = (await seite.screenshot({ fullPage, animations: 'disabled' })).toString('base64')
  const gemessen = []
  for (const art of liste) {
    const rechtecke = await seite.locator(art.selektor).evaluateAll((treffer, n) => treffer.slice(0, n).map((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }
    }), JE_ART)
    gemessen.push({ art, kacheln: await seite.evaluate(lesePixel, { png, stellen: rechtecke.map(punkte) }) })
  }
  return gemessen
}

async function messe(browser, breite, thema, kaputt) {
  const seite = await oeffne(browser, breite, thema, antworte)
  await seite.waitForLoadState('networkidle')
  await seite.locator('[data-ausgabe]').first().waitFor({ state: 'visible', timeout: 20_000 })
  await seite.evaluate(rolleDurch)
  if (kaputt) await seite.addStyleTag({ content: KAPUTT })
  const gemessen = await lies(seite, arten(breite), true)
  await seite.close()
  return ergebnis(`${breite} px ${thema}`, gemessen)
}

async function main() {
  if (!distPruefen(WURZEL)) return 1
  const browser = await chromium.launch()
  const fehler = []
  try {
    for (const breite of BREITEN) {
      for (const thema of ['dunkel', 'hell']) {
        const e = await messe(browser, breite, thema, process.argv.includes('--kaputt'))
        console.log(e.zeile)
        fehler.push(...e.fehler)
      }
    }
  } finally {
    await browser.close()
  }
  for (const f of fehler) console.error(`  ${f}`)
  return fehler.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main())
