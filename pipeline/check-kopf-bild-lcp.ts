/**
 * **Titelseite: erst das Banner, dann die großen Dateien** (N-442, 17.12.2026; Befund A-78: Titel-LCP 7,9 s, Banner als CSS-Hintergrund in `w1280`).
 *
 * Geprüft wird:
 * 1. `bannerBild` (web/src/lib/banner-bild.ts): TMDB-Banner als `w780` mit `srcset` `w780`/`w1280` und der Panelbreite als `sizes`; AniList-Banner unverändert.
 * 2. `KopfGrund` (web/src/components/detail/kopf-bild.tsx) als Markup: ein `<img>` mit `fetchpriority="high"`, `alt=""`, Zuschnitt `object-cover`
 *    mit `50% 30%` (wie der alte Hintergrund), kein `background-image` mehr; ohne Banner das Cover unscharf, ohne beides kein Bild.
 * 3. Die Reihenfolge der Anforderungen (Attrappe für `fetch` und Uhr): `titles.json`, `synonyme.json`, `cartoons.json` warten bei offenem Panel
 *    auf das Kopfbild, höchstens `KOPF_BILD_FRIST_MS` (Fall knapp darunter und genau an der Frist); ohne Panel sofort; `franchises.json` wartet,
 *    bis das echte `KopfGrund`-Bild sein `load` meldet; danach wartet niemand mehr.
 * 4. Offenes Panel, N-640 (Titel-LCP: 1,3 MB `titles.json`, Synonyme und Cartoons lagen vor den Kachelbildern, weil die Liste erst mit ihnen stand): Die großen Dateien
 *    warten nach dem Kopfbild auch auf die Bilder der Liste (Plan, Takt von Hand ausgelöst); die Liste steht bis dahin aus `datenbank-kopf.json` (nur Vorgabe, nur
 *    heute, `kopfListeMoeglich`, `ladeKopfListe`); `franchises.json` wartet mit, solange sie eingeplant sind (`erwarteGrosse`, `nachGrossen`).
 * Aufruf: `npx tsx pipeline/check-kopf-bild-lcp.ts`; Tor: `tools/check-logic-liste.txt`.
 */
