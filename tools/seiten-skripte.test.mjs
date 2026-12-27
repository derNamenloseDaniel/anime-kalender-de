/**
 * Test für `tools/seiten-skripte.mjs` (DD-65): echter Browser gegen eine Kulisse, jede Anfrage beantwortet `route`, nichts geht ins Netz.
 * Die Kulisse setzt fremde Skripte so ein, wie es am Rand geschieht: im HTML, nachgeladen und von der Seite selbst gesperrt.
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { ADRESSEN, DATENSCHUTZ, fremderHost, messe, messeOderFehler, zeile } from './seiten-skripte.mjs'
import { browserPfad, starteBrowser } from './seiten-bedienung/seite.mjs'

const EIGEN = 'anime-kalender.de'
assert.equal(fremderHost('https://static.cloudflareinsights.com/beacon.min.js/v1', EIGEN), 'static.cloudflareinsights.com')
assert.equal(fremderHost('http://fremd.example/x.js', EIGEN), 'fremd.example')
assert.equal(fremderHost('https://anime-kalender.de/assets/a.js', EIGEN), undefined)
assert.equal(fremderHost('https://www.anime-kalender.de/a.js', EIGEN), undefined)
assert.equal(fremderHost('https://boese-anime-kalender.de/a.js', EIGEN), 'boese-anime-kalender.de')
assert.equal(fremderHost('blob:https://fremd.example/1', EIGEN), undefined)
assert.equal(fremderHost('data:text/javascript,1', EIGEN), undefined)

assert.equal(zeile({ fremde: [], fehler: 'Antwort 503' }), 'Live-Seite nicht geprüft: Antwort 503')
assert.equal(zeile({ fremde: [] }), 'Fremde Skript-Hosts: keine')
assert.equal(zeile({ fremde: [{ host: 'a.example' }, { host: 'b.example' }] }), 'Fremde Skript-Hosts: a.example, b.example')

const KOPF = '<script src="/assets/eigen.js"></script>'
const TEXT = '<h1>Datenschutzerklärung</h1><p>Cloudflare Web Analytics</p>'
const EINGESETZT = '<script type="module" src="https://rand.example/beacon.min.js"></script>'

/** Kontext, der jede Adresse aus `html` bedient; Skripte: `rand.example` lädt `kette.example` nach. */
const kulisse = (html, { status = 200, gesehen = [] } = {}) => async (kontext) => {
  await kontext.route('**/*', (route) => {
    const anfrage = route.request()
    if (anfrage.resourceType() === 'document') {
      gesehen.push(anfrage.headers()['user-agent'])
      return route.fulfill({ status, contentType: 'text/html; charset=utf-8', body: html })
    }
    const nachladen = anfrage.url().includes('rand.example') ? "const s=document.createElement('script');s.src='https://kette.example/k.js';document.head.append(s)" : ''
    return route.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: nachladen })
  })
}

if (browserDa('seiten-skripte', { executablePath: () => browserPfad() ?? chromium.executablePath() })) {
  const browser = await starteBrowser()
  const hosts = async (html) => (await messe(browser, { nachlauf: 300, vorbereiten: kulisse(html) })).fremde.map((f) => f.host).sort()
  const grund = async (html, optionen) => (await messeOderFehler(starteBrowser, { nachlauf: 0, vorbereiten: kulisse(html, optionen) })).fehler
  try {
    assert.ok(ADRESSEN.includes(DATENSCHUTZ) && ADRESSEN.includes('/'))
    assert.deepEqual(await hosts(KOPF + TEXT), [], 'nur eigene Skripte')
    assert.deepEqual(await hosts(KOPF + EINGESETZT + TEXT), ['kette.example', 'rand.example'], 'eingesetztes Skript und was es nachlädt')
    const csp = `<meta http-equiv="Content-Security-Policy" content="script-src 'self'">`
    assert.deepEqual(await hosts(csp + KOPF + EINGESETZT + TEXT), ['rand.example'], 'gesperrt steht es trotzdem im Dokument')

    const gesehen = []
    const r = await messe(browser, { nachlauf: 0, vorbereiten: kulisse(KOPF + EINGESETZT + TEXT, { gesehen }) })
    assert.deepEqual(r.fremde.find((f) => f.host === 'rand.example'), { host: 'rand.example', seite: '/' }, 'erste Fundstelle')
    assert.match(r.datenschutz, /Cloudflare Web Analytics/)
    assert.equal(gesehen.length, ADRESSEN.length)
    assert.ok(gesehen.every((k) => /Chrome\/\d/.test(k) && !/Headless/.test(k)), 'gewöhnliche Browser-Kennung')

    assert.match(await grund(KOPF + TEXT, { status: 503 }), /Antwort 503/)
    assert.match(await grund(TEXT), /kein einziges Skript gesehen/)
    assert.match(await grund(`${KOPF}<p>Wartung</p>`), /Datenschutztext nicht gefunden/)
    assert.equal((await messeOderFehler(async () => { throw new Error('kein Browser\nStapel') })).fehler, 'kein Browser')
    assert.equal(await grund(KOPF + TEXT), undefined)
  } finally {
    await browser.close()
  }
  console.log('ok seiten-skripte')
}
