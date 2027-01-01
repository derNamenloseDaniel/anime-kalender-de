/**
 * Ein Titel in der Raute (`#/woche?t=<ak>`, `#/datenbank?t=<ak>`) startet aus seiner Titelseite statt aus den vollen Dateien (26.12.2026; LCP am Handy 7 auf unter 1 s):
 * 1. Skript im Kopf (`tools/vite-vorladen-titel.ts`), ausgeführt mit einem Netz aus Attrappen: welche Adressen, welche Seite, Cartoon, zusammengelegter Titel,
 *    Bild und Panel-Paket; ohne Seite sofort die vollen Dateien.
 * 2. App (`geholte-titelseite.ts`, `titel-start.ts`, `start-daten.ts`): Panel ohne volle Dateien, dahinter das Skelett, nach dem Schließen die Ansicht aus der Adresse;
 *    Frist und Fehlschlag führen auf den bisherigen Weg.
 * 3. Bau: `cartoon-seiten/`, die Pakete des Panels.
 * Aufruf: `npm run check:logic` (steckt darin) oder `tsx pipeline/check-titel-raute.ts`.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { cartoonSeiten } from '../shared/cartoon-seiten.ts'
import { titelStartBauer, TITEL_START_ELEMENT } from '../shared/titel-start.ts'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'
import { panelPakete, type Paket } from '../tools/vite-vorladen-pakete.ts'
import { vorladeSkript } from '../tools/vite-vorladen.ts'
import { ergaenzeCartoonSeiten } from './lib/start-koepfe.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const HEUTE = '2026-12-25'
festeUhr(`${HEUTE}T12:00:00Z`)
const kurz = () => new Promise<void>((f) => setTimeout(f, 10))

/* ---------- 1. Skript im Kopf ---------- */
type Seite = { status?: number; start?: boolean; canonical?: string; bilder?: string[]; url: string }
const NAMEN = ['meta', 'titles-core', 'releases', 'events', 'ak-umleitung', 'woche-start']
const PANEL = ['/assets/Panel.js', '/assets/Panel.css']
const VOLL = ['meta', 'titles-core', 'releases', 'events']
const skript = vorladeSkript({ base: '/', kennungen: { ...Object.fromEntries(NAMEN.map((n) => [`${n}.json`, 'k'])), 'cartoon-seiten/': 'o' }, ersatz: 'e', woche: { von: '2026-12-21', bis: '2026-12-27' }, panel: PANEL }).replace(/^<script>/, '').replace(/<\/script>$/, '')
const SEITEN: Record<string, Omit<Seite, 'url'>> = {
  '/t/21/': { start: true, bilder: ['https://bild/herkunft', 'https://bild/banner'], canonical: 'https://x.example/t/21/' },
  '/t/22/': { canonical: 'https://x.example/t/21/' },
  '/t/23/': {},
  '/t/24/': { canonical: 'https://x.example/t/22/' },
  '/t/25/': { status: 503, start: true },
  '/t/avatar-5/': { start: true },
}
const NETZ: Record<string, unknown> = { 'cartoon-seiten/5': { 5: 'avatar-5' }, 'cartoon-seiten/6': { 6: '21' }, 'cartoon-seiten/9': {} }

