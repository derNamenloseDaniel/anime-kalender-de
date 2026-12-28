/**
 * Zusicherungen zur Anzeige beim schnellen Start der Reiter (26.12.2026), am echten Hook `useStartdaten` und an den echten Ansichten auf dem Mini-DOM:
 * 1. News, Entdecken, Saison und „Verpasst?“ stehen ohne eine der drei vollen Dateien; die kommen danach. „Verpasst?“ mit Favoriten holt sie sofort.
 * 2. Scheitern die vollen Dateien, bleibt keine Ladeanzeige für immer stehen.
 * 3. „Verpasst?“ ohne Favoriten sieht aus wie bisher; mit Favoriten sagt die Ansicht nie „nichts verpasst“, solange die Termine fehlen.
 * 4. „Entdecken“: Die Einleitung steht vor dem Pool, bleibt beim Nachladen derselbe Knoten, und ein frühes „Los“ geht nicht verloren.
 * 5. Ein vorab geladenes Paket zeichnet ohne Platzhalter.
 * 6. „News“: Die Meldungen der Kopfdatei stehen sofort, alle übrigen kommen mit dem vollen Datensatz oder auf „Ältere“; zuerst lädt nur das vorderste Kinocover.
 * 7. „News“ aus der geteilten Kopfdatei: Kacheln, neueste Ausgabe und die Zahlen an den Filtern stehen sofort, Kino und übrige Tage folgen nach dem größten Bild.
 * 8. Der Kalender hat sein eigenes Paket: Die Woche holt es selbst, jeder andere Start vor den vollen Dateien; fehlt es noch, steht das Skelett des Starts da.
 * Schnitt und Vorladen prüft `check-ansicht-start.ts`. Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-ansicht-start-anzeige.ts`.
 */
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { act, createElement as h, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Dataset } from '../web/src/lib/data.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { kopfAnsichtBilder } from '../tools/vite-vorladen-bilder.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, loese, type MiniKnoten } from '../tools/mini-dom.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-26'
festeUhr(`${HEUTE}T12:00:00Z`)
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

const speicher = new Map<string, string>()
const lager = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v), removeItem: (k: string) => void speicher.delete(k) }
const titel = (id: number) => ({ id, slug: String(id), titleDe: `Titel ${id}`, format: 'TV', genres: ['Action'], keywords: [], streams: [], coverImage: `https://image.tmdb.org/t/p/w500/${id}.jpg` })
const EINSTIEGE = Array.from({ length: 48 }, (_, i) => ({ id: 900100 + i, n: `T ${900100 + i}`, f: 'TV', y: 2000 + (i % 20), e: 12, g: [i % 4], k: [i % 4], fsk: 12, v: 70, p: [['netflix']], duell: true }))
const MOSAIK = EINSTIEGE.filter((_, i) => i % 2 === 0).map((k) => k.id)
const META = { generatedAt: '2026-12-26T03:00:00Z', genres: ['Action'], keywords: [], titleCount: 7, releaseCount: 1, eventCount: 1, attribution: [], platforms: [] }
/** Zwei Meldungen im Fenster von 14 Tagen, eine davor; die erste mit Cover von TMDB, die zweite mit gekürzter AniList-Adresse. */
const MELDUNGEN = [['2026-12-26', 900011, 'https://image.tmdb.org/t/p/w500/m1.jpg'], ['2026-12-20', 900012, 'medium/m2.jpg'], ['2026-11-02', 900013, 'https://image.tmdb.org/t/p/w500/m3.jpg']].map(([am, titelId, cover]) => ({ am, titelId, cover, titel: `Titel ${titelId}`, slug: String(titelId), meldungen: [{ art: 'neu', platform: 'netflix', belege: [{ url: titelId === 900013 ? 'https://x.test/einzeln' : 'https://x.test/sammel', name: 'x.test' }] }] }))
/** Wie `MELDUNGEN`, die neueste mit Termin, Rang und Banner: Sie steht groß oben (`aufmacherAus`). */
const MIT_KACHEL = MELDUNGEN.map((e, i) => (i ? e : { ...e, beliebt: 40, banner: 'https://image.tmdb.org/t/p/w500/gross.jpg', meldungen: [{ art: 'angekuendigt', platform: 'netflix', datum: '2027-01-19' }] }))
const spielt = (titleId: number, firstEpisodeDate: string) => ({ slug: `k${titleId}`, titleId, name: 'x', platform: 'kino', releaseType: 'movie', sources: [], schedule: { firstEpisodeDate } })
const DATEIEN: Record<string, unknown> = {
  'meta.json': META,
  'titles-core.json': [titel(900001)],
  'releases.json': [],
  'events.json': [{ id: 'e1', releaseSlug: 'r1', titleId: 900001, date: '2026-12-20', platform: 'crunchyroll', releaseType: 'weekly', name: 'Titel 900001', episode: 3 }],
  'titles.json': EINSTIEGE.map((k) => titel(k.id)),
  'news.json': MELDUNGEN,
  'news-kopf.json': { news: MELDUNGEN.slice(0, 2), titles: [titel(900001)], releases: [{ slug: 'k', titleId: 900001, name: 'x', platform: 'kino', releaseType: 'movie', sources: [], schedule: { firstEpisodeDate: '2026-12-20' } }] },
  'entdecken-kopf.json': { titles: MOSAIK.map(titel), releases: [] },
  'saison-kopf.json': { stand: HEUTE, saison: { jahr: 2026, saison: 'FALL' }, titles: [], releases: [] },
  'woche-start.json': { von: '2026-12-21', bis: '2026-12-27', titles: [titel(900001)], releases: [], events: [] },
  'empfehlung.json': { pool: 48, genres: ['Action', 'Comedy', 'Drama', 'Sport'], keywords: ['a', 'b', 'c', 'd'], einstiege: EINSTIEGE, reihe: {} },
}
const VOLLE = ['titles-core.json', 'releases.json', 'events.json']
let gefragt: string[] = []
/** Über alle Fälle: Eine Kopfdatei wird je Seite einmal geholt und dann gemerkt. */
const jeGefragt = new Set<string>()
let kaputt = false
let fehlt = ''
/** Hält jede Antwort auf, bis der Test sie freigibt. */
let halt: Promise<void> | undefined
Object.assign(globalThis, {
  localStorage: lager,
  sessionStorage: lager,
  location: { hash: '', pathname: '/', search: '', href: 'https://anime-kalender.de/' },
  fetch: async (adresse: string) => {
    const name = String(adresse).split('/').pop()!.split('?')[0]!
    gefragt.push(name)
    jeGefragt.add(name)
    await halt
    const da = DATEIEN[name] !== undefined && !(kaputt && VOLLE.includes(name)) && name !== fehlt
    return { ok: da, status: da ? 200 : 404, json: async () => structuredClone(DATEIEN[name]) }
  },
})
/** Die Takte von `planeNachladen`; der Test löst sie von Hand aus. */
let takte: (() => void)[] = []
const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), localStorage: lager, setInterval: (f: () => void) => takte.push(f), clearInterval: (n: number) => void (takte[n - 1] = () => {}), requestIdleCallback: (f: () => void) => void f(), cancelIdleCallback() {}, location: { hash: '', pathname: '/', href: 'https://anime-kalender.de/' }, dispatchEvent: () => true } as never, () => ({ decode: () => Promise.resolve() }))
/** Wonach die App ihre Bilder sucht. */
const wahlen = new Set<string>()
Object.assign(document, { querySelectorAll: (wahl: string) => wahlen.add(wahl) && [{ complete: true, getBoundingClientRect: () => ({ top: 0, bottom: 10 }) }] })
Object.assign(window, { innerHeight: 800 })
Object.assign(globalThis, { setInterval: (f: () => void) => takte.push(f), clearInterval: (n: number) => void (takte[n - 1] = () => {}) })
/* Bilder gelten als geladen; gesucht wird nach dem Merkmal der frühen (`KACHEL_BILD_WAHL`). */
Object.assign(Object.getPrototypeOf(dom.wurzel), {
  complete: true,
  querySelectorAll(this: MiniKnoten, wahl: string) { return wahl === 'img[data-kachel-bild]' ? this.finde((k) => k.tagName === 'IMG' && k.getAttribute('data-kachel-bild') !== null) : [] },
})

