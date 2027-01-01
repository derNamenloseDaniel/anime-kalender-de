/**
 * Zusicherungen zum Start der Titelseite `/t/<ak>/` aus den Daten, die sie selbst trägt (N58, 25.12.2026):
 * 1. Schnitt (`shared/titel-start.ts`): Ein Titel aus dem Kern kennt von seiner Reihe nur die Teile im Kern, jeder andere alle, der Kern geht vor; dazu Releases der
 *    Reihe und Termine des Titels. Fixture: eine Reihe mit zwei Teilen im Kern und zwei außerhalb, eine zweite Reihe, zwei Cartoons.
 * 2. Seite (`pipeline/lib/titel-start-seite.ts`): Element und Marke, kein Text darin schließt das Element, falsche oder fehlende Daten fallen auf.
 * 3. Vorladen (`tools/vite-vorladen.ts`): Die Titelseite holt nie die vollen Dateien vor, wenn sie ihren Titel trägt, sonst wie bisher. Ein Titel in der Raute
 *    einer anderen Seite steht in `check-titel-raute.ts`.
 * 4. Datensatz des Panels (`web/src/lib/titel-start-laden.ts`) und die Weiche (`titel-start.ts`): Frist, Fehler, Lage.
 * 5. Echte App auf dem Mini-DOM: Das Panel steht ohne volle Dateien, bleibt beim Nachladen derselbe Knoten und holt `titles.json` nie. Ein Titel aus „Ähnliche
 *    Titel“ öffnet sein Panel mit seinen Veröffentlichungen, ohne `ohne-synchro.json`.
 * 6. Die drei großen Titeldateien (`web/src/lib/data.ts`): Lädt der Ausschnitt zuerst, kennt der volle Datensatz ihre Titel trotzdem.
 * Aufruf: `npm run check:logic` (steckt darin) oder `tsx pipeline/check-titel-start.ts`.
 */
import { duenneAus } from '../shared/titel-rest.ts'
import { registerHooks } from 'node:module'
import vm from 'node:vm'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { titelStartBauer, TITEL_START_ELEMENT, type TitelStartDaten } from '../shared/titel-start.ts'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'
import { ohneReiterListen, vorladeSkript } from '../tools/vite-vorladen.ts'
import { titelStartElement, titelStartMangel, titelStartMarke, trenneTitelStart } from './lib/titel-start-seite.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-25'
festeUhr(`${HEUTE}T12:00:00Z`)

/* Reihe 900001: 900001 und 900002 im Kern, 900003 und 900004 nur in `titles.json`, 900005 (ohne Synchro) nur in der Reihendatei. Reihe 900010: ein Teil im Kern, einer nicht. Cartoons: -900020 (Reihe mit -900021). */
const titel = (id: number, wurzel: number, mehr: object = {}): Title =>
  ({ id, slug: String(id), titleDe: `Titel ${id}`, format: 'TV', jpYear: 2020, genres: ['Action'], keywords: ['Schule'], streams: [], dubConfidence: 'high', franchiseId: wurzel, ...mehr }) as unknown as Title
/* Dem Titel der Seite (900003) ähneln 900010 (im Kern) und 900012 (nur in `titles.json`). */
const AEHNLICH = { keywords: ['Zeitreise'] }
const PLAKAT = 'https://example.invalid/plakat.jpg'
const KERN = [titel(900001, 900001, { ausKern: 'eins' }), titel(900010, 900010, AEHNLICH), titel(900002, 900001, { ausKern: 'zwei' })]
const TITEL = [titel(900001, 900001, { nurVoll: 1 }), titel(900003, 900001, { ...AEHNLICH, coverImage: PLAKAT }), titel(900010, 900010, AEHNLICH), titel(900002, 900001, { nurVoll: 2, titleDe: 'Alter Name' }), titel(900004, 900001), titel(900011, 900010), titel(900012, 900012, AEHNLICH)]
const CARTOONS = [titel(-900020, -900020, { westlich: true }), titel(-900021, -900020, { westlich: true })]
const release = (titleId: number, nr: number, mehr: object = {}): Release =>
  ({ slug: `r-${titleId}-${nr}`, titleId, name: `Titel ${titleId}`, platform: 'netflix', releaseType: 'weekly', sources: [], schedule: { firstEpisodeDate: '2026-11-01', episodeCount: 12 }, ...mehr }) as unknown as Release
const RELEASES = [release(900010, 1), release(900002, 1), release(900001, 1), release(900001, 2, { sprache: 'omu' })]
const termin = (titleId: number, date: string): ReleaseEvent =>
  ({ id: `r-${titleId}-1@${date}`, releaseSlug: `r-${titleId}-1`, titleId, date, name: `Titel ${titleId}`, platform: 'netflix', releaseType: 'weekly', episode: 1 }) as unknown as ReleaseEvent
const EVENTS = [termin(900002, '2026-12-01'), termin(900001, '2026-12-02'), termin(900010, '2026-12-23'), termin(900001, '2026-12-09')]
const glied = (id: number, cover: string) => ({ id, name: `Titel ${id}`, format: 'TV', jpYear: 2020, cover })
const REIHEN = { 900001: [glied(900001, 'eins.jpg'), glied(900003, 'https://example.invalid/drei.jpg'), glied(900004, 'vier.jpg'), glied(900005, 'fuenf.jpg')], 900010: [glied(900010, 'zehn.jpg'), glied(900011, 'elf.jpg')] }
const bauer = titelStartBauer({ kern: KERN, titles: TITEL, cartoons: CARTOONS, reihen: structuredClone(REIHEN) as never, releases: RELEASES, events: EVENTS })
const ids = (l: { id: number }[]): string => l.map((t) => t.id).sort((a, b) => a - b).join()

