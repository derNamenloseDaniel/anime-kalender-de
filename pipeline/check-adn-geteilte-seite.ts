/**
 * Zusicherungen zu ADN-Folgen jenseits des Titels (DD-02), gemessen am Bauschritt `ergaenzeAdnTitel`:
 * - Wolf's Rain (ADN 1143, Folge 1–30): TV-Serie (26) und OVA (4) stehen auf einer aniSearch-Seite, die OVA bekommt ihren eigenen Termin (`bau/adn-geteilte-seite.ts`).
 * - Air Gear (ADN 22, Folge 1–25 und 21.5): die Zwischenfolge zählt nicht mit (`istZwischenfolge`, `lib/adn.ts`).
 * Erfundene Kennungen, Kulisse unter `AK_ROOT`.
 * Aufruf: npx tsx pipeline/check-adn-geteilte-seite.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { normalizeTitle } from './lib/crunchyroll.ts'
import type { AdnEpisode, AdnShow } from './lib/adn.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'adn-geteilte-seite-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')

let fehler = 0
let faelle = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

const [TV, OVA, SPECIAL, FREMD] = [900201, 900202, 900203, 900204]
const SHOW = 9921
const titel = (id: number, format: string, episodes: number, jpYear: number): Title =>
  ({ id, titleRomaji: id === TV ? 'Erfundenes Rudel' : `Erfundenes Rudel ${format}`, format, episodes, jpYear, franchiseId: TV, keywords: [], genres: [], streams: [] }) as unknown as Title
const SERIE = titel(TV, 'TV', 6, 2003)

/** aniSearch-Kennung je Titel in der Kulisse; TV, OVA und Special teilen sich 777, der fremde Titel hat eine eigene Seite. */
writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), `${TV}: 777\n${OVA}: 777\n${SPECIAL}: 777\n${FREMD}: 778\n`)
const folge = (episode: number | undefined, i: number, title?: string): AdnEpisode =>
  ({ date: '2024-08-16', time: '09:00', episode, season: '1', type: 'EPS', title, url: `https://animationdigitalnetwork.com/de/video/${SHOW}-erfunden/${100 + i}-folge-${episode ?? 'ohne'}` }) as AdnEpisode
const nummern = (...nrn: number[]): AdnEpisode[] => nrn.map((n, i) => folge(n, i))
const bis = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1)

const { ergaenzeAdnTitel } = await import('./bau/07-adn.ts')
const { istZwischenfolge } = await import('./lib/adn.ts')
function baue(episodes: AdnEpisode[], titelListe: Title[], anisearchId: number | null = 777): { releases: Release[]; titles: Map<number, Title> } {
  const show = { showId: SHOW, title: 'Erfundenes Rudel', url: '', episodes, batch: true, fromCatalog: true, ...(anisearchId === null ? {} : { anisearchId }) } as AdnShow
  writeFileSync(join(wurzel, 'data', 'adn-catalog.json'), JSON.stringify({ scrapedAt: '2026-12-23T05:00:00Z', window: { from: '', to: '' }, shows: [show] }))
  const titles = new Map(titelListe.map((t) => [t.id, structuredClone(t)]))
  const releases: Release[] = []
  ergaenzeAdnTitel({ titles, releases, titleByName: new Map([[normalizeTitle('Erfundenes Rudel'), titles.get(TV)!]]), seenSlugs: new Set() })
  return { releases, titles }
}
const kurz = (rs: Release[]) => rs.map((r) => [r.slug, r.titleId, r.schedule.episodeCount])
const EINER = (n: number) => [[`adn-${SHOW}`, TV, n]]