/** Wartet auf das Zeichnen (`requestAnimationFrame`); der Test löst es aus. */
let zeichnungen: (() => void)[] = []
Object.assign(globalThis, { requestAnimationFrame: (f: () => void) => zeichnungen.push(f), cancelAnimationFrame: (n: number) => void (zeichnungen[n - 1] = () => {}) })
const gezeichnet = () => act(async () => { for (let i = 0; i < 2; i++) { const jetzt = zeichnungen; zeichnungen = []; for (const f of jetzt) f() } await new Promise((r) => setImmediate(r)) })

const { useStartdaten } = await import('../web/src/lib/start-daten.ts')
const { paketVorab, SeitenAnsichtLazy } = await import('../web/src/components/SeitenAnsichtLazy.tsx')
const { lazyMitRueckfall } = await import('../web/src/components/lazy-mit-rueckfall.tsx')
const { VerpasstView } = await import('../web/src/components/verpasst/VerpasstView.tsx')
const { VerpasstLeer } = await import('../web/src/components/verpasst/VerpasstLeer.tsx')
const { default: EmpfehlungView } = await import('../web/src/components/empfehlung/EmpfehlungView.tsx')
const { baueDataset } = await import('../web/src/lib/data.ts')
const { metaDataset } = await import('../web/src/lib/routen-daten.ts')
const geladen = (datei: string) => module.some((u) => u.includes(`/components/${datei}`))
const bis = async (da: () => boolean) => { for (let i = 0; i < 1500 && !da(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 10)) }) }

/* Ein eigener Prozess: Der Pool wird einmal je Seite geholt, ein Fehler bliebe für alle folgenden Fälle. */
if (process.argv[2] === 'pool-fehlt') {
  fehlt = 'empfehlung.json'
  const wurzel = createRoot(dom.wurzel as never)
  await act(async () => wurzel.render(h(EmpfehlungView, { data: { ...baueDataset(MOSAIK.map(titel) as never, [], [], META as never), teil: true as const } })))
  await act(async () => { for (const f of [...takte]) f() })
  await bis(() => dom.wurzel.textContent.includes('nicht'))
  console.log(`FEHLERBILD ${dom.wurzel.textContent}`)
  process.exit(0)
}

/* Eigene Prozesse: Hier hat noch niemand das Paket des Kalenders geladen. */
if (process.argv[2]?.startsWith('kalender')) {
  const { KalenderBereichLazy, kalenderVorab } = await import('../web/src/components/kalender/KalenderBereichLazy.tsx')
  const { WochenSkelett } = await import('../web/src/components/StartGeruest.tsx')
  const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
  const nichts = () => undefined
  const zeige = () => renderToStaticMarkup(h(KalenderBereichLazy, { data: baueDataset([], [], [], META as never), route: { view: 'woche', date: HEUTE, filters: EMPTY_FILTERS } as never, navigate: nichts, events: [], favorites: new Set<number>(), hidden: new Set<number>(), onToggleFavorite: nichts, onToggleHidden: nichts, tvAn: true, setTvAn: nichts, termine: { alle: [], sichtbar: [] } }))
  const da = () => module.some((u) => u.includes('/components/kalender/KalenderBereich.tsx'))
  if (process.argv[2] === 'kalender-skelett') {
    const ohne = zeige()
    await kalenderVorab()
    const mit = zeige()
    console.log(`KALENDER ${JSON.stringify({ skelett: ohne.includes(renderToStaticMarkup(h(WochenSkelett))), danach: mit.includes('animate-pulse'), woche: mit.includes(`data-datum="${HEUTE}"`) })}`)
    process.exit(0)
  }
  if (process.argv[2] === 'kalender-ohne-woche') fehlt = 'woche-start.json'
  const vorher = da()
  let stand: ReturnType<typeof useStartdaten> | undefined
  let zuerst: boolean | undefined
  const Probe = () => { stand = useStartdaten({ view: 'woche', date: HEUTE, filters: {} } as never, HEUTE); if (stand.data) zuerst ??= da(); return null }
  const wurzel = createRoot(dom.wurzel as never)
  await act(async () => wurzel.render(h(Probe)))
  await bis(() => stand?.data !== undefined)
  console.log(`KALENDER ${JSON.stringify({ vorher, zuerst, voll: VOLLE.filter((d) => gefragt.includes(d)).length })}`)
  process.exit(0)
}

