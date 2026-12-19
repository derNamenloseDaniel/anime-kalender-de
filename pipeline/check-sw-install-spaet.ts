/**
 * Zusicherungen (19.12.2026, Analyse Service-Worker-Install): Der Erstbesuch zahlt in den ersten Sekunden nicht für das Einrichten des Workers.
 *  1. Der echte `public/sw.js` legt beim Einrichten keine Datei unter `/data/` ab und kein `icon-512` (Kulisse mit aufgezeichneten `add`/`addAll`),
 *     Shell, Bündel und `icon-192` bleiben (Offline-Kaltstart der Bündel).
 *  2. `dataFirst` legt eine Daten-Antwort mit Kennung zur Laufzeit ab und bedient offline die letzte Fassung (`ignoreSearch`).
 *  3. `registrierungWartezeit` (`web/src/lib/sw-anmeldung.ts`, von `pwa.ts` genutzt): bis 6 s nach dem Start warten, danach sofort.
 * Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { registrierungWartezeit, REGISTRIERUNG_FRUEHESTENS_MS } from '../web/src/lib/sw-anmeldung.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const quelltext = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
const SHELL_HTML = '<script src="/assets/index-abc.js"></script><link href="/assets/index-abc.css">'

/** Läuft den echten Worker in einer Kulisse; liefert, was er an Adressen abgelegt hat, je Cache. */
function kulisse(vorbelegt: Record<string, Record<string, unknown>> = {}) {
  const handler: Record<string, (e: unknown) => void> = {}
  const abgelegt: Record<string, string[]> = {}
  const speicher: Record<string, Map<string, unknown>> = {}
  const cacheVon = (name: string) => {
    abgelegt[name] ??= []
    speicher[name] ??= new Map(Object.entries(vorbelegt[name] ?? {}))
    const s = speicher[name]
    return {
      add: async (u: string) => void abgelegt[name].push(u),
      addAll: async (us: string[]) => void abgelegt[name].push(...us),
      match: async (r: string | Request, opt?: { ignoreSearch?: boolean }) => {
        const u = typeof r === 'string' ? r : r.url
        if (u === '/') return { text: async () => SHELL_HTML }
        if (s.has(u)) return s.get(u)
        return opt?.ignoreSearch ? [...s.entries()].find(([k]) => k.split('?')[0] === u.split('?')[0])?.[1] : undefined
      },
      put: async (r: Request, res: unknown) => void (abgelegt[name].push(r.url), s.set(r.url, res)),
      keys: async () => [...s.keys()].map((url) => ({ url })),
      delete: async () => true,
    }
  }
  const welt = {
    self: { addEventListener: (n: string, f: (e: unknown) => void) => (handler[n] = f), location: { origin: 'https://anime-kalender.de' }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async (n: string) => cacheVon(n), keys: async () => [], match: async () => undefined, delete: async () => true },
    fetch: async (r: Request) => (new URL(r.url).pathname.startsWith('/data/') && welt.offline ? Promise.reject(new Error('offline')) : new Response('x', { status: 200 })),
    offline: false,
    ...{ URL, Request, Response, Promise, console, setTimeout },
  }
  vm.createContext(welt)
  vm.runInContext(quelltext, welt)
  return { handler, abgelegt, welt }
}

async function einrichten() {
  const k = kulisse()
  let fertig: Promise<unknown> = Promise.resolve()
  k.handler.install({ waitUntil: (p: Promise<unknown>) => (fertig = p) })
  await fertig
  return k.abgelegt
}

const abgelegt = await einrichten()
const alle = Object.values(abgelegt).flat()
pruefe('Einrichten legt keine Datei unter /data/ ab', !alle.some((u) => u.includes('/data/')), alle.filter((u) => u.includes('/data/')))
pruefe('Einrichten legt icon-512 nicht ab', !alle.some((u) => u.includes('icon-512')), alle)
pruefe('Einrichten legt das Bündel aus der Startseite ab', alle.includes('/assets/index-abc.js') && alle.includes('/assets/index-abc.css'), alle)
pruefe('Einrichten legt Startseite und Manifest ab', alle.includes('/') && alle.includes('/manifest.webmanifest'), alle)
pruefe('Einrichten legt icon-192 ab', alle.includes('/icons/icon-192.png'), alle)

async function datenAbruf(adresse: string, offline: boolean) {
  const k = kulisse()
  const abruf = async (a: string) => {
    let gewaehlt: Promise<Response> | undefined
    k.handler.fetch({ request: new Request(a), respondWith: (p: Promise<Response>) => (gewaehlt = p), waitUntil() {} })
    return gewaehlt
  }
  await abruf(adresse)
  k.welt.offline = offline
  const zweite = await abruf(adresse.split('?')[0])
  return { abgelegt: k.abgelegt, zweite }
}
const lauf = await datenAbruf('https://anime-kalender.de/data/events.json?v=abc', true)
pruefe('Laufzeit: Daten mit Kennung werden abgelegt', (lauf.abgelegt['data-v4'] ?? []).some((u) => u.includes('events.json?v=abc')), lauf.abgelegt)
pruefe('Offline: letzte Fassung ohne Kennung kommt aus dem Cache', lauf.zweite instanceof Response && lauf.zweite.ok, lauf.zweite)

