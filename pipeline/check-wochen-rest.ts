/**
 * Zusicherungen zur Anzeige der geteilten Woche (`web/src/lib/wochen-rest.ts`, `kalender/TagPlatz.tsx`), am echten Kalender auf dem Mini-DOM:
 * 1. Heute steht sofort, der Rest lädt erst nach dem ersten Bild. Bis dahin zeigen die übrigen Tage ihre richtige Zahl und Plätze, nie „kein Termin“.
 * 2. Scheitern der Rest und die vollen Dateien, bleibt das so, und die nächste Bedienung versucht es noch einmal.
 * 3. Kommt der Rest, stehen alle Karten, und der sichtbare Tag bleibt, wo er war.
 * 4. Mit Filter, ohne Fernsehen, mit Ecchi oder an einem Tag, den die Startdatei nicht ganz trägt, startet die Woche mit beiden Teilen; das Skript im Kopf holt sie dann beide.
 * Den Schnitt prüft `check-wochen-teilen.ts`. Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-wochen-rest.ts`.
 */
import { registerHooks } from 'node:module'
import vm from 'node:vm'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { WochenErst } from '../shared/wochen-teil.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, MiniKnoten, zeitscheibeSofort } from '../tools/mini-dom.ts'
import { vorladeSkript } from '../tools/vite-vorladen.ts'
import { TAGE, wochenKulisse } from './lib/wochen-kulisse.ts'
import { teileWoche } from './lib/wochen-teilen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = TAGE[2]
festeUhr(`${HEUTE}T12:00:00Z`)
registerHooks({
  load: (url, kontext, weiter) => {
    const r = weiter(url, kontext)
    return url.includes('/web/src/') && r.source ? { ...r, source: `import.meta.env ??= { BASE_URL: '/' };${r.source}` } : r
  },
})
ignoriereCss()
zeitscheibeSofort()