/** Fährt das Skript; `folge` nennt Abrufe und Vorlade-Links in ihrer Reihenfolge. */
async function kopf(hash: string, pathname = '/', marke?: number) {
  const folge: string[] = []
  const fenster: { __akTitelStart?: number; __akWoche?: boolean; __akTitelSeite?: { da: Promise<Seite>; seite?: Seite } } = marke === undefined ? {} : { __akTitelStart: marke }
  const name = (l: { href: string; as?: string; rel?: string }) => (l.as === 'fetch' ? l.href.replace(/^\/data\/|\.json.*$/g, '') : `${l.rel === 'modulepreload' || l.as === 'style' ? 'paket' : 'bild'} ${l.href}`)
  class Leser {
    parseFromString(url: string) {
      const s: Seite = { ...SEITEN[url]!, url }
      return Object.assign(s, {
        getElementById: (id: string) => (id === TITEL_START_ELEMENT && s.start ? {} : null),
        querySelector: (w: string) => (w === 'link[rel=canonical]' && s.canonical ? { href: s.canonical } : null),
        querySelectorAll: (w: string) => (w === 'link[rel=preconnect],link[rel=preload][as=image]' ? (s.bilder ?? []).map((href) => ({ href })) : []),
      })
    }
  }
  vm.runInNewContext(skript, {
    location: { pathname, hash },
    document: { createElement: () => ({}), importNode: (l: object, tief: boolean) => (tief ? { ...l } : {}), head: { appendChild: (l: never) => folge.push(name(l)) } },
    window: fenster,
    localStorage: { getItem: () => null },
    URLSearchParams,
    URL,
    DOMParser: Leser,
    fetch: async (url: string) => {
      const datei = /^\/data\/(.*)\.json\?v=[ko]$/.exec(url)?.[1]
      folge.push(`hole ${datei ?? url}`)
      const status = datei ? (datei in NETZ ? 200 : 404) : url in SEITEN ? (SEITEN[url]!.status ?? 200) : 404
      return { ok: status === 200, status, text: async () => (datei ? JSON.stringify(NETZ[datei]) : url) }
    },
    Date: class { toLocaleDateString() { return HEUTE } },
  })
  const start = folge.length
  await kurz()
  const eintrag = fenster.__akTitelSeite
  return { vorab: folge.slice(0, start).join(), danach: folge.slice(start).join(), seite: eintrag?.seite?.url, gescheitert: eintrag ? await eintrag.da.then(() => false, () => true) : undefined, woche: fenster.__akWoche }
}
const PAKET = 'paket /assets/Panel.js,paket /assets/Panel.css'
const BILDER = 'bild https://bild/herkunft,bild https://bild/banner'

console.log('\nSkript im Kopf: der Titel kommt aus seiner Seite')
{
  const db = await kopf('#/datenbank?t=21')
  pruefe('Datenbank: `meta.json` und das Paket des Panels statt der vollen Dateien, die Bilder der Seite folgen', db.vorab === `ak-umleitung,meta,${PAKET}` && db.danach === `hole /t/21/,${BILDER}`, db)
  pruefe('die App bekommt die gelesene Seite', db.seite === '/t/21/' && db.gescheitert === false && db.woche === false, db)
  const woche = await kopf('#/woche?t=21')
  pruefe('Woche: dazu die Wochen-Datei', woche.vorab === `ak-umleitung,meta,woche-start,${PAKET}` && woche.woche === true && woche.seite === '/t/21/', woche)
  const spaeter = await kopf('#/woche?d=2027-02-05&t=21')
  pruefe('Woche mit späterem Datum: ohne sie', spaeter.vorab === `ak-umleitung,meta,${PAKET}` && spaeter.woche === false, spaeter)
  pruefe('leere Raute mit Titel (`#?t=`) ist die Woche, `/datenbank/#?t=` die Datenbank', (await kopf('#?t=21')).seite === '/t/21/' && (await kopf('#?t=21', '/datenbank/')).vorab === `ak-umleitung,meta,${PAKET}`)
  const monat = await kopf('#/monat?t=21')
  pruefe('jede andere Ansicht: volle Dateien wie bisher, keine Seite', monat.vorab === ['ak-umleitung', ...VOLL].join() && monat.danach === '' && monat.gescheitert === undefined, monat)
  pruefe('ohne Titel oder mit Unsinn in `t=` geschieht nichts', (await kopf('#/woche')).gescheitert === undefined && (await kopf('#/woche?t=abc')).gescheitert === undefined && (await kopf('#/woche?t=2a')).gescheitert === undefined)
  pruefe('eine Seite, die den Titel schon trägt, holt sie nicht noch einmal', (await kopf('#/woche?t=-5', '/t/avatar-5/', -5)).gescheitert === undefined && (await kopf('#/datenbank', '/t/21/', 21)).vorab === 'ak-umleitung,meta')
}

