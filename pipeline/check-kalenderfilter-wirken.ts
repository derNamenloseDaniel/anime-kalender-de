/**
 * **Was im Filterfenster des Kalenders steht, ändert die Termine** (27.12.2026). „Streambar“, „Belegstärke“ und „Bezugsquelle“ standen dort,
 * zählten am Knopf und taten nichts; „egal / alle“ sprang um, ohne zu wirken; die Zahl am Anbieter ging an den Treffern vorbei.
 *
 * Der Test kennt keine Liste von Filtern: Er zeichnet das echte Fenster (`FilterFeld`), öffnet „mehr Filter“ und tippt jeden Knopf, den er dort
 * findet, gegen die echte Rechnung (`eventsFuerAnsichtGen`). Eine neue Gruppe ohne Wirkung ist damit von selbst rot. Dazu der leere Monat
 * (`KalenderBereich`) und „Alle zurücksetzen“ nur mit gesetztem Filter. Erfundene Titel und Termine, fester Tag. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h, useState } from 'react'
import { RELEASE_TYPES, type Release, type ReleaseEvent, type Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, MiniKnoten } from '../tools/mini-dom.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { EMPTY_FILTERS, eventsFuerAnsichtGen, type FilterState } from '../web/src/lib/filters.ts'
import type { AppRoute } from '../web/src/lib/router.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* --- der Bestand: jeder Wert eines Filters kommt vor, und keiner bei allen --- */
const HEUTE = '2026-12-24'
const FRUEHER = '2026-12-01'
const SPAETER = '2026-12-30'
interface Vorgabe {
  platform: string
  /** Plattform des Release, wenn sie von der des Termins abweicht (Kanal eines Anbieters bei Prime Video). */
  imRelease?: string
  art?: string
  land?: string
  genres?: string[]
  keywords?: string[]
  fsk?: number
  score?: number
  start?: string
  folgen?: number
  mehr?: Partial<ReleaseEvent>
  schedule?: object
  streams?: object[]
}
const VORGABEN: Vorgabe[] = [
  { platform: 'netflix', land: 'JP', genres: ['Action', 'Fantasy'], keywords: ['Magie', 'Schule'], fsk: 12, score: 85 },
  { platform: 'crunchyroll', land: 'KR', genres: ['Action'], keywords: ['Magie'], fsk: 16, score: 65, schedule: { estimated: true } },
  { platform: 'tv', land: 'CN', genres: ['Fantasy'], keywords: ['Cartoon', 'Magie'], fsk: 0, score: 75, start: SPAETER },
  { platform: 'aniverse', imRelease: 'primevideo', land: 'US', genres: ['Drama'], keywords: ['Schule', 'Cartoon'], fsk: 6, start: FRUEHER, folgen: 1 },
  { platform: 'primevideo', land: 'TW', genres: ['Drama', 'Action'], fsk: 18, score: 55, mehr: { zweitanbieter: { erster: 'crunchyroll' } as never } },
  { platform: 'joyn', genres: ['Fantasy'], score: 72, streams: [{ platform: 'joyn', url: 'https://x.test/', dub: true, zugang: 'kostenlos' }] },
  ...Object.keys(RELEASE_TYPES).map((art) => ({ platform: art === 'disc' ? 'disc' : 'disneyplus', art, land: 'JP', score: 90 })),
]
const titles = VORGABEN.map((v, i) => ({ id: 900_001 + i, titleDe: `Titel ${i}`, titleRomaji: `Titel ${i}`, format: v.art === 'movie' ? 'MOVIE' : 'TV', land: v.land, genres: v.genres ?? [], keywords: v.keywords ?? [], score: v.score, streams: v.streams ?? [], studios: [] })) as unknown as Title[]
const releases = VORGABEN.map((v, i) => ({ slug: `r-${i}`, titleId: titles[i]!.id, name: `Titel ${i}`, platform: v.imRelease ?? v.platform, releaseType: v.art ?? 'weekly', year: 2026, fsk: v.fsk, schedule: { firstEpisodeDate: v.start ?? FRUEHER, episodeCount: v.folgen ?? 12, ...v.schedule } })) as unknown as Release[]
const events = VORGABEN.map((v, i) => ({ id: `r-${i}@${HEUTE}`, releaseSlug: `r-${i}`, titleId: titles[i]!.id, name: `Titel ${i}`, platform: v.platform, releaseType: v.art ?? 'weekly', date: HEUTE, ...v.mehr })) as unknown as ReleaseEvent[]
const data = {
  titles,
  releases,
  events,
  titleById: new Map(titles.map((t) => [t.id, t])),
  releaseBySlug: new Map(releases.map((r) => [r.slug, r])),
  releasesByTitle: new Map(releases.map((r) => [r.titleId, [r]])),
  meta: { genres: ['Action', 'Fantasy', 'Drama'], keywords: ['Magie', 'Schule', 'Cartoon'], platforms: ['netflix', 'crunchyroll', 'primevideo', 'aniverse', 'joyn', 'disneyplus', 'tv', 'disc'], years: [2025, 2026], providers: ['Apple TV', 'maxdome'] },
} as unknown as Dataset
const FAVORITEN = new Set([titles[0]!.id])