const WOCHE = wochenKulisse(24)
const { start, rest } = teileWoche(WOCHE, HEUTE)
const erst: WochenErst = start.erst!
const META = { generatedAt: `${HEUTE}T03:00:00Z`, genres: ['Action'], keywords: [], titleCount: 1, releaseCount: 1, eventCount: 1, attribution: [], platforms: [] }
const DATEIEN: Record<string, unknown> = { 'meta.json': META, 'woche-start.json': start, 'woche-rest.json': rest }
let kaputt = ['woche-rest.json']
let gefragt: string[] = []
const speicher = new Map<string, string>()
const lager = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) }
const ort = { hash: '#/woche', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' }
let bilder: (() => void)[] = []
class Beobachter {
  observe() {}
  disconnect() {}
}
Object.assign(globalThis, {
  localStorage: lager,
  sessionStorage: lager,
  location: ort,
  history: { replaceState() {}, pushState() {}, state: null },
  IntersectionObserver: Beobachter,
  ResizeObserver: Beobachter,
  MutationObserver: Beobachter,
  requestAnimationFrame: (f: () => void) => bilder.push(f),
  cancelAnimationFrame: (n: number) => void (bilder[n - 1] = () => {}),
  fetch: async (adresse: string) => {
    const name = String(adresse).split('/').pop()!.split('?')[0]!
    gefragt.push(name)
    const da = DATEIEN[name] !== undefined && !kaputt.includes(name)
    return { ok: da, status: da ? 200 : 404, json: async () => structuredClone(DATEIEN[name]) }
  },
})
const uhr = attrappeUhr()
/* Auch `performance.now` steht: Der Sprung zu „heute“ misst damit seine 1,5 s. Mit der echten Uhr waren sie auf einer ausgelasteten Maschine vor der Zusicherung um. */
let seit = 0
Object.assign(performance, { now: () => seit })
const hoerer = new Map<string, Set<() => void>>()
/** Sprünge zu „heute“. */
const gesprungen: string[] = []
const gerollt: { top: number; behavior: string }[] = []
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), localStorage: lager, location: ort, setInterval: () => 0, clearInterval() {}, innerHeight: 800, innerWidth: 1200, scrollY: 780, scrollTo: (o: { behavior: string }) => void gesprungen.push(o.behavior), navigator: { userAgent: 'mini-dom' } } as never, () => ({}))
Object.assign(window, {
  addEventListener: (art: string, f: () => void) => void hoerer.set(art, (hoerer.get(art) ?? new Set()).add(f)),
  removeEventListener: (art: string, f: () => void) => void hoerer.get(art)?.delete(f),
  requestAnimationFrame: (f: () => void) => bilder.push(f),
  scrollBy: (o: { top: number; behavior: string }) => void gerollt.push(o),
})
/** Seitenaufbau: Ein Tag mit Plätzen ist 400 hoch, mit Karten 100 mehr; die Seite steht 780 weit unten: Über heute ragen 20 von gestern herein. */
const sektionen = () => dom.wurzel.finde((k) => k.tagName === 'SECTION' && k.hasAttribute('data-datum'))
const hoehe = (s: MiniKnoten) => (s.hasAttribute('aria-busy') ? 400 : 500)
Object.defineProperty(MiniKnoten.prototype, 'dataset', { get(this: MiniKnoten) { return { datum: this.getAttribute('data-datum') } } })
Object.assign(MiniKnoten.prototype, {
  querySelector: () => null,
  closest(this: MiniKnoten, wahl: string) {
    for (let k: MiniKnoten | null = this; k; k = k.parentNode) if (k.localName === wahl) return k
    return null
  },
  getBoundingClientRect(this: MiniKnoten) {
    const alle = sektionen()
    const i = alle.indexOf(this)
    const top = alle.slice(0, Math.max(0, i)).reduce((s, x) => s + hoehe(x), 0) - window.scrollY
    return { top, bottom: top + hoehe(this), height: hoehe(this), left: 0, right: 0, width: 0 }
  },
})
Object.assign(document, {
  querySelector: (wahl: string) => sektionen().find((s) => wahl === `section[data-datum="${s.getAttribute('data-datum')}"]` || (wahl === '[data-heute="1"]' && s.hasAttribute('data-heute'))) ?? null,
  querySelectorAll: (wahl: string) => (wahl === 'section[data-datum]' ? sektionen() : []),
})
const dokument = document as unknown as MiniKnoten
const bildDa = (art = 'load') => dokument.hoerer.get(art)?.forEach((x) => x.f({ target: { matches: (w: string) => w === 'article img' } }))
const zeichne = () => { const jetzt = bilder; bilder = []; for (const f of jetzt) f() }
/** Das erste Bild ist geladen und, zwei Bilder des Browsers später, zu sehen. */
const bildZuSehen = () => {
  bildDa()
  zeichne()
  zeichne()
}
const tippe = () => [...(hoerer.get('touchstart') ?? [])].forEach((f) => f())
const ruhe = () => act(async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)) })

const { useStartdaten } = await import('../web/src/lib/start-daten.ts')
const { useKalenderTermine } = await import('../web/src/lib/app-ansicht.ts')
const { KalenderBereich } = await import('../web/src/components/kalender/KalenderBereich.tsx')
const { erstReicht, ladeWochenStart, nachErstemBild, ERSTES_BILD_FRIST_MS } = await import('../web/src/lib/wochen-rest.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')

const FILTER = { ...EMPTY_FILTERS, platforms: ['crunchyroll' as const] }
let filters = EMPTY_FILTERS
let neuZeichnen = () => {}
const NIEMAND = new Set<number>()
function App() {
  const { useReducer, useMemo } = REACT
  neuZeichnen = useReducer((n: number) => n + 1, 0)[1] as () => void
  const route = useMemo(() => ({ view: 'woche', date: HEUTE, filters }), [filters]) as never
  const s = useStartdaten(route, HEUTE)
  const t = useKalenderTermine(s.data, s.voll, filters, HEUTE, NIEMAND, false, true)
  if (!s.data || t.eventsVeraltet && !t.eventListe.length) return null
  const nichts = () => {}
  return h(KalenderBereich, { data: s.data, route, navigate: nichts, events: t.eventListe, favorites: NIEMAND, hidden: NIEMAND, onToggleFavorite: nichts, onToggleHidden: nichts, tvAn: true, setTvAn: nichts, termine: t.termintage })
}
const REACT = await import('react')