console.log('\nSchnitt: was die App ohne die Seite geladen hätte')
const eins = bauer(900001)!
const drei = bauer(900003)!
{
  pruefe('Titel aus dem Kern: von der Reihe nur die zwei Teile im Kern, unverändert wie dort', ids(eins.titles) === '900001,900002' && eins.titles.every((t) => KERN.includes(t)), ids(eins.titles))
  pruefe('seine Releases sind die der beiden Teile (auch das nur mit Untertiteln), keine fremden', eins.releases.map((r) => r.slug).sort().join() === 'r-900001-1,r-900001-2,r-900002-1', eins.releases.map((r) => r.slug))
  pruefe('Termine nur die eigenen, in der Reihenfolge der Datei', eins.events.map((e) => e.date).join() === '2026-12-02,2026-12-09' && eins.events.every((e) => e.titleId === 900001), eins.events.map((e) => e.id))
  pruefe('Titel außerhalb des Kerns: die ganze Reihe, zwei Teile davon im Kern', ids(drei.titles) === '900001,900002,900003,900004' && [...drei.kern].sort().join() === '900001,900002' && drei.id === 900003, [ids(drei.titles), drei.kern])
  const geschwister = drei.titles.find((t) => t.id === 900002) as unknown as Record<string, unknown>
  pruefe('ein Teil im Kern trägt dort beide Feldsätze, der Kern geht vor', geschwister.ausKern === 'zwei' && geschwister.nurVoll === 2 && geschwister.titleDe === 'Titel 900002', geschwister)
  pruefe('ohne eigene Termine ist die Liste leer', drei.events.length === 0)
  pruefe('die zweite Reihe bleibt für sich', ids(bauer(900011)!.titles) === '900010,900011' && bauer(900011)!.releases.length === 1)
  pruefe('ein Cartoon trägt seine Reihe', ids(bauer(-900021)!.titles) === '-900021,-900020' && bauer(-900021)!.kern.length === 0)
  pruefe('die Reihe aus der Reihendatei kommt unverändert mit, die eigene, sonst keine', JSON.stringify(drei.reihe) === JSON.stringify(REIHEN[900001]) && JSON.stringify(bauer(900011)!.reihe) === JSON.stringify(REIHEN[900010]) && bauer(-900021)!.reihe.length === 0, drei.reihe)
  pruefe('eine unbekannte Kennung ergibt nichts', bauer(900099) === undefined)
}

console.log('\nSeite: Element und Marke')
const heikel: TitelStartDaten = { ...drei, titles: drei.titles.map((t) => ({ ...t, titleEn: 'A </script><b>„$&“' }) as Title) }
{
  const seite = (d: TitelStartDaten, marke = titelStartMarke(d)) => `<head><title>x</title>${marke}</head><body><div id="root">1 Folge</div>${titelStartElement(d)}</body>`
  const html = seite(heikel)
  const { daten, seite: rest } = trenneTitelStart(html)
  pruefe('kein `<` in den Daten: nichts darin schließt das Element', daten !== undefined && !daten.includes('<'), daten?.slice(0, 80))
  pruefe('gelesen kommt dasselbe heraus', JSON.stringify(JSON.parse(daten!)) === JSON.stringify(heikel))
  pruefe('das übrige HTML ist die Seite ohne die Daten', rest === `<head><title>x</title>\n    <script>window.__akTitelStart = 900003</script></head><body><div id="root">1 Folge</div>\n    </body>`, rest)
  pruefe('eine gute Seite hat keinen Mangel', titelStartMangel(html, 900003) === undefined, titelStartMangel(html, 900003))
  pruefe('fehlt das Element, fällt es auf', titelStartMangel('<body></body>', 900003) === 'ohne Startdaten des Titels')
  pruefe('fremder Titel fällt auf', titelStartMangel(seite(eins), 900003) === 'Startdaten von Titel 900001 statt 900003')
  pruefe('eine falsche Kennung fällt auf, auch wenn der Titel in der Reihe steht', titelStartMangel(seite({ ...drei, id: 900001 }), 900003) === 'Startdaten von Titel 900001 statt 900003')
  pruefe('Daten ohne den Titel selbst fallen auf', titelStartMangel(seite({ ...drei, titles: drei.titles.filter((t) => t.id !== 900003) }), 900003) !== undefined)
  pruefe('fehlende Marke fällt auf', titelStartMangel(seite(drei, ''), 900003) === 'Marke der Startdaten nennt nicht 900003')
  pruefe('ohne Daten: weder Element noch Marke', titelStartElement(undefined) === '' && titelStartMarke(undefined) === '' && trenneTitelStart('<p>').daten === undefined && trenneTitelStart('<p>').seite === '<p>')
}

console.log('\nVorladen: die Titelseite holt nur, was sie braucht')
{
  const namen = ['meta', 'titles-core', 'releases', 'events', 'ak-umleitung', 'woche-start']
  /* Mit dem Schnitt, den der Seitenbau an jeder Titelseite macht. */
  const skript = ohneReiterListen(vorladeSkript({ base: '/', kennungen: Object.fromEntries(namen.map((n) => [`${n}.json`, 'k'])), ersatz: 'e', woche: { von: '2026-12-21', bis: '2026-12-27' } })).replace(/^<script>/, '').replace(/<\/script>$/, '')
  const lauf = (pathname: string, hash: string, marke?: number, heute = HEUTE) => {
    const links: string[] = []
    const fenster: { __akTitelStart?: number; __akWoche?: boolean } = marke === undefined ? {} : { __akTitelStart: marke }
    const dokument = { createElement: () => ({}), head: { appendChild: (l: { href: string }) => links.push(l.href.replace(/^\/data\/|\.json.*$/g, '')) } }
    vm.runInNewContext(skript, { location: { pathname, hash }, document: dokument, window: fenster, localStorage: { getItem: () => null }, URLSearchParams, Date: class { toLocaleDateString() { return heute } } })
    return { links: links.join(), woche: fenster.__akWoche }
  }
  const gleich = (name: string, ist: { links: string; woche?: boolean }, links: string, woche: boolean) => pruefe(name, ist.links === links && ist.woche === woche, ist)
  const VOLL = 'ak-umleitung,meta,titles-core,releases,events'
  gleich('Titel ohne Datum: die Woche', lauf('/t/21/', '#/woche', 21), 'ak-umleitung,meta,woche-start', true)
  gleich('Titel mit Termin in dieser Woche: die Woche', lauf('/t/21/', '#/woche?d=2026-12-27', 21), 'ak-umleitung,meta,woche-start', true)
  gleich('Titel mit späterem Termin: nur meta, keine vollen Dateien', lauf('/t/21/', '#/woche?d=2027-02-05', 21), 'ak-umleitung,meta', false)
  gleich('Seite aus einer alten Woche: nur meta', lauf('/t/21/', '#/woche', 21, '2026-12-28'), 'ak-umleitung,meta', false)
  gleich('Cartoon (Name im Pfad, Kennung im Hash)', lauf('/t/ein-name-5/', '#/woche?t=-5', -5), 'ak-umleitung,meta,woche-start', true)
  gleich('anderer Titel im Hash: volle Dateien', lauf('/t/21/', '#/woche?t=22', 21), VOLL, false)
  gleich('Titelseite mit Datenbank dahinter: nur meta', lauf('/t/21/', '#/datenbank', 21), 'ak-umleitung,meta', false)
  gleich('Titelseite mit einer anderen Ansicht dahinter: volle Dateien', lauf('/t/21/', '#/monat', 21), VOLL, false)
  gleich('Titelseite ohne Daten: volle Dateien', lauf('/t/21/', '#/woche'), VOLL, false)
}