/** Update-Fall: ein alter Worker hat Daten ohne Kennung vorgeladen; der neue darf sie online nicht für eine Anfrage mit neuer Kennung ausgeben. */
async function updateFall(offline: boolean) {
  const k = kulisse({ 'data-v4': { 'https://anime-kalender.de/data/events.json': new Response('alt') } })
  k.welt.offline = offline
  let gewaehlt: Promise<Response> | undefined
  k.handler.fetch({ request: new Request('https://anime-kalender.de/data/events.json?v=neu'), respondWith: (p: Promise<Response>) => (gewaehlt = p), waitUntil() {} })
  return (await gewaehlt)!.text()
}
pruefe('Update online: alte Daten ohne Kennung werden nicht für neue Kennung bedient', (await updateFall(false)) === 'x', await updateFall(false))
pruefe('Update offline: alte Daten ohne Kennung sind besser als nichts', (await updateFall(true)) === 'alt', await updateFall(true))

pruefe('Wartezeit: beim Start 6 s', registrierungWartezeit(0) === REGISTRIERUNG_FRUEHESTENS_MS && REGISTRIERUNG_FRUEHESTENS_MS === 6000, registrierungWartezeit(0))
pruefe('Wartezeit: nach 2,5 s noch 3,5 s', registrierungWartezeit(2500) === 3500, registrierungWartezeit(2500))
pruefe('Wartezeit: nach 6 s sofort', registrierungWartezeit(6000) === 0, registrierungWartezeit(6000))
pruefe('Wartezeit: nach 20 s nie negativ', registrierungWartezeit(20000) === 0, registrierungWartezeit(20000))

/**
 * 4. `planeNachladen` (`web/src/lib/start-daten.ts`): Die vollen Dateien beginnen ohne Bedienung frühestens nach `NACHLADEN_FRUEHESTENS_MS` (kein Takt davor),
 *    Bedienung löst sofort aus, nach Ablauf und fertigen Bildern folgt der Leerlauf, der Abbau räumt alles ab. Kulisse: eigene Uhr, kein echtes Warten.
 */
async function nachladenKulisse(bilderFertig: boolean) {
  type Uhr = { f: () => void; t: number; id: number; takt: boolean }
  let uhr: Uhr[] = []
  let nr = 0
  const ereignisse: Record<string, () => void> = {}
  const plane = (takt: boolean) => (f: () => void, t: number) => (uhr.push({ f, t, id: ++nr, takt }), nr)
  const weg = (i: number) => void (uhr = uhr.filter((z) => z.id !== i))
  const g = globalThis as unknown as Record<string, unknown>
  g.window = { innerHeight: 800, setTimeout: plane(false), setInterval: plane(true), clearTimeout: weg, clearInterval: weg, addEventListener: (n: string, f: () => void) => (ereignisse[n] = f), removeEventListener: (n: string) => delete ereignisse[n] }
  g.document = { querySelectorAll: () => (bilderFertig ? [{ complete: true, getBoundingClientRect: () => ({ top: 10, bottom: 100 }) }] : []) }
  const { planeNachladen, NACHLADEN_FRUEHESTENS_MS } = await import('../web/src/lib/start-daten.ts')
  let gestartet = 0
  const abbau = planeNachladen(() => gestartet++, undefined, () => 0)
  const feuere = () => {
    const z = uhr.shift()
    z?.f()
    return z
  }
  return { uhr: () => uhr, ereignisse, gestartet: () => gestartet, abbau, feuere, FRUEHESTENS: NACHLADEN_FRUEHESTENS_MS }
}
const k1 = await nachladenKulisse(true)
pruefe('Nachladen: frühestens nach 10 s, davor kein Takt', k1.FRUEHESTENS === 10000 && k1.uhr().length === 1 && k1.uhr()[0].t === 10000 && !k1.uhr()[0].takt, k1.uhr())
pruefe('Nachladen: vor Ablauf nichts gestartet', k1.gestartet() === 0, k1.gestartet())
k1.feuere()
pruefe('Nachladen: nach Ablauf läuft der Bildtakt (300 ms)', k1.uhr().length === 1 && k1.uhr()[0].takt && k1.uhr()[0].t === 300, k1.uhr())
k1.feuere()
k1.feuere()
pruefe('Nachladen: fertige Bilder nach Ablauf starten das Laden', k1.gestartet() === 1, k1.gestartet())
const k2 = await nachladenKulisse(false)
k2.ereignisse.pointerdown?.()
pruefe('Nachladen: Bedienung startet sofort, vor den 10 s', k2.gestartet() === 1, k2.gestartet())
pruefe('Nachladen: nach Bedienung ist die Uhr abgeräumt', k2.uhr().length === 0, k2.uhr())
const k3 = await nachladenKulisse(false)
k3.abbau()
pruefe('Nachladen: Abbau räumt Uhr und Ereignisse ab', k3.uhr().length === 0 && Object.keys(k3.ereignisse).length === 0, [k3.uhr(), Object.keys(k3.ereignisse)])

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-sw-install-spaet: grün')