const lage = () => sektionen().map((s) => ({ tag: s.getAttribute('data-datum')!, wartet: s.hasAttribute('aria-busy'), karten: s.finde((k) => k.tagName === 'ARTICLE').length, text: s.textContent }))
const zahlText = (tag: string) => { const an = (art: string) => WOCHE.events.filter((e) => e.date === tag && (art === 'disc' ? e.releaseType === 'disc' : art === 'tv' ? e.platform === 'tv' : e.platform !== 'tv' && e.releaseType !== 'disc')).length; return `${an('stream')} Termine · ${an('tv')} im TV` }
const NICHTS = /Kein Termin|Keine Ausstrahlung|keine Termine/i
const unterwegs = (tag: string) => tag < erst.von || tag > erst.bis

console.log('\nNach dem Start: heute steht, der Rest ist unterwegs')
const wurzel = createRoot(dom.wurzel as never)
await act(async () => wurzel.render(h(App)))
await ruhe()
{
  const l = lage()
  pruefe('sieben Tage, heute mit Karten', l.length === 7 && !l[2]!.wartet && l[2]!.karten > 0, l.map((x) => [x.tag, x.wartet, x.karten]))
  pruefe('genau die Tage aus dem Rest warten', l.every((x) => x.wartet === unterwegs(x.tag)) && l.some((x) => x.tag < HEUTE && x.wartet) && l.some((x) => x.tag > HEUTE && x.wartet))
  pruefe('jeder Tag nennt schon seine richtige Zahl', l.every((x) => x.text.includes(zahlText(x.tag))), l.find((x) => !x.text.includes(zahlText(x.tag))))
  pruefe('nirgends steht „kein Termin“', !NICHTS.test(dom.wurzel.textContent), NICHTS.exec(dom.wurzel.textContent)?.[0])
  pruefe('geladen ist nur die Startdatei', gefragt.join() === 'woche-start.json,meta.json', gefragt)
  await act(async () => zeichne())
  pruefe('die Woche rollt weich zu heute, wie mit allen Karten', gesprungen.join() === 'smooth', gesprungen)
}

console.log('\nDas Filterfeld')
await import('../web/src/components/kalender/FilterFeld.tsx')
const TREFFER = `${WOCHE.events.filter((e) => e.date >= WOCHE.von).length} von `
{
  await act(async () => klicke(dom.wurzel, dom.wurzel.finde((k) => k.getAttribute('aria-controls') === 'ak-filterfeld')[0]!))
  await ruhe()
  pruefe('wartet mit seinen Zahlen, bis alle Termine da sind', !/Treffer|von \d/.test(dom.wurzel.textContent), /.{20}(Treffer|von \d).{20}/.exec(dom.wurzel.textContent)?.[0])
}

console.log('\nWird vorher gefiltert, stimmt keine Zahl mehr: dann steht keine da')
{
  filters = FILTER as never
  await act(async () => neuZeichnen())
  await ruhe()
  const l = lage().filter((x) => x.wartet)
  pruefe('wartende Tage ohne Zahl und ohne „nichts“', l.length > 0 && l.every((x) => !/Termine/.test(x.text)) && !l.some((x) => NICHTS.test(x.text)), l[0]?.text)
  filters = EMPTY_FILTERS
  await act(async () => neuZeichnen())
  await ruhe()
}

console.log('\nNach dem ersten Bild')
{
  gefragt = []
  await act(async () => { bildDa(); zeichne() })
  pruefe('ein Bild des Browsers später fragt noch nichts an (geladen heißt noch nicht zu sehen)', gefragt.length === 0, gefragt)
  await act(async () => zeichne())
  await ruhe()
  pruefe('zwei Bilder später kommt der Rest; er scheitert, also laufen die vollen Dateien an', gefragt[0] === 'woche-rest.json' && ['titles-core.json', 'releases.json', 'events.json'].every((d) => gefragt.includes(d)), gefragt)
  const l = lage()
  pruefe('auch die scheitern: Plätze und Zahlen bleiben, kein „nichts“, heute bleibt', l.every((x) => x.wartet === unterwegs(x.tag) && x.text.includes(zahlText(x.tag))) && !NICHTS.test(dom.wurzel.textContent))
  gefragt = []
  await act(async () => bildZuSehen())
  await ruhe()
  pruefe('ohne Bedienung kein weiterer Versuch', gefragt.length === 0, gefragt)
}

