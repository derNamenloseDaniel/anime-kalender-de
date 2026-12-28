/**
 * Die ersten Karten der Datenbank im HTML (`lib/datenbank-rohbau.ts`, gemeinsam mit den News `lib/ansicht-rohbau.ts` und `lib/rohbau-skript.ts`, 28.12.2026):
 * 1. Der Bau zeichnet mit den echten Bausteinen genau die ersten vier Karten des Tages, ohne Kennungen und Marken, an denen App und Prüfungen die echte Liste finden.
 * 2. In der Seite lädt das Start-Bündel weiter sofort, startet aber nur über das Skript.
 * 3. Das Skript läuft hier im nachgebauten Browser: wann der Rohbau gilt, wann das Bündel startet, wann er geht, und dass kein Tippen verloren geht.
 * 4. Fehlt er nach dem Bau, obwohl die Kopfdatei gilt, meldet es `check-teilseiten.ts`.
 * Ohne Bestand. Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-datenbank-rohbau.ts`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatenbankKopf } from '../shared/datenbank-kopf.ts'
import type { DataMeta } from '../shared/types.ts'
import { HAUPT_RAHMEN } from '../web/src/lib/haupt-rahmen.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { mitRohbau, schreibeRohbau } from './lib/ansicht-rohbau.ts'
import { DATENBANK_ROHBAU, datenbankHtml } from './lib/datenbank-rohbau.ts'
import { rohbauMaengel, schreibeRohbauten } from './lib/rohbauten.ts'
import { ROHBAU_SKRIPT, type RohbauRegeln } from './lib/rohbau-skript.ts'

const HEUTE = '2026-12-28'
const MORGEN = '2026-12-29'
festeUhr(`${HEUTE}T12:00:00Z`)

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
/** Bricht ab und sagt, was fehlt. */
const wirft = async (f: () => unknown): Promise<boolean> => {
  try {
    await f()
    return false
  } catch (e) {
    return String(e).includes('fehlt in der Seite')
  }
}

const titles = [1, 2, 3, 4, 5, 6].map((n) => ({ id: 900000 + n, slug: `t${n}`, titleDe: `Karte ${n}`, format: 'TV', genres: ['Action'], keywords: [], streams: [], dubConfidence: 'high', coverImage: `https://image.tmdb.org/t/p/w500/bild${n}.jpg` }))
const release = (n: number) => ({ slug: `r${n}`, titleId: 900000 + n, name: `Karte ${n}`, platform: 'netflix', releaseType: 'weekly', year: 2026, sources: ['https://example.org/x'], schedule: { firstEpisodeDate: '2026-12-01', lastEpisodeDate: '2027-02-01', episodeCount: 10 } })
const gesamt = (ergebnisse: number) => ({ ergebnisse, mitSynchro: ergebnisse - 100, zahlen: {} })
const kopf = { stand: HEUTE, titles, releases: [release(1), release(6)], gesamt: gesamt(6609), morgen: { tag: MORGEN, folge: [5, 0, 1, 2, 3], gesamt: gesamt(6610) } } as unknown as DatenbankKopf
const meta = { genres: ['Action'], keywords: [], platforms: [], providers: [], years: [2026], titleCount: 6 } as unknown as DataMeta
const karten = (html: string): string => [...html.matchAll(/Karte (\d)/g)].map((m) => m[1]).filter((n, i, l) => n !== l[i - 1]).join('')
const alsMorgen = async <T>(f: () => Promise<T>): Promise<T> => {
  const zurueck = festeUhr(`${MORGEN}T12:00:00Z`)
  try {
    return await f()
  } finally {
    zurueck()
    festeUhr(`${HEUTE}T12:00:00Z`)
  }
}

