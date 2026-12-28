/**
 * Kauf, Leihe und kleine Abos der westlichen Filme (28.12.2026), von der JustWatch-Antwort bis zum Link im echten Detail-Panel:
 * 1. Sammler: Die Adresse wird gespeichert, ohne Kampagnenkennung; keine Disc-Händler, Kinos, Live-Kanäle, Suchen, Fassungen ohne Deutsch.
 * 2. Bau: Die Wege stehen in der Synopsen-Gruppe, die Filmliste wächst nicht; ein Kanal heißt nach dem, den er öffnet.
 * 3. Panel: Der Link kommt mit der Gruppe, trägt kein Deutsch-Zeichen, geht beim Titelwechsel nicht mit; was darunter steht, wartet auf ihn.
 * Läuft in einer Wegwerf-Wurzel (`AK_ROOT`); Titel sind erfunden, die Form der Adressen ist aus einer echten Antwort (28.12.2026).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { FilmRoh } from './lib/animationsfilm-roh.ts'
import type { SynopsisEintrag } from './bau/13-1-anreichern.ts'
import type { Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'film-wege-'))
process.env.AK_ROOT = wurzel
const schreibe = (name: string, inhalt: unknown): void => writeFileSync(join(wurzel, name), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
const lies = <T>(name: string): T => JSON.parse(readFileSync(join(wurzel, name), 'utf8')) as T
for (const ordner of ['data/curated', 'public/data']) mkdirSync(join(wurzel, ordner), { recursive: true })
// grundlagen.ts liest diese zwei Handdateien schon beim Import.
for (const name of ['data/kino-ankuendigungen.yaml', 'data/anisearch-ids-hand.yaml']) schreibe(name, '[]')

const { angeboteVon } = await import('./lib/jw-filmkatalog.ts')
const { schreibeAnimationsfilme } = await import('./bau/animationsfilme.ts')
const { lagereCartoonHandlungenAus } = await import('./bau/cartoon-handlungen.ts')
const { ergaenzeFilmWege, filmWege, wegName } = await import('./bau/film-wege.ts')
const { synopsenDatei } = await import('../shared/synopsis-gruppe.ts')
const { baueIstTot } = await import('./lib/adresse-tot.ts')
const { stripAffiliate } = await import('../shared/mappings-anbieter.ts')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const AMAZON = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.5e42bcf1'
const APPLE = 'https://tv.apple.com/de/movie/avatar/umc.cmc.6lc41?playableId=tvs.sbd.9001%3A678'
const MAXDOME = 'https://store.maxdome.de/mo45993716'

type Offers = NonNullable<Parameters<typeof angeboteVon>[0]>
const angebot = (clearName: string, monetizationType: string, standardWebURL: string | null, audioLanguages: string[] | null = ['de', 'en']): Offers[number] => ({ monetizationType, audioLanguages, standardWebURL, package: { clearName } })
const adressen = (...offers: Offers): Record<string, string | null> => Object.fromEntries(angeboteVon(offers).map((a) => [`${a.anbieter} ${a.art}`, a.url ?? null]))

console.log('Sammler:')
pruefe('Kauf und Leihe mit Adresse, ohne Kampagnen- und Partnerkennung', adressen(
  angebot('Apple TV Store', 'BUY', `${APPLE.replace('?', '?at=1000l3V2&ct=app_tv&itscg=30200&itsct=justwatch_tv&')}`),
  angebot('Amazon Video', 'RENT', `${AMAZON}&tag=movie0c6-21`),
  angebot('ZDF', 'FREE', 'https://www.zdf.de/animation/tafiti-movie-100?at_medium=StreamingGuide&at_campaign=justwatch'),
  angebot('Paramount Plus', 'FLATRATE', 'https://www.paramountplus.com/movies/avatar/ALVE01?searchReferral='),
), { 'Amazon Video RENT': AMAZON, 'Apple TV Store BUY': APPLE, 'Paramount Plus FLATRATE': 'https://www.paramountplus.com/movies/avatar/ALVE01', 'ZDF FREE': 'https://www.zdf.de/animation/tafiti-movie-100' })
pruefe('Disc-Händler, Kino, Live-Kanal, Werbetarif von Prime: Anbieter ja, Adresse nein', adressen(
  angebot('Thalia', 'BUY', 'https://www.thalia.de/x', null),
  angebot('Cinestar', 'CINEMA', 'https://www.cinestar.de/kino-augsburg/film/x', null),
  angebot('RTL Plus Live', 'FAST', 'https://plus.rtl.de/tv-programm', null),
  angebot('Amazon MX Player', 'ADS', AMAZON),
), { 'Amazon MX Player ADS': null, 'Cinestar CINEMA': null, 'RTL Plus Live FAST': null, 'Thalia BUY': null })
pruefe('eine Suche oder etwas, das keine Adresse ist, wird keine', adressen(
  angebot('maxdome Store', 'BUY', 'https://store.maxdome.de/suche?q=x'),
  angebot('Rakuten TV', 'BUY', 'rakuten'),
  angebot('Sky Store', 'BUY', null),
), { 'maxdome Store BUY': null, 'Rakuten TV BUY': null, 'Sky Store BUY': null })
pruefe('Tonspuren ohne Deutsch: kein Weg; ohne Angabe bleibt er', adressen(
  angebot('maxdome Store', 'BUY', MAXDOME, ['en', 'fr']),
  angebot('Sky Store', 'BUY', 'https://store.sky.de/product/x/1', null),
  angebot('Rakuten TV', 'BUY', 'https://www.rakuten.tv/de/movies/x', []),
), { 'maxdome Store BUY': null, 'Rakuten TV BUY': 'https://www.rakuten.tv/de/movies/x', 'Sky Store BUY': 'https://store.sky.de/product/x/1' })
pruefe('je Anbieter zählt die erste brauchbare Auflösung, auch nach einer ohne Deutsch', adressen(
  angebot('maxdome Store', 'BUY', 'https://store.maxdome.de/mo1', ['en']),
  angebot('maxdome Store', 'BUY', 'https://store.maxdome.de/mo2'),
  angebot('maxdome Store', 'BUY', 'https://store.maxdome.de/mo3'),
), { 'maxdome Store BUY': 'https://store.maxdome.de/mo2' })
pruefe('Dienste mit eigener Plattform behalten ihre Adresse wörtlich, auch ohne deutsche Tonspur', adressen(
  angebot('Netflix', 'FLATRATE', 'https://www.netflix.com/title/1?at=x', ['en']),
  angebot('RTL+ Max Amazon Channel', 'FLATRATE', AMAZON),
), { 'Netflix FLATRATE': 'https://www.netflix.com/title/1?at=x', 'RTL+ Max Amazon Channel FLATRATE': AMAZON })

console.log('Fremde Kennungen:')
const rein = (url: string): string => stripAffiliate(url)
const SERIE = 'https://tv.apple.com/de/season/staffel-1/umc.cmc.65'
pruefe('Apple TV: Partnerkennung weg, Fassung und Serie bleiben', [
  rein(`${SERIE}?at=1000l3V2&ct=app_tvplus&itscg=30200&itsct=justwatch_tv&playableId=tvs.sbd.9001%3A12&showId=umc.cmc.721`), rein(`${SERIE}?ct=app_tv&itsct=justwatch_tv`), rein(SERIE),
], [`${SERIE}?playableId=tvs.sbd.9001%3A12&showId=umc.cmc.721`, SERIE, SERIE])
pruefe('ZDF, ARD, Videobuster, Paramount+, Plex: Seite und Anker bleiben', [
  rein('https://www.zdf.de/animation/x-movie-100?at_medium=StreamingGuide&at_campaign=justwatch'),
  rein('https://www.ardmediathek.de/serie/x/staffel-1/Y3Jp/1?at_medium=justwatch&at_campaign=c0040&at_target=Folge+1'),
  rein('https://www.videobuster.de/dvd-bluray-verleih/75385/x?campaign=vb50feed#rental&rental-dvd'),
  rein('https://www.paramountplus.com/shows/x/?searchReferral='),
  rein('https://watch.plex.tv/movie/x?utm_content=5d77&utm_campaign=a&autoplay=1&catalog=1'),
], ['https://www.zdf.de/animation/x-movie-100', 'https://www.ardmediathek.de/serie/x/staffel-1/Y3Jp/1', 'https://www.videobuster.de/dvd-bluray-verleih/75385/x#rental&rental-dvd', 'https://www.paramountplus.com/shows/x/', 'https://watch.plex.tv/movie/x?autoplay=1&catalog=1'])
pruefe('dieselben Namen bei einem anderen Anbieter bleiben', [
  rein('https://shop.invalid/x?at=2&ct=1&campaign=3&at_medium=4&searchReferral=5'), rein('https://notzdf.de/x?at_medium=4'), rein('https://watch.amazon.de/detail?gti=amzn1.dv.gti.1'),
], ['https://shop.invalid/x?at=2&ct=1&campaign=3&at_medium=4&searchReferral=5', 'https://notzdf.de/x?at_medium=4', 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.1'])
const mitKennung = `${SERIE}?at=1000l3V2&ct=app_tv`
const istTot = baueIstTot(new Set([SERIE]), (url) => url === MAXDOME)
pruefe('eine tote Adresse gilt auch mit Partnerkennung als tot, eine andere nicht', [istTot(mitKennung), istTot(SERIE), istTot(`${MAXDOME}?utm_source=x`), istTot(`${SERIE}1?at=1`), baueIstTot(new Set([mitKennung]), () => false)(mitKennung)], [true, true, true, false, true])

const FILM = -100900001
const ZWEITER = -100900033
const OHNE_TEXT = -100900065
const film = (id: number, o: Partial<FilmRoh> = {}): FilmRoh => ({
  id,
  tmdbId: -id - 100_000_000,
  titleOrig: `Film ${id}`,
  titleDe: `Film ${id}`,
  sprache: 'en',
  jahr: 2026,
  start: '2026-03-01',
  laufzeit: 90,
  genres: ['Animation'],
  anbieterDe: ['Netflix'],
  land: ['US'],
  studios: ['Studio'],
  stimmen: 500,
  geholtAm: '2026-12-25',
  beschreibungDe: `Text ${id}.`,
  ...o,
})
const jw: FilmRoh['jw'] = [
  { anbieter: 'Amazon Video', art: 'BUY', url: AMAZON, de: true },
  { anbieter: 'Apple TV Amazon Channel', art: 'FLATRATE', url: AMAZON, de: true },
  { anbieter: 'Apple TV Store', art: 'BUY', url: APPLE, de: true },
  { anbieter: 'Apple TV Store', art: 'RENT', url: APPLE, de: true },
  { anbieter: 'Freenet meinVOD', art: 'BUY' },
  { anbieter: 'maxdome Store', art: 'RENT', url: MAXDOME, de: true },
  { anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/title/1' },
  { anbieter: 'YouTube', art: 'FREE', url: 'https://www.youtube.com/watch?v=abc' },
]
const SOLL = [
  { name: 'Amazon Prime (Apple TV)', url: AMAZON, kind: 'stream', zugang: 'abo' },
  { name: 'Amazon Video', url: AMAZON, kind: 'stream', zugang: 'kauf' },
  { name: 'Apple TV', url: APPLE, kind: 'stream', zugang: 'kauf' },
  { name: 'maxdome', url: MAXDOME, kind: 'stream', zugang: 'kauf' },
]

async function still(fn: () => unknown): Promise<string> {
  const zeilen: string[] = []
  const { log, warn } = console
  console.log = console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    await fn()
  } finally {
    Object.assign(console, { log, warn })
  }
  return zeilen.join('\n')
}

console.log('Bau:')
const roh = [film(FILM, { jw }), film(ZWEITER), film(OHNE_TEXT, { beschreibungDe: undefined, anbieterDe: [], jw: jw.slice(5, 6) })]
schreibe('data/animationsfilme.json', Object.fromEntries(roh.map((f) => [String(f.id), f])))
await still(() => schreibeAnimationsfilme([]))
const ausgabe = await still(() => lagereCartoonHandlungenAus())
const liste = lies<Title[]>('public/data/animationsfilme.json')
const gruppe = lies<Record<string, SynopsisEintrag>>(`public/data/synopses/${synopsenDatei(FILM)}.json`)
pruefe('die Filmliste trägt nur Dienste mit eigener Plattform, keine Kauf- und Leihadresse', liste.find((t) => t.id === FILM)!.watchLinks, [{ name: 'YouTube', url: 'https://www.youtube.com/watch?v=abc', kind: 'stream', zugang: 'kostenlos' }])
pruefe('die Gruppe trägt die übrigen Wege neben der Handlung', [gruppe[FILM]!.de, gruppe[FILM]!.wege], [`Text ${FILM}.`, SOLL])
pruefe('ein Film ohne Angebote bekommt kein Feld, einer ohne Handlung trotzdem seine Wege', [Object.keys(gruppe[ZWEITER]!), gruppe[OHNE_TEXT]], [['de', 'deSource'], { wege: SOLL.slice(3) }])
pruefe('das Protokoll nennt die Zahl', ausgabe.includes('2 Filme mit Kauf-, Leih- und Abo-Adressen'), true)
const vorher = structuredClone(liste)
const film1 = liste.find((t) => t.id === FILM)!
const mitWeg = { ...liste.find((t) => t.id === FILM)!, watchLinks: [{ name: 'maxdome', url: 'https://store.maxdome.de/von-hand', kind: 'stream' as const }] }
let doppelt: string[] = []
let fremd = 0
await still(() => {
  doppelt = filmWege([mitWeg], { [FILM]: roh[0]! }).get(FILM)!.map((w) => w.name)
  fremd = filmWege([{ ...liste[0]!, id: -900001 }], { [FILM]: roh[0]! }).size
  filmWege(liste, Object.fromEntries(roh.map((f) => [String(f.id), f])))
})
pruefe('was der Titel schon führt, kommt nicht doppelt', doppelt, ['Amazon Prime (Apple TV)', 'Amazon Video', 'Apple TV'])
pruefe('eine Serie und ein Film ohne Rohdaten bleiben ohne Wege', fremd, 0)
pruefe('die Titel selbst bleiben unverändert', liste, vorher)
pruefe('der Name nennt, wen der Weg öffnet', [
  wegName('Amazon Video', AMAZON), wegName(' Kinderwelt Amazon Channel', AMAZON), wegName('Amazon Arthaus Channel', AMAZON), wegName('Die Biene Maja & Friends', AMAZON), wegName('ZDFtivi Amazon channel ', AMAZON), wegName('ARD Plus Apple TV channel ', APPLE), wegName('maxdome Store', MAXDOME),
], ['Amazon Video', 'Amazon Prime (Kinderwelt)', 'Amazon Prime (Arthaus)', 'Amazon Prime (Die Biene Maja & Friends)', 'Amazon Prime (ZDFtivi)', 'ARD Plus über Apple TV', 'maxdome'])
pruefe('Schreibweise des Anbieters, wo unsere Tabelle keine führt', [wegName('KiKA', 'https://www.kika.de/x'), wegName('MGM Plus Amazon Channel', AMAZON), wegName('Kixi Select Amazon Channel', AMAZON), wegName('Kixi', 'https://kixi.de/x'), wegName('Magenta TV+', 'https://www.magenta.tv/x')], ['KiKA', 'Amazon Prime (MGM Plus)', 'Amazon Prime (KIXI)', 'KIXI', 'MagentaTV'])
const kanaele = ['A', 'B', 'C', 'D', 'E'].map((n) => ({ anbieter: `Kanal ${n} Amazon Channel`, art: 'FLATRATE', url: `${AMAZON}${n}` }))
let alleKanaele: string[] = []
await still(() => void (alleKanaele = filmWege(liste.slice(0, 1), { [liste[0]!.id]: film(liste[0]!.id, { jw: kanaele }) }).get(liste[0]!.id)!.map((w) => w.name)))
pruefe('mehr als vier Wege: keiner fällt weg', alleKanaele, ['A', 'B', 'C', 'D', 'E'].map((n) => `Amazon Prime (Kanal ${n})`))
schreibe('data/verweise-entfernt.json', { verweise: [{ titleId: FILM, plattform: 'primevideo' }] })
let ohneEntfernte: string[] = []
await still(() => void (ohneEntfernte = filmWege([film1], { [FILM]: roh[0]! }).get(FILM)!.map((w) => w.name)))
pruefe('ein früher entfernter Amazon-Weg kommt nicht über den Kauf zurück', ohneEntfernte, ['Amazon Prime (Apple TV)', 'Apple TV', 'maxdome'])
rmSync(join(wurzel, 'data/verweise-entfernt.json'))
rmSync(join(wurzel, 'data/animationsfilme.json'))
const eintraege = { [FILM]: { satz: 'Bleibt.' } }
const stumm = await still(() => ergaenzeFilmWege(eintraege, liste))
pruefe('ohne Rohdatei: keine Wege, keine Zeile im Protokoll', [eintraege, stumm.includes('Adressen für das Panel')], [{ [FILM]: { satz: 'Bleibt.' } }, false])

console.log('Panel:')
let auf = (): void => {}
const tor = new Promise<void>((f) => (auf = f))
const abrufe: string[] = []
const lager = { getItem: () => null, setItem() {}, removeItem() {} }
const ort = { hash: '', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' }
class Beobachter {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(globalThis, {
  IntersectionObserver: Beobachter,
  ResizeObserver: Beobachter,
  history: { replaceState() {}, pushState() {}, state: null },
  location: ort,
  localStorage: lager,
  sessionStorage: lager,
  cancelAnimationFrame() {},
  requestAnimationFrame: () => 0,
  fetch: async (adresse: unknown) => {
    const url = String(adresse)
    abrufe.push(url.split('/data/')[1]?.split('?')[0] ?? url)
    if (!url.includes('/synopses/')) return { ok: false, status: 404, json: async () => ({}) }
    await tor
    return { ok: true, status: 200, json: async () => ({ ...gruppe, [ZWEITER]: { satz: 'Zweiter Satz.' } }) }
  },
})
ignoriereCss()
const { DetailPanel } = await import('../web/src/components/DetailPanel.tsx')
const { ruheKlasse, usePanelRuhe } = await import('../web/src/components/detail/panel-ruhe.ts')
const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: ort, scrollTo() {}, innerWidth: 400, getComputedStyle: () => ({}) } as never, () => ({}))
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [], title: 'Start' })
Object.assign(Object.getPrototypeOf(dom.wurzel), { querySelector: () => null, closest: () => null })
const ruhig = () => act(async () => void (await new Promise((f) => setTimeout(f, 5))))
const data = { titles: liste, titleById: new Map(liste.map((t) => [t.id, t])), releases: [], releaseBySlug: new Map(), events: [], eventsByDate: new Map(), nurUntertitelByTitle: new Map(), releasesByTitle: new Map(), meta: {} }
const baum = createRoot(dom.wurzel as unknown as Element)
const zeichne = (titleId: number) => baum.render(h(DetailPanel as never, { data, titleId, favorites: new Set<number>(), hidden: new Set(), onToggleFavorite() {}, onToggleHidden() {}, onClose() {}, onFilterBy() {}, onOpenTitle() {} } as never))
const oeffne = async (id: number): Promise<void> => {
  await act(async () => zeichne(id))
  await ruhig()
}
const links = (ziel: string): string[] => dom.wurzel.finde((k: MiniKnoten) => k.tagName === 'A' && k.getAttribute('href') === ziel).map((k: MiniKnoten) => k.textContent ?? '')

/** Die Stufe, die `usePanelRuhe` für einen Titel zuletzt meldet. */
async function stufe(t: Title): Promise<string> {
  let zuletzt = ''
  const Sonde = () => ((zuletzt = usePanelRuhe(t, false)), null)
  await act(async () => baum.render(h(Sonde)))
  await ruhig()
  return zuletzt
}
pruefe('solange die Gruppe fehlt, steht der Kasten eines Films nicht fest; bei Serie und Anime-Film schon', [await stufe(film1), await stufe({ ...film1, format: 'TV' }), await stufe({ ...film1, westlich: undefined })], ['offen', 'kasten', 'kasten'])
pruefe('die Hülle darunter ist so lange unsichtbar', ruheKlasse('offen', 'kasten'), 'invisible contents')
const text = (): MiniKnoten | undefined => dom.wurzel.finde((k: MiniKnoten) => k.getAttribute('data-ohne-adresse') !== null)[0]
const ruhe = (): string | null | undefined => dom.wurzel.finde((k: MiniKnoten) => k.getAttribute('data-ruhe') !== null)[0]?.getAttribute('data-ruhe')
const verdeckt = (): boolean => ruhe() === 'offen' && (text()?.getAttribute('class') ?? '').split(' ').includes('[[data-ruhe=offen]_&]:invisible')
const kopf = (): boolean => (dom.wurzel.textContent ?? '').includes('Deutsche Fassung laut JustWatch')
await oeffne(OHNE_TEXT)
const kopfVorher = kopf()
await oeffne(FILM)
pruefe('vor der Gruppe hält der Text der Anbieter ohne Adresse nur seinen Platz', [text()?.textContent, verdeckt()], ['Abo bei Apple TVKauf und Leihe bei Amazon Video, Apple TV Store, maxdome Store', true])
pruefe('vor der Gruppe: kein Kauf-Link, der Netflix-Link steht', [links(APPLE).length, links('https://www.netflix.com/title/1').length], [0, 1])
auf()
await ruhig()
pruefe('mit der Gruppe: ein Link je Anbieter, auch wo Kauf und Leihe dieselbe Seite haben', [links(APPLE).length, links(MAXDOME).length, links(AMAZON).length], [1, 1, 2])
pruefe('der Link nennt den Anbieter und behauptet kein Deutsch', [links(APPLE)[0]!.includes('Apple TV'), /DE\s*✓/.test(links(APPLE)[0]!)], [true, false])
pruefe('jede Pille sagt, ob es dort Geld kostet: Kauf, Abo, kostenlos', [links(APPLE)[0]!.includes('Kauf / Leihe'), links(AMAZON).map((x) => [x.includes('Abo'), x.includes('Kauf / Leihe')]), links('https://www.youtube.com/watch?v=abc')[0]!.includes('Kostenlos')], [true, [[true, false], [false, true]], true])
pruefe('danach verdeckt nichts mehr', [ruhe() === 'offen', ruhe() === undefined], [false, false])
pruefe('mit der Gruppe entfällt der Text: Jeder genannte Anbieter hat seine Pille', text() === undefined, true)
pruefe('ohne Adresse kein Link: freenet meinVOD', dom.wurzel.finde((k: MiniKnoten) => k.tagName === 'A' && /meinVOD/i.test(k.textContent ?? '')).length, 0)
/* Der erste Durchlauf nach dem Wechsel, noch vor jedem Effekt: Die Wege des vorigen Films dürfen nicht am neuen stehen. */
const gesehen: number[] = []
const objekte: unknown[] = []
const { mitFilmWegen, useMitFilmWegen } = await import('../web/src/components/detail/film-wege.ts')
const { usePanelSynopse } = await import('../web/src/components/detail/panel-synopse.ts')
const Sonde = ({ id }: { id: number }) => {
  const t = useMitFilmWegen(data.titleById.get(id), usePanelSynopse(id).synopsis)
  gesehen.push(t!.watchLinks?.length ?? 0)
  objekte.push(t)
  return null
}
await act(async () => baum.render(h(Sonde, { id: FILM })))
await ruhig()
await act(async () => baum.render(h(Sonde, { id: FILM })))
pruefe('neuer Durchlauf ohne neue Daten: dasselbe Titelobjekt, auch bei leerer Liste', [objekte.at(-1) === objekte.at(-2), mitFilmWegen(film1, []) === film1], [true, true])
const bis = gesehen.length
await act(async () => baum.render(h(Sonde, { id: ZWEITER })))
await ruhig()
pruefe('Titelwechsel: kein Durchlauf mit den Wegen des vorigen Films', [gesehen[bis - 1], gesehen.slice(bis).filter((n) => n > 0)], [5, []])
await oeffne(FILM)
await oeffne(ZWEITER)
await oeffne(OHNE_TEXT)
pruefe('nur Kauflink: Die Überschrift bleibt dieselbe, wenn er dazukommt', [kopfVorher, kopf(), links(MAXDOME).length], [true, true, 1])
await oeffne(ZWEITER)
pruefe('im Panel ebenso', [links(APPLE).length, links(MAXDOME).length], [0, 0])
pruefe('kein zusätzlicher Abruf: die Gruppe genau einmal, keine Datei für die Wege', [abrufe.filter((a) => a.startsWith('synopses/')), abrufe.filter((a) => /wege/.test(a))], [[`synopses/${synopsenDatei(FILM)}.json`], []])
await act(async () => baum.unmount())

rmSync(wurzel, { recursive: true, force: true })
console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
