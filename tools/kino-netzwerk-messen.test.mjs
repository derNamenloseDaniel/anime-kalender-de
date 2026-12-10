/**
 * Test für `tools/kino-netzwerk-messen.js`, das Konsolen-Messskript für die kinoheld-Filmseite (fängt `fetch` und `XMLHttpRequest` ab,
 * `akKino()` listet die Abrufe mit Inhalt). Echter Browser (headless) auf einer Kleinseite unter `http://ak.test/`; jede Anfrage
 * beantwortet `route()` mit festen Texten, es geht nichts ins Netz. Soll-Werte von Hand aus den Texten gezählt:
 * `kb` = Länge / 102,4 gerundet, durch 10; „mit Inhalt“ heißt kb > 0,2 (Länge ab 256 Zeichen); Uhrzeiten = Treffer von `\d{2}:\d{2}`.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'

const skript = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'kino-netzwerk-messen.js'), 'utf8')
const auffuellen = (kopf, laenge) => kopf + ' '.repeat(laenge - kopf.length)

// Antworten je Pfad; die Länge bestimmt kb.
const ANTWORTEN = {
  '/film/a': auffuellen('"deutsch" OmU conan 20:15 20:30 21:00 22:00', 2048), // kb 2, vier Uhrzeiten
  '/ajax/shows': auffuellen('Untertitel', 1024), // kb 1, gesperrter Pfad, OmU über „untertitel“
  '/payment/x': auffuellen('nichts', 512), // kb 0,5, gesperrt
  '/user/y': auffuellen('nichts', 512), // kb 0,5, gesperrt
  '/xajax/z': auffuellen('nichts', 512), // kb 0,5, nicht gesperrt (nur Pfade, die damit beginnen)
  '/film/ajax/z': auffuellen('nichts', 512), // kb 0,5, „/ajax/“ mitten im Pfad: nicht gesperrt
  '/req/b': auffuellen('Synchron', 512), // über ein Request-Objekt geholt, deutsch über „synchron“
  '/klein': 'kurz', // kb 0
  '/s/de': auffuellen('Die de neue Fassung läuft', 300),
  '/s/subtitled': auffuellen('Film subtitled', 300),
  '/s/wort': auffuellen('verde Fassung und code fassung', 300),
  '/grenze/unten': 'u'.repeat(250), // 250 / 102,4 = 2,44 → 0,2: nicht über 0,2
  '/grenze/oben': 'o'.repeat(256), // 256 / 102,4 = 2,5 → 0,3: mit Inhalt
  '/drei': auffuellen('01:00 02:00 03:00', 300), // genau drei Uhrzeiten: kein Träger
  ['/lang/' + 'p'.repeat(70)]: auffuellen('lang', 300), // Pfad auf 60 Zeichen gekürzt
}

const chrome = process.env.AK_CHROME ? { executablePath: process.env.AK_CHROME } : {}
if (browserDa('kino-netzwerk-messen.test', chromium)) {
  const browser = await chromium.launch(chrome)
  try {
    const seite = async (aufrufe) => {
      const ctx = await browser.newContext()
      await ctx.route('**/*', (r) => {
        const pfad = new URL(r.request().url()).pathname
        if (pfad === '/') return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>t</title>' })
        return r.fulfill({ status: 200, contentType: 'text/plain', body: ANTWORTEN[pfad] ?? '' })
      })
      const s = await ctx.newPage()
      const logs = []
      s.on('console', (m) => m.type() === 'log' && logs.push(m.text()))
      await s.goto('http://ak.test/')
      await aufrufe(s)
      return { s, logs, schliessen: () => ctx.close() }
    }
    const einspielen = (s) => s.addScriptTag({ content: skript })
    const holen = (s, pfad) => s.evaluate(async (p) => (await fetch(p)).text(), pfad)
    const holenAlsRequest = (s, pfad) => s.evaluate(async (p) => (await fetch(new Request(p))).text(), pfad)
    const xhr = (s, pfad) =>
      s.evaluate((p) => new Promise((ok) => {
        const x = new globalThis.XMLHttpRequest()
        x.open('GET', p)
        x.addEventListener('loadend', () => setTimeout(ok, 50))
        x.send()
      }), pfad)

    // 1. Start: die Meldung, dass gemessen wird; ein zweites Einspielen meldet „läuft bereits“ und behält den Stand.
    const a = await seite(async () => {})
    await einspielen(a.s)
    assert.deepEqual(a.logs, ['Messung läuft. Jetzt auf der Seite eine Stadt oder ein Kino auswählen, bis Spielzeiten zu sehen sind — danach akKino() aufrufen.'])
    assert.equal(await a.s.evaluate(() => window.__akKinoLaeuft), true, 'Marke gesetzt')

    await holen(a.s, '/film/a')
    await einspielen(a.s)
    assert.equal(a.logs.at(-1), 'Messung läuft bereits — einfach akKino() aufrufen.', 'zweites Einspielen')

    await xhr(a.s, '/ajax/shows')
    await xhr(a.s, '/payment/x')
    await xhr(a.s, '/user/y')
    await holen(a.s, '/xajax/z')
    await holen(a.s, '/film/ajax/z')
    await holenAlsRequest(a.s, '/req/b')
    await holen(a.s, '/klein')
    await holen(a.s, '/grenze/unten')
    await holen(a.s, '/grenze/oben')
    await holen(a.s, '/drei')
    await holen(a.s, '/lang/' + 'p'.repeat(70))

    const mitInhalt = await a.s.evaluate(() => window.akKino())
    const soll = [
      { art: 'fetch', pfad: '/film/a', kb: 2, OmU: 'ja', deutsch: 'ja', zeiten: 4, conan: 'ja' },
      { art: 'xhr', pfad: '/ajax/shows  ⛔', kb: 1, OmU: 'ja', deutsch: '', zeiten: 0, conan: '' },
      { art: 'xhr', pfad: '/payment/x  ⛔', kb: 0.5, OmU: '', deutsch: '', zeiten: 0, conan: '' },
      { art: 'xhr', pfad: '/user/y  ⛔', kb: 0.5, OmU: '', deutsch: '', zeiten: 0, conan: '' },
      { art: 'fetch', pfad: '/xajax/z', kb: 0.5, OmU: '', deutsch: '', zeiten: 0, conan: '' },
      { art: 'fetch', pfad: '/film/ajax/z', kb: 0.5, OmU: '', deutsch: '', zeiten: 0, conan: '' },
      { art: 'fetch', pfad: '/req/b', kb: 0.5, OmU: '', deutsch: 'ja', zeiten: 0, conan: '' },
      { art: 'fetch', pfad: '/grenze/oben', kb: 0.3, OmU: '', deutsch: '', zeiten: 0, conan: '' },
      { art: 'fetch', pfad: '/drei', kb: 0.3, OmU: '', deutsch: '', zeiten: 3, conan: '' },
      { art: 'fetch', pfad: '/lang/' + 'p'.repeat(54), kb: 0.3, OmU: '', deutsch: '', zeiten: 0, conan: '' },
    ]
    assert.deepEqual(mitInhalt, soll, 'Abrufe mit Inhalt, in der Reihenfolge der Antworten')
    const bericht = a.logs.at(-2)
    assert.equal(bericht, '12 Abrufe seit dem Start, 10 mit Inhalt.\n⛔ = liegt unter einem in robots.txt gesperrten Pfad.', 'Kopfzeile: alle Abrufe und die mit Inhalt')
    assert.equal(a.logs.at(-1), 'Diese Antworten tragen Uhrzeiten — hier liegen die Vorstellungen:', 'Träger mit mehr als drei Uhrzeiten')
    await a.schliessen()

    // 2. Ohne Antwort mit mehr als drei Uhrzeiten: der Hinweis, ein Kino auszuwählen.
    const b = await seite(async () => {})
    await einspielen(b.s)
    await holen(b.s, '/drei')
    const nur = await b.s.evaluate(() => window.akKino())
    assert.equal(nur.length, 1)
    assert.equal(b.logs.at(-2), '1 Abrufe seit dem Start, 1 mit Inhalt.\n⛔ = liegt unter einem in robots.txt gesperrten Pfad.')
    assert.equal(b.logs.at(-1), 'Keine Antwort mit Uhrzeiten dabei. Wurde auf der Seite ein Kino ausgewählt, sodass Spielzeiten erschienen sind?')
    await b.schliessen()

    // 3. Die Seite bekommt ihre Antwort unverändert zurück (das Skript liest nur mit).
    const c = await seite(async () => {})
    await einspielen(c.s)
    assert.equal(await holen(c.s, '/klein'), 'kurz', 'fetch liefert den Text unverändert')
    assert.equal(await c.s.evaluate(() => new Promise((ok) => {
      const x = new globalThis.XMLHttpRequest()
      x.open('GET', '/klein')
      x.addEventListener('load', () => ok(x.responseText))
      x.send()
    })), 'kurz', 'XMLHttpRequest liefert den Text unverändert')
    // Zusätzliche Parameter von open() (hier: synchron) bleiben erhalten; die Antwort liegt sofort vor.
    assert.equal(await c.s.evaluate(() => {
      const x = new globalThis.XMLHttpRequest()
      x.open('GET', '/klein', false)
      x.send()
      return x.responseText
    }), 'kurz', 'synchroner XMLHttpRequest')
    await c.schliessen()

    // 4. Eine Antwort, deren Text nicht lesbar ist (der Strom bricht ab): sie zählt als Abruf, taucht aber nicht unter „mit Inhalt“ auf, die Seite bekommt die Antwort trotzdem.
    const d = await seite(async () => {})
    await d.s.evaluate(() => {
      window.fetch = async () => new Response(new ReadableStream({ start: (c) => c.error(new Error('abgebrochen')) }))
    })
    await einspielen(d.s)
    const antwortDa = await d.s.evaluate(async () => (await fetch('/kaputt')) instanceof Response)
    assert.equal(antwortDa, true, 'die Seite bekommt ihre Antwort')
    const keine = await d.s.evaluate(() => window.akKino())
    assert.deepEqual(keine, [])
    assert.equal(d.logs.at(-2), '1 Abrufe seit dem Start, 0 mit Inhalt.\n⛔ = liegt unter einem in robots.txt gesperrten Pfad.', 'der unlesbare Abruf zählt als Abruf')
    await d.schliessen()

    // 5. Die Sprachangabe „de … Fassung“ zählt als deutsch, „OmU“ und „subtitled“ als OmU; nur auf ganze Wörter (\bde\b).
    const e = await seite(async () => {})
    await einspielen(e.s)
    for (const pfad of ['/s/de', '/s/subtitled', '/s/wort']) await holen(e.s, pfad)
    const sprache = await e.s.evaluate(() => window.akKino())
    assert.deepEqual(sprache.map((x) => [x.pfad, x.OmU, x.deutsch]), [['/s/de', '', 'ja'], ['/s/subtitled', 'ja', ''], ['/s/wort', '', '']])
    await e.schliessen()
  } finally {
    await browser.close()
  }
  console.log('kino-netzwerk-messen.test: ok (fetch und XHR, Schwelle kb, gesperrte Pfade, Uhrzeiten, doppeltes Einspielen)')
}