console.log('\nDie nächste Bedienung')
{
  kaputt = []
  seit = 1499
  await act(async () => tippe())
  await ruhe()
  pruefe('solange die Seite noch zu heute rollt, bleiben die Plätze stehen (sonst bräche das Rollen ab)', lage().some((x) => x.wartet) && gefragt.includes('woche-rest.json'))
  await act(async () => [...(hoerer.get('scrollend') ?? [])].forEach((f) => f()))
  await ruhe()
  const l = lage()
  pruefe('holt den Rest noch einmal: alle Tage mit Karten und denselben Zahlen', gefragt.includes('woche-rest.json') && l.every((x) => !x.wartet && x.karten > 0 && x.text.includes(zahlText(x.tag))), l.map((x) => [x.tag, x.wartet, x.karten]))
  await ruhe()
  pruefe('das offene Filterfeld zählt jetzt die ganze Woche', dom.wurzel.textContent.includes(TREFFER), /.{10}von \d.{30}/.exec(dom.wurzel.textContent)?.[0])
  /* Vorher: zwei Tage zu 400 über heute, heute bei 20. Danach 500 je Tag: heute rutschte um 200, gestern selbst nur um 100. */
  pruefe('heute bleibt im Bild stehen: die Seite rollt um den Zuwachs darüber mit, ohne Bewegung', JSON.stringify(gerollt) === '[{"top":200,"behavior":"instant"}]', gerollt)
  gefragt = []
  await act(async () => bildZuSehen())
  await act(async () => tippe())
  await ruhe()
  pruefe('danach fragt nichts mehr nach dem Rest', !(dokument.hoerer.get('load') ?? []).length && !gefragt.includes('woche-rest.json'), gefragt)
}
await act(async () => wurzel.unmount())

console.log('\nWer ganz oben steht, bleibt oben')
{
  const { StelleHalten } = await import('../web/src/components/kalender/TagPlatz.tsx')
  const probe = createRoot(dom.wurzel as never)
  const woche = (laedt: boolean) => h(StelleHalten, { laedt, children: [h('section', { key: 1, 'data-datum': TAGE[0], 'aria-busy': laedt || undefined }), h('section', { key: 2, 'data-datum': TAGE[1] })] })
  const wachse = async (scrollY: number) => {
    Object.assign(window, { scrollY })
    gerollt.length = 0
    await act(async () => probe.render(woche(true)))
    await act(async () => probe.render(woche(false)))
    return gerollt.map((g) => g.top).join()
  }
  const ergebnis = [await wachse(0), await wachse(60)]
  pruefe('der Montag wächst um 100: ganz oben rollt nichts, etwas tiefer hält die Seite den fertigen Tag darunter', ergebnis.join('|') === '|100', ergebnis)
  await act(async () => probe.unmount())
}

console.log('\nWann der Anfang reicht')
{
  const mit = (k: string, w: string) => { speicher.clear(); speicher.set(k, w); const r = erstReicht(erst, HEUTE, EMPTY_FILTERS); speicher.clear(); return r }
  pruefe('in der Vorgabe an jedem Tag der Startdatei, davor und danach nicht', erstReicht(erst, erst.von, EMPTY_FILTERS) && erstReicht(erst, erst.bis, EMPTY_FILTERS) && !erstReicht(erst, TAGE[1], EMPTY_FILTERS) && !erstReicht(erst, TAGE[6], EMPTY_FILTERS))
  pruefe('nicht an einem angeschnittenen Tag', !erstReicht({ ...erst, von: '', bis: '' }, HEUTE, EMPTY_FILTERS))
  pruefe('nicht mit Schnellfilter, Listenfilter, ausgeblendetem Fernsehen oder Ecchi', !erstReicht(erst, HEUTE, { ...EMPTY_FILTERS, favoritesOnly: true }) && !mit('vorlieben.kalender.listen', '{"v":1,"eingeschlossen":{"platforms":["tv"]}}') && !mit('tvAus', '1') && !mit('ecchiZeigen', '1'))
  pruefe('mit denselben Schlüsseln ohne Wahl schon', mit('tvAus', '0') && mit('ecchiZeigen', '0') && mit('vorlieben.kalender.listen', '{"v":1,"eingeschlossen":{"platforms":[]}}'))
  const da = async (f: object, heute: string = HEUTE, date: string = heute) => (await ladeWochenStart({ date, filters: f } as never, heute)).data.wocheErst !== undefined
  pruefe('der Start kommt dann mit beiden Teilen, sonst als Anfang', (await da(EMPTY_FILTERS)) && !(await da({ ...EMPTY_FILTERS, favoritesOnly: true })) && !(await da(EMPTY_FILTERS, TAGE[0])), [await da(EMPTY_FILTERS), await da(EMPTY_FILTERS, TAGE[0])])
  pruefe('außerhalb der Woche holt er den Rest nicht (die vollen Dateien folgen)', await da(EMPTY_FILTERS, '2027-01-05'))
}