function treffer(f: FilterState, tvAn: boolean): ReleaseEvent[] {
  const lauf = eventsFuerAnsichtGen(data, f, HEUTE, FAVORITEN, !tvAn)
  for (;;) {
    const schritt = lauf.next()
    if (schritt.done) return schritt.value.liste
  }
}

/* --- das Fenster --- */
ignoriereCss()
const uhr = attrappeUhr()
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
const speicher = { getItem: () => null, setItem() {}, removeItem() {} }
Object.assign(globalThis, { localStorage: speicher, sessionStorage: speicher, ResizeObserver: class { observe() {} disconnect() {} } })
Object.assign(window, { localStorage: speicher, innerHeight: 800, scrollTo() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {} })
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [] })
const { createRoot } = await import('react-dom/client')
const { FilterFeld } = await import('../web/src/components/kalender/FilterFeld.tsx')
const { FilterDetailsFeld } = await import('../web/src/components/FilterDetails.tsx')
const { AktiveChips } = await import('../web/src/components/filter/AktiveChips.tsx')
const { SucheLeerenContext } = await import('../web/src/lib/suche-leeren-kontext.ts')
const { KalenderBereich } = await import('../web/src/components/kalender/KalenderBereich.tsx')
await import('../web/src/components/MonthView.tsx')

/** Zeichnet `element` in einen eigenen Behälter und gibt Knöpfe und Tippen zurück. */
async function zeichne(element: ReturnType<typeof h>) {
  const behaelter = document.createElement('div') as unknown as MiniKnoten
  const wurzel = createRoot(behaelter as unknown as Element)
  await act(async () => wurzel.render(element))
  const knoepfe = () => behaelter.finde((k) => k.tagName === 'BUTTON')
  return {
    behaelter,
    knoepfe,
    tippe: (k: MiniKnoten) => act(async () => klicke(behaelter, k)),
    knopf: (text: string) => knoepfe().find((k) => k.textContent.trim() === text),
    ende: () => act(async () => wurzel.unmount()),
  }
}

const stand = { f: EMPTY_FILTERS, tvAn: true }
function Fenster({ start }: { start: FilterState }) {
  const [f, setF] = useState(start)
  const [tvAn, setTvAn] = useState(true)
  Object.assign(stand, { f, tvAn })
  return h(FilterFeld, { data, filters: f, onChange: setF, tvAn, setTvAn, favoriteCount: 1, zeitraum: events, treffer: treffer(f, tvAn).length, zeitraumWort: 'in dieser Woche', schliessen: () => undefined })
}
async function oeffne(start: FilterState = EMPTY_FILTERS) {
  const s = await zeichne(h(Fenster, { start }))
  await s.tippe(s.knoepfe().find((k) => k.textContent.includes('mehr Filter'))!)
  return s
}
const jetzt = () => treffer(stand.f, stand.tvAn).length