/** Der Hook allein, ohne eine Ansicht zu zeichnen. */
const holtSelbst = async (view: 'abo' | 'news' | 'verpasst', datei: string) => {
  let stand: ReturnType<typeof useStartdaten> | undefined
  const Probe = () => { stand = useStartdaten({ view, date: HEUTE, filters: {} } as never, HEUTE); return null }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Probe)))
  await bis(() => stand?.data !== undefined)
  pruefe(`${view}: der Start holt das Paket selbst, nicht erst das Zeichnen`, geladen(datei) && stand?.data !== undefined, [geladen(datei), stand?.data !== undefined])
  await act(async () => wurzel.unmount())
}

console.log('\nDas Paket der Ansicht')
await fehltMeta()
pruefe('mit den vollen Dateien kommt das Paket des Kalenders, bevor jemand hinwechselt', geladen('kalender/KalenderBereich.tsx'))
{
  const vorher = geladen('SeitenAnsicht.tsx')
  await paketVorab('datenbank')
  await paketVorab('woche')
  await paketVorab('monat')
  pruefe('Kalender und Datenbank laden kein Paket einer anderen Ansicht', !geladen('SeitenAnsicht.tsx') && !geladen('NewsView.tsx') && !geladen('DatenbankBereich.tsx'))
  await holtSelbst('verpasst', 'verpasst/VerpasstLeer.tsx')
  const bild = (favoriten: number[]) => renderToStaticMarkup(h(SeitenAnsichtLazy, { route: { view: 'verpasst', date: HEUTE } as never, ersetze() {}, data: metaDataset(META as never), favorites: new Set(favoriten), oeffne() {} }))
  pruefe('„Verpasst?“ ohne Favoriten: nur das kleine Paket ist da', bild([]).includes('Markiere Titel') && bild([900001]).includes('data-ladeplatz') && !bild([900001]).includes('verpasst-titel'), [bild([]).slice(0, 80), bild([900001]).slice(0, 80)])
  pruefe('(vorher war keins geladen)', !vorher)
}

/* Die übrigen einmal vorab: Der Hook wartet auf sie, der erste Import dauert unter Node Sekunden. */
/** Zuerst von allen: `meta.json` wird je Seite nur einmal geholt. */
async function fehltMeta(): Promise<void> {
  fehlt = 'meta.json'
  const warnung = console.warn
  console.warn = () => {}
  const Probe = () => { useStartdaten({ view: 'verpasst', date: HEUTE, filters: {} } as never, HEUTE); return null }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Probe)))
  await bis(() => VOLLE.every((d) => gefragt.includes(d)))
  pruefe('fehlt meta.json, läuft der volle Weg an', VOLLE.every((d) => gefragt.includes(d)), gefragt)
  await act(async () => wurzel.unmount())
  await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
  console.warn = warnung
  fehlt = ''
}
await holtSelbst('abo', 'SeitenAnsicht.tsx')
await holtSelbst('news', 'NewsView.tsx')
for (const v of ['news', 'saison', 'entdecken', 'verpasst', 'abo'] as const) await paketVorab(v)
await (await import('../web/src/components/news-spaet-lazy.tsx')).newsSpaetVorab()

const runde = () => act(async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)) })
const bilderFertig = () => act(async () => { for (const f of [...takte]) f(); await new Promise((r) => setImmediate(r)) })
type Stand = ReturnType<typeof useStartdaten>

/** Mountet den Hook auf der Adresse; `nachher` läuft, bevor er wieder abgebaut wird. */
async function starte(view: string, nachher: (stand: () => Stand, wechsle: (r: object) => Promise<void>) => Promise<void>, title?: number): Promise<void> {
  gefragt = []
  takte = []
  wahlen.clear()
  let stand: Stand | undefined
  let route = { view, title, date: HEUTE, filters: {} } as never
  const Probe = () => { stand = useStartdaten(route, HEUTE); return null }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Probe)))
  await runde()
  await nachher(() => stand!, async (r) => {
    route = { date: HEUTE, filters: {}, ...r } as never
    await act(async () => wurzel.render(h(Probe)))
    await runde()
  })
  await act(async () => wurzel.unmount())
}
const volle = () => VOLLE.filter((d) => gefragt.includes(d)).length

console.log('\nStart der Reiter')
for (const [view, datei] of [['news', 'news-kopf.json'], ['entdecken', 'entdecken-kopf.json'], ['saison', 'saison-kopf.json'], ['verpasst', 'meta.json']] as const) {
  await starte(view, async (stand) => {
    pruefe(`${view}: die Ansicht hat Daten aus ${datei}, keine volle Datei ist angefragt`, stand().data?.teil === true && stand().voll === undefined && jeGefragt.has(datei) && volle() === 0, gefragt)
    await bilderFertig()
    await runde()
    pruefe(`${view}: gewartet wird auf die Bilder der Ansicht`, view === 'verpasst' || [...wahlen].join() === 'main img', [...wahlen])
    pruefe(`${view}: nach den Bildern kommen die vollen Dateien und lösen den Ausschnitt ab`, volle() === 3 && stand().voll !== undefined && stand().data === stand().voll && stand().data?.teil === undefined, [gefragt, takte.length])
  })
}
await starte('news', async (stand) => {
  pruefe('ein Titel in der Adresse: sofort alles, die Kopfdatei nicht', volle() === 3 && !gefragt.includes('news-kopf.json') && stand().voll !== undefined, gefragt)
}, 900001)
await starte('news', async (stand) => {
  pruefe('News trägt Titel und Kino-Releases der Kopfdatei', stand().data?.titleById.has(900001) === true && stand().data?.releasesByTitle.get(900001)?.[0]?.slug === 'k' && stand().data?.meta.titleCount === 7)
  pruefe('… und die Meldungen, die gekürzte Cover-Adresse ergänzt', stand().data?.news?.map((n) => `${n.titelId} ${n.cover}`).join() === '900011 https://image.tmdb.org/t/p/w500/m1.jpg,900012 https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/m2.jpg', stand().data?.news)
})
for (const [was, r] of [['ein geöffneter Titel', { view: 'news', title: 900001 }], ['der Wechsel zur Saison', { view: 'saison' }]] as const) {
  await starte('news', async (stand, wechsle) => {
    const vorher = volle()
    await wechsle(r)
    pruefe(`${was} holt sofort die vollen Dateien, ohne auf Bilder zu warten`, vorher === 0 && volle() === 3 && stand().voll !== undefined, [vorher, gefragt])
  })
}
speicher.set('favorites', '[900001]')
await starte('verpasst', async (stand) => {
  pruefe('„Verpasst?“ mit Favoriten: die vollen Dateien ohne Warten auf Bilder', volle() === 3 && stand().voll !== undefined, gefragt)
})
speicher.clear()

