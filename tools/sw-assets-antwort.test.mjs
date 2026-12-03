/**
 * Service Worker, `/assets/` (Ausfall 03.12.2026): eine HTML-Antwort für ein Skript oder Stylesheet wird nie durchgereicht und nie abgelegt
 * (Netzwerkfehler statt dessen); eine passende Antwort kommt durch und wird abgelegt. Der echte `public/sw.js` läuft in einer Kulisse.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const quelltext = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')

async function anfrage(adresse, antwort) {
  const abgelegt = []
  const handler = {}
  const cache = {
    match: async () => undefined,
    put: async (r) => abgelegt.push(r.url ?? String(r)),
    keys: async () => [],
    delete: async () => true,
  }
  const kulisse = {
    self: {
      addEventListener: (name, f) => (handler[name] = f),
      location: { origin: 'https://anime-kalender.de' },
      skipWaiting() {},
      clients: { claim() {} },
    },
    caches: {
      open: async () => cache,
      keys: async () => [],
      match: async () => undefined,
      delete: async () => true,
    },
    fetch: async () => antwort,
    ...{ URL, Request, Response, Promise, console },
  }
  vm.createContext(kulisse)
  vm.runInContext(quelltext, kulisse)
  let gewaehlt
  const request = new Request(adresse)
  handler.fetch({ request, respondWith: (p) => (gewaehlt = p), waitUntil() {} })
  assert.ok(gewaehlt, `${adresse}: der Worker beantwortet die Anfrage`)
  const ergebnis = await gewaehlt.then(
    (r) => ({ status: r.status }),
    (e) => ({ fehler: e.message }),
  )
  return { ...ergebnis, abgelegt }
}

const html404 = () => new Response('<!doctype html>', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } })
const html200 = () => new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } })
const js = () => new Response('export{}', { status: 200, headers: { 'content-type': 'text/javascript' } })

let r = await anfrage('https://anime-kalender.de/assets/index-abc.js', html404())
assert.match(r.fehler ?? '', /Fehlantwort/, '404-HTML für .js: Netzwerkfehler statt Durchreichen')
assert.equal(r.abgelegt.length, 0, '404-HTML für .js wird nicht abgelegt')

r = await anfrage('https://anime-kalender.de/assets/index-abc.js', html200())
assert.match(r.fehler ?? '', /Fehlantwort/, '200-HTML für .js: Netzwerkfehler')
assert.equal(r.abgelegt.length, 0, '200-HTML für .js wird nicht abgelegt')

r = await anfrage('https://anime-kalender.de/assets/index-abc.css', html200())
assert.match(r.fehler ?? '', /Fehlantwort/, 'HTML für .css: Netzwerkfehler')

r = await anfrage('https://anime-kalender.de/assets/index-abc.js', js())
assert.equal(r.status, 200, 'echtes JavaScript kommt durch')
assert.equal(r.abgelegt.length, 1, 'echtes JavaScript wird abgelegt')

r = await anfrage('https://anime-kalender.de/assets/font-abc.woff2', new Response('x', { status: 200, headers: { 'content-type': 'font/woff2' } }))
assert.equal(r.status, 200, 'eine Schrift kommt durch')

console.log('sw-assets-antwort: Alles grün')