/** Die Überschrift der Gruppe, in der ein Knopf steht: das `span` neben der Knopfreihe. */
function gruppeVon(k: MiniKnoten): string {
  for (let x = k.parentNode; x; x = x.parentNode) {
    const kopf = x.childNodes[0]
    if (kopf?.tagName === 'SPAN' && /\buppercase\b/.test(kopf.getAttribute('class') ?? '') && !kopf.contains(k)) return kopf.childNodes[0]?.textContent.replace(/\s*\(.*/, '') ?? ''
  }
  return ''
}
/** Der Name ohne Zahl, Zustand und Zeichen; so findet ihn der Test nach jedem Neuzeichnen wieder. */
const nameVon = (k: MiniKnoten) => (k.getAttribute('aria-label') ?? k.textContent).replace(/: (nicht gewählt|ausgewählt|ausgeschlossen).*/, '').replace(/ausgewählt|ausgeschlossen/g, '').replace(/^[^\p{L}≥]+/u, '').replace(/\s*\d+$/, (z) => (/^(ab|≥)/.test(k.textContent.trim()) ? z : '')).trim()
/** Bedienung, kein Filter: Grundstellung, Aufklappen, Merken, Verknüpfung (eigener Fall unten). */
const KEIN_FILTER = /^(alle|egal|weniger.*|.*alle anzeigen.*|.*weniger anzeigen|☆.*|★.*|Meine Anbieter.*|Auswahl merken.*|Alle zurücksetzen|Fertig|.*entfernen)$/

interface Filterknopf { gruppe: string; name: string }
const filterKnoepfe = (s: Awaited<ReturnType<typeof oeffne>>): Filterknopf[] =>
  s.knoepfe().map((k) => ({ gruppe: gruppeVon(k), name: nameVon(k) })).filter((k) => k.gruppe && !KEIN_FILTER.test(k.name))
const finde = (s: Awaited<ReturnType<typeof oeffne>>, k: Filterknopf) => s.knoepfe().find((x) => gruppeVon(x) === k.gruppe && nameVon(x) === k.name && !/entfernen/.test(x.getAttribute('aria-label') ?? ''))!

console.log('\nJeder Filter des Kalenderfensters ändert die Termine:')
const alle = treffer(EMPTY_FILTERS, true).length
const erstes = await oeffne()
const liste = filterKnoepfe(erstes)
await erstes.ende()
const gruppen = [...new Set(liste.map((k) => k.gruppe))]
/* Kein Termin trägt je diesen Status (`releaseStatus`): Die Wahl leert den Kalender immer. Folgeauftrag, bis dahin namentlich. */
const IMMER_LEER = ['Erschienen', 'Termin unbekannt']
const wirkungslos: string[] = []
const leer: string[] = []
const falscheZahl: string[] = []
for (const k of liste) {
  const s = await oeffne()
  const zahl = /\s(\d+)\s*$/.exec(finde(s, k).textContent)?.[1]
  await s.tippe(finde(s, k))
  const gewaehlt = jetzt()
  if (zahl && Number(zahl) !== gewaehlt && !/^(ab|≥)/.test(k.name)) falscheZahl.push(`${k.gruppe}: ${k.name} zeigt ${zahl}, findet ${gewaehlt}`)
  await s.tippe(finde(s, k))
  if (gewaehlt === alle && jetzt() === alle) wirkungslos.push(`${k.gruppe}: ${k.name}`)
  if (gewaehlt === 0) leer.push(k.name)
  await s.ende()
}
pruefe(`${liste.length} Knöpfe in ${gruppen.length} Gruppen, keiner ohne Wirkung`, liste.length >= 40 && wirkungslos.length === 0, { liste: liste.length, wirkungslos })
pruefe('Schnellfilter, Plattform, Film / Serie, Status, Wertung, FSK, Genre, Art, Herkunft und Keywords sind dabei', gruppen.length === 10, gruppen)
pruefe('keiner leert den Kalender immer, außer den zwei bekannten', leer.join() === IMMER_LEER.join(), leer)
pruefe('die Zahl am Knopf ist die Zahl der Treffer (auch im Kanal eines Anbieters)', falscheZahl.length === 0, falscheZahl)

console.log('\n„egal / alle“ steht nur, wo es wirkt:')
const mitSchalter: string[] = []
for (const g of gruppen) {
  const s = await oeffne()
  const [a, b] = liste.filter((k) => k.gruppe === g)
  await s.tippe(finde(s, a!))
  await s.tippe(finde(s, b!))
  const schalter = s.knopf('egal')
  if (schalter) {
    mitSchalter.push(g)
    await s.tippe(s.knopf('alle')!)
    const beide = jetzt()
    await s.tippe(s.knopf('egal')!)
    pruefe(`${g}: „${a!.name}“ und „${b!.name}“, egal findet mehr als alle`, jetzt() > beide && beide > 0, [beide, jetzt()])
  }
  await s.ende()
}
pruefe('Schalter bei Genre und Keywords, nicht bei Plattform und Art (ein Termin hat davon je einen)', mitSchalter.join() === 'Genre,Keywords', mitSchalter)
pruefe('Vorgabe bei Genre ist „alle“', treffer({ ...EMPTY_FILTERS, genres: ['Action', 'Fantasy'] }, true).length === 1)

console.log('\n„Alle zurücksetzen“ nur mit gesetztem Filter:')
const RUECK = 'Alle zurücksetzen'
const s1 = await oeffne()
pruefe('Kalenderfenster ohne Filter: kein Knopf, „Fertig“ bleibt', !s1.knopf(RUECK) && !!s1.knopf('Fertig'))
await s1.tippe(finde(s1, { gruppe: 'FSK', name: 'ab 12' }))
pruefe('… mit Filter steht er da', !!s1.knopf(RUECK))
await s1.tippe(s1.knoepfe().filter((k) => k.textContent.trim() === RUECK).at(-1)!)
pruefe('… und räumt auf, danach ist er weg', jetzt() === alle && !s1.knopf(RUECK), jetzt())
await s1.tippe(finde(s1, { gruppe: 'Schnell', name: 'TV' }))
await s1.tippe(finde(s1, { gruppe: 'Schnell', name: 'TV' }))
pruefe('… auch bei ausgeblendetem Fernsehen', !stand.tvAn && !!s1.knopf(RUECK))
await s1.ende()
const chips = async (filters: FilterState) => {
  const s = await zeichne(h(SucheLeerenContext.Provider, { value: () => undefined }, h(AktiveChips, { filters, onChange: () => undefined })))
  const texte = s.knoepfe().map((k) => k.textContent.trim())
  await s.ende()
  return texte
}
const nurSuche = await chips({ ...EMPTY_FILTERS, search: 'naruto' })
pruefe('Datenbank, nur Suche: der Suchbegriff bleibt entfernbar, kein „Alle zurücksetzen“', nurSuche.length === 1 && nurSuche[0]!.includes('naruto'), nurSuche)
const sucheUndFilter = await chips({ ...EMPTY_FILTERS, search: 'naruto', fsk: [12] })
pruefe('Datenbank, Suche und Filter: beides und der Knopf', sucheUndFilter.length === 3 && sucheUndFilter[2] === RUECK, sucheUndFilter)

let geleert: FilterState | undefined
const s2 = await zeichne(h(AktiveChips, { filters: { ...EMPTY_FILTERS, fsk: [12] }, onChange: (f) => void (geleert = f) }))
await s2.tippe(s2.knopf(RUECK)!)
await s2.ende()
pruefe('… der Knopf nimmt alle Filter weg', JSON.stringify(geleert) === JSON.stringify(EMPTY_FILTERS), geleert)

/* Das echte Filterfenster der Datenbank am Handy; es hängt sich an die Leiste seines Knopfs und legt einen Verlaufseintrag an. */
Object.assign(MiniKnoten.prototype, {
  closest(this: MiniKnoten) {
    let k: MiniKnoten | null = this
    while (k && k.getAttribute('role') !== 'toolbar') k = k.parentNode
    return k
  },
  querySelector: () => null,
  offsetHeight: 60,
})
Object.assign(document.body, { children: [] })
const verlauf = { state: null, pushState() {}, replaceState() {}, back() {} }
Object.assign(window, { history: verlauf, location: { href: 'https://x.test/', hash: '' } })
const { DbKopfbereich } = await import('../web/src/components/filter/DbWerkzeug.tsx')
async function dbFenster(filters: FilterState) {
  const gesetzt: FilterState[] = []
  const nichts = () => undefined
  const props = { meta: data.meta, filters, onFiltersChange: (f: FilterState) => void gesetzt.push(f), favoriteCount: 0, ergebnisse: 1, mitSynchro: 1, suche: filters.search, sort: 'relevanz', onSortChange: nichts, ohneSynchro: false, onOhneSynchroChange: nichts, laedt: false, grouped: false, onGroupedChange: nichts, onHinweisLoesen: nichts }
  const s = await zeichne(h(DbKopfbereich, props as unknown as Parameters<typeof DbKopfbereich>[0]))
  const koerper = document.body as unknown as MiniKnoten
  const alleKnoepfe = () => koerper.finde((k) => k.tagName === 'BUTTON')
  await act(async () => klicke(koerper, alleKnoepfe().find((k) => k.getAttribute('aria-controls') === 'ak-filter')!))
  const fuss = () => koerper.finde((k) => k.getAttribute('id') === 'ak-filter')[0]!.finde((k) => k.tagName === 'BUTTON')
  const rueck = fuss().find((k) => k.textContent.trim() === RUECK)
  const fertig = fuss().some((k) => k.textContent.trim() === 'Fertig')
  /* Das Fenster ist ein Portal in der Leiste: Dort hört React zu, nicht am `body`. */
  if (rueck) await act(async () => klicke(koerper.finde((k) => k.getAttribute('role') === 'toolbar')[0]!, rueck))
  await s.ende()
  return { rueck: !!rueck, fertig, gesetzt }
}
const d1 = await dbFenster({ ...EMPTY_FILTERS, search: 'naruto' })
pruefe('Fenster der Datenbank, nur Suche: kein Knopf, „Fertig“ bleibt', !d1.rueck && d1.fertig, d1)
const d2 = await dbFenster({ ...EMPTY_FILTERS, search: 'naruto', fsk: [12] })
pruefe('… mit einem Filter: Knopf, die Suche bleibt beim Zurücksetzen (Daniel, 29.09.2026)', d2.rueck && d2.gesetzt.length === 1 && d2.gesetzt[0]!.fsk.length === 0 && d2.gesetzt[0]!.search === 'naruto', d2)

console.log('\nIn der Datenbank bleibt der Schalter bei Plattform und Art (ein Titel hat mehrere Wege):')
{
  let f: FilterState = { ...EMPTY_FILTERS, platforms: ['netflix', 'crunchyroll'], releaseTypes: ['weekly', 'batch'] }
  const s = await zeichne(h(FilterDetailsFeld, { meta: data.meta, filters: f, onChange: (n) => void (f = n), showConfidence: true }))
  await s.tippe(s.knoepfe().find((k) => k.textContent.includes('mehr Filter'))!)
  const schalter = s.knoepfe().filter((k) => k.textContent.trim() === 'alle' && gruppeVon(k) === '')
  const felder: string[] = []
  for (const k of schalter) {
    f = EMPTY_FILTERS
    await s.tippe(k)
    felder.push(Object.keys(f.modus).join())
  }
  pruefe('je ein Schalter für Plattform und Art', felder.join() === 'platforms,releaseTypes', felder)
  await s.ende()
}

console.log('\nLeerer Monat:')
async function monat(filters: FilterState, sichtbar: ReleaseEvent[], tvAn = true, datum = '2026-12-01') {
  const gesetzt: Partial<AppRoute>[] = []
  const tv: boolean[] = []
  const s = await zeichne(h(KalenderBereich, { data, route: { view: 'monat', date: datum, filters } as AppRoute, navigate: (n) => void gesetzt.push(n), events: sichtbar, favorites: new Set<number>(), hidden: new Set<number>(), onToggleFavorite() {}, onToggleHidden() {}, tvAn, setTvAn: (an) => void tv.push(an), termine: { alle: [], sichtbar: [] } }))
  await act(async () => {})
  const satz = s.behaelter.finde((k) => k.tagName === 'P').map((k) => k.textContent.trim()).join(' ')
  const knopf = s.behaelter.finde((k) => k.tagName === 'P').flatMap((p) => p.finde((k) => k.tagName === 'BUTTON'))[0]
  if (knopf) await s.tippe(knopf)
  await s.ende()
  return { satz, knopf: !!knopf, gesetzt, tv }
}
const paramount = { ...EMPTY_FILTERS, platforms: ['paramountplus'] } as FilterState
const m1 = await monat(paramount, [])
pruefe('mit Filter: der Satz der Woche und „Alle zurücksetzen“', m1.satz === `Nichts für diese Filter.${RUECK}`, m1.satz)
pruefe('… der Knopf nimmt die Filter weg und schaltet das Fernsehen ein', m1.gesetzt.length === 1 && m1.gesetzt[0]!.filters!.platforms.length === 0 && m1.tv.join() === 'true', m1)
const m2 = await monat(EMPTY_FILTERS, [], false)
pruefe('nur das Fernsehen ausgeblendet: ebenso', m2.knopf && m2.satz.startsWith('Nichts für diese Filter.'), m2.satz)
const m3 = await monat(EMPTY_FILTERS, [])
pruefe('ohne Filter: „Kein Termin in diesem Monat.“, kein Knopf', m3.satz === 'Kein Termin in diesem Monat.' && !m3.knopf, m3.satz)
pruefe('mit Terminen: kein Satz', (await monat(paramount, events)).satz === '')
pruefe('nur ein Termin in einem anderen Monat: der Satz steht', (await monat(paramount, events, true, '2027-02-01')).knopf)
pruefe('nur Discs: kein „Nichts für diese Filter“ (der Fuß des Fensters zählt sie)', (await monat(paramount, events.filter((e) => e.releaseType === 'disc'))).satz === '')

dom.entferne()
if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nKalenderfilter wirken: alle Zusicherungen erfüllt.')