console.log('\nFehler')
{
  const warnung = console.warn
  console.warn = () => {}
  kaputt = true
  speicher.set('favorites', '[900001]')
  await starte('verpasst', async (stand) => {
    pruefe('„Verpasst?“ mit Favoriten: keine Daten und ein Fehler, die App zeigt „Erneut versuchen“', stand().data === undefined && stand().error !== undefined, [stand().data !== undefined, stand().error])
  })
  speicher.clear()
  for (const [view, bleibt] of [['verpasst', true], ['news', true], ['entdecken', false]] as const) {
    await starte(view, async (stand) => {
      await bilderFertig()
      await runde()
      pruefe(`${view}${view === 'verpasst' ? ' ohne Favoriten' : ''}: ${bleibt ? 'bleibt stehen' : 'zeigt den Fehler (die Duelle hätten keine Bilder)'}`, stand().error !== undefined && (stand().data !== undefined) === bleibt, [stand().data !== undefined, stand().error])
    })
  }
  kaputt = false
  console.warn = warnung
}

console.log('\n„Verpasst?“')
{
  const voll = baueDataset(DATEIEN['titles-core.json'] as never, [], DATEIEN['events.json'] as never, META as never)
  const zeige = (data: Dataset, favoriten: number[]) => renderToStaticMarkup(h(VerpasstView, { data, favorites: new Set(favoriten), oeffne() {} }))
  const leer = renderToStaticMarkup(h(VerpasstLeer))
  pruefe('ohne Favoriten: dasselbe HTML wie die volle Ansicht', leer === zeige(voll, []) && leer.includes('Markiere Titel mit dem Stern'), leer.slice(0, 200))
  const ausschnitt = zeige(metaDataset(META as never), [900001])
  pruefe('mit Favoriten und erst `meta.json`: Überschrift und Ladeplatz, kein „nichts verpasst“', ausschnitt.includes('Folge verpasst?') && ausschnitt.includes('data-ladeplatz') && !ausschnitt.includes('<p class="mt-6'), ausschnitt)
  pruefe('ohne Favoriten und erst `meta.json`: der Satz, kein Ladeplatz', zeige(metaDataset(META as never), []) === leer)
  pruefe('Überschrift und Einleitung im Wortlaut', leer.replace(/<[^>]*>/g, '').startsWith('Folge verpasst? – deine FavoritenErschienen, aber noch nicht gesehen.'))
  const liste = zeige(voll, [900001])
  pruefe('mit dem vollen Datensatz: die Liste, kein Ladeplatz', liste.includes('Titel 900001') && !liste.includes('data-ladeplatz'))
  pruefe('mit Favoriten ohne Verpasstes: der Satz wie bisher', zeige(voll, [900077]).includes('<p class="mt-6') && !zeige(voll, [900077]).includes('data-ladeplatz'))
}

