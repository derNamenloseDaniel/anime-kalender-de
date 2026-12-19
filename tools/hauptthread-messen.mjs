/**
 * Hauptthread-Last einer gebauten Seite messen, ohne Server und ohne Netz: headless Chromium liefert `dist/` über `page.route`
 * aus (Host anime.test, kein Port, kein sichtbares Fenster), jede fremde Adresse wird abgebrochen (Bilder: 1-Pixel-GIF).
 * CPU gedrosselt (Standard 4×). Ausgabe: Median/Spanne der Total Blocking Time (Long Tasks nach FCP), Summe je Phase (Start bis
 * erste Liste, Nachladen), Eigenzeit je Funktion aus dem V8-Profil mit Datei:Zeile aus der Quellkarte, optional Aufrufzähler.
 * Nicht gleichzusetzen mit Lighthouse (anderer Rechner, kein Netz, nur Long Tasks): docs/wissen/betrieb, „Hauptthread messen“.
 *
 * Bau mit Quellkarte (Platz sparen, danach löschen): `npx vite build --sourcemap --outDir <ordner>`.
 * Aufruf: `node tools/hauptthread-messen.mjs <dist> [--route kalender|datenbank|titel|#/…] [--titel <adresse>] [--laeufe 5]
 *   [--drossel 4] [--dauer 9000] [--profil-laeufe 1] [--top 15] [--liste <selektor>] [--grenze <ms>] [--zaehle f1,f2] [--speicher <datei.json>] [--json]`
 * Die Auswertung steht in `hauptthread-auswertung.mjs` (getestet ohne Browser).
 */
import { chromium } from 'playwright'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, extname, join, resolve, sep } from 'node:path'
import { browserDa } from './browser-weiche.mjs'
import { argsLesen, aufrufZaehler, bericht, eigenzeiten, laeufeZusammen, laufKennzahlen, median, nameOffset, offsetZuStelle, profileMedian, routeHash, spitzen } from './hauptthread-auswertung.mjs'
import { quellName } from './hauptthread-quellname.mjs'
import { speicherBeschreibung, speicherPruefen, speicherSetzen } from './hauptthread-speicher.mjs'

const HOST = 'anime.test'
const MIME = { '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' }
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')

/**
 * Quellkarten-Nachschlager für ein dist (lädt jede .map und das Bündel einmal; ohne Karte → null). Der Name kommt zuerst aus
 * `quellName` (Kennung hinter „function“, vor Pfeilfunktion oder useCallback-Aufruf), sonst aus der Karte an der Stelle; Treffer
 * werden gemerkt, weil jede Profil-Probe nachschlägt.
 */
async function kartenLeser(dist) {
  const { TraceMap, originalPositionFor } = await import('@jridgewell/trace-mapping')
  const karten = new Map()
  const treffer = new Map()
  return (datei, line, column) => {
    if (!karten.has(datei)) {
      const f = join(dist, datei + '.map')
      const b = resolve(dist, '.' + datei)
      const text = b.startsWith(dist + sep) && existsSync(b) ? readFileSync(b, 'utf8') : null
      karten.set(datei, existsSync(f) ? { karte: new TraceMap(readFileSync(f, 'utf8')), text } : null)
    }
    const k = karten.get(datei)
    if (!k) return null
    const schluessel = `${datei}:${line}:${column}`
    if (!treffer.has(schluessel)) {
      const o = originalPositionFor(k.karte, { line, column })
      const name = k.text ? quellName(k.karte, k.text, line, column) : undefined
      treffer.set(schluessel, name ? { ...o, name } : o)
    }
    return treffer.get(schluessel)
  }
}

/** Antwort aus dist; Pfade außerhalb von dist gibt es nicht. */
function dateiAntwort(dist, pfad) {
  let p = decodeURIComponent(pfad)
  if (p.endsWith('/')) p += 'index.html'
  const f = resolve(dist, '.' + p)
  if (!f.startsWith(dist + sep) || !existsSync(f) || !statSync(f).isFile()) return null
  return { status: 200, contentType: MIME[extname(f)] ?? 'application/octet-stream', body: readFileSync(f), headers: { 'cache-control': 'no-store' } }
}

async function routeEinrichten(page, dist, zaehler) {
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url())
    if (u.hostname !== HOST) {
      zaehler.fremd++ // nichts geht nach außen: Bild → GIF, alles andere → abort
      if (route.request().resourceType() === 'image') return route.fulfill({ status: 200, contentType: 'image/gif', body: GIF })
      return route.abort()
    }
    return route.fulfill(dateiAntwort(dist, u.pathname) ?? { status: 404, body: 'nicht in dist' })
  })
}

/** In der Seite: Long Tasks, FCP und der Zeitpunkt der ersten Liste (erstes Element des Selektors). */
function beobachter(selektor) {
  window.__ht = { lt: [], fcp: 0, liste: 0 }
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__ht.lt.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true })
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.name === 'first-contentful-paint') window.__ht.fcp = e.startTime })).observe({ type: 'paint', buffered: true })
  const mo = new MutationObserver(() => {
    if (!window.__ht.liste && document.querySelector(selektor)) { window.__ht.liste = performance.now(); mo.disconnect() }
  })
  mo.observe(document, { childList: true, subtree: true })
}

