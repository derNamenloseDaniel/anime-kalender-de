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

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-sw-install-spaet: grün')