console.log('\n„News“')
{
  const { NewsView } = await import('../web/src/components/NewsView.tsx')
  const { useGemerkteZahl } = await import('../web/src/lib/reiter-stelle.ts')
  Object.assign(globalThis, { ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } })
  const FILME = [titel(900001), titel(900002), titel(900003)]
  const KINO = [spielt(900001, '2026-12-20'), spielt(900002, '2026-12-28'), spielt(900003, '2027-01-04')]
  const voll = () => baueDataset(FILME as never, KINO as never, [], META as never)
  const ausschnitt = (mehr: object = {}) => ({ ...voll(), teil: true as const, news: structuredClone(MELDUNGEN.slice(0, 2)) as never, ...mehr })
  const bilder = () => dom.wurzel.finde((k) => k.tagName === 'IMG').map((b) => (b.getAttribute('src') ?? '').split('/').pop())
  const steht = (id: number) => dom.wurzel.textContent.includes(`Titel ${id}`)
  const zeichne = async (data: Dataset, nachher: (neu: (d: Dataset) => Promise<void>) => Promise<void>) => {
    gefragt = []
    takte = []
    const wurzel = createRoot(dom.wurzel as never)
    const neu = async (d: Dataset) => { await act(async () => wurzel.render(h(NewsView, { data: d, oeffne() {} }))); await runde() }
    await neu(data)
    await nachher(neu)
    await act(async () => wurzel.unmount())
  }
  const aeltere = () => dom.wurzel.finde((k) => k.tagName === 'BUTTON' && k.textContent.includes('Ältere')).at(0) as MiniKnoten | undefined
  /* „Ältere“ überlebt den Wechsel des Reiters (`reiter-stelle.ts`), hier also auch den nächsten Fall. */
  const vergissAeltere = async () => {
    let zurueck = () => {}
    const wurzel = createRoot(dom.wurzel as never)
    const Zaehler = () => {
      const [tage, mehr] = useGemerkteZahl('news-tage', 0)
      zurueck = () => mehr(-tage)
      return null
    }
    await act(async () => wurzel.render(h(Zaehler)))
    await act(async () => zurueck())
    await act(async () => wurzel.unmount())
  }
  /* Zuerst der Ausfall: `loadNews` merkt sich nur eine gelungene Antwort. */
  fehlt = 'news.json'
  const warnung = console.warn
  console.warn = () => {}
  await zeichne(ausschnitt(), async (neu) => {
    await neu(voll())
    await bis(() => gefragt.includes('news.json'))
    await act(async () => { await new Promise((r) => setTimeout(r, 50)) })
    pruefe('scheitert news.json, bleiben die Meldungen der Kopfdatei stehen', gefragt.includes('news.json') && steht(900011) && steht(900012), dom.wurzel.textContent.slice(0, 200))
  })
  await zeichne(ausschnitt({ news: structuredClone(MELDUNGEN) as never }), async () => {
    const vorher = [...gefragt]
    for (let i = 0; i < 4; i++) await act(async () => klicke(dom.wurzel, aeltere() ?? dom.wurzel))
    await bis(() => gefragt.includes('news.json'))
    pruefe('„Ältere“ holt news.json, auch ohne den vollen Datensatz, und zeigt, was schon da ist', vorher.length === 0 && gefragt.includes('news.json') && steht(900013), [vorher, gefragt])
  })
  await zeichne(ausschnitt({ news: structuredClone(MELDUNGEN) as never }), async () => {
    await bis(() => gefragt.includes('news.json'))
    pruefe('wer „Ältere“ offen hatte, sieht sie nach der Rückkehr wieder', gefragt.includes('news.json') && steht(900013), gefragt)
  })
  await vergissAeltere()
  console.warn = warnung
  fehlt = ''
  await zeichne(ausschnitt({ news: structuredClone(MIT_KACHEL.slice(0, 2)) as never }), async (neu) => {
    pruefe('die große Kachel und die neueste Ausgabe stehen im ersten Bild, news.json ist nicht angefragt', dom.wurzel.textContent.startsWith('Freu dich drauf') && dom.wurzel.textContent.split('Titel 900011').length === 3 && dom.wurzel.textContent.includes('noch 24 Tage') && gefragt.length === 0, [dom.wurzel.textContent.slice(0, 200), gefragt])
    pruefe('… die älteren Ausgaben warten auf ihr Bild', !steht(900012) && dom.wurzel.textContent.includes('Im Kino'))
    pruefe('zuerst lädt nur das Banner der großen Kachel', bilder().join() === 'gross.jpg', bilder())
    const erstes = dom.wurzel.finde((k) => k.tagName === 'IMG')[0]!
    pruefe('… mit hohem Vorrang, ohne `lazy` und mit dem Merkmal', (erstes.getAttribute('fetchpriority') ?? erstes.getAttribute('fetchPriority')) === 'high' && erstes.getAttribute('loading') === null && erstes.getAttribute('data-kachel-bild') === '')
    await bilderFertig()
    pruefe('fertig geladen, aber noch nicht gezeichnet: die übrigen warten eine Prüfung länger', bilder().length === 1, bilder())
    await bilderFertig()
    pruefe('danach die ältere Ausgabe, die Kinofilme und die Bilder der Liste, alle `lazy`', steht(900012) && bilder().join() === 'gross.jpg,m1.jpg,900001.jpg,900002.jpg,900003.jpg,m2.jpg' && dom.wurzel.finde((k) => k.tagName === 'IMG').slice(1).every((k) => k.getAttribute('loading') === 'lazy' && k.getAttribute('data-kachel-bild') === null), bilder())
    const zeile = dom.wurzel.finde((k) => k.tagName === 'IMG').at(-1)
    await neu(voll())
    await bis(() => aeltere() !== undefined)
    pruefe('mit dem vollen Datensatz kommen alle Meldungen; was schon stand, bleibt derselbe Knoten', gefragt.join() === 'news.json' && aeltere() !== undefined && !steht(900013) && dom.wurzel.finde((k) => k.tagName === 'IMG').at(-1) === zeile, gefragt)
  })
  const nurCover = structuredClone(MIT_KACHEL.slice(0, 2)).map((e, i) => (i ? e : { ...e, banner: undefined }))
  await zeichne(ausschnitt({ news: nurCover as never }), async () => {
    const kachel = () => dom.wurzel.finde((k) => k.tagName === 'IMG' && (k.getAttribute('src') ?? '').endsWith('/m1.jpg') && (k.getAttribute('sizes') ?? '').includes('180px'))
    const erstes = kachel()[0]!
    const zuerst = [kachel().length, erstes.getAttribute('sizes')]
    const vorgeladen = kopfAnsichtBilder({ news: { titles: [], releases: [], news: nurCover as never } }, HEUTE).news![0]![1]
    await gezeichnet()
    pruefe('große Kachel ohne Banner: zuerst nur das leichte Cover, wie vorgeladen; das scharfe liegt darüber, sobald es gezeichnet ist, vor den übrigen Bildern', zuerst[0] === 1 && zuerst[1] === vorgeladen.sizes && erstes.getAttribute('src') === vorgeladen.src && kachel().length === 2 && kachel()[0] === erstes && kachel()[1]!.getAttribute('sizes') === '180px' && bilder().length === 2, [zuerst, vorgeladen, kachel().map((k) => k.getAttribute('sizes')), bilder()])
    const weg = () => kachel().map((k) => (k as unknown as { hidden?: boolean }).hidden === true)
    const vorFehler = weg()
    await act(async () => void loese(kachel()[1]!, 'error', kachel()[1]!))
    pruefe('… kommt das scharfe nicht an, verschwindet es und das leichte bleibt', vorFehler.join() === 'false,false' && weg().join() === 'false,true', [vorFehler, weg()])
  })
  await zeichne(ausschnitt(), async () => {
    pruefe('ohne große Kachel wartet nichts: alle Ausgaben und Bilder sofort', steht(900011) && steht(900012) && bilder().join() === 'm1.jpg,900001.jpg,900002.jpg,900003.jpg,m2.jpg', bilder())
    pruefe('… und „Was sich getan hat“ steht einmal, als erste Überschrift', dom.wurzel.textContent.startsWith('Was sich getan hat') && dom.wurzel.textContent.split('Was sich getan hat').length === 2, dom.wurzel.textContent.slice(0, 120))
    const filter = dom.wurzel.finde((k) => k.tagName === 'BUTTON' && k.textContent.startsWith('Neu auf Deutsch')).at(0)!
    await act(async () => klicke(dom.wurzel, filter))
    pruefe('mit Filter stehen nur die Meldungen da, kein Kino', steht(900011) && steht(900012) && !dom.wurzel.textContent.includes('Im Kino'))
  })
  await zeichne({ ...voll(), teil: true as const }, async () => {
    await bis(() => steht(900011))
    pruefe('trägt die Kopfdatei keine Meldungen (alter Stand), kommen sie aus news.json', steht(900011) && steht(900012), dom.wurzel.textContent.slice(0, 120))
    await bilderFertig()
    await bilderFertig()
    const liste = dom.wurzel.finde((k) => k.tagName === 'IMG').filter((k) => /\/m\d\.jpg$/.test(k.getAttribute('src') ?? '')).map((k) => `${k.getAttribute('src')} ${k.getAttribute('sizes')}`)
    pruefe('… mit ergänzter Cover-Adresse in der Größe der Zeile', liste.join() === 'https://image.tmdb.org/t/p/w92/m1.jpg 40px,https://s4.anilist.co/file/anilistcdn/media/anime/cover/small/m2.jpg 40px', liste)
    const { istSammelartikel } = await import('../web/src/lib/sammel-belege.ts')
    pruefe('… und die Sammelartikel sind gemerkt', istSammelartikel('https://x.test/sammel') && !istSammelartikel('https://x.test/einzeln'))
  })
  console.log('\n„News“ aus der geteilten Kopfdatei')
  /* Fenster: 26.12. groß und neueste Ausgabe, 24.12. nur im Rest. Der große Titel meldete schon am 20.12.: Der Eintrag liegt im Anfang, sein Tag ist dort aber unvollständig. */
  const alt = { ...structuredClone(MELDUNGEN[1]!), am: '2026-12-20', titelId: 900015, titel: 'Titel 900015' }
  const ganz = [structuredClone(MIT_KACHEL[0]!), { ...structuredClone(MELDUNGEN[1]!), am: '2026-12-24' }, alt]
  const erst = { von: HEUTE, bis: '2026-12-27', ab: '2026-12-26', zahlen: [{ tag: '2026-12-26', offen: { angekuendigt: 1 } }, { tag: '2026-12-24', offen: { neu: 1 }, ecchi: { neu: 5 } }, { tag: '2026-12-20', offen: { neu: 1 } }, { tag: '2026-12-01', offen: { neu: 7 } }], kino: 3, plaetze: [0, 2] }
  const anfang = (mehr: object = {}) => ({ ...baueDataset([], [], [], META as never), teil: true as const, news: [ganz[0], alt] as never, newsErst: { ...erst, ...mehr } as never })
  const REST = { titles: FILME, releases: KINO, news: [ganz[1]] }
  const da = (merkmal: string) => dom.wurzel.finde((k) => k.getAttribute(merkmal) !== null).length
  const chips = () => dom.wurzel.finde((k) => k.tagName === 'BUTTON' && k.getAttribute('aria-pressed') !== null).map((k) => k.textContent.trim()).join()
  const chip = (text: string) => dom.wurzel.finde((k) => k.tagName === 'BUTTON' && k.textContent.startsWith(text)).at(0)!
  const mitBild = async (fertig: boolean, f: () => Promise<void>) => { Object.assign(Object.getPrototypeOf(dom.wurzel), { complete: fertig }); await f(); Object.assign(Object.getPrototypeOf(dom.wurzel), { complete: true }) }
  const warnen = console.warn
  console.warn = () => {}
  /* Zuerst der Ausfall: `ganzeNews` merkt sich nur eine gelungene Antwort. */
  delete DATEIEN['news-rest.json']
  await zeichne(anfang(), async () => {
    await gezeichnet()
    await bis(() => steht(900012))
    pruefe('fehlt news-rest.json, trägt news.json (oben schon geladen) alle Tage', gefragt.join() === 'news-rest.json' && steht(900012), gefragt)
  })
  let los = () => {}
  halt = new Promise<void>((f) => (los = f))
  await mitBild(false, () => zeichne(anfang(), async () => {
    await act(async () => klicke(dom.wurzel, chip('Neu auf Deutsch')))
    pruefe('ein Filter holt den Rest, ohne auf das Bild zu warten; bis dahin Ladeplatz statt „noch keine Meldungen“', gefragt.join() === 'news-rest.json' && da('data-ladeplatz') === 1 && !steht(900015) && !dom.wurzel.textContent.includes('Noch keine Meldungen'), [gefragt, dom.wurzel.textContent.slice(0, 200)])
    los()
    await bis(() => steht(900012))
    pruefe('… dann steht die Liste', steht(900012) && da('data-ladeplatz') === 0)
  }))
  halt = undefined
  console.warn = warnen
  DATEIEN['news-rest.json'] = REST
  await mitBild(false, () => zeichne(anfang(), async (neu) => {
    await gezeichnet()
    pruefe('vor dem größten Bild ist nichts weiter angefragt', gefragt.length === 0, gefragt)
    pruefe('die Kachel und die neueste Ausgabe stehen, ein nur teilweise bekannter Tag nicht', steht(900011) && !steht(900012) && !steht(900015) && da('data-ausgabe') === 1)
    pruefe('die Zahlen an den Filtern stimmen schon, ohne Ecchi und ohne Tage vor dem Fenster', chips() === 'Alles,Neu auf Deutsch 2,Angekündigt 1', chips())
    pruefe('statt des Kinos steht sein Platz, für drei Filme', da('data-kino-platz') === 1 && da('data-kino') === 0 && dom.wurzel.finde((k) => k.getAttribute('data-kino-platz') !== null)[0]!.finde((k) => /w-28/.test(k.getAttribute('class') ?? '')).length === 3)
    pruefe('„Ältere“ wartet auf den Rest', aeltere() === undefined)
    const bild = dom.wurzel.finde((k) => k.tagName === 'IMG')[0]!
    await act(async () => { for (const h of bild.hoerer.get('load') ?? []) h.f({}) })
    pruefe('geladen, aber noch nicht gezeichnet: weiter nichts', gefragt.length === 0, gefragt)
    await gezeichnet()
    await bis(() => da('data-kino') === 1)
    pruefe('danach kommen Kino und Zahlen aus dem Rest, die Zahlen bleiben gleich', gefragt.join() === 'news-rest.json' && da('data-kino-platz') === 0 && chips() === 'Alles,Neu auf Deutsch 2,Angekündigt 1', [gefragt, chips()])
    pruefe('… die übrigen Tage warten weiter auf das Bild', da('data-ausgabe') === 1)
    Object.assign(Object.getPrototypeOf(dom.wurzel), { complete: true })
    await bilderFertig()
    await bilderFertig()
    pruefe('… und die übrigen Tage in ihrer Reihenfolge', dom.wurzel.finde((k) => k.getAttribute('data-ausgabe') !== null).map((k) => k.getAttribute('data-ausgabe')).join() === '2026-12-26,2026-12-24,2026-12-20')
    await neu(baueDataset([...FILME, titel(900004)] as never, [...KINO, spielt(900004, '2026-12-30')] as never, [], META as never))
    pruefe('der volle Datensatz geht danach vor: ein Film, den nur er kennt, steht im Kino', steht(900004))
  }))
  await zeichne(anfang({ kino: 0 }), async () => pruefe('ohne Filme kein Platz dafür', da('data-kino-platz') === 0))
  await zeichne(anfang(), async (neu) => {
    await neu(voll())
    await gezeichnet()
    await bis(() => da('data-kino') === 1)
    pruefe('ist der volle Datensatz schneller, kommt das Kino aus ihm', da('data-kino') === 1 && steht(900011))
  })
}

