/**
 * Ein Tipp in der Datenbank rechnet nur, was sich ändert (`db-karte-gemerkt.tsx`, `nachschub.ts`, `use-stabil.ts`, 28.12.2026), am echten `DatabaseView` auf dem Mini-DOM:
 * 1. „Weitere anzeigen“: Im nächsten Bild stehen sechs weitere Reihen, der Rest folgt in Schüben. Eine andere Liste und die Rückkehr in eine lange stehen sofort ganz.
 * 2. Ein Stern zeichnet nur seine Kachel neu; jede andere bleibt stehen, bis sich an ihr etwas ändert.
 * 3. Eine Kachel, die lange stand, ruft trotzdem die jüngste Fassung ihres Rückrufs.
 * Gezählt wird an `releasesByTitle.get`: Jede Kachel fragt dort beim Zeichnen nach ihrem Titel.
 * Ohne Bestand. Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-datenbank-tippen.ts`.
 */
import { registerHooks } from 'node:module'
import { act, createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, type MiniKnoten } from '../tools/mini-dom.ts'

const HEUTE = '2026-12-28'
festeUhr(`${HEUTE}T12:00:00Z`)
registerHooks({
  load: (url, kontext, weiter) => {
    const r = weiter(url, kontext)
    return url.includes('/web/src/') && r.source ? { ...r, source: `import.meta.env ??= { BASE_URL: '/' };${r.source}` } : r
  },
})
ignoriereCss()

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const lager = { getItem: () => null, setItem() {}, removeItem() {} }
Object.assign(globalThis, { localStorage: lager, sessionStorage: lager, location: { hash: '', pathname: '/', search: '', href: 'https://anime-kalender.de/' }, fetch: async () => ({ ok: false, status: 404 }) })
/** Am Rechner beantwortet die Attrappe `min-width`, am Handy `max-width` mit Ja. */
let breit = false
const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: (q) => ({ matches: q.includes(breit ? 'min-width' : 'max-width'), addEventListener() {}, removeEventListener() {} }) }, () => ({}))
Object.assign(Object.getPrototypeOf(dom.wurzel), { complete: true, closest: () => null, querySelectorAll: () => [], querySelector: () => null, getBoundingClientRect: () => ({ top: 0, bottom: 0, height: 0 }) })
/** Die Bilder des Browsers kommen von Hand: Zwischen zwei `bild()` steht, was der Besucher sieht. */
let bilder = new Map<number, () => void>()
let nr = 0
const rahmen = { requestAnimationFrame: (f: () => void) => (bilder.set(++nr, f), nr), cancelAnimationFrame: (n: number) => void bilder.delete(n) }
Object.assign(globalThis, rahmen)
Object.assign(window, rahmen, { localStorage: lager, innerWidth: 390, innerHeight: 844, location: globalThis.location })
async function bild(): Promise<void> {
  const jetzt = [...bilder.values()]
  bilder = new Map()
  await act(async () => jetzt.forEach((f) => f()))
}

const { DatabaseView } = await import('../web/src/components/DatabaseView.tsx')
const { gleicheKarte } = await import('../web/src/components/db-karte-gemerkt.tsx')
const { neuesZiel, naechsterSchub } = await import('../web/src/lib/nachschub.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
const { baueDataset } = await import('../web/src/lib/data.ts')

const meta = { genres: ['Action', 'Drama'], keywords: [], platforms: [], providers: [], years: [2026], titleCount: 400 }
const liste = Array.from({ length: 400 }, (_, i) => ({ id: 900001 + i, slug: String(900001 + i), titleDe: `Titel ${900001 + i}`, format: 'TV', genres: ['Action'], keywords: [], streams: [], dubConfidence: 'high', jpYear: 2026 })) as unknown as Title[]

/** Wer beim Zeichnen nach seinen Veröffentlichungen fragt. */
const gefragt = new Set<number>()
class Gezaehlt extends Map<number, Release[]> {
  override get(id: number): Release[] | undefined {
    gefragt.add(id)
    return super.get(id)
  }
}
const data = { ...baueDataset(liste, [], [], meta as never), releasesByTitle: new Gezaehlt() }

interface Lage { titles: Title[]; genres: string[]; ziel: string }
let stelle: (l: Partial<Lage>) => void = () => undefined
const gerufen: string[] = []
/** Reicht wie `App` bei jedem Zeichnen neue Rückrufe und neue Mengen herein. */
function Seite() {
  const [lage, setLage] = useState<Lage>({ titles: liste, genres: [], ziel: 'erst' })
  const [favorites, setFavorites] = useState(new Set<number>())
  const [hidden, setHidden] = useState(new Set<number>())
  stelle = (l) => setLage((alt) => ({ ...alt, ...l }))
  const dazu = (alt: Set<number>, id: number) => new Set(alt.has(id) ? [...alt].filter((x) => x !== id) : [...alt, id])
  const nichts = () => undefined
  const props = {
    data,
    titles: lage.titles,
    grouped: false,
    onGroupedChange: nichts,
    ohneSynchro: false,
    onOhneSynchroChange: nichts,
    ohneSynchroLaedt: false,
    favorites,
    hidden,
    onToggleFavorite: (id: number) => setFavorites((s) => dazu(s, id)),
    onToggleHidden: (id: number) => setHidden((s) => dazu(s, id)),
    onOpenTitle: (id: number) => gerufen.push(`${lage.ziel} ${id}`),
    suche: '',
    gewaehlt: 'titel',
    onSortChange: nichts,
    filters: { ...EMPTY_FILTERS, genres: lage.genres },
    onFiltersChange: nichts,
    onHinweisLoesen: nichts,
  }
  return h(DatabaseView, props as never)
}

const karten = (): MiniKnoten[] => dom.wurzel.finde((k) => k.getAttribute('data-karte') !== null)
const knopf = (k: MiniKnoten, text: string): MiniKnoten => k.finde((x) => x.localName === 'button' && (x.textContent.startsWith(text) || x.getAttribute('aria-label') === text))[0]!
/** Ein Tipp: was im nächsten Bild steht, bevor ein weiterer Schub kommt. */
const tippe = (ziel: MiniKnoten) => act(async () => klicke(dom.wurzel, ziel))
async function neu(): Promise<() => Promise<void>> {
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Seite)))
  return () => act(async () => wurzel.unmount())
}

