/**
 * **Was der Kalender zählt, zeigt er; was er anbietet, trifft auch** (27.12.2026). „Erschienen“ und „Termin unbekannt“ leerten Woche und Monat
 * immer, weil kein Termin diesen Status trägt. Der Monat zählte Discs in Kopf und Filter, zeichnete aber keine.
 *
 * Gezeichnet werden das echte Filterfenster und der echte Monat (Desktop und Handy) mit erfundenen Titeln und festem Tag. Die Status-Regel hängt
 * an `releaseStatus`: Jeder angebotene Status kommt dort vor, und umgekehrt. Aufruf: `npx tsx pipeline/check-kalender-status-und-disc.ts`.
 */
import { act, createElement as h } from 'react'
import { releaseStatus } from '../shared/logic.ts'
import { addDays } from '../shared/time.ts'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, loese, MiniKnoten } from '../tools/mini-dom.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { EMPTY_FILTERS, TERMIN_STATUS } from '../web/src/lib/filters.ts'
import { LISTEN_SCHLUESSEL, listenfilterLesen } from '../web/src/lib/kalender-listen-speicher.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* --- Kulisse: am 10. nur Discs, am 11. Stream, TV und Disc, am 12. nur Fernsehen, sonst leer --- */
interface Vorgabe { tag: string; platform: string; name: string }
const TERMINE: Vorgabe[] = [
  { tag: '2026-12-10', platform: 'disc', name: 'Disc Alpha' },
  { tag: '2026-12-10', platform: 'disc', name: 'Disc Beta' },
  { tag: '2026-12-11', platform: 'netflix', name: 'Strom Gamma' },
  { tag: '2026-12-11', platform: 'tv', name: 'Sendung Delta' },
  { tag: '2026-12-11', platform: 'disc', name: 'Disc Epsilon' },
  { tag: '2026-12-12', platform: 'tv', name: 'Sendung Zeta' },
]
const art = (v: Vorgabe) => (v.platform === 'disc' ? 'disc' : 'weekly')
const titles = TERMINE.map((v, i) => ({ id: 900_101 + i, titleDe: v.name, titleRomaji: v.name, genres: [], keywords: [], streams: [], studios: [] })) as unknown as Title[]
const releases = TERMINE.map((v, i) => ({ slug: `r-${i}`, titleId: titles[i]!.id, name: v.name, platform: v.platform, releaseType: art(v), year: 2026, schedule: { firstEpisodeDate: v.tag } })) as unknown as Release[]
const events = TERMINE.map((v, i) => ({ id: `r-${i}@${v.tag}`, releaseSlug: `r-${i}`, titleId: titles[i]!.id, name: v.name, platform: v.platform, releaseType: art(v), date: v.tag })) as unknown as ReleaseEvent[]
const data = {
  titles,
  releases,
  events,
  titleById: new Map(titles.map((t) => [t.id, t])),
  releaseBySlug: new Map(releases.map((r) => [r.slug, r])),
  releasesByTitle: new Map(releases.map((r) => [r.titleId, [r]])),
  meta: { genres: [], keywords: [], platforms: ['netflix', 'tv', 'disc'], years: [2026], providers: [] },
} as unknown as Dataset

/* --- Mini-DOM --- */
ignoriereCss()
const schirm = { breit: true }
const uhr = attrappeUhr()
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: schirm.breit, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
const gespeichert = new Map<string, string>()
const speicher = { getItem: (k: string) => gespeichert.get(k) ?? null, setItem: (k: string, w: string) => void gespeichert.set(k, w), removeItem: (k: string) => void gespeichert.delete(k) }
Object.assign(globalThis, { localStorage: speicher, sessionStorage: speicher, ResizeObserver: class { observe() {} disconnect() {} } })
Object.assign(window, { localStorage: speicher, innerHeight: 800, scrollTo() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {} })
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [] })
Object.assign(MiniKnoten.prototype, {
  getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 20, right: 20, width: 20, height: 20 }),
  querySelector: () => null,
  closest(this: MiniKnoten, wahl: string) {
    const merkmal = wahl.replace(/[[\]]/g, '')
    for (let k: MiniKnoten | null = this; k; k = k.parentNode) if (k.getAttribute(merkmal) !== null) return k
    return null
  },
})
const { createRoot } = await import('react-dom/client')
const { FilterDetailsFeld } = await import('../web/src/components/FilterDetails.tsx')
const { MonthView } = await import('../web/src/components/MonthView.tsx')