console.log('\n„Entdecken“')
{
  const ausschnitt = { ...baueDataset(MOSAIK.map(titel) as never, [], [], META as never), teil: true as const }
  const voll = baueDataset(DATEIEN['titles-core.json'] as never, [], [], META as never)
  const bilder = () => dom.wurzel.finde((k) => k.tagName === 'IMG').map((b) => /\/(\d+)\.jpg/.exec(b.getAttribute('src') ?? '')?.[1] ?? '')
  const knopf = () => dom.wurzel.finde((k) => k.tagName === 'BUTTON' && k.textContent.includes('Los')).at(0) as MiniKnoten | undefined
  const zeichne = async (nachher: (wurzel: ReturnType<typeof createRoot>) => Promise<void>, data: Dataset) => {
    gefragt = []
    takte = []
    const wurzel = createRoot(dom.wurzel as never)
    await act(async () => wurzel.render(h(EmpfehlungView, { data })))
    await nachher(wurzel)
    await act(async () => wurzel.unmount())
  }
  await zeichne(async () => {}, ausschnitt)
  await bilderFertig()
  pruefe('verlässt jemand die Seite vorher, wird der Pool nicht mehr geholt', gefragt.length === 0, gefragt)
  wahlen.clear()
  await zeichne(async (wurzel) => {
    const zuerst = knopf()
    pruefe('die Einleitung steht vor dem Pool, nichts ist angefragt, auch nicht das Paket der Schritte', zuerst !== undefined && gefragt.length === 0 && !geladen('empfehlung/Duell.tsx'), [gefragt, dom.wurzel.textContent.slice(0, 80)])
    pruefe('zuerst laden nur die zwei Cover, die am Handy ganz im Bild stehen', bilder().filter(Boolean).join() === `${MOSAIK[6]},${MOSAIK[7]}` && bilder().length === 24, bilder())
    await bilderFertig()
    await runde()
    pruefe('fertig geladen, aber noch nicht gezeichnet: die übrigen warten eine Prüfung länger', bilder().filter(Boolean).length === 2, bilder())
    await bilderFertig()
    await runde()
    pruefe('danach kommt der Pool, der Titelbestand noch nicht', gefragt.join() === 'empfehlung.json', gefragt)
    await bis(() => geladen('empfehlung/Duell.tsx'))
    pruefe('… und mit ihm das Paket der Schritte, bevor jemand „Los“ drückt', geladen('empfehlung/Duell.tsx') && geladen('empfehlung/Leinwand.tsx') && geladen('empfehlung/Vorschlaege.tsx'))
    const alle = bilder()
    pruefe('und die übrigen Cover, alle an ihrem Platz', alle.join() === MOSAIK.join(), alle)
    const breiten = dom.wurzel.finde((k) => k.tagName === 'IMG').map((k) => k.getAttribute('srcSet') ?? k.getAttribute('srcset'))
    pruefe('alle Cover nur in der kleinsten Breite', breiten.length === 24 && breiten.every((b, i) => b === `https://image.tmdb.org/t/p/w92/${MOSAIK[i]}.jpg 92w`), breiten.slice(0, 3))
    pruefe('gewartet wird auf die Bilder der Ansicht', [...wahlen].join() === 'main img', [...wahlen])
    const img = dom.wurzel.finde((k) => k.tagName === 'IMG')
    const hoch = img.filter((k) => (k.getAttribute('fetchpriority') ?? k.getAttribute('fetchPriority')) === 'high')
    pruefe('hoher Vorrang, kein `lazy` und das Merkmal nur an den beiden, alle übrigen `lazy`', hoch.length === 2 && hoch.every((k) => k.getAttribute('loading') === null && k.getAttribute('data-kachel-bild') === '') && img.filter((k) => k.getAttribute('loading') === 'lazy').length === 22 && img.filter((k) => k.getAttribute('data-kachel-bild') !== null).length === 2, [hoch.length, img.map((k) => k.getAttribute('loading'))])
    const vorgeladen = kopfAnsichtBilder({ entdecken: { titles: ausschnitt.titles, releases: [] } }, HEUTE).entdecken!.map(([, b]) => `${b.src} ${b.srcSet} ${b.sizes}`)
    const imMosaik = dom.wurzel.finde((k) => k.tagName === 'IMG' && k.getAttribute('data-kachel-bild') !== null).map((b) => `${b.getAttribute('src')} ${b.getAttribute('srcSet') ?? b.getAttribute('srcset')} ${b.getAttribute('sizes')}`)
    pruefe('die beiden sind genau die vorgeladenen Bilder', vorgeladen.length === 2 && vorgeladen.join() === imMosaik.join(), [vorgeladen, imMosaik])
    await act(async () => wurzel.render(h(EmpfehlungView, { data: voll })))
    await runde()
    pruefe('mit dem vollen Datensatz kommt der Titelbestand; Knopf und Reihenfolge der Cover bleiben', gefragt.includes('titles.json') && knopf() === zuerst && bilder().join() === alle.join(), [gefragt, bilder().slice(0, 4), alle.slice(0, 4)])
  }, ausschnitt)
  /* Der Pool ist jetzt gemerkt: Der zweite Lauf hält ihn über den Plan zurück, bis der Test ihn auslöst. */
  await zeichne(async () => {
    await act(async () => klicke(dom.wurzel, knopf()!))
    pruefe('„Los“ vor dem Pool: der Ladehinweis statt der Einleitung', knopf() === undefined && dom.wurzel.textContent.includes('werden vorbereitet'), dom.wurzel.textContent.slice(0, 80))
    await bilderFertig()
    await bis(() => dom.wurzel.finde((k) => k.getAttribute('data-schritt') !== null).length > 0)
    pruefe('… und das erste Duell beginnt, sobald er und das Paket der Schritte da sind', dom.wurzel.finde((k) => k.getAttribute('data-schritt') !== null).length === 1, dom.wurzel.textContent.slice(0, 80))
  }, ausschnitt)
  await zeichne(async () => {
    await runde()
    pruefe('aus dem vollen Datensatz wie bisher: die Einleitung ohne Umweg, alle Cover', knopf() !== undefined && bilder().length === 24, bilder().length)
  }, voll)
}