console.log('\n„Weitere anzeigen“')
{
  let zu = await neu()
  pruefe('zuerst eine Seite', karten().length === 60, karten().length)
  await tippe(knopf(dom.wurzel, 'Weitere'))
  pruefe('am Handy stehen im nächsten Bild sechs Reihen mehr', karten().length === 72, karten().length)
  pruefe('der Knopf zählt schon die ganze Seite', dom.wurzel.textContent.includes('(220 übrig)'))
  await bild()
  pruefe('danach kommt ein Schub', karten().length === 96, karten().length)
  await tippe(knopf(dom.wurzel, 'Weitere'))
  pruefe('ein Tipp dazwischen: wieder sechs Reihen, nicht der ganze Rest', karten().length === 108, karten().length)
  const verlauf: number[] = []
  for (let i = 0; i < 20 && bilder.size; i++) { await bild(); verlauf.push(karten().length) }
  pruefe('am Ende steht genau, was verlangt war, dann ist Ruhe', verlauf.join() === '132,156,180,204,228,252,276,300' && bilder.size === 0, verlauf)
  pruefe('in der richtigen Reihenfolge, keine doppelt', karten().every((k, i) => k.getAttribute('data-karte') === String(i) && k.textContent.includes(`Titel ${900001 + i}`)))
  await zu()
  zu = await neu()
  pruefe('wer zurückkommt, findet die lange Liste sofort ganz', karten().length === 300, karten().length)
  await act(async () => stelle({ titles: liste.slice(100), genres: ['Action'] }))
  pruefe('eine andere Liste beginnt mit ihrer ersten Seite', karten().length === 60 && karten()[0]!.textContent.includes('Titel 900101'), karten().length)
  await act(async () => stelle({ titles: liste, genres: [] }))
  pruefe('… und die alte steht danach wieder sofort ganz', karten().length === 300, karten().length)
  await act(async () => stelle({ titles: liste.slice(0, 130), genres: ['Drama'] }))
  await tippe(knopf(dom.wurzel, 'Weitere'))
  for (let i = 0; i < 20 && bilder.size; i++) await bild()
  pruefe('ist die Liste kürzer als verlangt, stehen alle', karten().length === 130, karten().length)
  await zu()
  breit = true
  zu = await neu()
  await act(async () => stelle({ titles: liste.slice(5), genres: ['breit'] }))
  await tippe(knopf(dom.wurzel, 'Weitere'))
  pruefe('am Rechner sind sechs Reihen 36 Kacheln: Der Knopf ist aus dem Bild, bevor er weiterwandert', karten().length === 96, karten().length)
  await zu()
  breit = false
}