console.log('\nBau: die ersten Karten aus der Kopfdatei')
const html = await datenbankHtml(kopf, meta, HEUTE)
pruefe('genau die ersten vier Karten in ihrer Reihenfolge', karten(html) === '1234', karten(html))
pruefe('die Zahlen der ganzen Liste', html.includes('6.609 Ergebnisse') && html.includes('6.509 mit'))
pruefe('am Folgetag des Baus dessen Karten und Zahlen', await alsMorgen(async () => { const m = await datenbankHtml(kopf, meta, MORGEN); return karten(m) === '6123' && m.includes('6.610 Ergebnisse') }))
pruefe('danach keine', await datenbankHtml(kopf, meta, '2026-12-30') === '')
pruefe('mit weniger als vier Titeln keine: Die zweite Reihe bliebe leer', await datenbankHtml({ ...kopf, titles: titles.slice(0, 3), morgen: undefined } as unknown as DatenbankKopf, meta, HEUTE) === '')
pruefe('mit genau vier Titeln schon', karten(await datenbankHtml({ ...kopf, titles: titles.slice(0, 4), morgen: undefined } as unknown as DatenbankKopf, meta, HEUTE)) === '1234')
const bilder = [...html.matchAll(/<img[^>]*>/g)].map((m) => / src="[^"]*bild(\d)/.exec(m[0])?.[1] ?? '-').join('')
pruefe('nur das erste Cover hat eine Quelle, die anderen warten wie in der Ansicht', bilder === '1---', bilder)
pruefe('Kopfleiste und Werkzeugleiste des Handys sind dabei', html.includes('Alle Anbieter. Auf Deutsch.') && html.includes('Entdecken') && html.includes('fixed inset-x-0 bottom-0'))
pruefe('wartende Cover ohne den grauen Rahmen, den der Browser um ein Bild ohne Quelle zeichnet', [...html.matchAll(/<img[^>]*>/g)].map((m) => / class="[^"]*\binvisible\b/.test(m[0])).join() === 'false,true,true,true')
pruefe('der Anbieter kommt aus den Terminen der Kopfdatei', />Netflix</i.test(html))
pruefe('der Reiter Datenbank ist gewählt', /bg-ak-gewaehlt[^>]*>(?:(?!<\/button>)[^])*>Datenbank<\/span>/.test(html))
pruefe('derselbe Rahmen wie in der App', html.startsWith('<div class="flex min-h-full flex-col"><header') && html.includes(`<div class="${HAUPT_RAHMEN}">`))
const marken = html.match(/ (?:id|href|role|tabindex|aria-[a-z]+|data-[a-z-]+)="/g)
pruefe('keine Kennungen, Adressen und Marken der echten Liste', marken === null, marken)
pruefe('keine zweite Hauptregion, keine Überschrift nur für Vorlesende, kein eigenes Vorladen', !/<main|<h1|<link|<script/.test(html))
pruefe('danach ist wieder kein Browser da', typeof (globalThis as { window?: unknown }).window === 'undefined' && typeof (globalThis as { document?: unknown }).document === 'undefined')
Object.assign(globalThis, { window: 'vorher' })
await datenbankHtml(kopf, meta, HEUTE)
pruefe('ein vorhandenes window bleibt', (globalThis as { window?: unknown }).window === 'vorher')
delete (globalThis as { window?: unknown }).window

console.log('\nSeite: Bündel und Platz')
const SEITE = '<html><head><script type="module" crossorigin src="/assets/index-A$&.js"></script></head><body><div id="ak-ladeschirm"></div><div id="root"></div></body></html>'
const seite = mitRohbau(SEITE, '<i>$1 roh</i>', { tag: HEUTE })
pruefe('das Bündel lädt vor, startet aber nicht von selbst', seite.includes('<link rel="modulepreload" crossorigin href="/assets/index-A$&.js">') && !seite.includes('<script type="module"'))
pruefe('der Rohbau steht für Vorlesende stumm vor der App, sein Skript dazwischen', /<div id="ak-rohbau" aria-hidden="true"><i>\$1 roh<\/i><\/div>\s*<script>[^]*<\/script>\s*<div id="root"><\/div>/.test(seite))
pruefe('unsichtbar, bis das Skript ihn zeigt', seite.includes('#ak-rohbau{display:none;'))
pruefe('das Skript bekommt Bündel und Tag', seite.includes(`({"buendel":"/assets/index-A$&.js","tag":"${HEUTE}"})</script>`))
pruefe('ohne Karten bleibt die Seite, wie sie war', mitRohbau(SEITE, '', { tag: HEUTE }) === SEITE)
pruefe('ohne Bündel bricht der Bau ab', await wirft(() => mitRohbau(SEITE.replace('<script type="module"', '<script'), 'x', { tag: HEUTE })))
pruefe('ohne Platz für die App bricht der Bau ab', await wirft(() => mitRohbau(SEITE.replace('id="root"', 'id="wurzel"'), 'x', { tag: HEUTE })))

const dist = mkdtempSync(join(tmpdir(), 'datenbank-rohbau-'))
try {
  mkdirSync(join(dist, 'data'))
  mkdirSync(join(dist, 'datenbank'))
  const datei = join(dist, 'datenbank/index.html')
  writeFileSync(join(dist, 'data', 'meta.json'), JSON.stringify(meta))
  writeFileSync(datei, SEITE)
  pruefe('ohne Kopfdatei bleibt die Seite, wie sie war, und die Wache still', (await schreibeRohbau(DATENBANK_ROHBAU, dist, HEUTE)).startsWith('datenbank/ ohne') && readFileSync(datei, 'utf8') === SEITE && (await rohbauMaengel(dist, HEUTE)).length === 0)
  writeFileSync(join(dist, 'data', 'datenbank-kopf.json'), JSON.stringify(kopf))
  pruefe('Wache nach dem Bau: fehlt der Rohbau, obwohl die Kopfdatei gilt, ist das ein Mangel, auch am Folgetag', (await rohbauMaengel(dist, HEUTE)).length === 1 && (await alsMorgen(() => rohbauMaengel(dist, MORGEN))).length === 1)
  pruefe('gilt sie nicht mehr, nicht', (await rohbauMaengel(dist, '2026-12-30')).length === 0)
  pruefe('dann schreibt der Bau auch keinen', (await schreibeRohbau(DATENBANK_ROHBAU, dist, '2026-12-30')).startsWith('datenbank/ ohne') && readFileSync(datei, 'utf8') === SEITE)
  const meldung = await schreibeRohbau(DATENBANK_ROHBAU, dist, HEUTE)
  pruefe('der Bau schreibt ihn in die Seite', /^datenbank\/ \d+ KB$/.test(meldung) && karten(readFileSync(datei, 'utf8')) === '1234' && readFileSync(datei, 'utf8').includes(`"tag":"${HEUTE}"})</script>`) && (await rohbauMaengel(dist, HEUTE)).length === 0, meldung)
  writeFileSync(datei, SEITE)
  const alle = await schreibeRohbauten(dist, HEUTE)
  pruefe('… auch über die Liste aller Ansichten, die News ohne Kopfdatei bleiben aus', alle[0] === meldung && alle[1]!.startsWith('news/ ohne') && karten(readFileSync(datei, 'utf8')) === '1234', alle)
} finally {
  rmSync(dist, { recursive: true, force: true })
}

/** Ein Browser, der nur kann, was das Skript braucht; Zeit und Bilder rückt der Test von Hand vor. */
interface Lage {
  geruest?: boolean
  vorgeladen?: string | null
  breite?: number
  hoehe?: number
  art?: string
  tag?: string
  lcp?: boolean
  bildDa?: boolean
  regeln?: Omit<RohbauRegeln, 'tag'>
  speicher?: Record<string, string>
}
type Hoerer = (e: unknown) => void
interface Karte {
  complete: boolean
  decode?: () => Promise<void>
}
interface Wecker {
  bei: number
  f: () => void
  alle?: number
}

/** Was der Test sieht und stellt. */
class Stand {
  jetzt = 0
  start = 0
  weg = false
  sichtbar = false
  geklickt = ''
  alarm = false
  fehler = false
  liste: Karte | undefined
  gemalt: (url: string) => void = () => undefined
  hoerer: Record<string, Hoerer> = {}
  wecker: Wecker[] = []
  rahmen: (() => void)[] = []
  gelesen = false
  klassen = new Set(['ak-laedt', 'ak-geruest'])
  feuere(name: string, e: object = {}): void {
    this.hoerer[name]?.(e)
  }
  appSteht(): void {
    this.klassen.delete('ak-laedt')
  }
  /** Lässt die Zeit bis `ms` laufen, je Schritt ein Bild. */
  async bis(ms: number): Promise<void> {
    while (this.jetzt < ms) {
      this.jetzt += 10
      for (const w of this.wecker.filter((x) => x.bei <= this.jetzt)) {
        w.bei = w.alle ? w.bei + w.alle : Infinity
        w.f()
      }
      await Promise.resolve()
      for (const f of this.rahmen.splice(0)) f()
    }
  }
}

function dokumentFuer(b: Stand, vorgeladen: string | null, bildDa: boolean): object {
  const merke = (art: string) => (name: string, f: Hoerer) => void (b.hoerer[`${art}-${name}`] = f)
  const bild = { complete: bildDa, getAttribute: () => '/a.jpg', addEventListener: merke('bild') }
  const stil = { set display(w: string) { b.sichtbar = w === 'block' } }
  const rohbau = { style: stil, querySelector: (wahl: string) => (wahl === '.ak-ungelesen' ? { remove: () => void (b.gelesen = true) } : bild), remove: () => void (b.weg = true), addEventListener: merke('rohbau') }
  const ziel = (x: number, y: number) => ({ dispatchEvent: (e: { type: string }) => void (b.geklickt = `${e.type} ${x},${y} ${b.weg ? 'danach' : 'davor'}`) })
  const jeId: Record<string, () => object | null> = { 'ak-rohbau': () => rohbau, 'ak-fehler': () => (b.fehler ? {} : null) }
  const jeWahl: Record<string, () => object | null> = {
    'link[rel=preload][as=image]': () => (vorgeladen === null ? null : { getAttribute: () => vorgeladen }),
    '#root [role=alert]': () => (b.alarm ? {} : null),
    '#root img[data-kachel-bild]': () => b.liste ?? null,
  }
  return {
    documentElement: { classList: { contains: (k: string) => b.klassen.has(k) } },
    head: { appendChild: (s: { type: string; src: string }) => void (s.type === 'module' && s.src === '/b.js' && b.start++) },
    createElement: () => ({}),
    getElementById: (id: string) => jeId[id]!(),
    querySelector: (wahl: string) => jeWahl[wahl]!(),
    elementFromPoint: ziel,
  }
}

function browser({ geruest = true, vorgeladen = '/a.jpg', breite = 390, hoehe = 844, art = 'navigate', tag = HEUTE, lcp = true, bildDa = false, regeln = {}, speicher = {} }: Lage = {}): Stand {
  const b = new Stand()
  if (!geruest) b.klassen.delete('ak-geruest')
  class Beobachter {
    static supportedEntryTypes = lcp ? ['largest-contentful-paint'] : ['mark']
    constructor(f: (l: object, o: object) => void) {
      b.gemalt = (url) => f({ getEntries: () => [{ url }] }, { disconnect() {} })
    }
    observe() {}
  }
  class Zeit {
    static now = () => b.jetzt
    toLocaleDateString = () => tag
  }
  const umwelt = {
    document: dokumentFuer(b, vorgeladen, bildDa),
    localStorage: { getItem: (k: string) => speicher[k] ?? null },
    innerWidth: breite,
    innerHeight: hoehe,
    performance: { getEntriesByType: () => [{ type: art }] },
    PerformanceObserver: Beobachter,
    MouseEvent: class { constructor(readonly type: string) {} },
    Date: Zeit,
    requestAnimationFrame: (f: () => void) => void b.rahmen.push(f),
    addEventListener: (name: string, f: Hoerer) => void (b.hoerer[name] = f),
    setTimeout: (f: () => void, ms: number) => void b.wecker.push({ bei: ms, f }),
    setInterval: (f: () => void, ms: number) => b.wecker.push({ bei: ms, f, alle: ms }),
    clearInterval: (n: number) => void (b.wecker[n - 1]!.bei = Infinity),
  }
  new Function(...Object.keys(umwelt), `(${ROHBAU_SKRIPT})(${JSON.stringify({ buendel: '/b.js', tag: HEUTE, ...regeln })})`)(...Object.values(umwelt))
  return b
}

console.log('\nSkript: wann der Rohbau gilt')
const gilt = browser()
pruefe('am Handy, am Tag des Baus, beim ersten Aufruf mit vorgeladenem Cover', gilt.sichtbar && !gilt.weg && gilt.start === 0)
const NICHT: [string, Lage][] = [['gewählte Punkte statt Gerüst', { geruest: false }], ['ohne vorgeladenes Cover (gemerkte Listen, Filter, Ecchi)', { vorgeladen: null }], ['ein anderes Cover vorn (Folgetag)', { vorgeladen: '/z.jpg' }], ['drei Spalten', { breite: 640 }], ['hoher Bildschirm', { hoehe: 961 }], ['neu geladen: Der Browser setzt die alte Stelle', { art: 'reload' }], ['an einem anderen Tag', { tag: MORGEN }]]
for (const [name, lage] of NICHT) {
  const b = browser(lage)
  pruefe(`nicht: ${name}; er fällt weg, das Bündel startet sofort`, !b.sichtbar && b.weg && b.start === 1, { sichtbar: b.sichtbar, weg: b.weg, start: b.start })
}
pruefe('gerade noch: 639 px breit, 960 px hoch', browser({ breite: 639, hoehe: 960 }).sichtbar)
const NEWS: RohbauRegeln['ohne'] = [['favorites', '\\d'], ['ecchiZeigen', '1']]
const gilts = (speicher: Record<string, string>) => browser({ regeln: { ohne: NEWS }, speicher }).sichtbar
pruefe('News: nicht mit gemerkten Titeln oder eingeschaltetem Ecchi, aber mit leerer Merkliste', !gilts({ favorites: '[21]' }) && !gilts({ ecchiZeigen: '1' }) && gilts({ favorites: '[]', ecchiZeigen: '0' }) && gilts({}))
const gelesen = (stand: string) => browser({ regeln: { gelesen: ['pn-gesehen', '2026-12-28'] }, speicher: { 'pn-gesehen': stand } })
pruefe('News: wer alles gelesen hat, sieht keinen Punkt, sonst schon', gelesen('2026-12-28').gelesen && gelesen('2026-12-28').sichtbar && !gelesen('2026-12-27').gelesen && !browser().gelesen)

console.log('\nSkript: wann das Bündel startet')
let b = browser()
b.gemalt('')
pruefe('Text allein gilt nicht als Cover', b.start === 0)
b.gemalt('/a.jpg')
pruefe('sobald das erste Cover gezeichnet ist', b.start === 1)
await b.bis(700)
pruefe('genau einmal, auch wenn die Frist danach abläuft', b.start === 1)
b = browser()
await b.bis(590)
const vorFrist = b.start
await b.bis(600)
pruefe('kommt das Cover nicht, nach 600 ms', vorFrist === 0 && b.start === 1)
b = browser()
b.feuere('bild-error')
pruefe('scheitert das Cover, sofort', b.start === 1)
b = browser({ lcp: false, bildDa: true })
await b.bis(10)
const einBild = b.start
await b.bis(20)
pruefe('ohne die Messung des Browsers zwei Bilder nach dem Laden', einBild === 0 && b.start === 1)
b = browser({ lcp: false })
await b.bis(100)
const vorLaden = b.start
b.feuere('bild-load')
await b.bis(120)
pruefe('ebenso, wenn das Cover erst noch kommt', vorLaden === 0 && b.start === 1)

console.log('\nSkript: wann der Rohbau geht')
const steht = (complete = true) => ({ complete, decode: async () => undefined })
b = browser({ bildDa: true })
b.liste = steht()
await b.bis(500)
const verdeckt = b.weg
b.appSteht()
await b.bis(600)
pruefe('erst wenn die App zu sehen wäre und ihr erstes Cover steht', !verdeckt && b.weg)
b = browser({ bildDa: true })
b.appSteht()
await b.bis(1000)
const ohneListe = b.weg
b.liste = steht(false)
await b.bis(2000)
const ohneCover = b.weg
b.liste.complete = true
await b.bis(2100)
pruefe('nicht über dem Gerüst und nicht vor dem Cover der echten Karte', !ohneListe && !ohneCover && b.weg)
b = browser({ bildDa: true })
b.appSteht()
b.liste = { complete: true, decode: () => Promise.reject(new Error('kein Bild')) }
await b.bis(200)
pruefe('auch wenn das Cover nicht zu lesen ist', b.weg)
b = browser({ bildDa: false })
b.appSteht()
b.liste = steht(false)
await b.bis(200)
pruefe('hängt das Cover auch im Rohbau, wartet er nicht darauf', b.weg)
b = browser({ bildDa: true })
await b.bis(3000)
b.appSteht()
await b.bis(11000)
const kurzVorher = b.weg
await b.bis(11200)
pruefe('kommt die Liste nie, 8 s nach der App', !kurzVorher && b.weg)
b = browser()
b.fehler = true
await b.bis(50)
pruefe('bei der Meldung, dass die Seite nicht lädt', b.weg)
b = browser()
b.alarm = true
await b.bis(50)
pruefe('bei einer Fehlermeldung der App', b.weg)
b = browser()
b.feuere('scroll')
pruefe('beim Scrollen sofort', b.weg)

console.log('\nSkript: ein Tippen geht nicht verloren')
b = browser({ bildDa: true })
b.feuere('rohbau-click', { clientX: 200, clientY: 500 })
const zuFrueh = b.geklickt
b.appSteht()
b.liste = steht()
await b.bis(200)
pruefe('es trifft dieselbe Stelle der echten Seite, wenn der Rohbau weg ist', zuFrueh === '' && b.geklickt === 'click 200,500 danach', b.geklickt)
b = browser({ bildDa: true })
b.appSteht()
b.liste = steht()
await b.bis(200)
pruefe('ohne Tippen klickt nichts', b.weg && b.geklickt === '')

console.log(verletzt ? `\n${verletzt} Prüfungen verletzt` : '\nAlle Prüfungen in Ordnung')
process.exit(verletzt ? 1 : 0)