{
  const r = spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), fileURLToPath(import.meta.url), 'pool-fehlt'], { encoding: 'utf8', timeout: 30000 })
  const bild = /^FEHLERBILD (.*)$/m.exec(r.stdout)?.[1] ?? `ABSTURZ ${r.stderr.slice(-300)}`
  pruefe('fehlt der Pool, sagt die Ansicht es statt der Einleitung', !bild.startsWith('ABSTURZ') && bild.includes('nicht') && !bild.includes('Los'), bild)
}

console.log('\nDer Kalender')
{
  const frage = (was: string): string => {
    const r = spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), fileURLToPath(import.meta.url), was], { encoding: 'utf8', timeout: 60000 })
    return /^KALENDER (.*)$/m.exec(r.stdout)?.[1] ?? `ABSTURZ ${r.stderr.slice(-300)}`
  }
  const start = frage('kalender')
  pruefe('die Woche startet aus ihrer Datei und holt sein Paket selbst, nicht erst das Zeichnen', start === '{"vorher":false,"zuerst":true,"voll":0}', start)
  const ohneWoche = frage('kalender-ohne-woche')
  pruefe('fehlt die Wochendatei, startet er aus den vollen Dateien', ohneWoche === '{"vorher":false,"zuerst":true,"voll":3}', ohneWoche)
  const bild = frage('kalender-skelett')
  pruefe('ist es noch nicht da, steht das Skelett des Starts da, danach die Woche ohne Platzhalter', bild === '{"skelett":true,"danach":false,"woche":true}', bild)
}

