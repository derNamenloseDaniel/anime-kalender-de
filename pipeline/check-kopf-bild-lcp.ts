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
const { KOPF_BILD_FRIST_MS, kopfBildFertig, nachKopfBild } = await import('../web/src/lib/kopf-bild-signal.ts')
const { kopfBildZuerst } = await import('../web/src/lib/datenbank-nach-kopf.ts')
const { loadFranchisesNachTiteln } = await import('../web/src/lib/data.ts')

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
pruefe('sizes = Panelbreite (512 px, am Handy volle Breite)', b.sizes === '(min-width: 512px) 512px, 100vw' && PANEL_BILD_SIZES === b.sizes, b)
pruefe('TMDB w300 gespeichert: dieselben zwei Breiten', bannerBild(tmdb('w300')).src === tmdb('w780'), bannerBild(tmdb('w300')))
pruefe('AniList-Banner: unverändert, ohne srcset', JSON.stringify(bannerBild(anilist)) === JSON.stringify({ src: anilist }), bannerBild(anilist))
pruefe('kein Banner: leer', JSON.stringify(bannerBild(undefined)) === '{}' && JSON.stringify(bannerBild('')) === '{}')

console.log('\nKopfGrund: <img> statt CSS-Hintergrund:')
/* Der Server-Renderer stellt für ein Bild mit hohem Vorrang ein `<link rel="preload">` voran; die App rendert nur im Browser, geprüft wird der Kasten. */
const mitBanner = renderToStaticMarkup(h(KopfGrund, { banner: tmdb('w1280'), cover })).replace(/^<link [^>]*\/>/, '')
const img = /<img [^>]*>/.exec(mitBanner)?.[0] ?? ''
pruefe('Banner: genau ein <img>', (mitBanner.match(/<img /g) ?? []).length === 1, mitBanner)
pruefe('Banner: fetchpriority="high"', img.includes('fetchPriority="high"') || img.includes('fetchpriority="high"'), img)
pruefe('Banner: src w780, srcset mit w1280, sizes', img.includes(`src="${tmdb('w780')}"`) && img.includes(`${tmdb('w1280')} 1280w`) && img.includes('sizes="(min-width: 512px) 512px, 100vw"'), img)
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
const schiebe = async (ms: number) => {
  await act(async () => uhr.schiebe(ms, async (f) => f()))
  await act(ruhe)
}
/* `pwa.ts` liest beim Laden `window.navigator.standalone`. */
const fenster = { ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), navigator: { userAgent: 'mini-dom' } }
const dom = installiereMiniDom(fenster, () => ({}))
const { createRoot } = await import('react-dom/client')
/* `app-ansicht.ts` zieht `pwa.ts` nach, das beim Laden `window` liest: erst nach dem Mini-DOM. */
const { useNachladeTitel } = await import('../web/src/lib/app-ansicht.ts')
let geladen: ReturnType<typeof useNachladeTitel> | undefined
function Nachladen({ r }: { r: AppRoute }) {
  geladen = useNachladeTitel(voll, voll, r, false)
  return null
}
const nachladen = async (r: AppRoute) => {
  const w = createRoot(dom.wurzel as unknown as Element)
  await act(async () => w.render(h(Nachladen, { r })))
  await act(ruhe)
  return w
}

console.log('\nReihenfolge der Anforderungen (echtes useNachladeTitel):')
const ohnePanel = await nachladen(route(undefined))
pruefe('Datenbank ohne Panel: titles.json, synonyme.json, cartoons.json sofort, dazu die Kachel-Datei des Starts (PR 7166)', [...new Set(gefragt)].sort().join() === 'cartoons,datenbank-kacheln,synonyme,titles', gefragt)
await act(async () => ohnePanel.unmount())
gefragt.length = 0
const fremd = await nachladen(route(22))
pruefe('Panel mit Titel außerhalb des Kerns: sofort, dazu die Kachel-Datei (das Panel braucht die Dateien selbst)', [...new Set(gefragt)].sort().join() === 'cartoons,datenbank-kacheln,synonyme,titles', gefragt)
await act(async () => fremd.unmount())
gefragt.length = 0
antworten = { titles: [{ id: 900001, genres: [] }], synonyme: {}, cartoons: [{ id: 900002, genres: [] }] }
const mitPanel = await nachladen(route(21))
pruefe('Panel offen: titles.json, synonyme.json, cartoons.json warten auf das Kopfbild', gefragt.length === 0 && uhr.offen() === 2, [gefragt, uhr.offen()])
/* Frist als Zahl aus der Absicht (3 s), nicht aus dem Prüfling. */
pruefe('Frist ist 3000 ms', KOPF_BILD_FRIST_MS === 3000, KOPF_BILD_FRIST_MS)
await schiebe(2999)
pruefe('Panel offen, 2999 ms ohne Kopfbild: noch nichts angefordert', gefragt.length === 0, gefragt)
await schiebe(1)
pruefe('Panel offen, Frist 3000 ms erreicht: alle drei angefordert, kein Zeitgeber übrig', [...gefragt].sort().join() === 'cartoons,synonyme,titles' && uhr.offen() === 0, [gefragt, uhr.offen()])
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
dom.entferne()
g.setTimeout = echtSetTimeout
g.clearTimeout = echtClearTimeout
globalThis.fetch = echtFetch

console.log(`\ncheck-kopf-bild-lcp: ${gesamt - verletzt} von ${gesamt} Zusicherungen ok`)
if (verletzt) process.exit(1)
