/**
 * Zusicherung (Daniel, 27.12.2026): Die TV-Karte wechselt ohne Neuladen. Das echte `DetailPanel` steht offen, die gestellte Uhr läuft über
 * den Beginn und das Programmende: vorher → läuft → weg; ohne bekanntes Ende vorher → begonnen. Dazu bleibt eine Stream-Pille daneben stehen.
 * Aufruf: `npm run check:logic`.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'

const speicher = new Map<string, string>()
const ort = { hash: '', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' }
class Beobachter {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const lager = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) }
Object.assign(globalThis, { IntersectionObserver: Beobachter, history: { replaceState() {}, pushState() {}, state: null }, location: ort, localStorage: lager, sessionStorage: lager })
Object.assign(globalThis, { fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }) })
ignoriereCss()
const { DetailPanel } = await import('../web/src/components/DetailPanel.tsx')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const QUELLE = 'https://www.anime2you.de/news/900001/probe/'
const NETFLIX = 'https://www.netflix.com/title/900101'
const TITEL = { id: 900101, slug: 'probe', format: 'MOVIE', titleEn: 'Probe', genres: [], keywords: [], dub: true, streams: [{ platform: 'netflix', url: NETFLIX, kind: 'stream', zugang: 'abo', dub: true }], watchLinks: [] } as unknown as Title
const FILM = { slug: 'probe-film', titleId: 900101, name: 'Probe', platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'movie', schedule: { firstEpisodeDate: '2027-01-08', time: '20:15' }, year: 2027, sources: [QUELLE], quellen: [{ url: QUELLE, name: 'anime2you.de' }] } as unknown as Release

const echtesWarten = globalThis.setTimeout
const pause = () => new Promise((fertig) => echtesWarten(fertig, 5))

/** Öffnet das Panel um 20:14:30 und liest den Zustand der Karte nach jedem der genannten Minutentakte (Berliner Zeit). */
async function verlauf(release: Release, takte: string[]): Promise<{ zustand: string; text: string; netflix: boolean }[]> {
  const g = globalThis as Record<string, unknown>
  const echt = [g.setTimeout, g.clearTimeout]
  const uhr = attrappeUhr()
  g.setTimeout = uhr.setTimeout
  g.clearTimeout = uhr.clearTimeout
  let zurueck = festeUhr('2027-01-08T20:14:30+01:00')
  const dom = installiereMiniDom(
    { ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: ort, scrollTo() {}, innerWidth: 400, getComputedStyle: () => ({}) } as never,
    () => ({}),
  )
  Object.assign(document, { querySelector: () => null, querySelectorAll: () => [], title: 'Start' })
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const data = { titles: [TITEL], titleById: new Map([[TITEL.id, TITEL]]), releases: [release], releaseBySlug: new Map([[release.slug, release]]), events: [], eventsByDate: new Map(), nurUntertitelByTitle: new Map(), releasesByTitle: new Map([[TITEL.id, [release]]]), meta: {} }
  const e = { data, titleId: TITEL.id, favorites: new Set(), hidden: new Set(), onToggleFavorite() {}, onToggleHidden() {}, onClose() {}, onFilterBy() {}, onOpenTitle() {} }
  const lies = () => {
    const karte: MiniKnoten | undefined = dom.wurzel.finde((k) => k.getAttribute('data-tv-karte') !== null)[0]
    return { zustand: karte?.getAttribute('data-tv-karte') ?? 'keine Karte', text: karte?.textContent ?? '', netflix: dom.wurzel.finde((k) => k.getAttribute('href') === NETFLIX).length > 0 }
  }
  await act(async () => wurzel.render(h(DetailPanel as never, e as never)))
  await act(async () => void (await pause()))
  const staende = [lies()]
  for (const [i, um] of takte.entries()) {
    await uhr.schiebe(i ? 60_000 : 30_000, async (f) => {
      zurueck()
      zurueck = festeUhr(`2027-01-08T${um}:00+01:00`)
      await act(async () => f())
    })
    staende.push(lies())
  }
  await act(async () => wurzel.unmount())
  zurueck()
  dom.entferne()
  g.setTimeout = echt[0]
  g.clearTimeout = echt[1]
  return staende
}

console.log('\nFilm mit Programmende, Panel bleibt offen:')
{
  const [vorher, beginn, spaet, ende] = await verlauf({ ...FILM, sendungen: [{ start: '2027-01-08T20:15', ende: '2027-01-08T22:00' }] } as Release, ['20:15', '21:59', '22:00'])
  pruefe('20:14: vorher, „in 1 Min.“', vorher?.zustand === 'vorher' && vorher.text.includes('in 1 Min.'), vorher)
  pruefe('20:15: läuft, ohne Neuladen', beginn?.zustand === 'laeuft' && beginn.text.includes('Jetzt live ansehen'), beginn)
  pruefe('21:59: läuft noch', spaet?.zustand === 'laeuft', spaet)
  pruefe('22:00: die Karte ist weg, die Stream-Pille steht', ende?.zustand === 'keine Karte' && ende.netflix, ende)
}

console.log('\nFilm ohne bekanntes Ende:')
{
  const [vorher, beginn] = await verlauf(FILM, ['20:15'])
  pruefe('20:14: vorher', vorher?.zustand === 'vorher', vorher)
  pruefe('20:15: die Karte bleibt und sagt „begonnen“, nicht „läuft“', beginn?.zustand === 'begonnen' && beginn.text.includes('Ende nicht bekannt') && !beginn.text.includes('Läuft'), beginn)
}

console.log(`\nTV-Karte, Takt: ${verletzt ? `${verletzt} verletzt` : 'alle Prüfungen bestanden'}`)
process.exit(verletzt ? 1 : 0)