console.log('\nCartoon, zusammengelegter Titel, keine Seite')
{
  pruefe('ohne Kennung trägt die Cartoon-Datei den Ersatz-Stempel', vorladeSkript({ base: '/', kennungen: {}, ersatz: 'ersatz' }).includes('/data/cartoon-seiten/0.json?v=ersatz'))
  const cartoon = await kopf('#/datenbank?t=-5')
  pruefe('Cartoon: Seite unter seinem Namen', cartoon.seite === '/t/avatar-5/' && cartoon.danach === 'hole /t/avatar-5/' && cartoon.vorab === `hole cartoon-seiten/5,ak-umleitung,meta,${PAKET}`, cartoon)
  pruefe('zusammengelegter Cartoon: die Seite des Nachfolgers', (await kopf('#/datenbank?t=-6')).seite === '/t/21/')
  const alt = await kopf('#/woche?t=22')
  pruefe('zusammengelegter Titel: über die Weiterleitung zur neuen Seite', alt.seite === '/t/21/' && alt.danach === `hole /t/22/,hole /t/21/,${BILDER}`, alt)
  const rest = 'titles-core,releases,events'
  for (const [name, t] of [['Titel ohne Synchro (404)', 99], ['Fehlerantwort, auch mit Daten darin', 25], ['Weiterleitung auf das Panel (ohne canonical)', 23], ['zweite Weiterleitung in Folge', 24], ['Cartoon ohne Seite', -99], ['Cartoon-Datei fehlt', -98]] as [string, number][]) {
    const f = await kopf(`#/datenbank?t=${t}`)
    pruefe(`${name}: die übrigen vollen Dateien gehen sofort auf den Weg, die App erfährt es`, f.gescheitert === true && f.danach.endsWith(rest) && f.danach.split(',').filter((x) => rest.includes(x)).length === 3 && !f.danach.split(',').includes('meta') && !f.danach.includes('undefined') && f.seite === undefined, f)
  }
}

/* ---------- 2. App ---------- */
const titel = (id: number, mehr: object = {}): Title => ({ id, slug: String(id), titleDe: `Titel ${id}`, format: 'TV', jpYear: 2020, genres: ['Action'], keywords: [], streams: [], dubConfidence: 'high', franchiseId: id, ...mehr }) as unknown as Title
const KERN = [titel(900001), titel(900010)]
const TITEL = [...KERN, titel(900003)]
const RELEASES = [{ slug: 'r-1', titleId: 900001, name: 'Titel 900001', platform: 'netflix', releaseType: 'weekly', sources: [], schedule: { firstEpisodeDate: '2026-12-23', episodeCount: 12 } }] as unknown as Release[]
const EVENTS = [{ id: 'r-1@2026-12-23', releaseSlug: 'r-1', titleId: 900001, date: '2026-12-23', name: 'Titel 900001', platform: 'netflix', releaseType: 'weekly', episode: 1 }] as unknown as ReleaseEvent[]
const META = { generatedAt: '2026-12-25T03:00:00Z', genres: ['Action'], keywords: [], titleCount: 2, releaseCount: 1, eventCount: 1, attribution: [], platforms: [] }
const DB_KOPF = { stand: HEUTE, titles: KERN, releases: RELEASES, events: EVENTS, gesamt: { ergebnisse: 2, mitSynchro: 2, zahlen: {} } }
const INHALT: Record<string, unknown> = { 'meta.json': META, 'titles-core.json': KERN, 'releases.json': RELEASES, 'events.json': EVENTS, 'titles.json': TITEL, 'woche-start.json': { von: '2026-12-21', bis: '2026-12-27', titles: [KERN[0]], releases: RELEASES, events: EVENTS }, 'datenbank-kopf.json': DB_KOPF, 'franchises.json': {}, 'cartoons.json': [] }
const VOLLE = ['titles-core.json', 'releases.json', 'events.json']
/** Die vollen Dateien, die je Datensatz neu geholt werden: den Kern holt ein Seitenaufruf nur einmal (`data.ts`, `ladeKern`), hier teilen sich alle Fälle einen Aufruf. */
const NACHGEHOLT = VOLLE.slice(1)
const daten = titelStartBauer({ kern: KERN, titles: TITEL, cartoons: [], reihen: {}, releases: RELEASES, events: EVENTS })(900003)!
/** Die geholte Seite, soweit die App sie liest. */
const dokument = {
  getElementById: (id: string) => (id === TITEL_START_ELEMENT ? { textContent: JSON.stringify(daten) } : null),
  querySelector: (w: string) => (w === '#root h1' ? { textContent: ' Name aus der Seite ' } : w.startsWith('meta') ? { getAttribute: () => 'Kurztext.' } : null),
} as unknown as Document