import { act, createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import type { AppRoute } from '../web/src/lib/router.ts'

ignoriereCss()
const { bannerBild, PANEL_BILD_SIZES } = await import('../web/src/lib/banner-bild.ts')
const { KopfGrund } = await import('../web/src/components/detail/kopf-bild.tsx')
const { KOPF_BILD_FRIST_MS, erwarteGrosse, gibGrosseFrei, kopfBildFertig, nachGrossen, nachKopfBild } = await import('../web/src/lib/kopf-bild-signal.ts')
const { kopfBildZuerst, kopfListeMoeglich, ladeKopfListe, planeNachListe } = await import('../web/src/lib/datenbank-nach-kopf.ts')
const { loadAllTitles, loadFranchisesNachTiteln } = await import('../web/src/lib/data.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')

let verletzt = 0
let gesamt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gesamt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const tmdb = (w: string) => `https://image.tmdb.org/t/p/${w}/2NNKYsWXoO9w8fMctWX7utqyh95.jpg`
const anilist = 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/21-wf37VakJmZqs.jpg'
const cover = 'https://image.tmdb.org/t/p/w500/dB4EDhre2dsC2kxYDavyKWqLQwi.jpg'

console.log('\nbannerBild: Handybreite zuerst, breite Schirme w1280:')
const b = bannerBild(tmdb('w1280'))
pruefe('TMDB w1280: src w780', b.src === tmdb('w780'), b)
pruefe('TMDB w1280: srcset w780 780w, w1280 1280w', b.srcSet === `${tmdb('w780')} 780w, ${tmdb('w1280')} 1280w`, b)
pruefe('sizes = Panelbreite (512 px), am Handy 260 px', b.sizes === '(min-width: 512px) 512px, 260px' && PANEL_BILD_SIZES === b.sizes, b)
/** Die Datei, die der Browser nimmt: die kleinste, die `sizes` × Dichte deckt (HTML-Norm, „select an image source“), sonst die größte. */
const gewaehlt = (breite: number, dichte: number): number => {
  const px = breite >= 512 ? 512 : Number(/, (\d+)px$/.exec(b.sizes ?? '')?.[1])
  const stufen = [...(b.srcSet ?? '').matchAll(/ (\d+)w/g)].map((m) => Number(m[1]))
  return stufen.find((w) => w >= px * dichte) ?? Math.max(...stufen)
}
for (const [breite, dichte, soll] of [[360, 3, 780], [390, 3, 780], [430, 3, 780], [412, 2.625, 780], [412, 3.5, 1280], [1280, 1, 780], [1280, 2, 1280]] as const)
  pruefe(`Fenster ${breite} px, Dichte ${dichte}: w${soll}`, gewaehlt(breite, dichte) === soll, gewaehlt(breite, dichte))
pruefe('TMDB w300 gespeichert: dieselben zwei Breiten', bannerBild(tmdb('w300')).src === tmdb('w780'), bannerBild(tmdb('w300')))
pruefe('AniList-Banner: unverändert, ohne srcset', JSON.stringify(bannerBild(anilist)) === JSON.stringify({ src: anilist }), bannerBild(anilist))
pruefe('kein Banner: leer', JSON.stringify(bannerBild(undefined)) === '{}' && JSON.stringify(bannerBild('')) === '{}')

console.log('\nKopfGrund: <img> statt CSS-Hintergrund:')
/* Der Server-Renderer stellt für ein Bild mit hohem Vorrang ein `<link rel="preload">` voran; die App rendert nur im Browser, geprüft wird der Kasten. */
const mitBanner = renderToStaticMarkup(h(KopfGrund, { banner: tmdb('w1280'), cover })).replace(/^<link [^>]*\/>/, '')
const img = /<img [^>]*>/.exec(mitBanner)?.[0] ?? ''
pruefe('Banner: genau ein <img>', (mitBanner.match(/<img /g) ?? []).length === 1, mitBanner)
pruefe('Banner: fetchpriority="high"', img.includes('fetchPriority="high"') || img.includes('fetchpriority="high"'), img)
pruefe('Banner: src w780, srcset mit w1280, sizes', img.includes(`src="${tmdb('w780')}"`) && img.includes(`${tmdb('w1280')} 1280w`) && img.includes('sizes="(min-width: 512px) 512px, 260px"'), img)
pruefe('Banner: alt="" (Schmuck, Kasten aria-hidden)', img.includes('alt=""') && mitBanner.startsWith('<div aria-hidden="true"'), mitBanner)
pruefe('Banner: Zuschnitt wie vorher (object-cover, 50% 30%), volle Fläche', /class="size-full object-cover object-\[50%_30%\]"/.test(img), img)
pruefe('Banner: kein CSS-Hintergrund mehr, nicht lazy', !mitBanner.includes('background-image') && !img.includes('loading='), mitBanner)
pruefe('Banner: scharf (inset-0, kein blur)', /^<div aria-hidden="true" class="pointer-events-none absolute inset-0">/.test(mitBanner) && !mitBanner.includes('blur('), mitBanner)
const ohneBanner = renderToStaticMarkup(h(KopfGrund, { banner: undefined, cover }))
pruefe('ohne Banner: Cover unverändert als <img>, ohne srcset', ohneBanner.includes(`src="${cover}"`) && !ohneBanner.includes('srcSet') && !ohneBanner.includes('srcset'), ohneBanner)
pruefe('ohne Banner: unscharf über den Rand hinaus (inset -24 px, blur)', ohneBanner.includes('inset-[-24px]') && ohneBanner.includes('[filter:blur(22px)_saturate(1.1)]'), ohneBanner)
const leer = renderToStaticMarkup(h(KopfGrund, { banner: undefined, cover: undefined }))
pruefe('weder Banner noch Cover: kein <img>', !leer.includes('<img'), leer)

console.log('\nkopfBildZuerst: nur bei offenem Titel, den der Kern kennt:')
const voll = { titleById: new Map([[21, {}]]) } as unknown as Dataset
const route = (title?: number) => ({ view: 'datenbank', title }) as unknown as AppRoute
/** Die Adresse in der Vorgabe der Kopfdatei (keine Filter, Relevanz). */
const vorgabe = (title?: number, mehr: object = {}) => ({ view: 'datenbank', title, filters: EMPTY_FILTERS, sort: undefined, ...mehr }) as unknown as AppRoute
pruefe('Titel im Kern: Kopfbild zuerst', kopfBildZuerst(route(21), voll) === true)
pruefe('Titel nicht im Kern (Panel braucht die Dateien selbst): sofort', kopfBildZuerst(route(22), voll) === false)
pruefe('kein Titel offen: sofort', kopfBildZuerst(route(undefined), voll) === false)
pruefe('Kern noch nicht da: sofort', kopfBildZuerst(route(21), undefined) === false)

/*
 * Ab hier: Attrappe für fetch und Uhr. Reihenfolge der Fälle ist Absicht — das Zeichen gilt einmal je Seitenaufruf. Die Antwort 404 lässt
 * `gemerkt` die Zusage fallen (`lade-neuversuch.ts`), so fragt der nächste Fall dieselbe Datei neu an; `antworten` liefert echte Inhalte.
 */
const gefragt: string[] = []
let antworten: Record<string, unknown> = {}
const echtFetch = globalThis.fetch
globalThis.fetch = (async (a: unknown) => {
  const name = /data\/([\w-]+)\.json/.exec(String(a))?.[1] ?? String(a)
  gefragt.push(name)
  return name in antworten ? new Response(JSON.stringify(antworten[name]), { status: 200 }) : new Response('', { status: 404 })
}) as typeof fetch
const uhr = attrappeUhr()
const g = globalThis as unknown as Record<string, unknown>
const [echtSetTimeout, echtClearTimeout] = [g.setTimeout, g.clearTimeout]
g.setTimeout = uhr.setTimeout
g.clearTimeout = uhr.clearTimeout
const ruhe = () => new Promise<void>((f) => setImmediate(f))
/** Ob ein Versprechen sich sofort erfüllt (`frei`) oder noch wartet (`wartet`). */
const zeigt = (p: Promise<unknown>) => Promise.race([p.then(() => 'frei'), new Promise((f) => setImmediate(() => f('wartet')))])
const schiebe = async (ms: number) => {
  await act(async () => uhr.schiebe(ms, async (f) => f()))
  await act(ruhe)
}
/* `pwa.ts` liest beim Laden `window.navigator.standalone`. */
/* `planeNachladen` (Plan der großen Dateien) braucht Takt, Sichtfeld und die Bilder der Liste: Der Takt wird hier von Hand ausgelöst, die Bilder stellt der Test. */
const takt: (() => void)[] = []
const bilder: { complete: boolean; getBoundingClientRect: () => { top: number; bottom: number } }[] = []
const fenster = {
  ...uhr,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  navigator: { userAgent: 'mini-dom' },
  innerHeight: 800,
  setInterval: (f: () => void): number => takt.push(f),
  clearInterval: (): void => {},
}
const dom = installiereMiniDom(fenster, () => ({}))
const dokument = globalThis.document as unknown as { querySelectorAll: () => unknown[] }
dokument.querySelectorAll = () => bilder
const listenBild = (complete: boolean) => ({ complete, getBoundingClientRect: () => ({ top: 0, bottom: 100 }) })
const { createRoot } = await import('react-dom/client')
/* `app-ansicht.ts` zieht `pwa.ts` nach, das beim Laden `window` liest: erst nach dem Mini-DOM. */
const { useNachladeTitel } = await import('../web/src/lib/app-ansicht.ts')
let geladen: ReturnType<typeof useNachladeTitel> | undefined
function Nachladen({ r, lage }: { r: AppRoute; lage?: { heute: string; grouped: boolean } }) {
  geladen = useNachladeTitel(voll, voll, r, false, undefined, lage)
  return null
}
const nachladen = async (r: AppRoute, lage?: { heute: string; grouped: boolean }) => {
  const w = createRoot(dom.wurzel as unknown as Element)
  await act(async () => w.render(h(Nachladen, { r, lage })))
  await act(ruhe)
  return w
}

console.log('\nReihenfolge der Anforderungen (echtes useNachladeTitel):')
const ohnePanel = await nachladen(route(undefined))
pruefe('Datenbank ohne Panel: titles.json, synonyme.json, cartoons.json sofort, dazu die Kachel-Datei des Starts (PR 7166)', [...new Set(gefragt)].sort().join() === 'animationsfilme,cartoons,datenbank-kacheln,synonyme,titles,titles-core,titles-rest', gefragt)
await act(async () => ohnePanel.unmount())
gefragt.length = 0
const fremd = await nachladen(route(22))
pruefe('Panel mit Titel außerhalb des Kerns: sofort, dazu die Kachel-Datei (das Panel braucht die Dateien selbst)', [...new Set(gefragt)].sort().join() === 'animationsfilme,cartoons,datenbank-kacheln,synonyme,titles,titles-core,titles-rest', gefragt)
await act(async () => fremd.unmount())
gefragt.length = 0
/* Die Liste hinter dem Panel aus der Kopfdatei wartet wie die großen Dateien auf das Kopfbild (die Datei fehlt hier: 404, `gemerkt` fragt später neu). */
const frueh = await nachladen(vorgabe(21), { heute: '2026-12-19', grouped: false })
pruefe('Panel, Vorgabe, Kopfbild noch nicht da: die Kopfdatei wartet darauf (ein Zeitgeber, nichts angefordert)', gefragt.length === 0 && uhr.offen() === 1, [gefragt, uhr.offen()])
pruefe('Panel offen: die großen Dateien sind eingeplant, franchises.json wartet mit (nachGrossen)', (await zeigt(nachGrossen())) === 'wartet')
await schiebe(KOPF_BILD_FRIST_MS)
pruefe('Panel, Vorgabe, Frist erreicht: die Kopfdatei wird angefordert', [...gefragt].sort().join() === 'datenbank-kopf,meta', gefragt)
await act(async () => frueh.unmount())
pruefe('Panel geschlossen: der Plan ist abgebrochen, franchises.json wartet nicht mehr', (await zeigt(nachGrossen())) === 'frei')
/* Die Kopfdatei fehlte (404): Die großen Dateien wurden danach eingeplant und warten noch einmal auf das Kopfbild; ablaufen lassen. */
await schiebe(KOPF_BILD_FRIST_MS)
gefragt.length = 0
/* Sortierung nach Titel: Dahinter kommt keine Liste aus der Kopfdatei, also auch keine Bilder, auf die zu warten wäre (Bilder bleiben hier leer, der Takt wird nie ausgelöst). */
const ohneListe = await nachladen(vorgabe(21, { sort: 'titel' }), { heute: '2026-12-19', grouped: false })
pruefe('Panel, andere Sortierung: die großen Dateien warten nur auf das Kopfbild, nicht auf Bilder der Liste', gefragt.length === 0 && uhr.offen() === 2, [gefragt, uhr.offen()])
await schiebe(KOPF_BILD_FRIST_MS)
pruefe('Panel, andere Sortierung, Kopfbild fertig: titles.json, synonyme.json, cartoons.json sofort, keine Kopfdatei', [...gefragt].sort().join() === 'animationsfilme,cartoons,synonyme,titles,titles-core,titles-rest', gefragt)
await act(async () => ohneListe.unmount())
gefragt.length = 0
const takt1 = takt.length
/* `titles-rest.json` samt ihrem Kern (leer, Stempel dazu): dann braucht niemand `titles.json`. */
antworten = { 'titles-rest': { kern: '0:0', titel: [{ id: 900001, slug: 'a', genres: [] }] }, 'titles-core': [], synonyme: {}, cartoons: [{ id: 900002, genres: [] }], animationsfilme: [] }
const mitPanel = await nachladen(vorgabe(21), { heute: '2026-12-19', grouped: false })
pruefe('Panel offen: nichts angefordert, die großen Dateien warten auf die Bilder der Liste (Plan; ein Zeitgeber: die Kopfdatei wartet auf das Kopfbild; N-640)', gefragt.length === 0 && uhr.offen() === 1 && takt.length === takt1 + 1, [gefragt, uhr.offen(), takt.length])
bilder.push(listenBild(false))
takt[takt1]!()
pruefe('Panel offen, Bild der Liste noch nicht da: nichts angefordert, kein Leerlauf geplant', gefragt.length === 0 && uhr.offen() === 1, [gefragt, uhr.offen()])
bilder[0]!.complete = true
takt[takt1]!()
pruefe('Panel offen, Bilder da: Leerlauf geplant, noch nichts angefordert', gefragt.length === 0 && uhr.offen() === 2, [gefragt, uhr.offen()])
await schiebe(100)
pruefe('Panel offen, Plan ausgelöst: titles.json, synonyme.json, cartoons.json warten auf das Kopfbild', gefragt.length === 0 && uhr.offen() === 3, [gefragt, uhr.offen()])
/* Frist als Zahl aus der Absicht (3 s), nicht aus dem Prüfling. */
pruefe('Frist ist 3000 ms', KOPF_BILD_FRIST_MS === 3000, KOPF_BILD_FRIST_MS)
await schiebe(2999)
/* Die Kopfdatei wartet seit dem Öffnen (100 ms länger); hier fehlt sie (404). */
pruefe('Panel offen, 2999 ms ohne Kopfbild: noch keine der großen Dateien angefordert', [...gefragt].sort().join() === 'datenbank-kopf,meta', gefragt)
await schiebe(1)
pruefe('Panel offen, Frist 3000 ms erreicht: alle drei angefordert, kein Zeitgeber übrig', [...gefragt].sort().join() === 'animationsfilme,cartoons,datenbank-kopf,meta,synonyme,titles-core,titles-rest' && uhr.offen() === 0, [gefragt, uhr.offen()])
pruefe('Panel offen, nach der Frist: Liste und Cartoons kommen im Zustand an', geladen?.allTitles?.map((t) => t.id).join() === '900001' && geladen.cartoons?.map((t) => t.id).join() === '900002', [geladen?.allTitles, geladen?.cartoons])
await act(async () => mitPanel.unmount())
antworten = {}

gefragt.length = 0
const reihe = loadFranchisesNachTiteln()
await schiebe(1000)
pruefe('franchises.json wartet auf das Kopfbild (1000 ms, Bild noch nicht da)', gefragt.length === 0 && uhr.offen() === 1, [gefragt, uhr.offen()])

const wurzel = createRoot(dom.wurzel as unknown as Element)
await act(async () => wurzel.render(h(KopfGrund, { banner: tmdb('w1280'), cover })))
const bild = dom.wurzel.finde((k: MiniKnoten) => k.tagName === 'IMG')[0]
pruefe('echtes KopfGrund: <img> mit fetchpriority high im DOM', /* Mini-DOM behält die Schreibweise, der Browser schreibt HTML-Attribute klein. */
  (bild?.getAttribute('fetchpriority') ?? bild?.getAttribute('fetchPriority')) === 'high' && bild.getAttribute('src') === tmdb('w780'), bild && Object.fromEntries(bild.attribute))
const props = bild && (bild as unknown as Record<string, { onError?: unknown }>)[Object.keys(bild).find((k) => k.startsWith('__reactProps')) ?? '']
pruefe('echtes KopfGrund: ein Ladefehler gibt die Dateien ebenso frei (onError)', props?.onError === kopfBildFertig, Object.keys(props ?? {}))
await act(async () => (bild?.hoerer.get('load') ?? []).forEach((l) => l.f({ type: 'load', target: bild, bubbles: false, cancelable: false, defaultPrevented: false, timeStamp: 0, preventDefault() {}, stopPropagation() {} })))
await reihe
pruefe('Banner geladen (load am echten <img>): franchises.json angefordert, Zeitgeber geräumt', gefragt.join() === 'franchises' && uhr.offen() === 0, [gefragt, uhr.offen()])
const danach = nachKopfBild()
pruefe('nach dem ersten Kopfbild: kein Warten, kein Zeitgeber', uhr.offen() === 0, uhr.offen())
await danach
await act(async () => wurzel.unmount())

console.log('\nfranchises.json wartet mit, solange die großen Dateien eingeplant sind (N-640):')
{
  pruefe('nichts eingeplant: kein Warten', (await zeigt(nachGrossen())) === 'frei')
  erwarteGrosse()
  pruefe('eingeplant: wartet', (await zeigt(nachGrossen())) === 'wartet')
  gibGrosseFrei()
  pruefe('freigegeben: kein Warten mehr', (await zeigt(nachGrossen())) === 'frei')
  const fehler = erwarteGrosse()
  await loadAllTitles(voll)
  pruefe('die Anforderung von titles.json gibt frei (auch aus dem Gedächtnis)', (await zeigt(nachGrossen())) === 'frei')
  fehler()
  gefragt.length = 0
  erwarteGrosse()
  const reihe2 = loadFranchisesNachTiteln()
  await schiebe(1000)
  pruefe('eingeplant, Kopfbild da: franchises.json wird nicht angefordert', gefragt.length === 0, gefragt)
  antworten = { franchises: {} }
  gibGrosseFrei()
  await reihe2
  pruefe('nach der Freigabe: franchises.json wird angefordert', gefragt.join() === 'franchises', gefragt)
  antworten = {}
}

console.log('\nListe hinter dem Panel aus der Kopfdatei (N-640):')
const schalter = { grouped: false, zeigeOhneSynchro: false }
pruefe('Panel mit Kern-Titel, Vorgabe: ja', kopfListeMoeglich(vorgabe(21), true, schalter) === true)
pruefe('ohne Panel (kopfZuerst falsch): nein', kopfListeMoeglich(vorgabe(undefined), false, schalter) === false)
pruefe('mit Suche: nein', kopfListeMoeglich(vorgabe(21, { filters: { ...EMPTY_FILTERS, search: 'x' } }), true, schalter) === false)
pruefe('Sortierung Titel: nein', kopfListeMoeglich(vorgabe(21, { sort: 'titel' }), true, schalter) === false)
pruefe('Staffeln zusammengefasst: nein', kopfListeMoeglich(vorgabe(21), true, { ...schalter, grouped: true }) === false)
pruefe('Titel ohne Synchro eingeblendet: nein', kopfListeMoeglich(vorgabe(21), true, { ...schalter, zeigeOhneSynchro: true }) === false)
pruefe('andere Ansicht: nein', kopfListeMoeglich(vorgabe(21, { view: 'woche' }), true, schalter) === false)
const KOPF = { data: { titles: [{ id: 31 }, { id: 32 }] }, stand: '2026-12-19', gesamt: { ergebnisse: 120, mitSynchro: 100, zahlen: {} } } as unknown as Awaited<ReturnType<typeof ladeKopfListe>> & object
pruefe('Kopfdatei von heute: kommt', (await ladeKopfListe('2026-12-19', async () => KOPF)) === KOPF)
pruefe('Seite von gestern: nichts (ihre Karten rückten beim Nachladen)', (await ladeKopfListe('2026-12-20', async () => KOPF)) === undefined)
pruefe('Abruf scheitert: nichts, kein Fehler', (await ladeKopfListe('2026-12-19', () => Promise.reject(new Error('404')))) === undefined)
{
  const meta = { genres: [], stand: 'x' }
  antworten = { meta, 'datenbank-kopf': { stand: '2026-12-19', titles: [{ id: 31, genres: [] }, { id: 32, genres: [] }], releases: [], gesamt: KOPF.gesamt } }
  gefragt.length = 0
  bilder.length = 0
  takt.length = 0
  const ohneLage = await nachladen(vorgabe(21))
  pruefe('Hook ohne Lage (heute, Staffeln): keine Kopfdatei, keine Liste', !gefragt.includes('datenbank-kopf') && geladen?.startTitel === undefined, [gefragt, geladen?.startTitel])
  await act(async () => ohneLage.unmount())
  gefragt.length = 0
  const takt0 = takt.length
  const mitKopf = await nachladen(vorgabe(21), { heute: '2026-12-19', grouped: false })
  pruefe('Panel, Vorgabe: Kopfdatei angefordert, titles.json noch nicht', gefragt.includes('datenbank-kopf') && !gefragt.includes('titles') && !gefragt.includes('cartoons') && !gefragt.includes('animationsfilme') && !gefragt.includes('synonyme'), gefragt)
  pruefe('Panel, Vorgabe: die Liste steht aus der Kopfdatei (31, 32) mit den Zahlen der ganzen Liste', geladen?.startTitel?.map((t) => t.id).join() === '31,32' && geladen.teil?.ergebnisse === 120, [geladen?.startTitel, geladen?.teil])
  pruefe('Panel, Vorgabe: der Plan wartet auf die Bilder der Liste', takt.length === takt0 + 1 && geladen?.allTitles === undefined, [takt0, takt.length])
  bilder.push(listenBild(true))
  takt[takt0]!()
  await schiebe(100)
  /* titles.json steht seit dem Fall mit der Frist im Gedächtnis (`gemerkt`): Es kommt ohne neuen Abruf, ersetzt aber die Liste der Kopfdatei. */
  pruefe('danach: die vollen Titel ersetzen die Liste der Kopfdatei', geladen?.allTitles?.map((t) => t.id).join() === '900001', geladen?.allTitles)
  await act(async () => mitKopf.unmount())
  antworten = {}
}
{
  console.log('\nWarten auf die Bilder der Liste nur, wenn eine Liste kommt (planeNachListe):')
  const plan = async (liste: Promise<unknown> | undefined) => {
    const lauf = { los: 0, abbau: 0, plan: () => {}, ende: () => {} }
    lauf.ende = planeNachListe(liste, () => void lauf.los++, (los) => { lauf.plan = los; return () => void lauf.abbau++ })
    await ruhe()
    return lauf
  }
  const keine = await plan(undefined)
  const alt = await plan(Promise.resolve(undefined))
  pruefe('keine Liste (andere Sortierung) und veraltete Kopfdatei: sofort, der Plan ist abgebaut', keine.los === 1 && keine.abbau === 1 && alt.los === 1 && alt.abbau === 1, [keine, alt])
  alt.plan()
  pruefe('danach löst der Plan nicht ein zweites Mal aus', alt.los === 1, alt.los)
  const kommt = await plan(Promise.resolve(KOPF))
  const haengt = await plan(new Promise(() => {}))
  pruefe('die Liste kommt oder ihre Datei hängt: es bleibt beim Plan (Bilder, Frist)', kommt.los === 0 && kommt.abbau === 0 && haengt.los === 0 && haengt.abbau === 0, [kommt, haengt])
  kommt.plan()
  haengt.plan()
  pruefe('der Plan löst dann genau einmal aus', kommt.los === 1 && haengt.los === 1, [kommt.los, haengt.los])
  let melde: (k: undefined) => void = () => {}
  const zu = await plan(new Promise<undefined>((f) => (melde = f)))
  zu.ende()
  melde(undefined)
  await ruhe()
  pruefe('Panel geschlossen, bevor die Kopfdatei antwortet: nichts startet mehr, der Plan ist abgebaut', zu.los === 0 && zu.abbau === 1, zu)
}
dom.entferne()
g.setTimeout = echtSetTimeout
g.clearTimeout = echtClearTimeout
globalThis.fetch = echtFetch

console.log(`\ncheck-kopf-bild-lcp: ${gesamt - verletzt} von ${gesamt} Zusicherungen ok`)
if (verletzt) process.exit(1)