const koerper = document.body as unknown as MiniKnoten
async function zeichne(element: ReturnType<typeof h>) {
  const behaelter = document.createElement('div') as unknown as MiniKnoten
  koerper.appendChild(behaelter)
  const wurzel = createRoot(behaelter as unknown as Element)
  await act(async () => wurzel.render(element))
  return {
    behaelter,
    knoepfe: () => behaelter.finde((k) => k.tagName === 'BUTTON'),
    tippe: (k: MiniKnoten) => act(async () => klicke(behaelter, k)),
    ende: async () => {
      await act(async () => wurzel.unmount())
      koerper.removeChild(behaelter)
    },
  }
}

console.log('\nStatus im Filterfenster:')
const STATUS = ['Läuft', 'TBA', 'Abgeschlossen', 'Erschienen', 'Termin unbekannt']
async function statusChips(kalender: boolean): Promise<string[]> {
  const mehr = kalender ? { tvAn: true, setTvAn: () => undefined } : { showConfidence: true }
  const s = await zeichne(h(FilterDetailsFeld, { meta: data.meta, filters: EMPTY_FILTERS, onChange: () => undefined, ...mehr } as unknown as Parameters<typeof FilterDetailsFeld>[0]))
  const auf = s.knoepfe().find((k) => k.textContent.includes('mehr Filter'))
  if (auf) await s.tippe(auf)
  const texte = s.knoepfe().map((k) => k.textContent.trim())
  await s.ende()
  return STATUS.filter((x) => texte.includes(x))
}
const imKalender = await statusChips(true)
pruefe('Kalender: Läuft, TBA, Abgeschlossen', imKalender.join() === 'Läuft,TBA,Abgeschlossen', imKalender)
const inDatenbank = await statusChips(false)
pruefe('Datenbank: alle fünf', inDatenbank.join() === STATUS.join(), inDatenbank)
{
  const HEUTE = '2026-12-15'
  const mitPlan = (start: number, folgen: number) => ({ slug: 'x', titleId: 1, releaseType: 'weekly', platform: 'netflix', schedule: { firstEpisodeDate: addDays(HEUTE, start), episodeCount: folgen } }) as unknown as Release
  const moeglich = new Set([-400, -100, -7, 0, 7, 100].flatMap((start) => [1, 12].map((folgen) => releaseStatus(mitPlan(start, folgen), HEUTE))))
  pruefe('Ein Release mit Termin trägt genau diese drei Status', [...moeglich].sort().join() === [...TERMIN_STATUS].sort().join(), [...moeglich])
}

console.log('\nFrüher gespeicherte Wahl:')
gespeichert.set(LISTEN_SCHLUESSEL, JSON.stringify({ v: 1, eingeschlossen: { statuses: ['erschienen', 'airing'], fsk: [12] }, ausgeschlossen: { statuses: ['unbekannt', 'tba'] } }))
const gelesen = listenfilterLesen()
pruefe('„Erschienen“ und „Termin unbekannt“ entfallen, die übrige Wahl bleibt', gelesen.statuses.join() === 'airing' && gelesen.excluded.statuses.join() === 'tba' && gelesen.fsk.join() === '12', gelesen)
gespeichert.clear()

/* --- Monat --- */
async function monat(breit: boolean, sichtbar = events) {
  schirm.breit = breit
  const geoeffnet: string[] = []
  const zurWoche: string[] = []
  const s = await zeichne(h(MonthView, { data, events: sichtbar, anchorDate: '2026-12-01', hidden: new Set<number>(), onOpen: (slug: string) => void geoeffnet.push(slug), onPickDay: (tag: string) => void zurWoche.push(tag) }))
  const discs = () => s.behaelter.finde((k) => k.getAttribute('data-monatsdisc') !== null)
  const karte = () => koerper.finde((k) => k.getAttribute('role') === 'dialog')[0]
  return { ...s, geoeffnet, zurWoche, discs, karte }
}
const zahl = (k: MiniKnoten) => Number(/\d+/.exec(k.textContent)?.[0])
const summe = (liste: MiniKnoten[]) => liste.reduce((n, k) => n + zahl(k), 0)
const alleDiscs = events.filter((e) => e.releaseType === 'disc')

