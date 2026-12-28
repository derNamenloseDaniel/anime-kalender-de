/**
 * Jeder Reiter merkt sich seine Stelle (`web/src/lib/reiter-stelle.ts`, `karten-platz.ts`) auf dem Mini-DOM: der echte Hook in `AppInhalt`, der echte
 * Router (`schreiber`), der echte Sprung zu „heute“ (`useSprungZuHeute`) und die echte `DatabaseView`. Ein nachgebautes Fenster klemmt den Rollstand
 * wie der Browser an der Seitenhöhe. Dieselben Wege im echten Browser an der gebauten Seite: `tools/seiten-bedienung/scroll-stelle.mjs` (täglich).
 * Aufruf: `npm run check:logic`.
 */
import { registerHooks } from 'node:module'
import { act, createElement as h, type ReactNode } from 'react'
import { startOfWeek } from '../shared/time.ts'
import type { Release, Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, zeitscheibeSofort, type MiniKnoten } from '../tools/mini-dom.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const TAG = '2026-10-28'
const FENSTER = 800
const HEUTE_Y = 2_000

/* --- das Fenster --- */
/* Vite setzt `import.meta.env`, Node nicht. */
registerHooks({
  load: (url, kontext, weiter) => {
    const r = weiter(url, kontext)
    return url.includes('/web/src/') && r.source ? { ...r, source: `import.meta.env ??= { BASE_URL: '/' };${r.source}` } : r
  },
})
ignoriereCss()
zeitscheibeSofort()
const uhr = attrappeUhr()
let jetzt = 10_000
Object.assign(performance, { now: () => jetzt })
const seite = { y: 0, hoehe: 10_000, laedt: false, tage: true, wuchs: undefined as (() => void) | undefined }
const gesetzt: ScrollToOptions[] = []
const hoerer = new Map<string, Set<() => void>>()
const einmalig = new Set<string>()
let gemessen = 0
const feuere = (art: string) => {
  const alle = [...(hoerer.get(art) ?? [])]
  if (einmalig.has(art)) hoerer.delete(art)
  alle.forEach((f) => f())
}
const rolle = (y: number) => void (seite.y = Math.max(0, Math.min(y, seite.hoehe - FENSTER)))
const speicher = { getItem: () => null, setItem() {}, removeItem() {} }
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
Object.defineProperty(window, 'scrollY', { get: () => seite.y })
Object.assign(window, {
  innerHeight: FENSTER,
  innerWidth: 390,
  navigator: { userAgent: 'mini-dom' },
  localStorage: speicher,
  location: { pathname: '/', search: '', hash: '#/datenbank' },
  scrollTo: (o: ScrollToOptions) => (gesetzt.push(o), rolle(o.top!)),
  requestAnimationFrame: (f: () => void) => uhr.setTimeout(f, 16),
  cancelAnimationFrame: uhr.clearTimeout,
  dispatchEvent: () => true,
  addEventListener: (a: string, f: () => void, o?: { once?: boolean }) => {
    hoerer.set(a, (hoerer.get(a) ?? new Set()).add(f))
    if (o?.once) einmalig.add(a)
  },
  removeEventListener: (a: string, f: () => void) => void hoerer.get(a)?.delete(f),
})
const tagEl = { dataset: { datum: TAG }, isConnected: true, getBoundingClientRect: () => ({ top: HEUTE_Y - seite.y, bottom: HEUTE_Y + 500 - seite.y, height: 500 }), querySelector: () => null, contains: () => false, closest: () => tagEl as unknown }
Object.assign(document, {
  hidden: false,
  querySelector: (wahl: string) => {
    if (wahl === 'main') return {}
    if (wahl === 'main [data-ladeplatz]') return seite.laedt ? {} : null
    if (wahl === 'header') return { getBoundingClientRect: () => ({ height: 0 }) }
    return seite.tage && (wahl.startsWith('section[data-datum') || wahl.startsWith('[data-heute')) ? tagEl : null
  },
  querySelectorAll: (wahl: string) => {
    if (wahl !== '[data-karte]') return []
    gemessen++
    return (dom.wurzel as MiniKnoten).finde((k) => k.hasAttribute('data-karte'))
  },
})
class Groesse {
  constructor(private f: () => void) {}
  observe(ziel?: unknown) {
    if (ziel) seite.wuchs = this.f
  }
  disconnect() {
    seite.wuchs = undefined
  }
}
Object.assign(globalThis, { localStorage: speicher, sessionStorage: speicher, location: window.location, requestAnimationFrame: window.requestAnimationFrame, cancelAnimationFrame: window.cancelAnimationFrame, ResizeObserver: Groesse, MutationObserver: Groesse })
Object.assign(performance, { getEntriesByType: () => [] })

