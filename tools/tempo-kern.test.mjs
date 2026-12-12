/** Test für tools/tempo-kern.mjs: Median und die Auslieferung eines Build-Ordners unter der Live-Adresse (Attrappen, kein Browser). */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BASIS, ausDistLiefern, fehlendUrteil, fremdUrteil, fremdhostsAbfangen, median } from './tempo-kern.mjs'

assert.equal(median([3, 1, 2]), 2)
assert.equal(median([5, 1, 9, 3]), 5, 'gerade Zahl: das obere mittlere Element')
assert.equal(median([7]), 7)
const roh = [3, 1, 2]
median(roh)
assert.deepEqual(roh, [3, 1, 2], 'Eingabe bleibt unsortiert')

const dist = mkdtempSync(join(tmpdir(), 'tempo-kern-'))
try {
  writeFileSync(join(dist, 'index.html'), '<h1>start</h1>')
  mkdirSync(join(dist, 'data'))
  writeFileSync(join(dist, 'data/woche.json'), '{"a":1}')
  writeFileSync(join(dist, 'x.unbekannt'), 'roh')
  let handler
  const fehlend = await ausDistLiefern({ route: async (muster, h) => { assert.equal(muster, `${BASIS}**`); handler = h } }, dist)
  const lauf = async (url) => {
    const r = {}
    await handler({ request: () => ({ url: () => url }), fulfill: async (o) => (r.fulfill = o), continue: async () => (r.weiter = true), abort: async () => (r.abbruch = true) })
    return r
  }
  const start = await lauf(`${BASIS}`)
  assert.equal(start.fulfill.contentType, 'text/html')
  assert.equal(String(start.fulfill.body), '<h1>start</h1>', 'Wurzel liefert index.html')
  assert.equal((await lauf(`${BASIS}data/woche.json`)).fulfill.contentType, 'application/json')
  assert.equal((await lauf(`${BASIS}x.unbekannt`)).fulfill.contentType, 'application/octet-stream', 'unbekannte Endung')
  assert.equal(fehlend.length, 0, 'bis hierher fehlte nichts')
  for (const url of [`${BASIS}fehlt.js`, `${BASIS}ohne-endung`, `${BASIS}data`]) {
    const r = await lauf(url)
    assert.equal(r.abbruch, true, `${url}: fehlt im Build, wird abgebrochen`)
    assert.equal(r.weiter, undefined, `${url}: geht nie ins Netz`)
    assert.equal(r.fulfill, undefined, `${url}: wird nicht geliefert`)
  }
  assert.deepEqual(fehlend, ['/fehlt.js', '/ohne-endung', '/data'], 'jede abgebrochene Anfrage wird gezählt')
  assert.equal(fehlendUrteil([]).ok, true)
  assert.equal(fehlendUrteil(fehlend).ok, false, 'eine abgebrochene Anfrage macht die Messung rot')
  assert.match(fehlendUrteil(fehlend).zeile, /: 3 \(\/fehlt\.js, \/ohne-endung, \/data\)$/)
  assert.match(fehlendUrteil(['/a', '/a']).zeile, /: 2 \(\/a\)$/, 'Beispiele ohne Dubletten')
  assert.match(fehlendUrteil(['/1', '/2', '/3', '/4', '/5', '/6']).zeile, /: 6 \(\/1, \/2, \/3, \/4, \/5\)$/, 'höchstens fünf Beispiele')
  assert.equal(fehlendUrteil(['/a']).ok, false, 'schon eine einzige fehlende Datei ist rot')
  const geteilt = []
  await ausDistLiefern({ route: async (_m, h) => (handler = h) }, dist, geteilt)
  await lauf(`${BASIS}zweiter-kontext.js`)
  assert.deepEqual(geteilt, ['/zweiter-kontext.js'], 'eine übergebene Liste wird gefüllt (Leerlauf-Test: mehrere Kontexte)')
} finally {
  rmSync(dist, { recursive: true, force: true })
}