/* Netz: jede Datei wartet, bis der Test sie freigibt; ohne Eintrag kommt 404. */
const META = { generatedAt: '2026-12-25T03:00:00Z', genres: ['Action'], keywords: [], titleCount: 1, releaseCount: 1, eventCount: 1, attribution: [], platforms: [] }
const INHALT: Record<string, unknown> = { 'meta.json': META, 'titles-core.json': KERN, 'releases.json': RELEASES, 'events.json': EVENTS, 'titles.json': TITEL, 'woche-start.json': { von: '2026-12-21', bis: '2026-12-27', titles: [KERN[1]], releases: [RELEASES[0]], events: [EVENTS[2]] }, 'news.json': [], 'franchises.json': REIHEN, 'index.json': [], 'cartoons.json': CARTOONS, 'ohne-synchro.json': [{ id: 900030, titleDe: 'Titel 900030', format: 'TV', genres: ['Action'], coverImage: 'dreissig.jpg' }] }
/* Die dünne Liste der Titel zu ihrem Kern, wie der Bau sie schreibt (`shared/titel-rest.ts`). */
INHALT['titles-rest.json'] = duenneAus(TITEL, KERN)
const VOLLE = ['titles-core.json', 'releases.json', 'events.json']
let gefragt: string[] = []
let gesperrt: string[] = []
let freigeben: (() => void)[] = []
const netz = async (url: string) => {
  const name = String(url).split('/').pop()!.split('?')[0]!
  gefragt.push(name)
  if (gesperrt.includes(name)) await new Promise<void>((f) => freigeben.push(f))
  const inhalt = INHALT[name]
  return { ok: inhalt !== undefined, status: inhalt === undefined ? 404 : 200, json: async () => structuredClone(inhalt), text: async () => JSON.stringify(inhalt) }
}
const speicher = new Map<string, string>()
const lager = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) }
const ort = { hash: '#/woche', pathname: '/t/900003/', search: '', href: 'http://x/t/900003/', origin: 'http://x' }
/** Bilder, die der Start selbst anfordert (`new Image()`), in der Reihenfolge der Schritte. */
let schritte: string[] = []
/** Ob beobachtete Bereiche sofort als sichtbar gelten („Ähnliche Titel“ lädt erst im Bild). */
let imBild = false
class Beobachter {
  readonly melde: (e: { isIntersecting: boolean }[]) => void
  constructor(melde: (e: { isIntersecting: boolean }[]) => void) {
    this.melde = melde
  }
  observe() {
    if (imBild) this.melde([{ isIntersecting: true }])
  }
  unobserve() {}
  disconnect() {}
}
class Bild {
  set src(adresse: string) {
    schritte.push(`bild ${adresse}`)
  }
}
Object.assign(globalThis, { IntersectionObserver: Beobachter, ResizeObserver: Beobachter, history: { replaceState() {}, pushState() {}, state: null }, location: ort, localStorage: lager, sessionStorage: lager, fetch: netz, cancelAnimationFrame() {}, requestAnimationFrame: () => 0 })
/* Vite setzt `import.meta.env`, Node nicht. */
const module: string[] = []
registerHooks({
  load: (url, kontext, weiter) => {
    module.push(url)
    const r = weiter(url, kontext)
    return url.includes('/web/src/') && r.source ? { ...r, source: `import.meta.env ??= { BASE_URL: '/' };${r.source}` } : r
  },
})
ignoriereCss()
const uhr = attrappeUhr()
/** Die Takte von `planeNachladen`; der Test löst sie von Hand aus. */
const takte: (() => void)[] = []
const hoerer = new Map<string, Set<() => void>>()
/** Fensterbreite in rem: am Rechner 80, am Handy 24 (`panelDecktAlles` fragt nach höchstens 32). */
let breite = 80
const passt = (abfrage: string): boolean => { const m = /^\(max-width: (\d+)rem\)$/.exec(abfrage); return m !== null && breite <= Number(m[1]) }
const dom = installiereMiniDom({ ...uhr, matchMedia: (abfrage: string) => ({ matches: passt(abfrage), addEventListener() {}, removeEventListener() {} }), location: ort, localStorage: lager, history: { replaceState() {}, pushState() {}, state: null }, scrollTo() {}, navigator: { userAgent: 'mini-dom' }, innerWidth: 400, innerHeight: 800, getComputedStyle: () => ({}), setInterval: (f: () => void) => takte.push(f), clearInterval() {} } as never, () => ({}))
Object.assign(globalThis, { Image: Bild })
Object.assign(window, {
  addEventListener: (art: string, f: () => void) => void hoerer.set(art, (hoerer.get(art) ?? new Set()).add(f)),
  removeEventListener: (art: string, f: () => void) => void hoerer.get(art)?.delete(f),
  __akTitelStart: 900003,
  __akWoche: true,
})
let element: string | null = trenneTitelStart(titelStartElement(drei)).daten!
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [], getElementById: (id: string) => (id === TITEL_START_ELEMENT && element !== null ? { textContent: element } : null), title: 'Start' })
const klassen = { contains: () => false, add() {}, remove() {}, toggle: () => false }
Object.assign(document.documentElement, { classList: klassen, dataset: {} })
Object.assign(Object.getPrototypeOf(dom.wurzel), { classList: klassen, dataset: {}, querySelector: () => null, querySelectorAll: () => [], closest: () => null, getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }), scrollIntoView() {}, scrollTo() {} })

const { holeTitelStart, meldeVoll, neuerRiegel, titelLage, titelNachladen, titelStartMoeglich, TITEL_START_FRIST_MS } = await import('../web/src/lib/titel-start.ts')
const { ergaenzeTitel, ladeTitelStart, liesTitelStart, titelDataset } = await import('../web/src/lib/titel-start-laden.ts')
const { kalenderVorab } = await import('../web/src/components/kalender/KalenderBereichLazy.tsx')
const { baueDataset, ladeTitelBestand, loadAllTitles, loadCartoons, loadOhneSynchro } = await import('../web/src/lib/data.ts')
const { kopfBildFertig } = await import('../web/src/lib/kopf-bild-signal.ts')
type Datensatz = ReturnType<typeof baueDataset>
const kurz = () => new Promise<void>((f) => setTimeout(f, 10))
const route = (view: string, title?: number, date = HEUTE) => ({ view, title, date }) as never