console.log('\nNach dem Sprung')
{
  const { meldeSprung, nachSprung } = await import('../web/src/lib/reiter-stelle.ts')
  let los = 0
  /** Beide Uhren zusammen bis zum Stand `ms`. */
  const bis = async (ms: number) => {
    const weg = ms - seit
    seit = ms
    await uhr.schiebe(weg, async (f) => f())
  }
  nachSprung(() => void los++)
  pruefe('ohne Sprung sofort', los === 1)
  meldeSprung(300)
  nachSprung(() => void los++)
  const vorher = los
  await bis(seit + 1500)
  pruefe('ohne `scrollend` (älteres Safari) nach höchstens 1,5 s, einmal', vorher === 1 && los === 2, [vorher, los])
  for (const f of [...(hoerer.get('scrollend') ?? [])]) f()
  pruefe('danach ist abgebaut', los === 2)

  /* Ein langer Weg rollt länger als 1,5 s (gemessen in Chromium: 20 000 px in 1,54 s): Der Rest wartet, bis die Seite ruht. */
  const rolle = () => [...(hoerer.get('scroll') ?? [])].forEach((f) => f())
  seit = 10_000
  meldeSprung(300)
  nachSprung(() => void los++)
  seit = 11_400
  rolle()
  seit = 10_000
  await bis(11_500)
  const rollend = los
  nachSprung(() => void los++)
  const zuSpaet = los
  await bis(11_600)
  pruefe('rollt die Seite nach 1,5 s noch, wartet er auf Ruhe, auch wer erst dann fragt', rollend === 2 && zuSpaet === 2 && los === 4, [rollend, zuSpaet, los])
  seit = 13_000
  rolle()
  nachSprung(() => void los++)
  pruefe('wer nach dem Ende selbst rollt, weckt den Sprung nicht', los === 5, los)
  for (const f of [...(hoerer.get('scrollend') ?? [])]) f()
}

console.log('\nDas erste Bild')
{
  let los = 0
  const neu = (nur = false) => nachErstemBild(() => void los++, nur)
  pruefe('die Frist sind 1,5 s', ERSTES_BILD_FRIST_MS === 1500)
  neu()
  await uhr.schiebe(1499, async (f) => f())
  const vorher = los
  await uhr.schiebe(1, async (f) => f())
  pruefe('ohne Bild nach der Frist, einmal', vorher === 0 && los === 1, [vorher, los])
  tippe()
  pruefe('danach ist abgebaut', los === 1)
  neu()
  bildDa('error')
  zeichne()
  zeichne()
  pruefe('ein gescheitertes Bild zählt wie ein geladenes', los === 2)
  neu()()
  bildZuSehen()
  tippe()
  await uhr.schiebe(2000, async (f) => f())
  pruefe('wer abbricht, hört nichts mehr', los === 2)
  neu()
  tippe()
  pruefe('Bedienung geht vor', los === 3)
  neu(true)
  bildZuSehen()
  await uhr.schiebe(2000, async (f) => f())
  pruefe('nur bei Bedienung: Bild und Frist zählen nicht', los === 3)
  tippe()
  pruefe('… sie selbst schon', los === 4)
}