try {
  console.log('\nTV-Serie und OVA auf einer aniSearch-Seite')
  const zwei = baue(nummern(...bis(8)), [titel(OVA, 'OVA', 2, 2004), SERIE])
  pruefe('8 Folgen = 6 + 2: zwei Termine, der erste behält seine Adresse', kurz(zwei.releases), [[`adn-${SHOW}`, TV, 6], [`adn-${SHOW}-s1-20240816-${OVA}`, OVA, 2]])
  pruefe('jeder Termin führt auf seine erste Folge', zwei.releases.map((r) => /folge-(\d+)$/.exec(r.platformUrl ?? '')?.[1]), ['1', '7'])
  pruefe('jeder Termin nennt seine Nummern bei ADN', zwei.releases.map((r) => r.herkunft), ['ADN führt diese Staffel als Folgen 1–6 der ADN-Staffel 1.', 'ADN führt diese Staffel als Folgen 7–8 der ADN-Staffel 1.'])
  pruefe('beide Titel bekommen den ADN-Weg', [TV, OVA].map((id) => zwei.titles.get(id)!.streams.map((s) => [s.platform, s.dub])), [[['adn', true]], [['adn', true]]])
  const drei = baue(nummern(...bis(9)), [titel(SPECIAL, 'SPECIAL', 1, 2005), titel(OVA, 'OVA', 2, 2004), SERIE])
  pruefe('9 Folgen = 6 + 2 + 1: drei Termine nach Erscheinen', kurz(drei.releases), [[`adn-${SHOW}`, TV, 6], [`adn-${SHOW}-s1-20240816-${OVA}`, OVA, 2], [`adn-${SHOW}-s1-20240816-${SPECIAL}`, SPECIAL, 1]])

  pruefe('gleiches Jahr: die kleinere Kennung zuerst', kurz(baue(nummern(...bis(10)), [titel(OVA, 'OVA', 4, 2003), SERIE]).releases), [[`adn-${SHOW}`, TV, 6], [`adn-${SHOW}-s1-20240816-${OVA}`, OVA, 4]])

  const wellen = nummern(...bis(12)).map((e, i) => (i < 3 ? e : { ...e, date: '2024-09-20' }))
  pruefe('zwei Lieferwellen ohne passende Staffel: erst zusammengelegt, dann geteilt (6 + 6)', kurz(baue(wellen, [SERIE, titel(OVA, 'OVA', 6, 2004)]).releases), [[`adn-${SHOW}`, TV, 6], [`adn-${SHOW}-x-20240816-${OVA}`, OVA, 6]])
  const staffel2 = nummern(...bis(20)).map((e) => ({ ...e, season: '2' }))
  pruefe('ADN führt eine zweite Staffel: beide Termine bleiben, geteilt wird nur ein einziger Block', kurz(baue([...nummern(...bis(10)), ...staffel2], [SERIE, titel(OVA, 'OVA', 4, 2004), titel(FREMD, 'TV', 20, 2006)]).releases).map((x) => x.slice(1)), [[TV, 10], [FREMD, 20]])

  console.log('\nOhne Beleg bleibt die Zahl von ADN am Titel')
  const fremd = titel(FREMD, 'SPECIAL', 4, 2004)
  pruefe('Folgenzahl passt, aber das Special hat eine eigene aniSearch-Seite (Danganronpa 13 + 1)', kurz(baue(nummern(...bis(10)), [SERIE, fremd]).releases), EINER(10))
  pruefe('die ADN-Serie ist keiner aniSearch-Seite zugeordnet', kurz(baue(nummern(...bis(10)), [SERIE, titel(OVA, 'OVA', 4, 2004)], null).releases), EINER(10))
  pruefe('Summe geht nicht auf (10 statt 6 + 3)', kurz(baue(nummern(...bis(10)), [SERIE, titel(OVA, 'OVA', 3, 2004)]).releases), EINER(10))
  pruefe('Lücke in den Nummern: die Grenze ist nicht zu bestimmen', kurz(baue(nummern(...bis(7), 9, 10, 11), [SERIE, titel(OVA, 'OVA', 4, 2004)]).releases), EINER(10))
  pruefe('die OVA ist älter als die Serie', kurz(baue(nummern(...bis(10)), [SERIE, titel(OVA, 'OVA', 4, 2001)]).releases), EINER(10))
  pruefe('die Summe geht erst ab der OVA auf (3 + 7 statt 6 + …)', kurz(baue(nummern(...bis(10)), [SERIE, titel(OVA, 'OVA', 3, 2004), titel(SPECIAL, 'SPECIAL', 7, 2005)]).releases), EINER(10))
  pruefe('ungefähr eine Staffel (8 bei 6 Folgen), Summe geht nicht auf: wie bisher auf die Folgen des Titels gekürzt', kurz(baue(nummern(...bis(8)), [SERIE, titel(OVA, 'OVA', 3, 2004)]).releases), EINER(6))
  pruefe('eine OVA-Reihe allein auf ihrer Seite: ungefähr passend kürzt nicht', kurz(baue(nummern(...bis(8)), [{ ...SERIE, format: 'OVA' }]).releases), EINER(8))
  pruefe('Folgen passen in den Titel: ein Termin', kurz(baue(nummern(...bis(6)), [SERIE, titel(OVA, 'OVA', 4, 2004)]).releases), EINER(6))

  console.log('\nZwischenfolgen (21.5) zählen nicht mit')
  pruefe('nur halbe Nummern sind Zwischenfolgen', [21.5, 12.5, 21, 0, undefined].map((episode) => istZwischenfolge({ episode })), [true, true, false, false, false])
  const eine = baue([...nummern(1, 2, 3), folge(3.5, 8, 'Special Trick'), ...nummern(4, 5, 6)], [SERIE]).releases
  pruefe('6 Folgen und 3.5: sechs Folgen am Titel mit sechs', kurz(eine), EINER(6))
  pruefe('der Termin nennt sie mit Titel', eine[0]!.herkunft, 'ADN führt dazu Folge 3,5 („Special Trick“); sie steht zwischen zwei Folgen und ist nicht mitgezählt.')
  const mehr = baue([...nummern(1, 2), folge(2.5, 7), ...nummern(3, 4, 5), folge(5.5, 8, 'Zugabe'), ...nummern(6)], [SERIE]).releases
  pruefe('zwei Zwischenfolgen: beide genannt, keine gezählt', [kurz(mehr), mehr[0]!.herkunft], [EINER(6), 'ADN führt dazu Folge 2,5; sie steht zwischen zwei Folgen und ist nicht mitgezählt. ADN führt dazu Folge 5,5 („Zugabe“); sie steht zwischen zwei Folgen und ist nicht mitgezählt.'])
  const geteilt = baue([...nummern(1, 2, 3), folge(3.5, 8), ...nummern(4, 5, 6, 7), folge(7.5, 9, 'Zugabe'), ...nummern(8)], [SERIE, titel(OVA, 'OVA', 2, 2004)]).releases
  pruefe('je eine Zwischenfolge in Serie und OVA: jede steht nur an ihrem Titel', geteilt.map((r) => [r.titleId, r.schedule.episodeCount, ['3,5', '7,5'].map((n) => r.herkunft?.includes(n))]), [[TV, 6, [true, false]], [OVA, 2, [false, true]]])
  pruefe('sie schiebt die Serie nicht in die Staffelsuche: gleich langer Vorgänger bekommt den Termin nicht', kurz(baue([...nummern(1, 2, 3), folge(3.5, 8), ...nummern(4, 5, 6)], [titel(FREMD, 'TV', 6, 1999), SERIE]).releases), EINER(6))
  pruefe('Folgen ohne Nummer zählen weiter je Adresse', kurz(baue([folge(undefined, 1), folge(undefined, 2)], [SERIE]).releases), EINER(2))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(`\nADN, geteilte Seite und Zwischenfolgen: ${faelle} Fälle, ${fehler} Fehler`)
process.exit(fehler ? 1 : 0)