console.log('\nWeiche und Datensatz des Panels')
{
  pruefe('möglich nur für genau den Titel der Seite über Woche oder Datenbank', titelStartMoeglich(route('woche', 900003)) && !titelStartMoeglich(route('woche', 900001)) && !titelStartMoeglich(route('woche')) && titelStartMoeglich(route('datenbank', 900003)) && !titelStartMoeglich(route('monat', 900003)))
  Object.assign(window, { __akTitelStart: undefined })
  pruefe('ohne Marke nie, auch nicht ohne Titel in der Adresse', !titelStartMoeglich(route('woche', 900003)) && !titelStartMoeglich(route('woche')))
  Object.assign(window, { __akTitelStart: 900003 })
  const wirft = (f: () => unknown): boolean => { try { f(); return false } catch { return true } }
  const mit = (textContent: string | null) => ({ getElementById: () => (textContent === null ? null : { textContent }) }) as never
  pruefe('fehlendes, leeres, unlesbares oder fremdes Element wirft (dann laden die vollen Dateien)', wirft(() => liesTitelStart(mit(null), 900003)) && wirft(() => liesTitelStart(mit(''), 900003)) && wirft(() => liesTitelStart(mit('{'), 900003)) && wirft(() => liesTitelStart(mit(JSON.stringify(eins)), 900003)) && liesTitelStart(mit(JSON.stringify(eins)), 900001).id === 900001)
  pruefe('die Cover der Reihe bekommen ihren Adressvorsatz zurück, vollständige Adressen bleiben', liesTitelStart(mit(JSON.stringify(drei)), 900003).reihe.map((m) => m.cover).join() === 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/eins.jpg,https://example.invalid/drei.jpg,https://s4.anilist.co/file/anilistcdn/media/anime/cover/vier.jpg,https://s4.anilist.co/file/anilistcdn/media/anime/cover/fuenf.jpg')

  let daVoll = (_: Datensatz): void => {}
  const d = titelDataset(drei, META as never, new Promise((f) => (daVoll = f)))
  pruefe('in den Listen stehen nur die Teile im Kern, nachschlagbar sind alle vier', ids(d.titles) === '900001,900002' && ids([...d.titleById.values()]) === '900001,900002,900003,900004', [ids(d.titles), ids([...d.titleById.values()])])
  pruefe('Releases je Titel, das nur mit Untertiteln getrennt', d.releasesByTitle.get(900001)!.length === 1 && d.nurUntertitelByTitle.get(900001)!.length === 1 && d.releasesByTitle.get(900002)!.length === 1)
  const voll = baueDataset(structuredClone(KERN), RELEASES, EVENTS, META as never)
  gefragt = []
  let fertig = 0
  const zehn = ladeTitelBestand(d, 900010).then(() => void fertig++)
  await kurz()
  pruefe('ein anderer Titel wartet auf den vollen Datensatz und fragt nichts ab', fertig === 0 && gefragt.length === 0, gefragt)
  daVoll(voll)
  await zehn
  pruefe('kennt ihn der Kern, kommt er samt Releases ohne weiteren Abruf', d.titleById.get(900010) === voll.titleById.get(900010) && d.releasesByTitle.get(900010)!.length === 1 && gefragt.length === 0, gefragt)
  await ladeTitelBestand(d, 900011)
  pruefe('kennt ihn der Kern nicht, holt der volle Datensatz die Titelliste (dünn, mit Kern, einmal)', d.titleById.get(900011)?.titleDe === 'Titel 900011' && gefragt.join() === 'titles-rest.json,titles-core.json' && d.releasesByTitle.get(900011)!.length === 0, gefragt)

  const neu = baueDataset(structuredClone(KERN), RELEASES, EVENTS, META as never)
  const vorher = neu.titleById.get(900001)
  ergaenzeTitel(neu, drei)
  pruefe('der volle Datensatz bekommt nur die Teile, die ihm fehlen', ids([...neu.titleById.values()]) === '900001,900002,900003,900004,900010' && neu.titleById.get(900001) === vorher && neu.titles.length === 3)
  pruefe('und die Reihe der Seite unter ihrer Wurzel', neu.reihen?.[900001] === drei.reihe && Object.keys(neu.reihen!).length === 1)

  const teil = { id: 900003, view: 'woche' as const, data: d, hintergrund: voll }
  const lage = (view: string, t?: number) => { const l = titelLage(teil, route(view, t)); return `${l.hintergrund === voll}/${l.gueltig}` }
  pruefe('Lage: Hintergrund, solange die Woche offen ist; gültig nur für den eigenen Titel', lage('woche', 900003) === 'true/true' && lage('woche', 900001) === 'true/false' && lage('woche') === 'true/false' && lage('datenbank', 900003) === 'false/false', [lage('woche', 900003), lage('woche')])
  pruefe('Lage ohne Start aus der Seite: nichts', !titelLage(undefined, route('woche', 900003)).gueltig && titelLage(undefined, route('woche')).hintergrund === undefined)
}

console.log('\nWeiche: Frist und Fehler')
{
  let voll = 0
  const ziel = { setTitel() {}, setWoche() {}, starteVoll: () => void voll++, riegel: { current: undefined as { frei?: Promise<void>; auf: () => void } | undefined }, beiBedienung() {} }
  pruefe('die Frist ist 8 s', TITEL_START_FRIST_MS === 8000)
  const offenVorher = uhr.offen()
  holeTitelStart(route('woche', 900003), HEUTE, ziel, () => new Promise(() => {}))
  await uhr.schiebe(7999, async (f) => f())
  pruefe('hängt das Paket, geschieht bis zur Frist nichts', voll === 0)
  await uhr.schiebe(1, async (f) => f())
  pruefe('dann läuft der volle Weg an', voll === 1)
  holeTitelStart(route('woche', 900003), HEUTE, ziel, () => Promise.reject(new Error('Paket fehlt')))
  await kurz()
  pruefe('fehlt das Paket, läuft der volle Weg sofort an, keine Frist bleibt', voll === 2 && uhr.offen() === offenVorher, [voll, uhr.offen()])
  breite = 24
  let auf = false
  ziel.riegel.current = undefined
  holeTitelStart(route('woche', 900003), HEUTE, { ...ziel, starteVoll() {} }, () => new Promise(() => {}))
  const gesetzt = () => ziel.riegel.current as { frei?: Promise<void> } | undefined
  void gesetzt()?.frei?.then(() => (auf = true))
  await kurz()
  const zuVorher = !auf
  await uhr.schiebe(8000, async (f) => f())
  await kurz()
  pruefe('am Handy öffnen Frist und Fehler auch den Riegel, sonst bliebe die Seite leer', gesetzt()?.frei !== undefined && zuVorher && auf, [zuVorher, auf])
  const alter = ziel.riegel.current
  holeTitelStart(route('woche', 900003), HEUTE, ziel, () => new Promise(() => {}))()
  pruefe('ein zweiter Start (Tageswechsel) behält den offenen Riegel', ziel.riegel.current === alter)
  ziel.riegel.current = undefined
  breite = 80
  holeTitelStart(route('woche', 900003), HEUTE, ziel, async () => async () => {})
  await kurz()
  pruefe('gelingt der Start, lädt er nichts Volles und die Frist ist weg', voll === 2 && uhr.offen() === offenVorher, [voll, uhr.offen()])
  const panelDa = () => module.some((u) => u.includes('/components/DetailPanel.tsx'))
  const vorher = panelDa()
  holeTitelStart(route('woche', 900003), HEUTE, ziel)()
  for (let i = 0; i < 400 && !panelDa(); i++) await kurz()
  pruefe('der Start holt das Paket des Panels selbst, nicht erst das Zeichnen', !vorher && panelDa(), [vorher, panelDa()])
  holeTitelStart(route('woche', 900003), HEUTE, ziel, () => new Promise(() => {}))()
  pruefe('Aufräumen nimmt die Frist weg', uhr.offen() === offenVorher)
}

console.log('\nLaden: erst das Panel, dann die Woche')
{
  const lauf = async (r: never, frei?: Promise<void>): Promise<string> => {
    const folge: string[] = []
    void ladeTitelStart(r, HEUTE, { setTitel: (t) => void folge.push(`titel ${t.id} ${t.hintergrund.titles.length} ${t.data.titleById.size}`), setWoche: (w) => void folge.push(`woche ${w.von}`), starteVoll: () => void folge.push('voll'), riegel: { current: { frei, auf() {} } }, beiBedienung() {} })
    await kurz()
    await kurz()
    return folge.join('; ')
  }
  const TITEL_ZUERST = 'titel 900003 0 4'
  for (let i = 0; i < 400 && !module.some((u) => u.includes('/kalender/KalenderBereich.tsx')); i++) await kurz()
  pruefe('das Paket des Kalenders lädt mit dem Panel, nicht erst beim Schließen', module.some((u) => u.includes('/kalender/KalenderBereich.tsx')))
  await kalenderVorab()
  pruefe('Datum in der Woche der Datei: Panel, dann Woche', (await lauf(route('woche', 900003))) === `${TITEL_ZUERST}; woche 2026-12-21`)
  pruefe('Datum außerhalb: nur das Panel', (await lauf(route('woche', 900003, '2027-02-05'))) === TITEL_ZUERST)
  pruefe('solange der Riegel zu ist, wartet die Woche', (await lauf(route('woche', 900003), new Promise<void>(() => {}))) === TITEL_ZUERST && (await lauf(route('woche', 900003), Promise.resolve())) === `${TITEL_ZUERST}; woche 2026-12-21`)
  schritte = []
  const ohneBild = structuredClone(drei)
  delete ohneBild.titles.find((t) => t.id === 900003)!.coverImage
  const start = async () => ladeTitelStart(route('woche', 900003), HEUTE, { setTitel: () => void schritte.push('panel'), setWoche() {}, starteVoll() {}, riegel: { current: undefined }, beiBedienung() {} })
  await start()
  pruefe('das Plakat des eigenen Titels wird angefordert, bevor das Panel zeichnet', schritte.join() === `bild ${PLAKAT},panel`, schritte)
  const mitBild = element
  element = JSON.stringify(ohneBild)
  schritte = []
  await start()
  element = mitBild
  pruefe('ohne Plakat nichts', schritte.join() === 'panel', schritte)
  breite = 32
  let bediene = (): void => {}
  let offen = false
  const zu = neuerRiegel((f) => (bediene = f))
  void zu.frei?.then(() => (offen = true))
  await kurz()
  const vorher = offen
  bediene()
  await kurz()
  pruefe('deckt das Panel die ganze Breite ab (bis 32 rem), öffnet erst die Bedienung den Riegel', zu.frei !== undefined && !vorher && offen, [vorher, offen])
  const vonHand = neuerRiegel(() => {})
  offen = false
  void vonHand.frei?.then(() => (offen = true))
  vonHand.auf()
  await kurz()
  pruefe('oder `auf`', offen)
  const vorgelesen = neuerRiegel(() => {})
  offen = false
  void vorgelesen.frei?.then(() => (offen = true))
  hoerer.get('focusin')?.forEach((f) => f())
  await kurz()
  pruefe('oder der wandernde Fokus einer Vorlesehilfe', offen)
  pruefe('dort wartet das Nachladen auf die Bedienung, wenn die Woche reicht', titelNachladen() === null)
  Object.assign(window, { __akWoche: false })
  pruefe('reicht sie nicht, laden die vollen Dateien nach den Bildern des Panels vor', titelNachladen() === '[data-panel] img')
  Object.assign(window, { __akWoche: true })
  breite = 33
  pruefe('ab 33 rem kein Riegel, Nachladen nach den Bildern', neuerRiegel(() => {}).frei === undefined && titelNachladen() === '[data-panel] img')
  breite = 80
  Object.assign(window, { __akWoche: false })
  pruefe('das Skript im Kopf hat die Woche nicht vorgeladen: nur das Panel', (await lauf(route('woche', 900003))) === TITEL_ZUERST)
  Object.assign(window, { __akWoche: true })
  const voll = baueDataset(structuredClone(KERN), RELEASES, EVENTS, META as never)
  meldeVoll(voll)
  pruefe('kommt der volle Datensatz, kennt er danach auch die Teile der Seite', voll.titleById.has(900003) && voll.titleById.has(900004))
}

console.log('\nStartdaten: wann die vollen Dateien folgen')
{
  const { useStartdaten } = await import('../web/src/lib/start-daten.ts')
  const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
  const ort2 = (view: string, title?: number, date = HEUTE) => ({ view, title, date, filters: { ...EMPTY_FILTERS } }) as never
  const lauf = async (erst: never, dann: never) => {
    gefragt = []
    takte.length = 0
    let stand: ReturnType<typeof useStartdaten> | undefined
    let aktuell = erst
    const Probe = () => { stand = useStartdaten(aktuell, HEUTE); return null }
    const w = createRoot(dom.wurzel as unknown as Element)
    const zeige = () => act(async () => { w.render(h(Probe)); await kurz(); await kurz() })
    await zeige()
    const start = stand!
    const vorher = VOLLE.some((d) => gefragt.includes(d))
    const gesucht: string[] = []
    Object.assign(document, { querySelectorAll: (s: string) => { gesucht.push(s); return [] } })
    takte.forEach((f) => f())
    Object.assign(document, { querySelectorAll: () => [] })
    aktuell = dann
    await zeige()
    /* Der Kern kann schon aus einem früheren Fall dieser Datei stammen: Die Seite holt ihn nur einmal. */
    const nachher = VOLLE.filter((d) => d !== 'titles-core.json').every((d) => gefragt.includes(d))
    const ende = stand!
    await act(async () => w.unmount())
    return { start, ende, gesucht: gesucht.join(), voll: `${vorher}/${nachher}` }
  }
  const eigen = ort2('woche', 900003)
  const zu = await lauf(eigen, ort2('woche'))
  pruefe('Titel über der Woche: dahinter die Wochen-Datei, im Panel die Reihe der Seite', zu.start.data?.titles.length === 1 && !zu.start.ohneTermine && zu.start.voll === undefined && zu.start.panel?.titleById.has(900003) === true, zu.start.data?.titles.length)
  pruefe('das Nachladen wartet auf die Bilder des Panels, nicht auf die der Woche dahinter', zu.gesucht === '[data-panel] img', zu.gesucht)
  pruefe('Panel zu: die Woche reicht, nichts lädt deswegen', zu.voll === 'false/false', zu.voll)
  const anderer = await lauf(eigen, ort2('woche', 900010))
  pruefe('ein anderer Titel verlangt die vollen Dateien, das Panel nimmt sie', anderer.voll === 'false/true' && anderer.ende.voll !== undefined && anderer.ende.panel === anderer.ende.voll)
  pruefe('eine andere Ansicht auch', (await lauf(eigen, ort2('monat', 900003))).voll === 'false/true')
  pruefe('eine andere Woche auch', (await lauf(eigen, ort2('woche', undefined, '2027-01-08'))).voll === 'false/true')
  {
    let stand: ReturnType<typeof useStartdaten> | undefined
    const Probe = () => { stand = useStartdaten(eigen, HEUTE); return null }
    const w = createRoot(dom.wurzel as unknown as Element)
    const ruhe = () => act(async () => void (await kurz()))
    await act(async () => w.render(h(Probe)))
    await ruhe()
    await ruhe()
    const vor = stand!.panel
    await act(async () => hoerer.get('pointerdown')?.forEach((f) => f()))
    await ruhe()
    await ruhe()
    pruefe('der eigene Titel behält seinen Datensatz, wenn der volle kommt (kein zweites Rechnen)', stand!.voll !== undefined && vor !== undefined && stand!.panel === vor)
    await act(async () => w.unmount())
  }
  {
    breite = 24
    gefragt = []
    takte.length = 0
    let stand: ReturnType<typeof useStartdaten> | undefined
    const Probe = () => { stand = useStartdaten(eigen, HEUTE); return null }
    const w = createRoot(dom.wurzel as unknown as Element)
    const ruhe = () => act(async () => void (await kurz()))
    await act(async () => w.render(h(Probe)))
    await ruhe()
    await ruhe()
    await act(async () => void (await uhr.schiebe(TITEL_START_FRIST_MS + 1, async (f) => f())))
    await ruhe()
    pruefe('Handy: hinter dem Panel nur `meta`, kein Takt, keine vollen Dateien', stand!.panel?.titleById.has(900003) === true && stand!.ohneTermine && takte.length === 0 && VOLLE.every((d) => !gefragt.includes(d)), [stand!.ohneTermine, takte.length, gefragt])
    gesperrt = [...VOLLE]
    await act(async () => hoerer.get('touchstart')?.forEach((f) => f()))
    await ruhe()
    pruefe('Handy: die erste Bedienung bringt die Woche und holt die vollen Dateien', stand!.data?.titles.length === 1 && !stand!.ohneTermine && VOLLE.every((d) => gefragt.includes(d)), [stand!.data?.titles.length, gefragt])
    gesperrt = []
    await act(async () => freigeben.forEach((f) => f()))
    freigeben = []
    await ruhe()
    pruefe('Handy: der volle Datensatz steht nach der Bedienung', stand!.voll !== undefined)
    await act(async () => w.unmount())

    /* Termin in einer anderen Woche: Die vollen Dateien liegen bereit, gezeichnet wird erst nach der Bedienung bzw. mit dem Schließen (auch ohne Zeigerereignis). */
    Object.assign(window, { __akWoche: false })
    const fern = ort2('woche', 900003, '2027-02-05')
    let aktuell = fern
    const Fern = () => { stand = useStartdaten(aktuell, HEUTE); return null }
    let zweite: ReturnType<typeof createRoot>
    for (const [name, oeffne] of [
      ['mit der ersten Bedienung', async () => { await act(async () => hoerer.get('keydown')?.forEach((f) => f())) }],
      ['mit dem Schließen ohne Zeigerereignis (Vorleser)', async () => { aktuell = ort2('woche', undefined, '2027-02-05'); await act(async () => zweite.render(h(Fern))) }],
    ] as [string, () => Promise<void>][]) {
      aktuell = fern
      zweite = createRoot(dom.wurzel as unknown as Element)
      gefragt = []
      takte.length = 0
      await act(async () => zweite.render(h(Fern)))
      await ruhe()
      const lade = window.requestIdleCallback
      Object.assign(window, { requestIdleCallback: (f: () => void) => { f(); return 0 }, cancelIdleCallback() {} })
      Object.assign(document, { querySelectorAll: () => [{ complete: true, getBoundingClientRect: () => ({ top: 0, bottom: 10 }) }] })
      await act(async () => takte.forEach((f) => f()))
      Object.assign(document, { querySelectorAll: () => [] })
      Object.assign(window, { requestIdleCallback: lade })
      await ruhe()
      await ruhe()
      pruefe(`Handy, andere Woche: die vollen Dateien sind da, gezeichnet ist noch nichts (${name})`, VOLLE.every((d) => gefragt.includes(d)) && stand!.voll === undefined && stand!.ohneTermine, [gefragt, stand!.voll === undefined])
      await oeffne()
      await ruhe()
      await ruhe()
      pruefe(`Handy, andere Woche: ${name} steht der volle Datensatz`, stand!.voll !== undefined && !stand!.ohneTermine)
      await act(async () => zweite.unmount())
    }
    /* Netz weg: Die vollen Dateien scheitern (404 statt Neuversuchen). Das Panel bleibt, danach steht die Fehleranzeige statt eines ewigen Skeletts. */
    breite = 80
    aktuell = fern
    const kern = INHALT['titles-core.json']
    delete INHALT['titles-core.json']
    zweite = createRoot(dom.wurzel as unknown as Element)
    await act(async () => zweite.render(h(Fern)))
    await ruhe()
    await act(async () => hoerer.get('pointerdown')?.forEach((f) => f()))
    await ruhe()
    await ruhe()
    pruefe('Fehler der vollen Dateien: das offene Panel und sein Hintergrund bleiben', stand!.error !== undefined && stand!.data !== undefined && stand!.ohneTermine && stand!.panel !== undefined, stand!.error)
    aktuell = ort2('woche', undefined, '2027-02-05')
    await act(async () => zweite.render(h(Fern)))
    await ruhe()
    pruefe('Panel zu: kein Datensatz mehr, die App zeigt „Erneut versuchen“', stand!.error !== undefined && stand!.data === undefined && !stand!.ohneTermine && stand!.panel === undefined)
    INHALT['titles-core.json'] = kern
    await act(async () => stand!.neuLaden())
    await ruhe()
    await ruhe()
    pruefe('„Erneut versuchen“ bringt die Daten', stand!.voll !== undefined && stand!.error === undefined)
    await act(async () => zweite.unmount())
    Object.assign(window, { __akWoche: true })
  }
  const spaet = await lauf(ort2('woche', 900003, '2027-02-05'), ort2('woche', undefined, '2027-02-05'))
  pruefe('Termin in einer anderen Woche: dahinter nur `meta`, gemeldet als ohne Termine', spaet.start.data?.titles.length === 0 && spaet.start.data.meta.titleCount === 1 && spaet.start.ohneTermine, spaet.start.ohneTermine)
  pruefe('dort verlangt schon das Schließen des Panels die vollen Dateien', spaet.voll === 'false/true', spaet.voll)
}

console.log('\nEchte App: Panel aus der Seite, volle Dateien danach')
{
  const { default: App } = await import('../web/src/App.tsx')
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const ruhig = async () => { for (let i = 0; i < 6; i++) await act(async () => void (await kurz())) }
  const panel = (): MiniKnoten | undefined => dom.wurzel.finde((k) => k.getAttribute('data-panel') !== null)[0]
  const karten = (): boolean => dom.wurzel.finde((k) => k.tagName === 'ARTICLE').length > 0
  const skelett = (): boolean => dom.wurzel.finde((k) => k.getAttribute('role') === 'status' && (k.getAttribute('class') ?? '').includes('animate-pulse')).length > 0
  /* Bedienung des Kalenders (Woche oder Monat); sie steht auch ohne einen einzigen Termin. */
  const kalender = (): boolean => dom.wurzel.finde((k) => k.getAttribute('role') === 'group' && k.getAttribute('aria-label') === 'Zeitraum').length > 0
  /* Die Reihendatei wartet sonst auf das Kopfbild, das es hier nicht gibt: Ein überflüssiger Abruf fiele nicht auf. */
  kopfBildFertig()
  /* Die Karte des zweiten Titels steht in der Woche vom 21.12.; die Adresse nennt den 05.02.: dahinter steht das Skelett. */
  Object.assign(ort, { hash: '#/woche?d=2027-02-05' })
  gefragt = []
  gesperrt = [...VOLLE]
  await act(async () => wurzel.render(h(App)))
  await ruhig()
  const erstes = panel()
  pruefe('die Reiter der Reihe stehen von Anfang an (fünf Staffeln: eine nur aus der Reihendatei, eine nur aus den Titeln)', dom.wurzel.finde((k) => k.getAttribute('role') === 'tab').map((k) => k.textContent).join() === '1,2,3,4,5', dom.wurzel.finde((k) => k.getAttribute('role') === 'tab').map((k) => k.textContent))
  pruefe('das Panel steht mit dem Titel der Seite', erstes !== undefined && erstes.textContent.includes('Titel 900003'), erstes?.textContent.slice(0, 120))
  const plakat = erstes?.finde((k) => k.getAttribute('data-poster') !== null)[0]?.getAttribute('src')
  pruefe('das Plakat im Panel hat die Adresse, die der Start angefordert hat (kein zweiter Abruf)', plakat === PLAKAT, plakat)
  pruefe('ohne eine der vollen Dateien, ohne `titles.json` und ohne die Reihendatei', [...VOLLE, 'titles.json', 'titles-rest.json', 'franchises.json'].every((d) => !gefragt.includes(d)), gefragt)
  pruefe('dahinter steht das Wochen-Skelett, keine leere Woche', skelett() && !karten())
  pruefe('neben dem Skelett steht kein Kalender ohne Termine', !kalender())
  await act(async () => hoerer.get('pointerdown')?.forEach((f) => f()))
  await ruhig()
  pruefe('eine Bedienung holt die vollen Dateien', VOLLE.every((d) => gefragt.includes(d)), gefragt)
  gesperrt = []
  await act(async () => freigeben.forEach((f) => f()))
  await ruhig()
  pruefe('sind sie da, weicht das Skelett dem Kalender', !skelett() && kalender())
  pruefe('das Panel bleibt derselbe Knoten (kein zweites Öffnen) und zeigt weiter den Titel', erstes !== undefined && panel() === erstes && erstes.textContent.includes('Titel 900003'))
  pruefe('`titles.json` und die Reihendatei werden auch danach nie geholt', !gefragt.includes('titles.json') && !gefragt.includes('titles-rest.json') && !gefragt.includes('franchises.json'), gefragt)
  await act(async () => wurzel.unmount())

  /* „Ähnliche Titel“ lädt seine Liste mit dem Ausschnitt; der angetippte Titel steht nicht im Kern und hat seine Veröffentlichungen nur im vollen Datensatz. */
  for (const [name, id] of [['außerhalb des Kerns', 900012], ['im Kern', 900010]] as [string, number][]) {
    imBild = true
    freigeben = []
    gefragt = []
    gesperrt = [...VOLLE]
    Object.assign(ort, { hash: '#/woche' })
    const klick = createRoot(dom.wurzel as unknown as Element)
    await act(async () => klick.render(h(App)))
    await ruhig()
    const kachel = panel()?.finde((k) => k.tagName === 'BUTTON' && (k.getAttribute('class') ?? '').includes('min-h-36') && k.textContent.includes(`Titel ${id}`))[0]
    const props = kachel && Object.entries(kachel).find(([s]) => s.startsWith('__reactProps'))?.[1] as { onClick: () => void } | undefined
    pruefe(`ähnlicher Titel ${name}: Kachel im Panel, bevor die vollen Dateien da sind`, props !== undefined && VOLLE.every((d) => !gefragt.includes(d)), [kachel?.textContent, gefragt])
    await act(async () => props?.onClick())
    await act(async () => hoerer.get('hashchange')?.forEach((f) => f()))
    await ruhig()
    pruefe(`${name}: angetippt holt er die vollen Dateien; bis dahin steht der Platzhalter, kein Panel ohne seine Wege`, VOLLE.every((d) => gefragt.includes(d)) && panel() === undefined && dom.wurzel.finde((k) => k.getAttribute('data-panel-platzhalter') !== null).length === 1, [gefragt, panel()?.textContent.slice(0, 120)])
    gesperrt = []
    await act(async () => freigeben.forEach((f) => f()))
    await ruhig()
    pruefe(`${name}: danach steht sein Panel, ohne \`ohne-synchro.json\``, panel()?.getAttribute('aria-label') === `Titel ${id}` && !gefragt.includes('ohne-synchro.json'), [panel()?.getAttribute('aria-label'), gefragt])
    await act(async () => klick.unmount())
    imBild = false
    Object.assign(ort, { hash: '#/woche', pathname: '/t/900003/' })
  }

  /* Ohne lesbare Daten in der Seite: der bisherige Weg. */
  element = null
  freigeben = []
  gefragt = []
  const zweite = createRoot(dom.wurzel as unknown as Element)
  await act(async () => zweite.render(h(App)))
  await ruhig()
  pruefe('fehlen die Daten in der Seite, laden die vollen Dateien und das Panel öffnet trotzdem', VOLLE.every((d) => gefragt.includes(d)) && panel()?.textContent.includes('Titel 900003') === true, gefragt)
  await act(async () => zweite.unmount())
}

console.log('\nZwei Datensätze: Der Ausschnitt lädt eine große Titeldatei zuerst')
{
  const vollerDatensatz = (): Datensatz => baueDataset(structuredClone(KERN), RELEASES, EVENTS, META as never)
  /* Der Kern-Titel der Seite ist älter als der volle Datensatz und trägt ein Feld, das es dort nicht mehr gibt. */
  const alteSeite = structuredClone(drei)
  Object.assign(alteSeite.titles.find((t) => t.id === 900001)!, { titleDe: 'Alter Stand', nurSeite: 1 })
  let daVoll = (_: Datensatz): void => {}
  const d = titelDataset(alteSeite, META as never, new Promise((f) => (daVoll = f)))
  const vorher = ids([...d.titleById.values()])

  delete INHALT['cartoons.json']
  pruefe('fehlt `cartoons.json`, ist die Liste leer', (await loadCartoons(d)).length === 0)
  INHALT['cartoons.json'] = CARTOONS
  INHALT['animationsfilme.json'] = [{ ...CARTOONS[0], id: -100900001 }]
  gefragt = []
  const einzeln = vollerDatensatz()
  await ladeTitelBestand(einzeln, -900021)
  pruefe('ein Cartoon holt nur `cartoons.json`; ein Fehlschlag davor wird nicht gemerkt', einzeln.titleById.has(-900021) && gefragt.join() === 'cartoons.json', gefragt)
  gefragt = []
  await ladeTitelBestand(einzeln, -100900001)
  pruefe('ein westlicher Film holt nur `animationsfilme.json`', einzeln.titleById.has(-100900001) && gefragt.join() === 'animationsfilme.json', gefragt)

  const laden = { 'titles.json': loadAllTitles, 'cartoons.json': loadCartoons, 'ohne-synchro.json': loadOhneSynchro }
  const FREMD = { 'titles.json': 900011, 'cartoons.json': -900020, 'ohne-synchro.json': 900030 }
  const spaeter = vollerDatensatz()
  const voll = vollerDatensatz()
  for (const [datei, lade] of Object.entries(laden) as [keyof typeof laden, typeof loadAllTitles][]) {
    const liste = await lade(d)
    const id = FREMD[datei]
    pruefe(`${datei}: Der Ausschnitt bekommt die Liste, sein Index bleibt (keine Titel ohne ihre Wege)`, liste.some((t) => t.id === id) && ids([...d.titleById.values()]) === vorher, ids([...d.titleById.values()]))
    pruefe(`${datei}: ein zweiter Aufruf gibt dieselbe Liste`, (await lade(d)) === liste)
    pruefe(`${datei}: ohne den vollen Datensatz kennt ihn noch niemand`, !voll.titleById.has(id))
  }
  pruefe('in der Liste des Ausschnitts gehen seine Kern-Titel vor', (await loadAllTitles(d)).find((t) => t.id === 900001)?.titleDe === 'Alter Stand')
  daVoll(voll)
  await kurz()
  for (const [datei, id] of Object.entries(FREMD)) pruefe(`${datei}: danach kennt der volle Datensatz den Titel`, voll.titleById.has(id))
  gefragt = []
  await loadCartoons(spaeter)
  await loadOhneSynchro(spaeter)
  const liste = await loadAllTitles(spaeter)
  pruefe('auch jeder weitere Datensatz bekommt sie, ohne neuen Abruf', Object.values(FREMD).every((id) => spaeter.titleById.has(id)) && gefragt.length === 0, gefragt)
  const eigener = liste.find((t) => t.id === 900001) as unknown as Record<string, unknown>
  pruefe('der Stand der Seite bleibt in ihrem Ausschnitt: Liste und Index des vollen tragen den Kern, ergänzt um `titles.json`', eigener.titleDe === 'Titel 900001' && !('nurSeite' in eigener) && eigener.nurVoll === 1 && spaeter.titleById.get(900001) === (eigener as unknown), eigener)
  const cartoon = spaeter.titleById.get(-900020)
  const ohne = spaeter.titleById.get(900030)
  pruefe('Titel ohne Synchro kommen mit vollständiger Cover-Adresse, Kennung als Adresse und leeren Listen', ohne?.coverImage === 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/dreissig.jpg' && ohne.slug === '900030' && ohne.keywords.length === 0 && ohne.streams.length === 0, ohne)
  const kennt = vollerDatensatz()
  const eigenerCartoon = { ...cartoon!, titleDe: 'Aus dem Kern' }
  kennt.titleById.set(-900020, eigenerCartoon)
  await loadCartoons(kennt)
  pruefe('was der Index schon kennt, bleibt', kennt.titleById.get(-900020) === eigenerCartoon && kennt.titleById.has(-900021))
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nTitelstart: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