const { createRoot } = await import('react-dom/client')
const { AppInhalt, appKopf } = await import('../web/src/components/AppBereiche.tsx')
const { DatabaseView } = await import('../web/src/components/DatabaseView.tsx')
const { useSprungZuHeute } = await import('../web/src/lib/woche-sprung.ts')
const { useReiterStelle, useGemerkteZahl } = await import('../web/src/lib/reiter-stelle.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
const { schreiber, routeAusAdresse } = await import('../web/src/lib/router.ts')
type AppRoute = import('../web/src/lib/router.ts').AppRoute

/* --- die Seite: echter Router, echter Hook, die Woche mit dem echten Sprung --- */
const start = (view: AppRoute['view'], mehr: Partial<AppRoute> = {}): AppRoute => ({ view, date: TAG, filters: { ...EMPTY_FILTERS }, ...mehr })
function Woche({ date }: { date: string }) {
  useSprungZuHeute({ days: [{ date, timed: [], untimed: [] }], today: TAG, monday: startOfWeek(date) })
  return null
}
function Huelle({ route, ohne, staffeln }: { route: AppRoute; ohne: boolean; staffeln: boolean }) {
  useReiterStelle(route, staffeln, ohne)
  return route.view === 'woche' ? h(Woche, { date: route.date }) : null
}

/** Eine geöffnete Seite: `klick` geht durch den Router, `zurueck` setzt die Route wie `popstate`; beide lassen danach zwei Sekunden vergehen. */
async function oeffne(erste: AppRoute, zeichne: (route: AppRoute, ohne: boolean, staffeln: boolean) => ReactNode = (route, ohne, staffeln) => h(Huelle, { route, ohne, staffeln })) {
  let route = erste
  let ohne = false
  let staffeln = false
  const ort = { pathname: '/', search: '', hash: `#/${erste.view}` }
  /* Wie der Browser: Pfad und Raute folgen dem geschriebenen Eintrag. */
  const folge = (_s: unknown, _t: string, url: string) => {
    const [pfad = '', raute] = url.split('#')
    Object.assign(ort, { pathname: pfad, hash: raute === undefined ? '' : `#${raute}` })
  }
  const verlauf = { state: null, replaceState: folge, pushState: folge, back() {} }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const zeige = () => act(async () => wurzel.render(zeichne(route, ohne, staffeln)))
  const ruhe = async (ms = 2_000) => {
    jetzt += ms
    await uhr.schiebe(ms, (f) => act(async () => f()))
  }
  seite.y = 0
  await zeige()
  await ruhe()
  feuere('scrollend')
  gesetzt.length = 0
  const s = {
    route: () => route,
    /** Der Klick aufs Logo, wie ihn der echte Kopf auslöst (ohne den Schritt des Routers): danach gilt der Kalender als nie besucht. */
    logo() {
      const kopf = appKopf({ route: route, navigate: () => undefined, setSuche() {}, favorites: new Set(), einstellungen() {} }) as unknown as { props: { onStart: () => void } }
      kopf.props.onStart()
    },
    zeige,
    ruhe,
    async klick(next: Partial<AppRoute>, warten = 2_000) {
      gesetzt.length = 0
      let neu: AppRoute | undefined
      Object.assign(ort, { pathname: '/', hash: '#/vorher' })
      schreiber(route, (r) => (neu = r), () => ({ ort, verlauf, base: '' }) as never).navigate(next)
      await zeige() // zwischen Klick und Adresswechsel zeichnet React manchmal noch einmal
      route = neu ?? { ...routeAusAdresse(ort, ''), date: next.date ?? route.date }
      await zeige()
      if (warten) await ruhe(warten)
    },
    async zurueck(ziel: AppRoute) {
      gesetzt.length = 0
      route = ziel
      await zeige()
      await ruhe()
    },
    async schalte(an: boolean, welcher: 'ohne' | 'staffeln' = 'ohne') {
      gesetzt.length = 0
      if (welcher === 'ohne') ohne = an
      else staffeln = an
      schreiber(route, (r) => (route = r), () => ({ ort, verlauf, base: '' }) as never).ersetze(welcher === 'ohne' ? { ohne: an || undefined } : { staffeln: an })
      await zeige()
    },
    ende: () => act(async () => wurzel.unmount()),
  }
  return s
}

/* Zuerst, damit es wirklich der erste Besuch der Datenbank ist. */
console.log('\nDatenbank: aufgeklappte Karten und Platzhalter')
{
  const titel = (id: number) => ({ id, titleDe: `Titel ${id}`, titleRomaji: `Titel ${id}`, format: 'TV', streams: [], genres: [], keywords: [], jpYear: 2020, coverImage: `https://image.tmdb.org/t/p/w500/c${id}.jpg` }) as unknown as Title
  const titles = Array.from({ length: 250 }, (_, i) => titel(900_001 + i))
  const nichts = () => undefined
  const dbProps = { data: { releasesByTitle: new Map<number, Release[]>(), meta: { genres: [], keywords: [] }, titles, releases: [] } as never, titles, grouped: false, onGroupedChange: nichts, ohneSynchro: false, onOhneSynchroChange: nichts, ohneSynchroLaedt: false, favorites: new Set<number>(), hidden: new Set<number>([900_002]), onToggleFavorite: nichts, onToggleHidden: nichts, onOpenTitle: nichts, onSortChange: nichts, onFiltersChange: nichts, onHinweisLoesen: nichts }
  const ansicht = (route: AppRoute, ohne: boolean) => h(MitStelle, { route, ohne })
  function MitStelle({ route, ohne }: { route: AppRoute; ohne: boolean }) {
    useReiterStelle(route, false, ohne)
    return route.view === 'datenbank' ? h(DatabaseView, { ...dbProps, filters: route.filters, suche: route.filters.search, gewaehlt: 'titel' }) : null
  }
  const wurzel = dom.wurzel as MiniKnoten
  const karten = () => wurzel.finde((k) => k.hasAttribute('data-karte'))
  const ohneBild = () => wurzel.finde((k) => k.hasAttribute('data-kachel-bild') && !k.hasAttribute('src')).length
  const platzhalter = () => karten().filter((k) => k.getAttribute('aria-hidden') === 'true')
  const mehr = () => act(async () => klicke(wurzel, wurzel.finde((k) => k.localName === 'button' && /\d/.test(k.textContent) && (k.getAttribute('class') ?? '').includes('mx-auto')).at(-1)!))
  /* Zwei Karten je Reihe, 300 px hoch, die ungeraden Nummern haben eine eigene Höhe (so fällt eine vertauschte Nummer auf). */
  const { MiniKnoten: Knoten } = await import('../tools/mini-dom.ts')
  Object.assign(Knoten.prototype, {
    querySelectorAll: () => [],
    getBoundingClientRect(this: MiniKnoten) {
      const nr = Number(this.getAttribute('data-karte'))
      const top = Math.floor(nr / 2) * 300 - seite.y
      return { top, bottom: top + 290 + (nr % 2), height: 290 + (nr % 2) }
    },
  })
  Object.defineProperty(Knoten.prototype, 'dataset', { configurable: true, get(this: MiniKnoten) { return { karte: this.getAttribute('data-karte') } } })
  seite.hoehe = 30_000
  /* `sort: titel` in der Route, damit die Kennung der Liste in Hook und Ansicht dieselbe ist. */
  const s = await oeffne(start('datenbank', { sort: 'titel' }), ansicht)
  pruefe('zuerst 60 Karten, ohne Platzhalter', karten().length === 60 && platzhalter().length === 0, [karten().length, platzhalter().length])
  pruefe('erster Besuch: späte Bilder warten auf die ersten (die ausgeblendete Karte hat keins)', ohneBild() === 54, ohneBild())
  await mehr()
  /* Der Rest kommt in Schüben (`nachschub.ts`), je Bild einer. */
  await s.ruhe(200)
  pruefe('aufgeklappt: 180 Karten', karten().length === 180, karten().length)
  rolle(9_000) // Karten 60 und 61 oben im Bild
  await s.klick({ view: 'abo' })
  pruefe('anderer Reiter: keine Karten der Datenbank mehr', karten().length === 0)
  await s.klick({ view: 'datenbank' }, 0)
  const nr = (k: MiniKnoten) => Number(k.getAttribute('data-karte'))
  const echte = karten().filter((k) => k.getAttribute('aria-hidden') !== 'true').map(nr)
  pruefe('Rückkehr: 180 Karten, zuerst nur die rund ums Bild echt (54 bis 71 gezeichnet, je eine Fensterhöhe Rand)', karten().length === 180 && echte.length === 18 && echte[0] === 54 && echte.at(-1) === 71 && seite.y === 9_000, [karten().length, echte])
  pruefe('Rückkehr: kein Bild wartet auf die ersten Kacheln, die hier niemand sieht', ohneBild() === 0, ohneBild())
  const hoehe = (n: number) => (karten().find((k) => nr(k) === n)!.style as { height?: unknown }).height
  pruefe('Platzhalter halten die gemerkte Höhe ihrer Nummer', hoehe(10) === '290px' && hoehe(11) === '291px' && hoehe(171) === '291px', [hoehe(10), hoehe(11), hoehe(171)])
  await s.ruhe(40)
  pruefe('nach dem ersten Bild sind alle Karten echt', karten().length === 180 && platzhalter().length === 0, platzhalter().length)
  await s.klick({ view: 'abo' })
  Object.assign(window, { innerWidth: 844 })
  await s.klick({ view: 'datenbank' }, 0)
  pruefe('andere Fensterbreite: keine Platzhalter mit falscher Höhe', karten().length === 180 && platzhalter().length === 0, platzhalter().length)
  gemessen = 0
  await s.klick({ filters: { ...EMPTY_FILTERS, search: 'neu' } })
  pruefe('Tippen in der Suche misst keine Karten', gemessen === 0, gemessen)
  pruefe('andere Liste: wieder 60 Karten', karten().length === 60, karten().length)
  await s.zurueck(start('datenbank', { sort: 'titel' }))
  pruefe('Zurück zur alten Liste: wieder 180 Karten, der Browser findet seine Stelle', karten().length === 180, karten().length)
  await s.klick({ view: 'abo' })
  await s.klick({ view: 'datenbank', filters: { ...EMPTY_FILTERS, search: 'drei' } }, 0)
  pruefe('Rückkehr mit anderer Suche: keine Platzhalter', karten().length === 60 && platzhalter().length === 0, [karten().length, platzhalter().length])
  await s.ende()
  seite.hoehe = 10_000
  Object.assign(window, { innerWidth: 390 })
}

console.log('\nStelle je Reiter')
{
  const s = await oeffne(start('datenbank'))
  await s.klick({ view: 'woche' })
  pruefe('erster Besuch im Kalender: ein weicher Sprung zu heute', gesetzt.filter((o) => o.behavior === 'smooth').length === 1 && seite.y === HEUTE_Y - 30, [gesetzt, seite.y])
  feuere('scrollend')
  rolle(1_300)
  await s.klick({ view: 'datenbank' })
  pruefe('Datenbank oben → Kalender → Datenbank: wieder oben', seite.y === 0, seite.y)
  rolle(5_000)
  await s.klick({ view: 'news' })
  pruefe('erster Besuch in News: oben', seite.y === 0, seite.y)
  rolle(700)
  await s.klick({ view: 'datenbank' })
  pruefe('Datenbank weit unten → News → zurück: gleiche Stelle, ohne Bewegung', seite.y === 5_000 && gesetzt.every((o) => o.behavior === 'auto'), [seite.y, gesetzt])
  await s.klick({ view: 'news' })
  pruefe('News behält die eigene Stelle', seite.y === 700, seite.y)
  await s.klick({ view: 'woche' })
  pruefe('zweiter Besuch im Kalender: alte Stelle, kein Sprung zu heute', seite.y === 1_300 && gesetzt.every((o) => o.behavior === 'auto'), [seite.y, gesetzt])
  await s.klick({ view: 'monat' })
  pruefe('Woche → Monat: hier setzt nur useAnsichtOben', gesetzt.length === 0, gesetzt)
  rolle(100)
  await s.klick({ view: 'woche' })
  pruefe('Monat → Woche: der Sprung zu heute bleibt', gesetzt.length === 1 && gesetzt[0]!.behavior === 'smooth', gesetzt)
  feuere('scrollend')
  await s.klick({ view: 'news' })
  await s.klick({ view: 'woche', date: '2026-11-04' })
  pruefe('andere Woche als beim Verlassen: beginnt oben statt an der alten Stelle', gesetzt[0]?.top === 0, gesetzt)
  rolle(500)
  await s.klick({ view: 'news' })
  await s.klick({ view: 'woche', date: '2026-11-04' })
  pruefe('dieselbe andere Woche: alte Stelle', seite.y === 500, seite.y)
  await s.klick({ date: TAG })
  pruefe('…und von dort in die Woche mit heute: der Sprung kommt', gesetzt.at(-1)?.behavior === 'smooth', gesetzt)
  feuere('scrollend')
  await s.ende()
}

console.log('\nLogo, Zurück, Verweise')
{
  const s = await oeffne(start('woche'))
  rolle(400)
  await s.klick({ view: 'datenbank' })
  s.logo()
  await s.klick({ view: 'woche' })
  pruefe('Logo („zu heute“): der Kalender springt wieder', gesetzt.at(-1)?.behavior === 'smooth' && seite.y === HEUTE_Y - 30, [gesetzt, seite.y])
  feuere('scrollend')
  await s.klick({ view: 'datenbank' })
  rolle(3_000)
  await s.klick({ view: 'news' })
  await s.zurueck(start('datenbank'))
  pruefe('Zurück im Browser: wir setzen keine Stelle', gesetzt.length === 0, gesetzt)
  rolle(2_500)
  await s.zurueck(start('news'))
  await s.klick({ view: 'datenbank' })
  pruefe('auch ein Verlassen über Zurück merkt sich die Stelle', seite.y === 2_500, seite.y)
  await s.zurueck(start('woche'))
  pruefe('Zurück in den Kalender: der Sprung zu heute bleibt wie bisher', gesetzt.some((o) => o.behavior === 'smooth'), gesetzt)
  feuere('scrollend')
  await s.klick({ view: 'datenbank' })
  /* Ein Verweis im Fuß geht am Router vorbei: Der Klick kommt am Dokument an, danach wechselt die Adresse. */
  const verweis = (href: string, mehr = {}) => {
    const ziel = { closest: (wahl: string) => (wahl === 'a[href^="#/"]' ? { getAttribute: () => href } : null) }
    for (const x of (document as unknown as MiniKnoten).hoerer.get('click') ?? []) x.f({ target: ziel, ctrlKey: false, metaKey: false, shiftKey: false, ...mehr })
  }
  rolle(2_500)
  verweis('#/quellen')
  await s.zurueck(start('quellen'))
  pruefe('Verweis im Fuß auf eine neue Seite: beginnt oben', seite.y === 0 && gesetzt.length === 1, [seite.y, gesetzt])
  rolle(900)
  verweis('#/impressum', { ctrlKey: true })
  await s.zurueck(start('datenbank'))
  pruefe('Verweis mit Strg (neuer Tab), danach Zurück: wir setzen nichts', gesetzt.length === 0, gesetzt)
  rolle(900)
  verweis(window.location.hash)
  await s.zurueck(start('news'))
  pruefe('Verweis auf die offene Seite, danach Zurück: wir setzen nichts', gesetzt.length === 0, gesetzt)
  await s.ende()
  pruefe('Seite zu: kein Klick-Hörer und kein Hörer auf das Ende des Scrollens bleibt', !(document as unknown as MiniKnoten).hoerer.get('click')?.some((x) => /meldeWechsel/.test(String(x.f))) && !hoerer.get('scrollend')?.size)
}

console.log('\nAndere Liste')
{
  const s = await oeffne(start('datenbank'))
  rolle(4_000)
  await s.klick({ filters: { ...EMPTY_FILTERS, search: 'one' } })
  pruefe('neue Suche: die Liste beginnt oben', seite.y === 0, seite.y)
  await s.klick({ filters: { ...EMPTY_FILTERS, search: 'one p' } })
  pruefe('weiter tippen, oben: kein Setzen (kein erzwungenes Layout)', gesetzt.length === 0, gesetzt)
  rolle(3_000)
  await s.klick({ filters: { ...EMPTY_FILTERS, search: 'one p', genres: ['Action'] } })
  pruefe('anderer Filter: beginnt oben', seite.y === 0, seite.y)
  rolle(3_000)
  await s.klick({ sort: 'titel' })
  pruefe('andere Sortierung: beginnt oben', seite.y === 0, seite.y)
  rolle(3_000)
  await s.schalte(true)
  pruefe('Schalter „ohne Synchro“: beginnt oben', seite.y === 0, seite.y)
  rolle(3_000)
  await s.schalte(true, 'staffeln')
  pruefe('Schalter „Staffeln zusammenfassen“: beginnt oben', seite.y === 0, seite.y)
  rolle(3_000)
  await s.klick({ title: 900_001 })
  pruefe('Titel öffnen: die Seite dahinter bleibt stehen', gesetzt.length === 0 && seite.y === 3_000, [gesetzt, seite.y])
  await s.zurueck({ ...s.route(), title: undefined })
  pruefe('Titel schließen: die Stelle bleibt', gesetzt.length === 0 && seite.y === 3_000, [gesetzt, seite.y])
  await s.zurueck({ ...s.route(), sort: undefined })
  pruefe('Zurück zu einer anderen Liste: wir setzen nichts', gesetzt.length === 0, gesetzt)
  await s.klick({ view: 'news' })
  await s.klick({ view: 'datenbank', filters: { ...EMPTY_FILTERS, search: 'zwei' } })
  pruefe('Suche von einer anderen Seite aus: oben statt an der alten Stelle', seite.y === 0, seite.y)
  await s.klick({ view: 'saison', saison: 'zuletzt' })
  rolle(1_000)
  await s.klick({ view: 'news' })
  await s.klick({ view: 'saison', saison: undefined })
  pruefe('Saison mit anderem Unterreiter: oben', seite.y === 0, seite.y)
  await s.klick({ view: 'datenbank', filters: { ...EMPTY_FILTERS } })
  rolle(5_000)
  await s.klick({ view: 'news' })
  await s.klick({ view: 'datenbank' })
  await s.klick({ filters: { ...EMPTY_FILTERS, search: 'vier' } })
  rolle(1_000)
  await s.klick({ filters: { ...EMPTY_FILTERS } })
  pruefe('Suche wieder geleert, ohne den Reiter zu verlassen: oben, nicht an der früher gemerkten Stelle', seite.y === 0, seite.y)
  await s.ende()
}

console.log('\nSeite noch zu kurz, Ansicht noch nicht da, Sprung noch unterwegs')
{
  const s = await oeffne(start('news'))
  rolle(6_000)
  await s.klick({ view: 'abo' })
  const zurKurzenSeite = async () => {
    seite.hoehe = 1_000
    await s.klick({ view: 'news' }, 0)
  }
  await zurKurzenSeite()
  pruefe('zu kurz: so weit es geht', seite.y === 200, seite.y)
  seite.hoehe = 5_000
  seite.wuchs?.()
  pruefe('wächst, reicht noch nicht: wartet weiter', seite.y === 4_200 && seite.wuchs !== undefined, seite.y)
  seite.hoehe = 10_000
  seite.wuchs?.()
  pruefe('reicht: alte Stelle, danach kein Beobachter und kein Hörer mehr', seite.y === 6_000 && !seite.wuchs && !hoerer.get('wheel')?.size && uhr.offen() === 0, [seite.y, uhr.offen()])
  await s.klick({ view: 'abo' })
  await zurKurzenSeite()
  feuere('wheel')
  pruefe('der Besucher scrollt selbst: aufgegeben', !seite.wuchs && uhr.offen() === 0)
  rolle(100)
  seite.hoehe = 10_000
  await s.klick({ view: 'abo' })
  await s.klick({ view: 'news' })
  pruefe('…und seine neue Stelle gilt', seite.y === 100, seite.y)
  rolle(6_000)
  await s.klick({ view: 'abo' })
  await zurKurzenSeite()
  seite.hoehe = 5_998 + FENSTER
  seite.wuchs?.()
  const zweiZuKurz = seite.wuchs !== undefined
  seite.hoehe = 5_999 + FENSTER
  seite.wuchs?.()
  pruefe('ein Pixel Rundung gilt als erreicht, zwei nicht', zweiZuKurz && !seite.wuchs, [zweiZuKurz, seite.y])
  seite.hoehe = 10_000
  rolle(6_000)
  await s.klick({ view: 'abo' })
  await zurKurzenSeite()
  await s.klick({ view: 'abo' }, 0)
  pruefe('verlassen, bevor die Stelle erreicht war: das Warten endet sofort', seite.wuchs === undefined && uhr.offen() === 0, uhr.offen())
  seite.hoehe = 10_000
  await s.klick({ view: 'news' })
  pruefe('verlassen, bevor die Stelle erreicht war: die alte bleibt gemerkt', seite.y === 6_000, seite.y)
  await s.klick({ view: 'abo' })
  await zurKurzenSeite()
  await s.ruhe(2_990)
  const wartetNoch = seite.wuchs !== undefined
  await s.ruhe(20)
  pruefe('nach 3 s ohne Platz ist Schluss, vorher nicht', wartetNoch && !seite.wuchs, [wartetNoch, !!seite.wuchs])
  seite.hoehe = 10_000
  rolle(6_000)
  await s.klick({ view: 'abo' })
  await s.klick({ view: 'news' }, 0)
  seite.laedt = true
  rolle(0)
  await s.klick({ view: 'abo' })
  seite.laedt = false
  await s.klick({ view: 'news' })
  pruefe('beim Verlassen lud die Ansicht noch: die alte Stelle bleibt', seite.y === 6_000, seite.y)
  seite.tage = false
  s.logo()
  await s.klick({ view: 'woche' })
  await s.klick({ view: 'news' })
  seite.tage = true
  await s.klick({ view: 'woche' })
  pruefe('Kalender verlassen, bevor er stand: Der nächste Besuch gilt als erster (Sprung zu heute)', gesetzt.at(-1)?.behavior === 'smooth', gesetzt)
  feuere('scrollend')
  await s.ende()
}
{
  const s = await oeffne(start('news'))
  s.logo()
  await s.klick({ view: 'woche', date: TAG }, 20)
  const y0 = seite.y
  rolle(640) // mitten in der Bewegung
  await s.klick({ view: 'news' }, 0)
  rolle(120) // Chrome schiebt nach dem Setzen noch einmal nach
  await s.ruhe(16)
  pruefe('Verlassen mitten im Sprung: der nächste Reiter steht nach einem Bild wirklich oben', y0 === HEUTE_Y - 30 && seite.y === 0, [y0, seite.y])
  rolle(300)
  await s.klick({ view: 'abo' }, 0)
  await s.klick({ view: 'news' }, 0)
  pruefe('kurz nach dem Sprung merkt sich der nächste Reiter seine eigene Stelle, nicht das Ziel des Sprungs', seite.y === 300, seite.y)
  await s.klick({ view: 'woche', date: TAG })
  pruefe('…und der Kalender steht danach am Ziel des Sprungs, nicht mittendrin', seite.y === HEUTE_Y - 30, seite.y)
  await s.ende()
}
{
  /* Ohne `scrollend` (ältere Safari) endet der Sprung nach 1,5 s von selbst. */
  for (const [ms, soll] of [[1_490, HEUTE_Y - 30], [1_520, 640]] as const) {
    const s = await oeffne(start('news'))
    s.logo()
    await s.klick({ view: 'woche', date: TAG }, 16)
    await s.ruhe(ms - 16)
    rolle(640)
    await s.klick({ view: 'news' })
    await s.klick({ view: 'woche', date: TAG })
    pruefe(`ohne scrollend, ${ms} ms nach dem Klick verlassen: Stelle ${soll}`, seite.y === soll, seite.y)
    await s.ende()
  }
}

console.log('\nVerdrahtung: AppInhalt')
{
  const nichts = () => undefined
  const inhalt = (route: AppRoute, ohne: boolean) => h(AppInhalt, { route, data: { meta: {} }, datenbank: { grouped: false, ohneSynchro: ohne }, favorites: new Set(), hidden: new Set(), navigate: nichts, ersetze: nichts } as never)
  const s = await oeffne(start('impressum'), inhalt)
  rolle(1_500)
  await s.klick({ view: 'datenschutz' })
  pruefe('AppInhalt setzt die neue Seite nach oben', seite.y === 0, seite.y)
  await s.klick({ view: 'impressum' })
  pruefe('…und die alte an ihre Stelle', seite.y === 1_500, seite.y)
  await s.ende()
}

console.log('\nNews: „Ältere anzeigen“ bleibt aufgeklappt')
{
  /* Eine Meldung aus 2020: Es gibt an jedem Tag Älteres, und der Knopf nennt den Tag, bis zu dem die Liste schon reicht. */
  const alt = [{ titelId: 900_001, titel: 'Titel', am: '2020-01-01', meldungen: [{ art: 'neu', titelId: 900_001, titel: 'Titel', am: '2020-01-01', datum: '2020-01-01', platform: 'netflix', quelle: 'https://example.org' }] }]
  Object.assign(globalThis, { fetch: async (adresse: string) => ({ ok: true, status: 200, json: async () => (String(adresse).includes('news') ? alt : []) }) })
  const { NewsView } = await import('../web/src/components/NewsView.tsx')
  const data = { meta: {}, titles: [], releases: [], events: [], titleById: new Map([[900_001, { id: 900_001, titleDe: 'Titel', genres: [], keywords: [] }]]), releasesByTitle: new Map() } as never
  const knopf = () => (dom.wurzel as MiniKnoten).finde((k) => k.localName === 'button' && (k.getAttribute('class') ?? '').includes('mt-1 w-full')).at(-1)
  const oeffneNews = async () => {
    const wurzel = createRoot(dom.wurzel as unknown as Element)
    await act(async () => wurzel.render(h(NewsView, { data, oeffne: () => undefined })))
    await act(async () => void (await new Promise((f) => setTimeout(f, 20))))
    return wurzel
  }
  let wurzel = await oeffneNews()
  const zuerst = knopf()?.textContent
  await act(async () => klicke(dom.wurzel as MiniKnoten, knopf()!))
  const danach = knopf()?.textContent
  await act(async () => wurzel.unmount())
  wurzel = await oeffneNews()
  pruefe('nach dem Reiterwechsel reicht die Liste so weit zurück wie vorher', !!zuerst && zuerst !== danach && knopf()?.textContent === danach, [zuerst, danach, knopf()?.textContent])
  await act(async () => wurzel.unmount())
}

console.log('\nGemerkte Zahl')
{
  let mehr: (n: number) => void = () => undefined
  let zahl = 0
  function Zahl({ name }: { name: string }) {
    const gemerkt = useGemerkteZahl(name, 5)
    zahl = gemerkt[0]
    mehr = gemerkt[1]
    return null
  }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const zeige = (name: string) => act(async () => wurzel.render(h(Zahl, { name })))
  await zeige('a')
  await act(async () => {
    mehr(1)
    mehr(1)
  })
  pruefe('zwei Klicks vor dem Neuzeichnen zählen beide', zahl === 7, zahl)
  for (let i = 0; i < 19; i++) {
    await zeige(`n${i}`)
    await act(async () => mehr(1))
  }
  await zeige('a')
  pruefe('mit 20 Listen ist die erste noch gemerkt', zahl === 7, zahl)
  await zeige('n19')
  await act(async () => mehr(1))
  await zeige('a')
  pruefe('ab der 21. fällt die älteste heraus', zahl === 5, zahl)
  await zeige('n0')
  await act(async () => mehr(1))
  await zeige('n20')
  await act(async () => mehr(1))
  await zeige('n0')
  pruefe('eben benutzt zählt als jung: nicht sie fällt heraus, sondern die nächstälteste', zahl === 7, zahl)
  await act(async () => wurzel.unmount())
}

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nStelle je Reiter: alles in Ordnung')
process.exit(0)