/** Ein Lauf in frischem Kontext. art: 'plain' | 'profil' | 'zaehlen' (Profil und Zählung verändern die Zeiten, daher getrennt). */
async function lauf(browser, dist, einst, art) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, serviceWorkers: 'block' })
  try {
    const page = await ctx.newPage()
    const z = { fremd: 0 }
    await routeEinrichten(page, dist, z)
    await page.addInitScript(beobachter, einst.liste)
    if (einst.paare) await page.addInitScript(speicherSetzen, einst.paare)
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: einst.drossel })
    if (art !== 'plain') {
      await cdp.send('Profiler.enable')
      if (art === 'profil') { await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start') }
      else await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false })
    }
    await page.goto(`http://${HOST}/${routeHash(einst.route, einst.titel)}`, { waitUntil: 'load' })
    await page.waitForTimeout(einst.dauer)
    const ergebnis = { fremd: z.fremd }
    if (art === 'profil') ergebnis.profil = (await cdp.send('Profiler.stop')).profile
    if (art === 'zaehlen') ergebnis.abdeckung = (await cdp.send('Profiler.takePreciseCoverage')).result
    ergebnis.jetzt = await page.evaluate(() => performance.now())
    const ht = await page.evaluate(() => window.__ht)
    return { ...ergebnis, langeAufgaben: ht.lt, fcp: ht.fcp, ersteListe: ht.liste }
  } finally {
    await ctx.close()
  }
}

/** Zählung: Skript-Texte (nur js aus dist/assets) für Offset → Zeile/Spalte. */
function stelleAusDist(dist) {
  const texte = new Map()
  return (url, offset) => {
    const datei = new URL(url).pathname
    if (!texte.has(datei)) { const f = resolve(dist, '.' + datei); texte.set(datei, f.startsWith(dist + sep) && existsSync(f) ? readFileSync(f, 'utf8') : null) }
    const t = texte.get(datei)
    return t ? offsetZuStelle(t, nameOffset(t, offset)) : null
  }
}

async function messen(einst) {
  const dist = resolve(einst.dist)
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`${dist}: kein dist-Ordner mit index.html`)
  const nachschlagen = await kartenLeser(dist)
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] })
  try {
    const laeufe = []
    let fremd = 0
    for (let i = 0; i < einst.laeufe; i++) {
      const r = await lauf(browser, dist, einst, 'plain')
      fremd += r.fremd
      laeufe.push(laufKennzahlen({ langeAufgaben: r.langeAufgaben, fcp: r.fcp, ersteListe: einst.grenze ?? r.ersteListe }))
    }
    const profile = []
    for (let i = 0; i < einst.profilLaeufe; i++) {
      const r = await lauf(browser, dist, einst, 'profil')
      fremd += r.fremd
      profile.push(eigenzeiten(r.profil, r.jetzt, nachschlagen, r.fcp))
    }
    let zaehler = []
    if (einst.zaehle.length) {
      const r = await lauf(browser, dist, einst, 'zaehlen')
      fremd += r.fremd
      zaehler = aufrufZaehler(r.abdeckung, einst.zaehle, nachschlagen, stelleAusDist(dist))
    }
    const listen = laeufe.map((l) => l.ersteListe).filter((x) => x !== null)
    return {
      route: routeHash(einst.route, einst.titel),
      drossel: einst.drossel,
      listeSelektor: einst.liste,
      speicher: speicherBeschreibung(einst.speicher && basename(einst.speicher), einst.paare),
      profilLaeufe: einst.profilLaeufe,
      zusammen: laeufeZusammen(laeufe),
      laeufe,
      ersteListeMedian: listen.length ? median(listen) : null,
      top: profile.length ? spitzen(profileMedian(profile), einst.top) : [],
      zaehler,
      fremdAbgebrochen: fremd,
    }
  } finally {
    await browser.close()
  }
}

const einst = argsLesen(process.argv.slice(2))
if (!einst.fehler && einst.speicher) {
  let text = null
  try { text = readFileSync(einst.speicher, 'utf8') } catch (e) { einst.fehler = `--speicher: ${basename(einst.speicher)} nicht lesbar (${e.code ?? e.message})` }
  if (text !== null) { const p = speicherPruefen(text, basename(einst.speicher)); if (p.fehler) einst.fehler = p.fehler; else einst.paare = p.paare }
}
if (einst.fehler) {
  console.error(`hauptthread-messen: ${einst.fehler}\nAufruf: node tools/hauptthread-messen.mjs <dist> [--route kalender|datenbank|titel] [--laeufe 5] [--drossel 4] [--zaehle f1,f2] [--speicher <datei.json>] [--json]`)
  process.exit(2)
}
if (browserDa('hauptthread-messen', chromium)) {
  const erg = await messen(einst)
  console.log(einst.json ? JSON.stringify(erg, null, 2) : bericht(erg))
}
