/**
 * Zusicherungen (N49, 25.12.2026): Nach genau einem Besuch liegen die geladenen Daten im Daten-Cache, ohne neue Übertragung.
 * Der echte Aufrufer (`registerServiceWorker`, `web/src/lib/pwa.ts`) meldet an den echten `public/sw.js` in einer Kulisse mit
 * HTTP-Cache und Netz. Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const quelltext = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
const HERKUNFT = 'https://anime-kalender.de'
const d = (p: string) => `${HERKUNFT}/data/${p}`
const ohneKennung = (u: string) => u.split('?')[0]

type Stand = { http: Record<string, number>; vorher?: string[]; voll?: boolean; offline?: boolean }

/** Der echte Worker: `http` ist der HTTP-Cache (Adresse → Status), `netz` zählt jeden Abruf, der ihn verlässt. */
function worker({ http, vorher = [], voll = false, offline = false }: Stand) {
  const handler: Record<string, (e: unknown) => void> = {}
  const daten = new Map<string, Response>(vorher.map((u) => [u, new Response('alt')]))
  const anderer = { match: async () => undefined, put: async () => {}, keys: async () => [], delete: async () => false }
  const netz: string[] = []
  const adr = (r: string | Request) => (typeof r === 'string' ? r : r.url)
  const gleiche = (u: string, opt?: { ignoreSearch?: boolean }) =>
    [...daten.keys()].filter((k) => (opt?.ignoreSearch ? ohneKennung(k) === ohneKennung(u) : k === u))
  const cache = {
    match: async (r: Request, opt?: { ignoreSearch?: boolean }) => daten.get(gleiche(adr(r), opt)[0])?.clone(),
    put: async (r: Request, res: Response) => {
      if (voll) throw new Error('QuotaExceededError')
      daten.set(adr(r), res)
    },
    keys: async (r?: Request, opt?: { ignoreSearch?: boolean }) => (r ? gleiche(adr(r), opt) : [...daten.keys()]).map((url) => ({ url })),
    delete: async (r: { url: string }) => daten.delete(r.url),
  }
  const fetchKulisse = async (r: string | Request, init?: RequestInit) => {
    const u = adr(r)
    if (init?.cache === 'only-if-cached') {
      if (init.mode !== 'same-origin') throw new TypeError('only-if-cached braucht same-origin')
      if (!(u in http)) throw new TypeError('nicht im HTTP-Cache')
      return new Response(`http:${u}`, { status: http[u] })
    }
    netz.push(u)
    if (offline) throw new TypeError('offline')
    return new Response(`netz:${u}`)
  }
  const welt = {
    self: { addEventListener: (n: string, f: (e: unknown) => void) => (handler[n] = f), location: { origin: HERKUNFT } },
    caches: { open: async (n: string) => (n === 'data-v4' ? cache : anderer) },
    fetch: fetchKulisse,
    ...{ URL, Request, Response, Promise, console, setTimeout },
  }
  vm.createContext(welt)
  vm.runInContext(quelltext, welt)
  const nachricht = async (data: unknown) => {
    let fertig: Promise<unknown> | undefined
    handler.message({ data, waitUntil: (p: Promise<unknown>) => (fertig = p) })
    await fertig
  }
  const abruf = async (u: string) => {
    let gewaehlt: Promise<Response> | undefined
    handler.fetch({ request: new Request(u), respondWith: (p: Promise<Response>) => (gewaehlt = p), waitUntil() {} })
    return (await gewaehlt)!
  }
  return { daten, netz, nachricht, abruf }
}

const liste = (k: { daten: Map<string, unknown> }) => [...k.daten.keys()].sort()

// ── Die Seite: echter Aufrufer, Ressourcen-Einträge wie im Browser ───────────
type Eintraege = (namen: string[]) => void
const gesendet: { type: string; urls: string[] }[] = []
const ereignisse: Record<string, () => void> = {}
let liefere: Eintraege = () => {}
let optionen: unknown
const sw = {
  controller: null as null | { postMessage: (n: { type: string; urls: string[] }) => void },
  addEventListener: (n: string, f: () => void) => void (ereignisse[n] = f),
  register: async () => undefined,
}
class Beobachter {
  constructor(f: (l: { getEntries: () => { name: string }[] }) => void) {
    liefere = (namen) => f({ getEntries: () => namen.map((name) => ({ name })) })
  }
  observe(o: unknown) {
    optionen = o
  }
}
const setze = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
setze('window', { addEventListener() {}, matchMedia: () => ({ matches: false }), navigator: {} })
setze('navigator', { serviceWorker: sw, userAgent: '' })
setze('location', { origin: HERKUNFT })
setze('PerformanceObserver', Beobachter)
const { registerServiceWorker } = await import('../web/src/lib/pwa.ts')