console.log('\nDas Skript im Kopf der Seite')
{
  const lauf = (hash: string, opt: { heute?: string; lager?: Record<string, string>; pfad?: string; titelStart?: number; geteilt?: boolean } = {}) => {
    const links: string[] = []
    const marken: Record<string, unknown> = { __akTitelStart: opt.titelStart }
    const skript = vorladeSkript({ base: '/', kennungen: {}, ersatz: 'x', woche: { von: TAGE[0], bis: TAGE[6] }, ...(opt.geteilt === false ? {} : { wocheErst: erst }) })
    vm.runInNewContext(skript.replace(/^<script>/, '').replace(/<\/script>$/, ''), {
      location: { pathname: opt.pfad ?? '/', hash },
      document: { createElement: () => ({ setAttribute() {} }), head: { appendChild: (l: { as?: string; href: string }) => l.as === 'fetch' && links.push(l.href.replace(/^.*\/data\/|\.json.*$/g, '')) } },
      window: marken,
      URLSearchParams,
      localStorage: { getItem: (k: string) => opt.lager?.[k] ?? null },
      Date: class { toLocaleDateString() { return opt.heute ?? HEUTE } },
    })
    return `${links.join()} ${marken.__akWoche}`
  }
  const ANFANG = 'meta,woche-start true'
  const BEIDE = 'meta,woche-start,woche-rest true'
  const soll: [string, string, string][] = [
    ['in der Vorgabe nur der Anfang', lauf('#/woche'), ANFANG],
    ['ein Tag dieser Woche in der Adresse ändert daran nichts', lauf('#/woche?d=2026-12-27'), ANFANG],
    ['an einem Tag, den er nicht trägt, beide', lauf('#/woche', { heute: TAGE[6] }), BEIDE],
    ['vor seinem ersten Tag auch', lauf('#/woche', { heute: TAGE[1] }), BEIDE],
    ['mit einem Filter in der Adresse beide', lauf('#/woche?fav=1'), BEIDE],
    ['ohne Fernsehen beide', lauf('', { lager: { tvAus: '1' } }), BEIDE],
    ['mit Ecchi beide', lauf('', { lager: { ecchiZeigen: '1' } }), BEIDE],
    ['mit Schnellfilter beide', lauf('', { lager: { 'vorlieben.kalender': '{"favoritesOnly":false,"kostenlosOnly":true}' } }), BEIDE],
    ['mit dem alten gemeinsamen Speicher auch', lauf('', { lager: { vorlieben: '{"discAus":true}' } }), BEIDE],
    ['mit Listenfilter beide', lauf('', { lager: { 'vorlieben.kalender.listen': '{"v":1,"eingeschlossen":{"platforms":["tv"]},"minScore":0}' } }), BEIDE],
    ['mit einem Jahr (Zahl) beide', lauf('', { lager: { 'vorlieben.kalender.listen': '{"v":1,"eingeschlossen":{"years":[2026]},"minScore":0}' } }), BEIDE],
    ['mit Mindestwertung beide', lauf('', { lager: { 'vorlieben.kalender.listen': '{"v":1,"eingeschlossen":{"platforms":[]},"minScore":70}' } }), BEIDE],
    ['mit denselben Schlüsseln ohne Wahl nur der Anfang', lauf('', { lager: { tvAus: '0', ecchiZeigen: '0', 'vorlieben.kalender': '{"favoritesOnly":false}', 'vorlieben.kalender.listen': '{"v":1,"eingeschlossen":{"platforms":[]},"minScore":0,"ohneWertungAus":false}' } }), ANFANG],
    ['hinter dem Panel einer Titelseite nur der Anfang, auch mit Filter', lauf('#/woche?t=21', { pfad: '/t/21/', titelStart: 21, lager: { tvAus: '1' } }), `ak-umleitung,${ANFANG}`],
    ['eine andere Ansicht holt ihn nie', lauf('#/monat', { lager: { tvAus: '1' } }), 'meta,titles-core,releases,events false'],
    ['ist die Woche nicht geteilt, kennt es keinen Rest', lauf('#/woche?fav=1', { geteilt: false }), ANFANG],
  ]
  for (const [name, ist, s] of soll) pruefe(name, ist === s, ist)
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) zum Rest der Woche verletzt.` : '\nRest der Woche: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
