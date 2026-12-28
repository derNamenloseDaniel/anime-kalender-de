/**
 * Messung der Marke „laut <Quelle>“ an der Kalenderkachel und in der Tagesliste der Monatsansicht (PR 7926, Messregel K9): 360 px,
 * hell und dunkel, im engsten Fall (zusammen mit „Synchro offen“). Dieselbe Kachel bzw. Zeile mit und ohne Marke: Cover-Ecken, Unterkante und die Zeile unter der Marke
 * bleiben gleich, die Marke ist sichtbar, liegt ganz in der Kachel und die Seite läuft nicht quer über. Die Kennzeichnung wird in
 * die Kalenderdaten der Antwort gesetzt (`mitMarke`), die Messung hängt nicht daran, ob der Datenstand gemeldete Termine hat.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const BREITE = 360
/** Wo die Marke steht: Kalenderkachel und (am Handy) die Zeile der Tagesliste, die ein Tipp auf einen Tag der Monatsansicht öffnet. */
export const FAELLE = [
  { name: 'Kachel', adresse: 'http://ak.test/', element: 'article:has([data-gemeldet])', cover: 'div.relative > div' },
  { name: 'Monatsliste', adresse: 'http://ak.test/#/monat', element: 'button[data-schliesst]:has([data-gemeldet])', cover: 'span.relative', tag: 'button:has([data-monatspunkt])' },
]
const DATEIEN = /^\/data\/(woche-start|woche-rest|woche-start-naechste|woche-rest-naechste|woche|events)\.json$/
/** Summe der Farbkanal-Unterschiede, ab der zwei Pixel als verschieden gelten. */
const VERSCHIEDEN = 12
/** So weit unter die Kachel reicht das Bild: Ist die Marke ihr letztes Element, liegt die Zeile darunter im Abstand zur nächsten. */
const UNTER_DER_KACHEL = 4

/** Setzt an jedem Termin (`releaseSlug`) beide Marken: der engste Fall der Unterzeile. */
export function mitMarke(daten) {
  if (Array.isArray(daten)) return daten.map(mitMarke)
  if (!daten || typeof daten !== 'object') return daten
  const neu = Object.fromEntries(Object.entries(daten).map(([name, wert]) => [name, mitMarke(wert)]))
  return neu.releaseSlug ? { ...neu, gemeldet: 'Anime2You', sprache: 'offen' } : neu
}

/**
 * `kachel`, `marke`: { l, t, r, b } im Fenster; `quer`: Pixel, um die die Seite breiter ist als das Fenster; `gleich`: Name → [mit, ohne];
 * `reihe`: Pixelpaare quer durch die Marke (mindestens eines muss sich unterscheiden). Liefert die Fehlertexte.
 */
export function gemeldetFehler({ kachel, marke, quer, gleich, reihe }) {
  const abstand = ([a, b]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0)
  const fehler = []
  if (marke.l < kachel.l || marke.r > kachel.r || marke.t < kachel.t || marke.b > kachel.b) fehler.push('die Marke ragt aus der Kachel')
  if (quer > 0) fehler.push(`die Seite läuft ${quer} px quer über`)
  for (const [name, paar] of Object.entries(gleich)) if (abstand(paar) >= VERSCHIEDEN) fehler.push(`${name} ändert sich durch die Marke`)
  if (!reihe.some((paar) => abstand(paar) >= VERSCHIEDEN)) fehler.push('die Marke ist nicht sichtbar')
  return fehler
}

/** Rechtecke von Kachel, Marke und Cover. Läuft im Browser. */
function rechtecke([element, cover]) {
  const rel = (e) => {
    const r = e.getBoundingClientRect()
    return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }
  }
  const k = document.querySelector(element)
  return {
    kachel: rel(k),
    marke: rel(k.querySelector('[data-gemeldet]')),
    cover: rel(k.querySelector(cover)),
    quer: document.documentElement.scrollWidth - window.innerWidth,
  }
}

