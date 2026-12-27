// Lädt unsere Seiten aus dist/ über einen lokalen Server, einmal mit Chromium und einmal mit Blood Browser.
// Vergleicht Text, Seitenhöhe und Lage der Elemente und misst Zeit, CPU und RAM (4 Runden abwechselnd, Runde 1 zählt nicht).
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { dateiFuer } from '../../tools/dist-http.mjs'
import { ablegen, median, messe } from './messen.mjs'

const TYPEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const ANSICHTEN = ['#/woche', '#/monat', '#/datenbank', '#/news', '#/saison', '#/abo', '#/quellen', '#/woche?t=21', '#/datenbank?t=21', 't/21/', 't/9175/', 't/113415/']
const PORT = 4199

async function besuche(blood, bilder) {
  const browser = await chromium.launch(blood ? { executablePath: process.env.BLOOD_BROWSER } : {})
  const ergebnis = []
  for (const [geraet, viewport] of [['pc', { width: 1366, height: 900 }], ['handy', { width: 393, height: 851 }]]) {
    const kontext = await browser.newContext({ viewport, locale: 'de-DE', timezoneId: 'Europe/Berlin', colorScheme: 'dark' })
    for (const ansicht of ANSICHTEN) {
      const seite = await kontext.newPage()
      const fehler = []
      seite.on('pageerror', (e) => fehler.push(String(e).slice(0, 200)))
      const e = { geraet, ansicht }
      const start = performance.now()
      try {
        await seite.goto(`http://127.0.0.1:${PORT}/${ansicht}`, { waitUntil: 'load', timeout: 30_000 })
        await seite.waitForFunction(() => document.body.innerText.length > 400, null, { timeout: 15_000 })
        e.ms = Math.round(performance.now() - start)
        await seite.waitForTimeout(1200)
        Object.assign(
          e,
          await seite.evaluate(() => ({
            text: document.body.innerText,
            hoehe: document.documentElement.scrollHeight,
            breite: document.documentElement.scrollWidth,
            knoepfe: [...document.querySelectorAll('button, a, h1, h2, h3')].slice(0, 80).map((k) => {
              const r = k.getBoundingClientRect()
              return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]
            }),
          })),
        )
        if (bilder) await seite.screenshot({ path: `ergebnis/${geraet}-${ansicht.replace(/[^a-z0-9]+/gi, '_')}-${blood ? 'blood' : 'chromium'}.png`, timeout: 30_000 })
      } catch (f) {
        e.abbruch = String(f).slice(0, 300)
      }
      e.fehler = fehler
      ergebnis.push(e)
      await seite.close().catch(() => {})
    }
    await kontext.close().catch(() => {})
  }
  await browser.close()
  return ergebnis
}

/** Anteil der Wörter, die in beiden Texten an derselben Stelle der Folge stehen (grob: gemeinsame Menge). */
function wortGleich(a, b) {
  const A = new Set(a.split(/\s+/))
  const B = new Set(b.split(/\s+/))
  return [...A].filter((w) => B.has(w)).length / Math.max(A.size, B.size, 1)
}

if (process.argv[2] === '--besuch') {
  const e = await besuche(process.argv[3] === 'blood', process.argv[4] === 'bilder')
  ablegen(`besuch-${process.argv[3]}.json`, e)
  process.exit(0)
}

const DIST = path.resolve('dist')
const server = createServer((anfrage, antwort) => {
  const datei = dateiFuer(DIST, new URL(anfrage.url, 'http://x').pathname)
  if (!datei || !existsSync(datei)) return antwort.writeHead(404).end()
  antwort.writeHead(200, { 'content-type': TYPEN[path.extname(datei)] ?? 'application/octet-stream' }).end(readFileSync(datei))
}).listen(PORT, '127.0.0.1')

const BESUCH = (art, ...mehr) => messe('node', ['poc/browser/seiten.mjs', '--besuch', art, ...mehr], { frist: 200_000 })
const lade = (art) => JSON.parse(readFileSync(`ergebnis/besuch-${art}.json`, 'utf8'))
ablegen('leer.txt', '')
for (const art of ['chromium', 'blood']) ablegen(`besuch-${art}.log`, (await BESUCH(art, 'bilder')).aus)
const [c, b] = [lade('chromium'), lade('blood')]
const vergleich = c.map((x, i) => {
  const y = b[i]
  const gleich = (x.knoepfe ?? []).filter((k, j) => y.knoepfe?.[j] && k.every((w, n) => Math.abs(w - y.knoepfe[j][n]) <= 2)).length
  return {
    seite: `${x.geraet} ${x.ansicht}`,
    msChromium: x.ms,
    msBlood: y.ms,
    textGleich: x.text === y.text,
    woerterGleich: +wortGleich(x.text ?? '', y.text ?? '').toFixed(3),
    hoehe: [x.hoehe, y.hoehe],
    lageGleich: `${gleich}/${x.knoepfe?.length ?? 0}`,
    fehlerChromium: x.fehler,
    fehlerBlood: y.fehler,
    abbruchChromium: x.abbruch,
    abbruchBlood: y.abbruch,
  }
})
for (const v of vergleich) console.log(JSON.stringify(v))
const runden = { chromium: [], blood: [] }
for (let r = 0; r < 4; r++) {
  for (const art of r % 2 ? ['blood', 'chromium'] : ['chromium', 'blood']) {
    const e = await BESUCH(art)
    const ms = lade(art).map((x) => x.ms).filter(Boolean)
    if (r) runden[art].push({ code: e.code, sekunden: e.sekunden, cpu: e.cpu, pss: e.pss, bisInhalt: median(ms) })
  }
}
const zusammen = Object.fromEntries(
  Object.entries(runden).map(([art, w]) => [art, Object.fromEntries(['sekunden', 'cpu', 'pss', 'bisInhalt'].map((k) => [k, +median(w.map((x) => x[k])).toFixed(1)]))]),
)
console.log(JSON.stringify(zusammen))
ablegen('seiten.json', { vergleich, runden, zusammen })
server.close()
