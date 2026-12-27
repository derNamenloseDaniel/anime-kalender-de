/**
 * Test für `tools/seiten-skripte.mjs` (DD-65): echter Browser gegen eine Kulisse, jede Anfrage beantwortet `route`, nichts geht ins Netz.
 * Die Kulisse setzt fremde Skripte so ein, wie es am Rand geschieht: im HTML, nachgeladen, verspätet und von der Seite selbst gesperrt.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { ADRESSEN, DATENSCHUTZ, fremderHost, main, messe, messeOderFehler, zeile } from './seiten-skripte.mjs'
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
/** Der Text steht wie auf der echten Seite nur in der Ansicht „Datenschutz“. */
const TEXT = "<p>Kalender</p><script>if (location.hash === '#/datenschutz') document.body.insertAdjacentHTML('beforeend', '<h1>Datenschutzerklärung</h1><p>Cloudflare Web Analytics</p>')</script>"
const SPAET = "<script>addEventListener('load', () => setTimeout(() => document.body.append(Object.assign(document.createElement('script'), { src: 'https://spaet.example/s.js' })), 50))</script>"
const EINGESETZT = '<script type="module" src="https://rand.example/beacon.min.js"></script>'

// Der Einstieg als Prozess: ohne Ziel Exit 2, ohne Netz und ohne Datei.
const ordner = mkdtempSync(join(tmpdir(), 'seiten-skripte-'))
process.on('exit', () => rmSync(ordner, { recursive: true, force: true }))
const ohneZiel = spawnSync(process.execPath, [fileURLToPath(new URL('./seiten-skripte.mjs', import.meta.url))], { cwd: ordner, encoding: 'utf8', timeout: 30_000 })
assert.equal(ohneZiel.status, 2, ohneZiel.stderr)
assert.match(ohneZiel.stderr, /^Aufruf: /)
assert.deepEqual(readdirSync(ordner), [])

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
  const hosts = async (html) => (await messe(browser, { nachlauf: 250, vorbereiten: kulisse(html) })).fremde.map((f) => f.host).sort()
  const grund = async (html, optionen) => (await messeOderFehler(starteBrowser, { nachlauf: 0, vorbereiten: kulisse(html, optionen) })).fehler
  try {
    assert.ok(ADRESSEN.includes(DATENSCHUTZ) && ADRESSEN.includes('/'))
    assert.deepEqual(await hosts(KOPF + TEXT), [], 'nur eigene Skripte')
    assert.deepEqual(await hosts(KOPF + EINGESETZT + TEXT), ['kette.example', 'rand.example'], 'eingesetztes Skript und was es nachlädt')
    const csp = `<meta http-equiv="Content-Security-Policy" content="script-src 'self' 'unsafe-inline'">`
    assert.deepEqual(await hosts(csp + KOPF + EINGESETZT + TEXT), ['rand.example'], 'auch von der Seite gesperrt')
    assert.deepEqual(await hosts(KOPF + SPAET + TEXT), ['spaet.example'], 'kurz nach dem Laden')

    const gesehen = []
    const r = await messe(browser, { nachlauf: 0, vorbereiten: kulisse(KOPF + EINGESETZT + TEXT, { gesehen }) })
    assert.deepEqual(r.fremde.find((f) => f.host === 'rand.example'), { host: 'rand.example', seite: '/' }, 'erste Fundstelle')
    assert.match(r.datenschutz, /Cloudflare Web Analytics/)
    assert.equal(gesehen.length, ADRESSEN.length)
    assert.ok(gesehen.every((k) => /Chrome\/\d/.test(k) && !/Headless/.test(k)), 'gewöhnliche Browser-Kennung')

    assert.match(await grund(KOPF + TEXT, { status: 503 }), /Antwort 503/)
    assert.match(await grund(TEXT), /kein einziges Skript gesehen/)
    assert.match(await grund(`${KOPF}<p>Wartung</p>`), /Datenschutztext nicht gefunden/)
    assert.deepEqual(await messeOderFehler(async () => { throw new Error('kein Browser\nStapel') }), { fremde: [], datenschutz: '', fehler: 'kein Browser' })
    assert.equal(await grund(KOPF + TEXT), undefined)

    /* Der ganze Weg mit dem Browserstart des Tageslaufs; die Kulisse beantwortet jede Anfrage. */
    const ziel = join(ordner, 'aus.json')
    assert.equal(await main(['--aus', ziel], { nachlauf: 250, vorbereiten: kulisse(KOPF + EINGESETZT + TEXT) }), 0)
    const datei = JSON.parse(readFileSync(ziel, 'utf8'))
    assert.deepEqual([datei.fremde.map((f) => f.host).sort(), datei.fehler], [['kette.example', 'rand.example'], undefined])
    assert.equal(await main(['--aus', ziel], { nachlauf: 0, vorbereiten: kulisse(KOPF, { status: 503 }) }), 0, 'gescheiterte Messung reißt den Tageslauf nicht mit')
    assert.match(JSON.parse(readFileSync(ziel, 'utf8')).fehler, /Antwort 503/)
    assert.deepEqual(readdirSync(ordner), ['aus.json'])
  } finally {
    await browser.close()
  }
  console.log('ok seiten-skripte')
}