let gefragt: string[] = []
/** Dateien, die unterwegs hängen bleiben: Die Kachel-Datei der Datenbank ist am Handy lange unterwegs. */
const HAENGT = ['datenbank-kacheln.json', 'titles.json']
const netz = async (url: string) => {
  const name = String(url).split('/').pop()!.split('?')[0]!
  gefragt.push(name)
  if (HAENGT.includes(name)) await new Promise(() => {})
  const inhalt = INHALT[name]
  return { ok: inhalt !== undefined, status: inhalt === undefined ? 404 : 200, json: async () => structuredClone(inhalt), text: async () => JSON.stringify(inhalt) }
}
const lager = { getItem: () => null, setItem() {}, removeItem() {} }
const verlauf = { replaceState() {}, pushState() {}, state: null }
const ort = { hash: '', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' }
class Beobachter {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(globalThis, { IntersectionObserver: Beobachter, ResizeObserver: Beobachter, history: verlauf, location: ort, localStorage: lager, sessionStorage: lager, fetch: netz, cancelAnimationFrame() {}, requestAnimationFrame: () => 0 })
const geladen: string[] = []
registerHooks({
  load: (url, kontext, weiter) => {
    geladen.push(url)
    const r = weiter(url, kontext)
    return url.includes('/web/src/') && r.source ? { ...r, source: `import.meta.env ??= { BASE_URL: '/' };${r.source}` } : r
  },
})
ignoriereCss()
const uhr = attrappeUhr()
const hoerer = new Map<string, Set<() => void>>()
/** Fensterbreite in rem: Handy 24, Rechner 80. */
let breite = 24
const dom = installiereMiniDom({ ...uhr, matchMedia: (a: string) => ({ matches: a.includes('max-width') && breite <= 32, addEventListener() {}, removeEventListener() {} }), location: ort, localStorage: lager, history: verlauf, scrollTo() {}, navigator: { userAgent: 'mini-dom' }, innerWidth: 400, innerHeight: 800, getComputedStyle: () => ({}), setInterval: () => 0, clearInterval() {} } as never, () => ({}))
Object.assign(globalThis, { Image: class { src = '' } })
Object.assign(window, {
  addEventListener: (art: string, f: () => void) => void hoerer.set(art, (hoerer.get(art) ?? new Set()).add(f)),
  removeEventListener: (art: string, f: () => void) => void hoerer.get(art)?.delete(f),
})
const klassen = { contains: () => false, add() {}, remove() {}, toggle: () => false }
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, title: 'Start' })
Object.assign(document.documentElement, { classList: klassen, dataset: {} })
Object.assign(Object.getPrototypeOf(dom.wurzel), { classList: klassen, dataset: {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null, getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }), scrollIntoView() {}, scrollTo() {}, remove() {} })
const setzeSeite = (s: object | undefined, woche = false): void => void Object.assign(window, { __akTitelSeite: s, __akWoche: woche })

