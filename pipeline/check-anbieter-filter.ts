/**
 * Zusicherungen zum Anbieter-Filter der Datenbank (28.12.2026): Er liest den Anbieter eines Bezugswegs mit derselben Funktion wie die Titelansicht
 * (`anbieterDesShops`) und lässt weg, was sie als „nur Untertitel“ ausblendet. Geprüft über den echten Weg: `filterTitles`, die Zählung samt Rahmen,
 * die Pillen im Filterfeld (Datenbank mit, Kalender ohne Anbieter, die nur Wege haben) und die Anbieter des Kalenderfilters im Bau (`anbieterMitTermin`; `baueMeta` liest die Git-Historie, die der Merger nicht hat). Der Vergleich am Bestand steht in
 * `check-anbieter-filter-bestand.ts`. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h, useContext } from 'react'
import type { DataMeta, PlatformId, Release, ReleaseEvent, Title } from '../shared/types.ts'
import { anbieterMitTermin } from './bau/12-meta.ts'
import { FilterZaehlungContext } from '../web/src/lib/filter-zaehlung-kontext.ts'
import type { FilterZaehlung } from '../web/src/lib/filter-zaehlung.ts'
import { EMPTY_FILTERS, emptyLists, filterTitles, type FilterState } from '../web/src/lib/filters.ts'
import { ignoriereCss, installiereMiniDom, zeitscheibeSofort } from '../tools/mini-dom.ts'
ignoriereCss()
/* Die Zählung gibt den Faden nach einer Zeitscheibe ab; mit echtem `setTimeout` war sie auf einer lahmen Maschine bei der Zusicherung noch nicht fertig. */
zeitscheibeSofort()
const umgebung = () => installiereMiniDom({ setTimeout, clearTimeout, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as never, () => ({}))
const vorlauf = umgebung()
const dokument = (globalThis as unknown as { document: Record<string, unknown> }).document
dokument.oninput = null
const { createRoot } = await import('react-dom/client')
vorlauf.entferne()
const { FilterDetailsFeld } = await import('../web/src/components/FilterDetails.tsx')
const { FilterZaehlungsrahmen } = await import('../web/src/components/filter/FilterZaehlungsrahmen.tsx')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const [a, b] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (a === b) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${a} statt ${b}`)
}

const HEUTE = '2026-12-28'
const titel = (nr: number, teil: Partial<Title>): Title =>
  ({ id: 900000 + nr, titleDe: `T${nr}`, genres: [], keywords: [], streams: [], dubConfidence: 'high', format: 'TV', ...teil }) as unknown as Title
const weg = (name: string, teil = {}) => ({ name, url: 'https://example.org', kind: 'stream', zugang: 'abo', ...teil })
const mitWegen = (nr: number, ...namen: string[]) => titel(nr, { watchLinks: namen.map((n) => weg(n)) as never })
const release = (nr: number, platform: string, sprache?: string): Release =>
  ({ slug: `s${nr}-${platform}`, titleId: 900000 + nr, name: `T${nr}`, platform, releaseType: 'weekly', year: 2026, sprache, schedule: { firstEpisodeDate: '2026-01-01' } }) as unknown as Release

const alle = [
  mitWegen(1, 'maxdome', 'RTL+', 'Apple TV'),
  mitWegen(2, 'Paramount+'),
  mitWegen(3, 'Paramount+ über Apple TV'),
  mitWegen(4, 'Amazon Prime (ADN)'),
  mitWegen(5, 'Amazon Video'),
  titel(6, { watchLinks: [weg('YouTube', { zugang: 'kauf' })] as never }),
  titel(7, { watchLinks: [weg('YouTube', { kind: 'buy' })] as never }),
  titel(8, { streams: [{ platform: 'netflix', url: 'https://example.org' }, { platform: 'crunchyroll', url: 'https://example.org', dub: true }] as never }),
  titel(9, { streams: [{ platform: 'netflix', url: 'https://example.org' }] as never }),
  titel(10, { streams: [{ platform: 'netflix', url: 'https://example.org' }] as never, ankuendigung: { platform: 'netflix', synchro: 'offen' } as never }),
  titel(11, {}),
  titel(12, {}),
  titel(13, { streams: [{ platform: 'netflix', url: 'https://example.org' }] as never }),
]
const releasesByTitle = new Map([[900008, [release(8, 'crunchyroll')]], [900011, [release(11, 'wow', 'erwartet')]], [900012, [release(12, 'wow', 'offen')]], [900013, [release(13, 'netflix')]]])
const nurUntertitelByTitle = new Map([[900008, [release(8, 'netflix', 'omu')]], [900013, [release(13, 'netflix', 'omu')]]])
const data = { releasesByTitle, nurUntertitelByTitle } as never
const treffer = (f: Partial<FilterState>) => filterTitles(alle, data, { ...EMPTY_FILTERS, ...f }, HEUTE, new Set()).map((t) => t.id - 900000)
const nur = (p: PlatformId) => treffer({ platforms: [p] })
const ohne = (teil: Partial<FilterState['excluded']>) => treffer({ excluded: { ...emptyLists(), ...teil } })

console.log('Filter:')
pruefe('RTL+ als Bezugsweg zählt', nur('rtlplus'), [1])
pruefe('Paramount+ zählt, „Paramount+ über Apple TV“ ist ein anderes Angebot', nur('paramountplus'), [2])
pruefe('ein Prime-Kanal gehört zu Prime Video, nicht zum Anbieter des Kanals', [nur('primevideo'), nur('adn')], [[4], []])
pruefe('YouTube zum Kaufen und Leihen zählt, ein Händlerlink nicht', nur('youtube'), [6])
pruefe('ein Netflix-Weg, den nur ein Untertitel-Termin trägt, fehlt; ein Netflix-Weg mit angekündigtem Untertitel-Start auch', nur('netflix'), [9, 13])
pruefe('steht neben dem Untertitel-Termin ein anderer Netflix-Termin, bleibt auch der Netflix-Weg selbst', ohne({ releaseTypes: ['weekly'] }).includes(13), true)
pruefe('der deutsche Weg daneben bleibt', nur('crunchyroll'), [8])
pruefe('ein nur erwarteter Termin nennt keinen Anbieter, ein Termin mit offener Sprache schon', nur('wow'), [12])
pruefe('„RTL+ aus“ lässt den Titel mit weiterem Weg stehen, „Paramount+ aus“ nimmt den einzigen', [ohne({ platforms: ['rtlplus'] }).includes(1), ohne({ platforms: ['paramountplus'] }).includes(2)], [true, false])
pruefe('„Bezugsquelle“ fragt weiter nach dem Namen des Wegs', [treffer({ providers: ['RTL+'] }), ohne({ providers: ['Paramount+'] }).includes(2), ohne({ providers: ['Amazon Prime (ADN)'] }).includes(4)], [[1], false, false])
pruefe('kostenlos und YouTube: der Kaufweg ist nicht kostenlos', treffer({ kostenlosOnly: true, platforms: ['youtube'] }), [])
pruefe('derselbe Titel ohne die Untertitel-Termine rechnet neu', filterTitles([alle[7]!], { releasesByTitle } as never, { ...EMPTY_FILTERS, platforms: ['netflix'] }, HEUTE, new Set()).length, 1)

async function rendere(element: unknown) {
  const dom = umgebung()
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(element as never))
  const texte = dom.wurzel.finde((k) => k.tagName === 'BUTTON').map((k) => k.textContent.trim())
  await act(async () => wurzel.unmount())
  dom.entferne()
  return texte
}

console.log('Zahl an der Pille:')
let gezaehlt: FilterZaehlung | undefined
const Leser = () => {
  gezaehlt = useContext(FilterZaehlungContext) ?? gezaehlt
  return null
}
await rendere(h(FilterZaehlungsrahmen, { kern: { titel: alle, releasesByTitle, nurUntertitelByTitle, gruppiert: false, sort: 'relevanz', suche: '' }, children: h(Leser) } as never))
pruefe('die Zählung nennt dieselben Zahlen wie der Filter', (['rtlplus', 'youtube', 'netflix', 'primevideo', 'wow'] as const).map((p) => gezaehlt?.platforms.get(p)), [1, 1, 2, 1, 1])
let gelesen = 0
const waechter = new Proxy(alle[9]!, { get: (t, k, r) => (k === 'ankuendigung' && gelesen++, Reflect.get(t, k, r)) })
filterTitles([waechter], data, EMPTY_FILTERS, HEUTE, new Set())
pruefe('ohne Weg-Filter baut der Filter keine Wege (die Startdatei der Woche trägt `ankuendigung` nicht)', gelesen, 0)

console.log('Pillen:')
const meta = { genres: [], platforms: ['netflix', 'crunchyroll'], keywords: [], years: [], providers: ['maxdome', 'RTL+', 'YouTube', 'Amazon Prime (ADN)', 'Paramount+ über Apple TV'] } as unknown as DataMeta
const NAMEN = ['Netflix', 'Crunchyroll', 'YouTube', 'WOW', 'Pluto TV', 'RTL+', 'Unbekannt']
const feld = (props: Record<string, unknown>, zahlen?: Map<PlatformId, number>) =>
  rendere(h(FilterZaehlungContext.Provider, { value: zahlen && ({ platforms: zahlen, releaseTypes: new Map(), statuses: new Map(), schnell: {} } as FilterZaehlung) }, h(FilterDetailsFeld, { meta, filters: EMPTY_FILTERS, onChange: () => {}, favoriteCount: 0, ...props } as never)))
const anbieter = (texte: string[]) => texte.flatMap((t) => NAMEN.filter((n) => t.startsWith(n)))
pruefe('Datenbank: erst die Anbieter mit Terminen, dann die übrigen', anbieter(await feld({ showConfidence: true })), ['Netflix', 'Crunchyroll', 'WOW', 'RTL+', 'Pluto TV', 'YouTube'])
const zahlen = new Map<PlatformId, number>([['netflix', 2], ['youtube', 1], ['wow', 0]])
pruefe('… mit Zählung nur, wer Treffer hat', anbieter(await feld({ showConfidence: true }, zahlen)), ['Netflix', 'YouTube'])
const gesetzt = { ...EMPTY_FILTERS, platforms: ['wow'], excluded: { ...emptyLists(), platforms: ['plutotv'] } }
pruefe('… ein gewählter und ein ausgeschlossener Anbieter bleiben', (await feld({ showConfidence: true, filters: gesetzt }, zahlen)).filter((t) => /WOW|Pluto/.test(t)).length, 2)
pruefe('Kalender: nur Anbieter mit Terminen', anbieter(await feld({ showConfidence: false, tvAn: true, setTvAn: () => {}, platformZaehlung: new Map([['crunchyroll', 3]]) })), ['Crunchyroll', 'Netflix'])

const { bezugsquellenOhneAnbieter } = await import('../web/src/lib/filter-liste.ts')
pruefe('„Bezugsquelle“ wiederholt keine Anbieter-Pille; Kanal und fremdes Angebot bleiben', bezugsquellenOhneAnbieter(meta.providers, []), ['maxdome', 'Amazon Prime (ADN)', 'Paramount+ über Apple TV'])
pruefe('… ein gesetzter Name aus einem alten Link bleibt abwählbar', bezugsquellenOhneAnbieter(meta.providers, ['YouTube']).includes('YouTube'), true)

console.log('Bau:')
const termin = { platform: 'netflix' } as ReleaseEvent
const platforms = anbieterMitTermin([release(1, 'wow'), release(2, 'netflix')], [termin])
pruefe('Kalenderfilter: ein Anbieter ohne Termin im Kalender bekommt keine Pille', platforms, ['netflix'])

if (verletzt) {
  console.error(`\ncheck-anbieter-filter: ${verletzt} Zusicherung(en) rot.`)
  process.exit(1)
}
console.log('\ncheck-anbieter-filter: alles grün')