/* Fremdhosts: Attrappe wie Playwright (route mit Muster und Handler); N-84, Fremdhosts gehen nie ins Netz. */
let fremdHandler
let fremdMuster
const fremd = await fremdhostsAbfangen({ route: async (muster, h) => { fremdMuster = muster; fremdHandler = h } })
const fremdLauf = async (url, typ) => {
  const r = { weiter: false }
  await fremdHandler({
    request: () => ({ url: () => url, resourceType: () => typ }),
    fulfill: async (o) => (r.fulfill = o),
    continue: async () => (r.weiter = true),
    abort: async () => (r.abbruch = true),
    fallback: async () => (r.fallback = true),
  })
  return r
}
assert.ok(fremdMuster.test('https://image.tmdb.org/t/p/w185/x.jpg') && fremdMuster.test('http://s4.anilist.co/x'), 'das Muster erfasst jede http(s)-Adresse')
assert.deepEqual(fremd, [], 'bis hierher wurde nichts abgefangen')
const cover = await fremdLauf('https://image.tmdb.org/t/p/w185/x.jpg', 'image')
assert.equal(cover.fulfill.status, 200, 'Bild eines Fremdhosts bekommt eine feste Antwort')
assert.equal(cover.fulfill.contentType, 'image/png')
assert.ok(cover.fulfill.body.length > 20 && cover.fulfill.body.subarray(1, 4).toString() === 'PNG', 'die Antwort ist ein echtes PNG')
assert.equal(cover.weiter || cover.fallback === true, false, 'Fremdhost: nie weiter ins Netz, nie an die Build-Auslieferung')
assert.deepEqual(fremd, ['image.tmdb.org'], 'eine Anfrage, Zähler 1, mit Host')
const schrift = await fremdLauf('https://fonts.example.org/a.woff2', 'font')
assert.equal(schrift.abbruch, true, 'Nicht-Bild eines Fremdhosts wird abgebrochen')
assert.equal(schrift.fulfill, undefined)
assert.equal(schrift.weiter, false, 'auch der Abbruch geht nie ins Netz')
assert.deepEqual(fremd, ['image.tmdb.org', 'fonts.example.org'], 'der Abbruch wird gezählt')
const eigene = await fremdLauf(`${BASIS}assets/a.js`, 'script')
assert.equal(eigene.fallback, true, 'die eigene Adresse geht an die Auslieferung aus dem Build')
assert.equal(eigene.fulfill, undefined)
assert.equal(eigene.abbruch, undefined)
assert.equal(fremd.length, 2, 'die eigene Adresse zählt nicht als Fremdhost')
for (const url of ['https://anime-kalender.de.evil.example/x.png', 'https://evil-anime-kalender.de/x.png', 'http://anime-kalender.de/x.png', 'https://www.anime-kalender.de/x.png']) {
  const r = await fremdLauf(url, 'image')
  assert.equal(r.fallback, undefined, `${url}: ähnliche Adresse ist ein Fremdhost`)
  assert.equal(r.fulfill.status, 200, `${url}: abgefangen`)
}
assert.equal(fremd.length, 6, 'vier ähnliche Adressen zählen alle')
const geteiltFremd = []
await fremdhostsAbfangen({ route: async (_m, h) => (fremdHandler = h) }, geteiltFremd)
await fremdLauf('https://s4.anilist.co/file/x.png', 'image')
assert.deepEqual(geteiltFremd, ['s4.anilist.co'], 'eine übergebene Liste wird gefüllt (Leerlauf-Test: mehrere Kontexte)')
assert.equal(fremdUrteil([]).zeile, 'Fremdhosts abgefangen (nicht ins Netz): 0')
assert.equal(fremdUrteil(['a.de', 'b.de', 'a.de']).zeile, 'Fremdhosts abgefangen (nicht ins Netz): 3 (a.de, b.de)', 'Hosts ohne Dubletten')
assert.match(fremdUrteil(['1', '2', '3', '4', '5', '6']).zeile, /: 6 \(1, 2, 3, 4, 5\)$/, 'höchstens fünf Hosts')

console.log('tempo-kern.test: ok')
