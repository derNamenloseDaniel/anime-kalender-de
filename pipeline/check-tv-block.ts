/**
 * Zusicherungen zum Fernsehen in Blöcken (28.12.2026): Mehrere Folgen am Stück, für die eine Quelle nur den Beginn nennt. Geprüft am fertigen Kasten,
 * mit Terminen aus dem echten Aufspalten und der Premieren-Auskunft des Baus:
 *  - Keine zweite Folge trägt die Uhrzeit der ersten („+1 um 20:55“, Akame ga Kill!); eine belegte eigene Uhrzeit steht da.
 *  - Premieren eines Blocks sind eine Zeile (Call of the Night: drei Folgen in zwei Zeilen); Premiere und Wiederholung bleiben getrennt.
 * Läuft in `check:logic`.
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { attrappeUhr, installiereMiniDom, klicke, type MiniKnoten } from '../tools/mini-dom.ts'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { expandEvents } from '../shared/logic.ts'
import { istPremiere } from '../shared/tv-signale.ts'
import { schreibeTvAuskunft } from './bau/10-termine.ts'
import { eigeneZeiten } from '../web/src/lib/buendel.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { TvKasten } from '../web/src/components/kalender/TvKasten.tsx'

let fehler = 0
function gleich(text: string, ist: unknown, soll: unknown): void {
  const [a, b] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (a === b) return
  fehler++
  console.error(`FEHLER ${text}:\n  ist  ${a}\n  soll ${b}`)
}

const TAG = '2026-12-28'
const titel = (id: number, mehr: Partial<Title> = {}): Title => ({ id, titleDe: `Titel ${id}`, format: 'TV', episodes: 12, streams: [], ...mehr }) as unknown as Title
const reihe = (titleId: number, folgen: Record<number, string>, mehr: Partial<Release['schedule']> = {}): Release =>
  ({
    slug: `r${titleId}`,
    titleId,
    name: `Titel ${titleId}`,
    platform: 'tv',
    sender: 'ProSieben FUN',
    releaseType: 'weekly',
    sources: ['https://example.org/'],
    schedule: { firstEpisodeDate: Object.values(folgen)[0], time: '20:55', episodeCount: 12, wochentage: [1], firstEpisodeNumber: Number(Object.keys(folgen)[0]), observed: folgen, ...mehr },
  }) as unknown as Release

function datensatz(releases: Release[], titles: Title[]): { data: Dataset; events: ReleaseEvent[] } {
  const events = releases.flatMap(expandEvents)
  const log = console.log
  console.log = () => undefined
  try {
    schreibeTvAuskunft(events, releases, new Map(titles.map((t) => [t.id, t])))
  } finally {
    console.log = log
  }
  const releasesByTitle = new Map(titles.map((t) => [t.id, releases.filter((r) => r.titleId === t.id)]))
  const data = { titleById: new Map(titles.map((t) => [t.id, t])), releasesByTitle, releaseBySlug: new Map(releases.map((r) => [r.slug, r])) } as unknown as Dataset
  return { data, events }
}

function kasten(releases: Release[], titles: Title[]) {
  const { data, events } = datensatz(releases, titles)
  return createElement(TvKasten, { termine: events.filter((e) => e.date === TAG), data, hidden: new Set<number>(), onOpen: () => undefined })
}

/** Die Zeilen des Kastens am Tag als Text, Bausteine mit „|“ getrennt. */
function zeilen(releases: Release[], titles: Title[]): string[] {
  return renderToStaticMarkup(kasten(releases, titles))
    .split('<li data-tv-zeile')
    .slice(1)
    .map((li) => li.replace(/^[^>]*>/, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|').replace(/^\||\|$/g, ''))
}

/* Akame ga Kill! am 28.12.2026: zwei Folgen „ab 20:55 Uhr“. */
const alt = titel(1, { deErstausgabe: { von: '2015-01-01', synchro: true } } as Partial<Title>)
const block = { 12: TAG, 13: TAG }
gleich('nur der Beginn belegt: „+1“ ohne Uhrzeit', zeilen([reihe(1, block)], [alt]), ['20:55|Titel 1|ProSieben FUN · Folge 12|+1'])
gleich('eigene Uhrzeit belegt: sie steht da', zeilen([reihe(1, block, { zeiten: { 13: '21:20' } })], [alt]), ['20:55|Titel 1|ProSieben FUN · Folge 12|+1 um 21:20'])
gleich('ganz ohne Uhrzeit: „–“ und „+1“', zeilen([reihe(1, block, { time: undefined })], [alt]), ['–|Titel 1|ProSieben FUN · Folge 12|+1'])
gleich('drei Folgen, die letzte ohne eigene Uhrzeit: keine behauptet', zeilen([reihe(1, { 10: TAG, 11: TAG, 12: TAG }, { zeiten: { 11: '21:20', 12: '21:20' } })], [alt]), ['20:55|Titel 1|ProSieben FUN · Folge 10|+2'])
gleich('drei Folgen mit eigenen Uhrzeiten', zeilen([reihe(1, { 10: TAG, 11: TAG, 12: TAG }, { zeiten: { 11: '21:20', 12: '21:45' } })], [alt]), ['20:55|Titel 1|ProSieben FUN · Folge 10|+2, zuletzt um 21:45'])

const e = (time?: string, mehr: Partial<ReleaseEvent> = {}): ReleaseEvent => ({ time, ...mehr }) as ReleaseEvent
gleich('eigeneZeiten: verglichen wird mit der vorigen Folge', eigeneZeiten([e('20:55'), e('20:55'), e('21:20'), e('21:20'), e('20:55')]), ['', '21:20', '', '20:55'])
gleich('eigeneZeiten: geschätzte tragen ihr Zeichen, eine einzelne Folge hat keine weiteren', [eigeneZeiten([e('20:55'), e('21:20', { timeEstimated: true })]), eigeneZeiten([e('20:55')])], [['≈ 21:20'], []])

/* Call of the Night, Staffel 2: drei Folgen „ab circa 22:15 Uhr“, erstmals auf Deutsch. */
const neu = titel(2, { deErstausgabe: { von: '2026-12-01', synchro: true } } as Partial<Title>)
const abend = reihe(2, { 1: TAG, 2: TAG, 3: TAG, 4: '2027-01-04', 5: '2027-01-04' }, { time: '22:15' })
gleich('Premieren am Stück: eine Zeile mit Fähnchen', zeilen([abend], [neu]), ['22:15|Titel 2|Premiere|ProSieben FUN · Folge 1|+2'])
gleich('jede Folge des Blocks ist Premiere, auch am zweiten Abend', datensatz([abend], [neu]).events.slice(0, 5).map((x) => x.tvPremiere), [true, true, true, true, true])
gleich('eine Lücke davor ist keine Premiere', datensatz([{ ...reihe(2, { 1: TAG, 3: TAG }, { time: '22:15' }), tvLetzteSichtung: TAG, folgenBelegt: true }], [neu]).events.map((x) => [x.episode, x.tvPremiere]).filter(([n]) => n === 3), [[3, undefined]])

/* Der Vergleich am selben Tag: früher am Abend oder niedrigere Nummer im selben Block, sonst nicht. */
const frage = (zeitDavor: string | undefined, zeit: string | undefined, davor = 1, folge = 2): boolean | undefined =>
  istPremiere(folge, TAG, neu, [reihe(2, { [davor]: TAG, [folge]: TAG }, { time: undefined, zeiten: { ...(zeitDavor ? { [davor]: zeitDavor } : {}), ...(zeit ? { [folge]: zeit } : {}) } })], undefined, zeit)
gleich('Folge 1 früher, zugleich, beide ohne Uhrzeit: Folge 2 ist Premiere', [frage('22:15', '22:45'), frage('22:15', '22:15'), frage(undefined, undefined)], [true, true, true])
gleich('Folge 1 erst später am Tag: keine Aussage', frage('22:45', '22:15'), undefined)

/* Premiere und spätere Wiederholung derselben Folge am selben Tag bleiben zwei Zeilen. */
const nachts = { ...reihe(2, { 1: TAG }, { time: '23:55', episodeCount: 1 }), slug: 'nachts' } as Release
gleich('Premiere und Wiederholung getrennt', zeilen([reihe(2, { 1: TAG }, { time: '22:15', episodeCount: 1 }), nachts], [neu]), ['22:15|Titel 2|Premiere|ProSieben FUN · Folge 1', '23:55|Titel 2|ProSieben FUN · Folge 1'])

/* Ein Tipp auf „+2 …“ nennt die belegten Uhrzeiten, und nur die; ohne eine einzige gibt es nichts anzutippen. */
const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
async function nachTipp(r: Release): Promise<string | undefined> {
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(kasten([r], [alt])))
  const knopf = dom.wurzel.finde((k: MiniKnoten) => k.tagName === 'BUTTON' && k.getAttribute('aria-expanded') !== null)[0]
  if (knopf) await act(async () => klicke(dom.wurzel, knopf))
  const text = knopf?.textContent
  await act(async () => wurzel.unmount())
  return text
}
const dreiAmStueck = { 10: TAG, 11: TAG, 12: TAG, 13: TAG }
gleich('aufgeklappt: die belegten Uhrzeiten', await nachTipp(reihe(1, dreiAmStueck, { zeiten: { 11: '21:20', 12: '21:20', 13: '21:45' } })), 'Auch um 21:20, 21:45')
gleich('ohne belegte Uhrzeit kein Knopf', await nachTipp(reihe(1, block)), undefined)
dom.entferne()

if (fehler) {
  console.error(`check-tv-block: ${fehler} Fehler`)
  process.exit(1)
}
console.log('check-tv-block: ok')