registerServiceWorker()
pruefe('Beobachtet Ressourcen samt der schon geladenen', JSON.stringify(optionen) === '{"type":"resource","buffered":true}', optionen)
liefere([d('meta.json?v=a'), `${HERKUNFT}/assets/index.js`, d('woche-kacheln.json?v=b'), 'https://fremd.example/data/x.json'])
pruefe('Vor der Übernahme geht nichts an den Worker', gesendet.length === 0, gesendet)
sw.controller = { postMessage: (n) => void gesendet.push(structuredClone(n)) }
ereignisse.controllerchange?.()
pruefe(
  'Bei der Übernahme: genau die eigenen Datenadressen mit Kennung',
  gesendet.length === 1 && gesendet[0].type === 'cache-daten' && gesendet[0].urls.join() === [d('meta.json?v=a'), d('woche-kacheln.json?v=b')].join(),
  gesendet,
)
liefere([d('releases.json?v=c')])
liefere([`${HERKUNFT}/icons/icon-192.png`])
pruefe('Später fertig gewordener Abruf wird einzeln nachgemeldet, anderes nicht', gesendet.length === 2 && gesendet[1].urls.join() === d('releases.json?v=c'), gesendet)
ereignisse.controllerchange?.()
pruefe('Nichts Neues: keine leere Meldung', gesendet.length === 2, gesendet)
delete ereignisse.controllerchange
optionen = undefined
registerServiceWorker()
pruefe('Seite schon gesteuert: weder Beobachter noch Zuhörer', optionen === undefined && !ereignisse.controllerchange, optionen)
sw.controller = null
setze('PerformanceObserver', undefined)
let geworfen: unknown
try {
  registerServiceWorker()
} catch (e) {
  geworfen = String(e)
}
pruefe('Ohne PerformanceObserver wirft die Anmeldung nicht', geworfen === undefined, geworfen)

// ── Der Worker ───────────────────────────────────────────────────────────────
const http = { [d('meta.json?v=a')]: 200, [d('woche-kacheln.json?v=b')]: 200, [d('weg.json?v=1')]: 404, [`${HERKUNFT}/assets/x.js`]: 200, 'https://fremd.example/data/x.json': 200 }
const k = worker({ http, vorher: [d('meta.json?v=alt'), d('events.json?v=e')], offline: true })
await k.nachricht({ type: 'cache-daten', urls: [...Object.keys(http), d('nicht-im-cache.json?v=1')] })
pruefe(
  'Abgelegt: die Daten aus dem HTTP-Cache, alte Fassung derselben Datei weg, andere Dateien bleiben',
  liste(k).join() === [d('events.json?v=e'), d('meta.json?v=a'), d('woche-kacheln.json?v=b')].join(),
  liste(k),
)
pruefe('Nachtragen überträgt nichts über das Netz', k.netz.length === 0, k.netz)
pruefe('Offline nach dem Besuch: die Datei kommt aus dem Cache', (await (await k.abruf(d('woche-kacheln.json?v=b'))).text()) === `http:${d('woche-kacheln.json?v=b')}`)
pruefe('Offline nach Deploy: die zuletzt geladene Fassung', (await (await k.abruf(d('meta.json?v=neu'))).text()) === `http:${d('meta.json?v=a')}`)

const schon = worker({ http: { [d('meta.json?v=a')]: 200 }, vorher: [d('meta.json?v=a')] })
await schon.nachricht({ type: 'cache-daten', urls: [d('meta.json?v=a')] })
pruefe('Schon abgelegt: bleibt unangetastet', (await schon.daten.get(d('meta.json?v=a'))!.clone().text()) === 'alt')

const viele = Array.from({ length: 82 }, (_, i) => d(`t/${i}.json?v=1`))
const voll80 = worker({ http: Object.fromEntries(viele.map((u) => [u, 200])) })
await voll80.nachricht({ type: 'cache-daten', urls: viele })
pruefe('Höchstens 80 Dateien, die erstgenannten', voll80.daten.size === 80 && voll80.daten.has(viele[0]) && !voll80.daten.has(viele[80]), voll80.daten.size)

const ohne = worker({ http })
await ohne.nachricht({ type: 'cache-daten' })
await ohne.nachricht({ type: 'sonst', urls: [d('meta.json?v=a')] })
pruefe('Ohne Adressliste oder unbekannte Nachricht: nichts', ohne.daten.size === 0 && ohne.netz.length === 0, liste(ohne))

const eng = worker({ http, voll: true })
let fehler: unknown
await eng.nachricht({ type: 'cache-daten', urls: Object.keys(http) }).catch((e) => (fehler = String(e)))
pruefe('Voller Speicher: Nachtragen wirft nicht', fehler === undefined, fehler)
const antwort = await eng.abruf(d('events.json?v=z'))
pruefe('Voller Speicher: die Seite bekommt trotzdem die Antwort', antwort.ok && (await antwort.text()) === `netz:${d('events.json?v=z')}`, antwort.status)

const lauf = worker({ http: {}, vorher: [d('events.json?v=alt'), d('meta.json?v=a')] })
await lauf.abruf(d('events.json?v=neu'))
pruefe('Laufzeit: neue Fassung ersetzt die alte', liste(lauf).join() === [d('events.json?v=neu'), d('meta.json?v=a')].join(), liste(lauf))
const abgelegt = await lauf.daten.get(d('events.json?v=neu'))?.clone().text()
pruefe('Laufzeit: abgelegt ist die Antwort aus dem Netz', abgelegt === `netz:${d('events.json?v=neu')}`, abgelegt)

const fremdeintrag = `${HERKUNFT}/sonst.json`
const bestand = Array.from({ length: 80 }, (_, i) => d(`t/${i}.json?v=1`))
const grenze = worker({ http: {}, vorher: [fremdeintrag, ...bestand] })
await grenze.abruf(d('neu.json?v=1'))
pruefe(
  'Laufzeit: ab 81 Datendateien geht die älteste, sonst nichts',
  grenze.daten.size === 81 && !grenze.daten.has(bestand[0]) && grenze.daten.has(bestand[1]) && grenze.daten.has(fremdeintrag) && grenze.daten.has(d('neu.json?v=1')),
  liste(grenze).slice(0, 4),
)

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-sw-daten-nachtragen: grün')