console.log('\nNur die eigene Kachel')
{
  const zu = await neu()
  await act(async () => stelle({ titles: liste.slice(0, 40), genres: ['Stern'] }))
  gefragt.clear()
  const stern = () => karten()[7]!.finde((k) => k.getAttribute('aria-pressed') !== null)
  await tippe(stern()[0]!)
  pruefe('ein Stern zeichnet nur seine Kachel neu', [...gefragt].join() === '900008', [...gefragt].slice(0, 5))
  pruefe('… und sie zeigt ihn', stern().some((k) => k.getAttribute('aria-pressed') === 'true') && !karten()[8]!.finde((k) => k.getAttribute('aria-pressed') === 'true').length)
  gefragt.clear()
  await tippe(knopf(karten()[9]!, 'Titel ausblenden'))
  pruefe('ebenso das Ausblenden: nur diese Kachel wird zum Platzhalter', [...gefragt].join() === '900010' && karten()[9]!.getAttribute('class')!.includes('border-dashed') && !karten()[10]!.getAttribute('class')!.includes('border-dashed'), [...gefragt].slice(0, 5))
  gefragt.clear()
  await act(async () => stelle({ ziel: 'neu' }))
  pruefe('zeichnet die Seite aus anderem Grund neu, bleiben alle stehen', gefragt.size === 0, gefragt.size)
  await tippe(karten()[3]!.finde((k) => k.localName === 'button')[0]!)
  pruefe('eine Kachel, die lange stand, ruft die jüngste Fassung', gerufen.join() === 'neu 900004', gerufen)
  await zu()
}

console.log('\nWann eine Kachel gleich ist')
{
  const f = () => undefined
  const main = liste[0]!
  const a = {
    main,
    members: [main],
    data,
    ausgeschlossen: EMPTY_FILTERS.excluded,
    today: HEUTE,
    grouped: false,
    favorites: new Set<number>(),
    hidden: new Set<number>(),
    onToggleFavorite: f,
    onToggleHidden: f,
    onOpenTitle: f,
    share: async () => undefined,
    copiedSlug: undefined,
    demnaechst: { bereich: 'woche' },
    nr: 3,
  } as never as Parameters<typeof gleicheKarte>[0]
  const mit = (b: object) => gleicheKarte(a, { ...a, ...b })
  pruefe('gleicher Inhalt in neuen Listen und Objekten', mit({ members: [main], demnaechst: { bereich: 'woche' }, ausgeschlossen: { ...EMPTY_FILTERS.excluded } }))
  pruefe('fremde Favoriten und Ausgeblendete zählen nicht', mit({ favorites: new Set([900002]), hidden: new Set([900002]) }))
  const beide = { favorites: new Set([900001]), hidden: new Set([900001]) }
  pruefe('auch eine gemerkte und eine ausgeblendete Kachel bleiben stehen', gleicheKarte({ ...a, ...beide }, { ...a, favorites: new Set([900001, 5]), hidden: new Set([900001, 6]) }))
  const anders: Record<string, object> = {
    'tiefer als zwei Ebenen wird nicht verglichen': { data: { ...data, meta: { ...data.meta } } },
    Stern: { favorites: new Set([900001]) },
    ausgeblendet: { hidden: new Set([900001]) },
    Tag: { today: '2026-12-29' },
    Titel: { main: liste[1] },
    Staffeln: { members: [main, liste[1]] },
    Bereich: { demnaechst: { bereich: 'monat' } },
    'kein Bereich': { demnaechst: undefined },
    'mehr Angaben im Bereich': { demnaechst: { bereich: 'woche', zeitraum: 'x' } },
    Stelle: { nr: 4 },
    kopiert: { copiedSlug: 'x' },
    Rückruf: { onOpenTitle: () => undefined },
    'ausgeschlossener Anbieter': { ausgeschlossen: { ...EMPTY_FILTERS.excluded, genres: ['Action'] } },
    'andere Termine': { data: { ...data, releasesByTitle: new Map() } },
  }
  const uebersehen = Object.entries(anders).filter(([, b]) => mit(b)).map(([n]) => n)
  pruefe(`jede Änderung an der Kachel zählt (${Object.keys(anders).length} Fälle)`, uebersehen.length === 0, uebersehen)
  pruefe('fällt eine Staffel weg, zählt das auch', !gleicheKarte({ ...a, members: [main, liste[1]!] }, a))
}

console.log('\nZiel und Schub')
{
  const s = { name: 'a', ziel: 180, steht: 180 }
  pruefe('nichts Neues: derselbe Stand, kein weiteres Zeichnen', neuesZiel(s, 'a', 180, 12) === s)
  pruefe('ein kleineres Ziel gilt sofort', neuesZiel(s, 'a', 60, 12).steht === 60)
  pruefe('fehlt weniger als ein Schub, steht genau das Ziel', neuesZiel(s, 'a', 185, 12).steht === 185 && naechsterSchub({ name: 'a', ziel: 185, steht: 180 }).steht === 185)
}

console.log(verletzt ? `\n${verletzt} Prüfungen verletzt` : '\nAlle Prüfungen in Ordnung')
process.exit(verletzt ? 1 : 0)