async function messeThema(seite, lesePixel, name, fall) {
  const kachel = seite.locator(fall.element).first()
  await kachel.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await seite.waitForTimeout(400)
  const lage = await seite.evaluate(rechtecke, [fall.element, fall.cover])
  const { kachel: k, marke: m, cover: c } = lage
  const rel = (x, y) => [x - k.l, y - k.t]
  const namen = ['Cover-Ecke oben links', 'Cover-Ecke oben rechts', 'Unterkante des Covers links', 'Unterkante des Covers rechts', 'Zeile unter der Marke']
  const fest = [rel(c.l, c.t), rel(c.r - 1, c.t), rel(c.l, c.b - 1), rel(c.r - 1, c.b - 1), rel(Math.round((m.l + m.r) / 2), m.b + 1)]
  const quer = Array.from({ length: 24 }, (_, i) => rel(m.l + Math.round(((m.r - m.l - 1) * i) / 23), Math.round((m.t + m.b) / 2)))
  const punkte = [...fest, ...quer]
  const ausschnitt = { x: k.l, y: k.t, width: k.r - k.l, height: k.b - k.t + UNTER_DER_KACHEL }
  const mit = await lesePixel({ png: (await seite.screenshot({ clip: ausschnitt })).toString('base64'), punkte })
  await kachel.locator('[data-gemeldet]').evaluate((e) => { e.style.visibility = 'hidden' })
  const ohne = await lesePixel({ png: (await seite.screenshot({ clip: ausschnitt })).toString('base64'), punkte })
  const gleich = Object.fromEntries(namen.map((n, i) => [n, [mit[i], ohne[i]]]))
  const reihe = quer.map((_, i) => [mit[fest.length + i], ohne[fest.length + i]])
  console.log(`  ${name}: Marke ${m.r - m.l}×${m.b - m.t} px, ${m.l - k.l} px von links, ${k.r - m.r} px frei nach rechts, Seite quer ${lage.quer} px`)
  return gemeldetFehler({ ...lage, gleich, reihe }).map((f) => `${name}: ${f}`)
}

/** Beide Themen am Handy; druckt die Ergebniszeile und gibt wahr zurück, wenn etwas rot ist. */
export async function meldeGemeldet({ chromium, antworte, dist, lesePixel }) {
  const browser = await chromium.launch()
  const fehler = []
  for (const thema of ['dunkel', 'hell']) {
    const kontext = await browser.newContext({ viewport: { width: BREITE, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', colorScheme: thema === 'dunkel' ? 'dark' : 'light' })
    const seite = await kontext.newPage()
    await seite.route('**/*', async (route) => {
      const pfad = new URL(route.request().url()).pathname
      if (!DATEIEN.test(pfad)) return antworte(route)
      const daten = JSON.parse(await readFile(path.join(dist, pfad.slice(1)), 'utf8'))
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mitMarke(daten)) })
    })
    for (const fall of FAELLE) {
      const name = `${thema} ${fall.name}`
      try {
        await seite.goto(fall.adresse, { waitUntil: 'networkidle' })
        if (fall.tag) await seite.locator(fall.tag).first().click()
        await seite.waitForSelector(fall.element, { timeout: 15_000 })
        fehler.push(...(await messeThema(seite, (a) => seite.evaluate(lesePixel, a), name, fall)))
      } catch (e) {
        fehler.push(`${name}: keine Marke gefunden (${String(e).slice(0, 80)})`)
      }
    }
    await kontext.close()
  }
  await browser.close()
  console.log(`\nMarke „laut <Quelle>“ an Kalenderkachel und Monatsliste (360 px, hell und dunkel, mit und ohne Marke: Cover-Ecken, Unterkante, Zeile darunter gleich, Marke sichtbar und in der Kachel): ${fehler.length ? '' : 'ok'}`)
  for (const f of fehler) console.log(`  ✕ ${f}`)
  return fehler.length > 0
}
