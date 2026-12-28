/**
 * Das Filterpaket der Datenbank (`web/src/components/filter/DbFilterLazy.tsx`, 28.12.2026) am echten `DatenbankBereichLazy` auf dem Mini-DOM:
 * 1. Startet die Seite aus der Kopfdatei, steht die Liste ohne das Paket; es folgt, sobald die ganze Liste da ist, oder wenn jemand den Filter vorher öffnet.
 * 2. Jeder andere Start (Filter in der Adresse, Wechsel aus einem anderen Reiter) zeigt die Ansicht erst mit dem Paket: Die Chips stehen beim ersten Zeichnen da.
 * 3. Aus der Kopfdatei lädt zuerst nur das erste Cover (`DatabaseView` sagt es dem Raster), und die vollen Dateien warten auf Kacheln, die noch kein Bild haben dürfen.
 * Jeder Fall ist ein eigener Prozess: Ein Modul lädt je Prozess nur einmal. Was die Ansicht statisch mitzieht, prüft `check-kalender-paket.ts`.
 * Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-datenbank-paket.ts`.
 */
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke } from '../tools/mini-dom.ts'

const HEUTE = '2026-12-28'

/** Ein Fall im eigenen Prozess; meldet, was wann geladen und zu sehen war. */
async function fall(name: string): Promise<void> {
  festeUhr(`${HEUTE}T12:00:00Z`)
  const module: string[] = []
  registerHooks({
    load: (url, kontext, weiter) => {
      module.push(url)
      const r = weiter(url, kontext)
      return url.includes('/web/src/') && r.source ? { ...r, source: `import.meta.env ??= { BASE_URL: '/' };${r.source}` } : r
    },
  })
  ignoriereCss()
  const lager = { getItem: () => null, setItem() {}, removeItem() {} }
  Object.assign(globalThis, { localStorage: lager, sessionStorage: lager, location: { hash: '', pathname: '/', search: '', href: 'https://anime-kalender.de/' }, fetch: async () => ({ ok: false, status: 404 }) })
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
  Object.assign(Object.getPrototypeOf(dom.wurzel), { complete: true, querySelectorAll: () => [] })
  Object.assign(globalThis, { requestAnimationFrame: () => 1, cancelAnimationFrame() {} })
  Object.assign(window, { localStorage: lager })
  if (name === 'nachladen') return nachladen()
  if (name !== 'filter') Object.assign(window, { __akDbKopf: true })
  const { DatenbankBereichLazy, datenbankVorab } = await import('../web/src/components/DatenbankBereichLazy.tsx')
  const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
  const { baueDataset } = await import('../web/src/lib/data.ts')
  const meta = { genres: ['Action', 'Drama'], keywords: ['Schule'], platforms: [], providers: [], years: [2026], titleCount: 2 }
  const liste = [900001, 900002].map((id) => ({ id, slug: String(id), titleDe: `Titel ${id}`, format: 'TV', genres: ['Action'], keywords: [], streams: [], dubConfidence: 'high', coverImage: `https://image.tmdb.org/t/p/w500/${id}.jpg` })) as unknown as Title[]
  const data = baueDataset(liste, [], [], meta as never)
  const filters = name === 'filter' ? { ...EMPTY_FILTERS, genres: ['Action'] } : EMPTY_FILTERS
  const nichts = () => undefined
  const teil = { ergebnisse: 2, mitSynchro: 2, zahlen: {} }
  const props = (mitTeil: boolean) => ({ data, route: { view: 'datenbank', date: HEUTE, filters }, navigate: nichts, setFilters: nichts, geladen: true, titles: { liste, fundstellen: new Map() }, quelle: liste, grouped: false, onGroupedChange: nichts, ohneSynchro: false, onOhneSynchroChange: nichts, laedt: false, teil: mitTeil ? teil : undefined, favorites: new Set(), hidden: new Set(), onToggleFavorite: nichts, onToggleHidden: nichts }) as never
  const da = (datei: string) => module.some((u) => u.includes(`/components/${datei}`))
  const bis = async (ok: () => boolean) => { for (let i = 0; i < 1000 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 10)) }) }
  const gezeigt = (knoten: string) => dom.wurzel.finde((k) => k.getAttribute('aria-label') === knoten).length > 0
  const cover = () => dom.wurzel.finde((k) => k.localName === 'img').map((k) => k.getAttribute('src') !== null).join()
  const melde = (stand: object) => console.log(`FALL ${JSON.stringify(stand)}`)
  await datenbankVorab()
  const platz = (datei: string) => module.findIndex((u) => u.includes(`/components/${datei}`))
  const nachVorab = { ansicht: da('DatenbankBereich.tsx'), filter: da('filter/DbFilter.tsx'), zugleich: platz('filter/DbFilter.tsx') < platz('DatabaseView.tsx') }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  /* Ein Zug, ohne auf Nachgeladenes zu warten: Was hier fehlt, stünde im Browser erst nach dem Platzhalter. */
  act(() => wurzel.render(h(DatenbankBereichLazy, props(name !== 'filter'))))
  const sofort = gezeigt('Gesetzte Filter')
  await act(async () => {})
  const erst = { karten: dom.wurzel.textContent.includes('Titel 900002'), filter: da('filter/DbFilter.tsx'), chips: gezeigt('Gesetzte Filter'), sofort, cover: cover() }
  if (name === 'filter') return melde({ nachVorab, erst })
  if (name === 'tippt') klicke(dom.wurzel, dom.wurzel.finde((k) => k.getAttribute('data-filter-knopf') !== null)[0]!)
  else await act(async () => wurzel.render(h(DatenbankBereichLazy, props(false))))
  await bis(() => da('filter/DbFilter.tsx') && (name !== 'tippt' || dom.wurzel.textContent.includes('Film / Serie')))
  melde({ nachVorab, erst, danach: { filter: da('filter/DbFilter.tsx'), feld: dom.wurzel.textContent.includes('Film / Serie'), karten: dom.wurzel.textContent.includes('Titel 900002'), cover: cover() } })
}