console.log('\nDiscs im Monat, breiter Schirm:')
const g = await monat(true)
pruefe('je Tag mit Disc eine Zeile, zusammen so viele wie gezählt', g.discs().length === 2 && summe(g.discs()) === alleDiscs.length, g.discs().map((k) => k.textContent))
pruefe('die Zeile sagt „2 im Handel“ und nennt Vorlesenden den Tag', g.discs()[0]!.textContent.trim() === '2 im Handel' && /^Im Handel am .*10/.test(g.discs()[0]!.getAttribute('aria-label') ?? ''), g.discs()[0]?.getAttribute('aria-label'))
await g.tippe(g.discs()[0]!)
pruefe('ein Klick zeigt die Discs dieses Tages, keine anderen', /Disc Alpha.*Disc Beta/.test(g.karte()?.textContent ?? '') && !g.karte()!.textContent.includes('Epsilon'), g.karte()?.textContent)
const eintrag = g.karte()?.finde((k) => k.tagName === 'BUTTON' && k.textContent.includes('Disc Beta'))[0]
if (eintrag) await act(async () => void loese(koerper, 'click', eintrag))
pruefe('ein Eintrag öffnet seine Disc, die Karte schließt', g.geoeffnet.join() === 'r-1' && !g.karte(), [g.geoeffnet, !!g.karte()])
await g.ende()
const nurDisc = await monat(true, alleDiscs)
pruefe('Filter „Disc“: Der Monat bleibt nicht leer', summe(nurDisc.discs()) === 3)
await nurDisc.ende()
const ohneDisc = await monat(true, events.filter((e) => e.releaseType !== 'disc'))
pruefe('ohne Discs keine Zeile', ohneDisc.discs().length === 0)
await ohneDisc.ende()

console.log('\nDiscs im Monat, Handy:')
const klein = await monat(false)
const zelle = (tag: number) => klein.knoepfe().find((k) => new RegExp(`^${tag}(?!\\d)`).test(k.childNodes[0]?.textContent.trim() ?? ''))!
pruefe('Zahl je Tag, zusammen so viele wie gezählt', klein.discs().length === 2 && summe(klein.discs()) === alleDiscs.length, klein.discs().map((k) => k.textContent))
pruefe('Vorlesende hören „2 im Handel“; TV und Disc stehen beide da', (zelle(10).getAttribute('aria-label') ?? '').includes('2 im Handel') && /1 im TV, 1 im Handel/.test(zelle(11).getAttribute('aria-label') ?? ''), [zelle(10).getAttribute('aria-label'), zelle(11).getAttribute('aria-label')])
pruefe('ein Tag nur mit Fernsehen sagt nichts vom Handel', !(zelle(12).getAttribute('aria-label') ?? '').includes('Handel'), zelle(12).getAttribute('aria-label'))
await klein.tippe(zelle(10))
pruefe('ein Tipp auf einen Tag nur mit Discs klappt sie auf und springt nicht zur Woche', /Im Handel.*Disc Alpha.*Disc Beta/.test(klein.karte()?.textContent ?? '') && klein.zurWoche.length === 0, [klein.karte()?.textContent, klein.zurWoche])
await klein.tippe(zelle(10))
await klein.tippe(zelle(11))
pruefe('ein gemischter Tag: erst Stream, dann Fernsehen, dann Handel', /Strom Gamma.*Im Fernsehen.*Sendung Delta.*Im Handel.*Disc Epsilon/.test(klein.karte()?.textContent ?? ''), klein.karte()?.textContent)
await klein.tippe(zelle(11))
await klein.tippe(zelle(12))
pruefe('… ohne Disc kein Kopf „Im Handel“', klein.karte()?.textContent.includes('Sendung Zeta') === true && !klein.karte()!.textContent.includes('Im Handel'), klein.karte()?.textContent)
await klein.tippe(zelle(12))
await klein.tippe(zelle(20))
pruefe('ein leerer Tag führt weiter in die Woche', klein.zurWoche.join() === '2026-12-20', klein.zurWoche)
await klein.ende()

dom.entferne()
if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nKalender, Status und Discs: alle Zusicherungen erfüllt.')