const { seiteMitStartdaten, TITEL_SEITE_FRIST_MS, useVorgerendert } = await import('../web/src/lib/geholte-titelseite.ts')
const { titelLage, titelStartMoeglich } = await import('../web/src/lib/titel-start.ts')
const { kopfBildFertig } = await import('../web/src/lib/kopf-bild-signal.ts')
const { useStartdaten } = await import('../web/src/lib/start-daten.ts')
const { useNachladeTitel } = await import('../web/src/lib/app-ansicht.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
const adresse = (view: string, title?: number, mehr: object = {}) => ({ view, title, date: HEUTE, filters: { ...EMPTY_FILTERS }, ...mehr }) as never

console.log('\nApp: die geholte Seite')
{
  const offen = uhr.offen()
  setzeSeite(undefined)
  pruefe('ohne geholte Seite gilt die offene', (await seiteMitStartdaten()) === document && !titelStartMoeglich(adresse('datenbank', 900003)))
  setzeSeite({ da: Promise.resolve(dokument), seite: dokument })
  pruefe('sonst die geholte, und keine Frist bleibt', (await seiteMitStartdaten()) === dokument && uhr.offen() === offen, uhr.offen())
  pruefe('der Start daraus gilt für Woche und Datenbank mit offenem Titel, sonst nicht', titelStartMoeglich(adresse('datenbank', 900003)) && titelStartMoeglich(adresse('woche', 900003)) && !titelStartMoeglich(adresse('monat', 900003)) && !titelStartMoeglich(adresse('datenbank')))
  setzeSeite({ da: new Promise(() => {}) })
  let zu = ''
  void seiteMitStartdaten().catch((e: Error) => (zu = e.message))
  await uhr.schiebe(TITEL_SEITE_FRIST_MS - 1, async (f) => f())
  await kurz()
  const vorher = zu
  await uhr.schiebe(1, async (f) => f())
  await kurz()
  pruefe('hängt sie, ist nach 3 s Schluss', TITEL_SEITE_FRIST_MS === 3000 && vorher === '' && zu !== '', [vorher, zu])
  const teil = { id: 900003, view: 'datenbank' as const, data: {} as never, hintergrund: {} as never }
  const lage = (view: string) => titelLage(teil, adresse(view, 900003))
  pruefe('Lage: gültig nur über der Ansicht, über der das Panel aufging', lage('datenbank').gueltig && lage('datenbank').hintergrund === teil.hintergrund && !lage('woche').gueltig && lage('woche').hintergrund === undefined)
}

/** Zeichnet `f` als Hook; liefert den Stand und eine Funktion zum Neuzeichnen. */
function hakenprobe<T>(f: () => T) {
  const stand: { wert?: T } = {}
  const w = createRoot(dom.wurzel as unknown as Element)
  const Probe = () => { stand.wert = f(); return null }
  const zeige = async () => { await act(async () => w.render(h(Probe))); for (let i = 0; i < 4; i++) await act(async () => void (await kurz())) }
  return { stand, zeige, ende: () => act(async () => w.unmount()) }
}

console.log('\nGerüst: Name und Kurztext')
{
  setzeSeite({ da: Promise.resolve(dokument), seite: dokument })
  let id: number | undefined = 900003
  const da = hakenprobe(() => useVorgerendert(id))
  await da.zeige()
  pruefe('ist die Seite vor dem ersten Zeichnen da, nennt sie den Titel', da.stand.wert?.name === 'Name aus der Seite' && da.stand.wert.beschreibung === 'Kurztext.' && da.stand.wert.id === 900003, da.stand.wert)
  id = 900001
  await da.zeige()
  pruefe('für einen anderen Titel gilt sie nicht', da.stand.wert === undefined, da.stand.wert)
  await da.ende()
  const eintrag: { da: Promise<Document>; seite?: Document } = { da: Promise.resolve(dokument) }
  setzeSeite(eintrag)
  id = 900003
  const spaet = hakenprobe(() => useVorgerendert(id))
  await spaet.zeige()
  eintrag.seite = dokument
  await spaet.zeige()
  pruefe('kommt sie später, bleibt das Gerüst, wie es ist (kein Sprung)', spaet.stand.wert === undefined, spaet.stand.wert)
  await spaet.ende()
}

console.log('\nStartdaten: Panel über der Datenbank, dann die Datenbank')
{
  kopfBildFertig()
  const lauf = async (erst: never, dann: never | undefined, bediene = false, s: Promise<Document> = Promise.resolve(dokument), grouped = false) => {
    setzeSeite({ da: s, seite: dokument })
    s.catch((e: Error) => console.log(`  (erwartet: ${e.message})`))
    gefragt = []
    hoerer.clear()
    let aktuell = erst
    const p = hakenprobe(() => {
      const d = useStartdaten(aktuell, HEUTE, { grouped, zeigeOhneSynchro: false })
      return { ...d, liste: useNachladeTitel(d.ohneTermine ? undefined : d.data, d.voll, aktuell, false, d.dbStart, { heute: HEUTE, grouped: false }) }
    })
    await p.zeige()
    const start = p.stand.wert!
    const vorab = [...gefragt]
    if (bediene) await act(async () => [...(hoerer.get('pointerdown') ?? [])].forEach((f) => f()))
    if (dann) aktuell = dann
    if (dann || bediene) await p.zeige()
    const ende = p.stand.wert!
    await p.ende()
    return { start, ende, vorab, danach: [...gefragt] }
  }
  const offen = adresse('datenbank', 900003)
  const hat = (l: string[], ...n: string[]) => n.every((x) => l.includes(x))
  /* Zuerst: Eine einmal geladene Kopfdatei fragt die App nicht noch einmal ab. */
  const gruppiert = await lauf(offen, undefined, false, undefined, true)
  pruefe('Staffeln zusammengefasst: ohne Kopfdatei, sie trägt nur die Vorgabe', gruppiert.start.panel !== undefined && !gruppiert.danach.includes('datenbank-kopf.json'), gruppiert.danach)
  const gefiltert = await lauf(adresse('datenbank', 900003, { sort: 'titel' }), adresse('datenbank', undefined, { sort: 'titel' }))
  pruefe('andere Sortierung in der Adresse: ohne Kopfdatei, nach dem Schließen die vollen Dateien', !gefiltert.danach.includes('datenbank-kopf.json') && gefiltert.start.panel !== undefined && gefiltert.ende.voll !== undefined, gefiltert.danach)
  const vorherDa = geladen.some((u) => u.includes('/components/DatenbankBereich.tsx'))
  const zu = await lauf(offen, adresse('datenbank'))
  const paketDa = !vorherDa && geladen.some((u) => u.includes('/components/DatenbankBereich.tsx'))
  pruefe('Handy: das Panel steht ohne eine der vollen Dateien, dahinter nur das Gerüst', zu.start.panel?.titleById.has(900003) === true && zu.start.ohneTermine && zu.start.voll === undefined && !VOLLE.some((d) => zu.vorab.includes(d)), [zu.vorab, zu.start.ohneTermine])
  pruefe('die erste Seite der Datenbank liegt schon bereit, gezeichnet ist sie nicht', hat(zu.vorab, 'datenbank-kopf.json') && paketDa && zu.start.dbStart === undefined, [zu.vorab, paketDa])
  pruefe('hinter dem Panel lädt sonst nichts der Datenbank', !zu.vorab.some((d) => ['titles.json', 'cartoons.json', 'datenbank-kacheln.json', 'ohne-synchro.json'].includes(d)), zu.vorab)
  pruefe('nach dem Schließen steht die Liste aus der Kopfdatei, die vollen Dateien folgen', zu.ende.dbStart !== undefined && zu.ende.liste.startTitel?.length === 2 && zu.ende.liste.teil?.ergebnisse === 2 && !zu.ende.ohneTermine && hat(zu.danach, ...NACHGEHOLT), [zu.danach, zu.ende.liste.teil])
  const tippen = await lauf(offen, undefined, true)
  pruefe('die erste Bedienung zeichnet die Datenbank hinter dem offenen Panel; das Panel behält seine Daten', tippen.ende.dbStart !== undefined && !tippen.ende.ohneTermine && tippen.ende.panel === tippen.start.panel, tippen.danach)
  breite = 80
  const rechner = await lauf(offen, undefined)
  pruefe('Rechner: die Datenbank steht gleich hinter dem Panel, volle Dateien verlangt das nicht', rechner.start.dbStart !== undefined && !rechner.start.ohneTermine && rechner.start.voll === undefined && !VOLLE.some((d) => rechner.vorab.includes(d)), rechner.vorab)
  breite = 24
  const woche = await lauf(adresse('woche', 900003), adresse('woche'))
  pruefe('Woche: dahinter keine Datenbank', !woche.vorab.includes('datenbank-kopf.json') && woche.ende.voll !== undefined, woche.vorab)
  const wechsel = await lauf(offen, adresse('woche', 900003))
  pruefe('Wechsel in die Woche mit offenem Panel verlangt die vollen Dateien', wechsel.ende.voll !== undefined && hat(wechsel.danach, ...NACHGEHOLT), wechsel.danach)
  const anderer = await lauf(offen, adresse('datenbank', 900010))
  pruefe('ein anderer Titel auch', anderer.ende.voll !== undefined && anderer.ende.panel === anderer.ende.voll)
  const ohne = await lauf(offen, undefined, false, Promise.reject(new Error('404')))
  pruefe('gibt es keine Seite, startet alles aus den vollen Dateien', ohne.start.voll !== undefined && ohne.start.panel === ohne.start.voll && hat(ohne.vorab, ...NACHGEHOLT), ohne.vorab)
  const fremd = await lauf(adresse('datenbank', 900001), undefined)
  pruefe('trägt sie einen anderen Titel (Umleitung nicht angekommen), ebenso', fremd.start.voll !== undefined && fremd.start.panel === fremd.start.voll)
}

console.log('\nEchte App: Skelett, dann die Datenbank')
{
  setzeSeite({ da: Promise.resolve(dokument), seite: dokument })
  Object.assign(ort, { hash: '#/datenbank?t=900003' })
  hoerer.clear()
  gefragt = []
  const { default: App } = await import('../web/src/App.tsx')
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const ruhig = async () => { for (let i = 0; i < 8; i++) await act(async () => void (await kurz())) }
  const finde = (attribut: string, wert?: string): MiniKnoten | undefined => dom.wurzel.finde((k) => k.getAttribute(attribut) !== null && (wert === undefined || k.getAttribute(attribut) === wert))[0]
  const skelette = () => dom.wurzel.finde((k) => k.getAttribute('role') === 'status' && (k.getAttribute('class') ?? '').includes('animate-pulse')).length
  await act(async () => wurzel.render(h(App)))
  await ruhig()
  const panel = finde('data-panel')
  pruefe('das Panel zeigt den Titel, dahinter steht genau ein Skelett und keine leere Datenbank', panel?.textContent.includes('Titel 900003') === true && skelette() === 1 && dom.wurzel.finde((k) => k.tagName === 'MAIN')[0]?.childNodes.length === 1, [panel?.textContent.slice(0, 60), skelette(), dom.wurzel.finde((k) => k.tagName === 'MAIN')[0]?.childNodes.length])
  pruefe('ohne volle Dateien', !VOLLE.some((d) => gefragt.includes(d)), gefragt)
  await act(async () => [...(hoerer.get('pointerdown') ?? [])].forEach((f) => f()))
  await ruhig()
  pruefe('nach der ersten Bedienung steht dort die Datenbank, das Panel ist derselbe Knoten', skelette() === 0 && finde('data-panel') === panel && dom.wurzel.textContent.includes('Titel 900010'), [skelette(), dom.wurzel.textContent.slice(0, 200)])
  await act(async () => wurzel.unmount())

  /* Der leere Datensatz hinter dem Panel darf keine Titeldatei an sich binden: Dem vollen fehlten ihre Titel danach. */
  Object.assign(ort, { hash: '#/datenbank?ohne=1&t=900003', pathname: '/' })
  gefragt = []
  const zweite = createRoot(dom.wurzel as unknown as Element)
  await act(async () => zweite.render(h(App)))
  await ruhig()
  pruefe('solange nur das Gerüst steht, lädt die Datenbank keine ihrer Listen', finde('data-panel') !== undefined && !gefragt.includes('ohne-synchro.json'), gefragt)
  await act(async () => zweite.unmount())
}

/* ---------- 3. Bau ---------- */
console.log('\nBau')
{
  pruefe('cartoonSeiten: letzte Ziffer der Nummer, auch zweistellig', JSON.stringify(cartoonSeiten([{ id: -5, slug: 'avatar-5' }, { id: -15, slug: 'x-15' }, { id: -50, slug: 'y-50' }], []).map((z) => Object.keys(z).join())) === '["50","","","","","5,15","","","",""]')
  const ordner = mkdtempSync(join(tmpdir(), 'cartoon-seiten-'))
  const lies = (ziffer: number) => readFileSync(join(ordner, `cartoon-seiten/${ziffer}.json`), 'utf8')
  writeFileSync(join(ordner, 'cartoons.json'), JSON.stringify([{ id: -5, slug: 'avatar-5' }, { id: -6 }]))
  ergaenzeCartoonSeiten(ordner)
  pruefe('zehn Dateien nach der letzten Ziffer; ohne Adresse keine Zeile', lies(5) === '{"5":"avatar-5"}' && [0, 1, 2, 3, 4, 6, 7, 8, 9].every((z) => lies(z) === '{}'), [lies(5), lies(6)])
  writeFileSync(join(ordner, 'animationsfilme.json'), JSON.stringify([{ id: -100900001, slug: 'film-100900001' }]))
  ergaenzeCartoonSeiten(ordner)
  pruefe('westliche Filme stehen mit darin', lies(1) === '{"100900001":"film-100900001"}' && lies(5) === '{"5":"avatar-5"}', lies(1))
  writeFileSync(join(ordner, 'ak-umleitung.json'), JSON.stringify([[7, 8], [30, 8], [-17, 21, 3], [-18, -5], [-19, -999]]))
  ergaenzeCartoonSeiten(ordner)
  pruefe('ein zusammengelegter Cartoon führt auf die Seite des Nachfolgers, Anime wie Cartoon; ohne bekannte Seite keine Zeile', lies(7) === '{"17":"21"}' && lies(8) === '{"18":"avatar-5"}' && lies(9) === '{}' && lies(0) === '{}', [lies(7), lies(8), lies(9), lies(0)])
  rmSync(ordner, { recursive: true, force: true })

  const chunk = (fileName: string, wurzel: string | null, imports: string[] = [], isEntry = false): [string, Paket] => [fileName, { type: 'chunk', fileName, facadeModuleId: wurzel && `/x/web/src/${wurzel}`, imports, isEntry, viteMetadata: { importedCss: new Set() } }]
  const buendel = Object.fromEntries([chunk('index.js', null, [], true), chunk('texte.js', null), chunk('Panel.js', 'components/DetailPanel.tsx', ['index.js', 'texte.js']), chunk('laden.js', 'lib/titel-start-laden.ts', ['texte.js'])])
  pruefe('Pakete des Panels: beide Wurzeln und ihre Importe, jede Datei einmal, ohne das Start-Bündel', panelPakete(buendel, '/').join() === '/Panel.js,/texte.js,/laden.js', panelPakete(buendel, '/'))
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\ncheck-titel-raute: alle Zusicherungen erfüllt')
process.exit(verletzt ? 1 : 0)