/** Der Takt von `planeNachladen` von Hand: einmal mit einer wartenden Kachel im Bild, einmal ohne. */
async function nachladen(): Promise<void> {
  const { planeNachladen } = await import('../web/src/lib/start-daten.ts')
  let takt: (() => void) | undefined
  const bild = { complete: true, dataset: { kachelBild: 'wartet' }, getBoundingClientRect: () => ({ top: 0, bottom: 10 }) }
  Object.assign(document, { querySelectorAll: () => [{ ...bild, dataset: { kachelBild: '' } }, bild] })
  Object.assign(window, { innerHeight: 800, setInterval: (f: () => void) => ((takt = f), 1), clearInterval: () => (takt = undefined), setTimeout: (f: () => void) => (f(), 1), clearTimeout() {}, addEventListener() {}, removeEventListener() {} })
  let los = 0
  planeNachladen(() => void los++, 'main img') // uhr-echt: die Uhr steht über festeUhr in fall()
  takt?.()
  const wartend = los
  bild.dataset.kachelBild = ''
  takt?.()
  console.log(`FALL ${JSON.stringify({ danach: { wartend: wartend > 0, fertig: los === 1 } })}`)
}

if (process.argv[2]) {
  await fall(process.argv[2])
  process.exit(0)
}

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const fahre = (name: string) => {
  const r = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), name], { encoding: 'utf8', timeout: 60_000 })
  return { ...JSON.parse(/^FALL (.*)$/m.exec(r.stdout ?? '')?.[1] ?? '{}'), fehler: r.status === 0 ? undefined : r.stderr?.slice(-600) } as { nachVorab?: Record<string, boolean>; erst?: Record<string, boolean | string>; danach?: Record<string, boolean | string>; fehler?: string }
}

console.log('\nAus der Kopfdatei')
{
  const l = fahre('liste')
  pruefe('die Karten stehen, das Filterpaket ist noch nicht geladen', l.nachVorab?.ansicht === true && l.nachVorab.filter === false && l.erst?.karten === true && l.erst.filter === false, l)
  pruefe('mit der ganzen Liste kommt es, ohne dass jemand tippt, und zeigt nichts', l.danach?.filter === true && l.danach.feld === false && l.danach.karten === true, l)
  pruefe('zuerst lädt nur das erste Cover, mit der ganzen Liste alle', l.erst?.cover === 'true,false' && l.danach?.cover === 'true,true', l)
  const n = fahre('nachladen')
  pruefe('eine wartende Kachel im Bild hält die vollen Dateien auf, danach kommen sie', n.danach?.wartend === false && n.danach.fertig === true, n)
  const t = fahre('tippt')
  pruefe('wer vorher auf „Filter“ tippt, bekommt das Feld', t.erst?.filter === false && t.danach?.filter === true && t.danach.feld === true, t)
}
console.log('\nJeder andere Start')
{
  const f = fahre('filter')
  pruefe('die Ansicht wartet auf ihr Filterpaket', f.nachVorab?.ansicht === true && f.nachVorab.filter === true, f)
  pruefe('… beide laden zugleich, nicht nacheinander', f.nachVorab?.zugleich === true, f)
  pruefe('… und zeigt den gesetzten Filter schon beim ersten Zeichnen', f.erst?.karten === true && f.erst.chips === true && f.erst.sofort === true, f)
  pruefe('… die frühen Cover laden zugleich', f.erst?.cover === 'true,true', f)
}

if (verletzt) {
  console.error(`check-datenbank-paket: ${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('check-datenbank-paket: ok')
