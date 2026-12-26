/**
 * Der Prüfstand am Tageslimit (26.12.2026): Nach dem Neuladen antwortete der Worker mit 429, die Netflix-Liste rechnete
 * aus dem Paket und zeigte 68 statt 3 offene Titel. Hier laufen `kontext.js` und `tageslimit.js` echt, der Speicher
 * überlebt das Neuladen (zweiter Sandkasten, derselbe Speicher).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')

const BASIS = 'https://newsletter.animekalender.workers.dev/pruefung'
const STAND = BASIS + '?stand=1'
const gut = { ok: true, anbieter: [{ plattform: 'netflix', offen: 3, ziele: [{ url: 'https://www.netflix.com/title/1' }] }] }
const limit = { ok: false, tageslimit: true, retryAfter: 3600 }
const json = (inhalt, status = 200) => new Response(JSON.stringify(inhalt), { status })

/** Eine Seite der Erweiterung; `speicher` ist `chrome.storage.local`, `antworten(url)` der Worker. */
function seite(speicher, antworten, jetzt = '2026-12-26T17:22:00Z') {
  const uhr = { ms: Date.parse(jetzt) }
  class Uhr extends Date {
    constructor(...a) {
      super(...(a.length ? a : [uhr.ms]))
    }
    static now() {
      return uhr.ms
    }
  }
  const k = {
    Date: Uhr,
    Intl,
    Response,
    setTimeout: () => 0,
    console,
    Promise,
    Number,
    Math,
    JSON,
    String,
    Array,
    Boolean,
    chrome: {
      runtime: { id: 'x' },
      storage: {
        local: {
          get: async (s) => Object.fromEntries([s].flat().filter((n) => n in speicher).map((n) => [n, speicher[n]])),
          set: async (w) => void Object.assign(speicher, JSON.parse(JSON.stringify(w))),
        },
        onChanged: { addListener() {} },
      },
    },
    fetch: async (url) => antworten(String(url)),
  }
  k.globalThis = k
  vm.createContext(k)
  for (const d of ['kontext.js', 'tageslimit.js']) vm.runInContext(readFileSync(`${__dirname}/${d}`, 'utf8'), k)
  return { k, uhr }
}
const ruhe = () => new Promise((r) => setImmediate(r))
const hinweis = (k) => {
  const zeilen = []
  k.AK_TAGESLIMIT.hinweisAnhaengen({ ownerDocument: { createElement: () => ({}) }, appendChild: (z) => zeilen.push(z.textContent) })
  return zeilen
}
const HEUTE = 'Tageslimit erreicht, weiter ab 19:30 · Liste von 18:22'

async function lauf() {
  const speicher = {}
  const vorher = seite(speicher, () => json(gut))
  assert.equal((await (await vorher.k.fetch(STAND)).json()).anbieter[0].offen, 3)
  await ruhe()
  assert.equal(speicher.akLetzterPruefstand.am, Date.parse('2026-12-26T17:22:00Z'), 'gute Antwort gemerkt, mit Zeitpunkt')

  /* Neu geladen, das Limit gilt. */
  const danach = seite(speicher, () => json(limit, 429), '2026-12-26T17:30:00Z')
  const r = await danach.k.fetch(STAND, { cache: 'no-store' })
  assert.equal(r.ok, true, 'statt der 429 kommt der gemerkte Stand')
  assert.deepEqual(JSON.parse(await r.text()), gut)
  assert.equal(danach.k.AK_TAGESLIMIT.aktiv(), true, 'die Pause gilt trotzdem')
  assert.deepEqual(hinweis(danach.k), [HEUTE])

  /* Am nächsten Tag mit Datum, damit ein alter Stand auffällt. */
  const morgen = seite(speicher, () => json(limit, 429), '2026-12-27T08:00:00Z')
  await morgen.k.fetch(STAND)
  assert.match(hinweis(morgen.k)[0], /Liste von 26\.12\., 18:22$/)

  /* 5xx zählt genauso, 404 nicht. */
  assert.equal((await seite(speicher, () => json({}, 503)).k.fetch(STAND)).status, 200, '503: gemerkter Stand')
  assert.equal((await seite(speicher, () => json({}, 500)).k.fetch(STAND)).status, 200, '500: gemerkter Stand')
  assert.equal((await seite(speicher, () => json({}, 404)).k.fetch(STAND)).status, 404, '404 bleibt 404')

  /* Eine einzelne 503 und eine 429 von Cloudflare selbst (kein JSON von uns) lösen keine Pause aus: Der alte Stand trägt trotzdem seine Uhrzeit. */
  for (const antwort of [() => json({}, 503), () => new Response('error code: 1015', { status: 429 })]) {
    const ohnePause = seite({ akLetzterPruefstand: speicher.akLetzterPruefstand }, antwort, '2026-12-26T17:30:00Z')
    assert.deepEqual(hinweis(ohnePause.k), [], 'vor dem Abruf kein Hinweis')
    assert.equal((await ohnePause.k.fetch(STAND)).status, 200)
    assert.equal(ohnePause.k.AK_TAGESLIMIT.aktiv(), false, 'keine Pause')
    assert.deepEqual(hinweis(ohnePause.k), ['Server antwortet nicht · Liste von 18:22'])
  }

  /* Andere Abrufe bekommen nie den Stand, und er wird von ihnen nie überschrieben. */
  assert.equal((await danach.k.fetch(BASIS + '?gemeldet=x')).status, 429, '?gemeldet= bleibt 429')
  await seite(speicher, () => json({ anbieter: [] })).k.fetch('https://fremd.example/?stand=1')
  await seite(speicher, () => json({ ok: true })).k.fetch(STAND)
  await ruhe()
  assert.deepEqual(speicher.akLetzterPruefstand.inhalt, gut, 'fremde und leere Antworten überschreiben nichts')

  /* Ohne gemerkten Stand bleibt die Fehlerantwort; der Hinweis nennt dann keine Uhrzeit. */
  const leer = seite({}, () => json(limit, 429), '2026-12-26T17:30:00Z')
  assert.equal((await leer.k.fetch(STAND)).status, 429)
  assert.deepEqual(hinweis(leer.k), ['Tageslimit erreicht, weiter ab 19:30'])

  /* Kommt wieder ein frischer Stand, verschwindet die Uhrzeit. */
  let art = 429
  const wieder = seite(speicher, () => (art === 429 ? json(limit, 429) : json(gut)), '2026-12-26T17:30:00Z')
  await wieder.k.fetch(STAND)
  art = 200
  await wieder.k.fetch(STAND)
  assert.deepEqual(hinweis(wieder.k), ['Tageslimit erreicht, weiter ab 19:30'])
  let status = 503
  const erholt = seite({ akLetzterPruefstand: speicher.akLetzterPruefstand }, () => (status === 503 ? json({}, 503) : json(gut)), '2026-12-26T17:30:00Z')
  await erholt.k.fetch(STAND)
  status = 200
  await erholt.k.fetch(STAND)
  assert.deepEqual(hinweis(erholt.k), [], 'nach dem frischen Stand ist der Hinweis weg')

  console.log('tageslimit-letzter-stand: alles ok')
}
lauf().catch((e) => {
  console.error(e)
  process.exit(1)
})