console.log('\nWelches Paket zu welcher Adresse gehört')
{
  const voll = baueDataset([titel(900001)] as never, [{ slug: 'k', titleId: 900001, name: 'x', platform: 'kino', releaseType: 'movie', sources: [], schedule: { firstEpisodeDate: '2026-12-20' } }] as never, [], META as never)
  const zeige = (view: string, favoriten: number[] = []) => renderToStaticMarkup(h(SeitenAnsichtLazy, { route: { view, date: HEUTE } as never, ersetze() {}, data: voll, favorites: new Set(favoriten), oeffne() {} }))
  const soll: [string, string][] = [['news', 'data-kino'], ['saison', 'id="saison-titel"'], ['verpasst', 'Markiere Titel mit dem Stern'], ['entdecken', 'class="empf '], ['abo', 'Kalender'], ['quellen', 'Quellen'], ['impressum', 'Impressum'], ['datenschutz', 'Datenschutz']]
  for (const [view, text] of soll) pruefe(`${view}: die Ansicht steht im ersten Bild`, zeige(view).includes(text) && !zeige(view).includes('data-ladeplatz=""><p'), zeige(view).slice(0, 160))
  pruefe('jede Adresse zeigt nur ihre Ansicht', new Set(soll.map(([v]) => zeige(v))).size === soll.length)
  pruefe('Kalender und Datenbank zeichnet die App selbst', ['woche', 'monat', 'datenbank'].every((v) => zeige(v) === ''))
  speicher.set('favorites', '[900001]')
  await paketVorab('verpasst')
  speicher.clear()
  pruefe('„Verpasst?“ mit Favoriten: die volle Ansicht', !zeige('verpasst', [900001]).includes('Markiere Titel') && zeige('verpasst', [900001]).includes('Folge verpasst?'))
  const reiter: unknown[] = []
  const wurzel = createRoot(dom.wurzel as never)
  await act(async () => wurzel.render(h(SeitenAnsichtLazy, { route: { view: 'saison', date: HEUTE } as never, ersetze: (r: unknown) => void reiter.push(r), data: voll, favorites: new Set<number>(), oeffne() {} })))
  klicke(dom.wurzel, dom.wurzel.finde((k) => k.getAttribute('role') === 'tab').at(-1)!)
  await act(async () => wurzel.unmount())
  pruefe('ein Klick auf „Ausblick“ stellt den Reiter der Saison um', JSON.stringify(reiter) === '[{"saison":"ausblick"}]', reiter)
  /* Das Bild der großen Kachel ist genau das vorgeladene (`kopfAnsichtBilder`), sonst lädt es der Browser zweimal. */
  const news = structuredClone(MIT_KACHEL.slice(0, 2)) as never
  const vorgeladen = kopfAnsichtBilder({ news: { titles: voll.titles, releases: voll.releases, news } }, HEUTE).news![0]![1]
  const karte = renderToStaticMarkup(h(SeitenAnsichtLazy, { route: { view: 'news', date: HEUTE } as never, ersetze() {}, data: { ...voll, teil: true, news } as never, favorites: new Set([900012]), oeffne() {} }))
  pruefe('News: die Favoriten kommen bis zur Ansicht', karte.includes('data-news-favoriten') && !zeige('news').includes('data-news-favoriten'))
  pruefe('News: src, srcset und sizes der großen Kachel sind die des vorgeladenen Bilds', karte.includes(`src="${vorgeladen.src}"`) && karte.includes(`srcSet="${vorgeladen.srcSet}"`) && karte.includes(`sizes="${vorgeladen.sizes}"`), vorgeladen)
}

console.log('\nPaket vorab')
{
  const Inhalt = ({ wort }: { wort: string }) => h('p', null, wort)
  const bild = async (vorab: boolean) => {
    const Teil = lazyMitRueckfall<{ wort: string }>(async () => ({ Inhalt }), (m) => m.Inhalt)
    if (vorab) await Teil.vorab()
    return renderToStaticMarkup(h(Suspense, { fallback: 'Platzhalter' }, h(Teil, { wort: 'da' })))
  }
  pruefe('vorab geladen: im ersten Bild steht der Inhalt', (await bild(true)) === '<p>da</p>', await bild(true))
  pruefe('ohne `vorab`: zuerst der Platzhalter', (await bild(false)).includes('Platzhalter'), await bild(false))
  const Kaputt = lazyMitRueckfall<object>(() => Promise.reject(new Error('fehlt')), () => Inhalt as never)
  pruefe('ein Fehlschlag wirft nicht (der Rückfall zeigt sich beim Zeichnen)', (await Kaputt.vorab().then(() => 'gut', () => 'wirft')) === 'gut')
  pruefe('… und gilt nicht als geladen: zuerst der Platzhalter', renderToStaticMarkup(h(Suspense, { fallback: 'Platzhalter' }, h(Kaputt))).includes('Platzhalter'))
}

dom.entferne()
if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-ansicht-start-anzeige: ok (Start, Fehler, „Verpasst?“, „Entdecken“, Paket vorab)')
process.exit(0)
