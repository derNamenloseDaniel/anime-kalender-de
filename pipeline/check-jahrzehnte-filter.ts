/**
 * Jahrzehnte im Jahresfilter der Datenbank (28.12.2026): Der Filter endete beim ältesten Termin (2001), 1063 Titel von vor 2000 ließen sich nicht nach
 * Jahr finden. Über den echten Weg geprüft: Bau (`jahreImFilter`), Adresse (`parseHash`/`buildHash`), Filter (`filterTitles`), die Pillen im
 * Filterfeld und die Chips der gesetzten Filter. Alte Links mit einem einzelnen Jahr gelten weiter. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h } from 'react'
import type { DataMeta, Release, Title } from '../shared/types.ts'
import { jahreImFilter } from './bau/12-meta.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { EMPTY_FILTERS, filterTitles, type FilterState } from '../web/src/lib/filters.ts'
import { jahrzehnt } from '../web/src/lib/jahr-filter.ts'
import { jahrText, JAHRZEHNTE } from '../web/src/lib/jahr-text.ts'
import { buildHash, parseHash } from '../web/src/lib/router.ts'
import { einheitName } from '../web/src/lib/suchhinweis-namen.ts'
import { ignoriereCss, installiereMiniDom, klicke, tippe } from '../tools/mini-dom.ts'
ignoriereCss()
const zeitgeber = { setTimeout, clearTimeout, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }
const umgebung = () => installiereMiniDom(zeitgeber as never, () => ({}))
const vorlauf = umgebung()
const vorlaufDokument = (globalThis as unknown as { document: Record<string, unknown> }).document
vorlaufDokument.oninput = null
const { createRoot } = await import('react-dom/client')
vorlauf.entferne()
const { FilterDetailsFeld } = await import('../web/src/components/FilterDetails.tsx')
const { AktiveFilter } = await import('../web/src/components/kalender/AktiveFilter.tsx')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const [a, b] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (a === b) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${a} statt ${b}`)
}

console.log('Werte:')
pruefe('die Pillen heißen', JAHRZEHNTE.map(jahrText), ['1990er', '1980er', '1970er', 'vor 1970'])
pruefe('ein Jahr bleibt ein Jahr', [2024, 2000, 1995].map(jahrText), ['2024', '2000', '1995'])
pruefe('Grenzen der 1990er', [1989, 1990, 1999, 2000].map(jahrzehnt), [198, 199, 199, 200])
pruefe('Grenzen von „vor 1970“', [1907, 1959, 1969, 1970].map(jahrzehnt), [196, 196, 196, 197])
pruefe('ohne Jahr in keinem Jahrzehnt', [undefined, 0].map((j) => JAHRZEHNTE.includes(jahrzehnt(j) as number)), [false, false])

const HEUTE = '2026-12-28'
const titel = (id: number, jpYear: number | undefined, streams: string[] = []) =>
  ({ id, jpYear, format: 'TV', genres: [], keywords: [], streams: streams.map((platform) => ({ platform, url: 'https://example.org' })), dubConfidence: 'high', titleDe: `T${id}` }) as unknown as Title
const alle = [titel(900001, 1989, ['netflix']), titel(900002, 1990), titel(900003, 1995), titel(900004, 1999, ['netflix']), titel(900005, 1965), titel(900006, 1932), titel(900007, undefined), titel(900008, 2024), titel(900009, 1996, ['netflix'])]
/* Alte Werke mit einem heutigen Termin: Das Jahrzehnt meint das Werk, das einzelne Jahr weiter den Termin. */
const termin = (titleId: number, platform: string, year: number) => ({ slug: `s${titleId}`, titleId, platform, releaseType: 'weekly', year, schedule: { firstEpisodeDate: `${year}-01-01` } }) as unknown as Release
const releasesByTitle = new Map([[900004, [termin(900004, 'tv', 2026)]], [900009, [termin(900009, 'disc', 2024)]]])
const data = { releasesByTitle, titleById: new Map(), releases: [], events: [] } as unknown as Dataset
const treffer = (hash: string) => filterTitles(alle, data, parseHash(hash).filters, HEUTE, new Set()).map((t) => t.id - 900000)

console.log('Adresse und Filter:')
pruefe('y=199 zeigt die 1990er, auch mit heutigem Termin', treffer('#/datenbank?y=199'), [2, 3, 4, 9])
pruefe('y=196 zeigt alles vor 1970', treffer('#/datenbank?y=196'), [5, 6])
pruefe('Jahrzehnt und Jahr zusammen', treffer('#/datenbank?y=198,2024'), [1, 8, 9])
pruefe('Jahrzehnt und Anbieter: auch der Stream neben dem Termin zählt', treffer('#/datenbank?y=199&p=netflix'), [4, 9])
pruefe('xy=199 blendet die 1990er aus', treffer('#/datenbank?xy=199'), [1, 5, 6, 7, 8])
pruefe('alter Link y=1995 meint genau dieses Jahr', treffer('#/datenbank?y=1995'), [3])
pruefe('alter Link y=2026 meint weiter den Termin', treffer('#/datenbank?y=2026'), [4])
pruefe('alter Link y=1999: der Titel mit Termin 2026 fehlt wie bisher', treffer('#/datenbank?y=1999'), [])
pruefe('alter Link xy=2024 blendet Werk und Termin 2024 aus', treffer('#/datenbank?xy=2024'), [1, 2, 3, 4, 5, 6, 7])
const und = { ...EMPTY_FILTERS, years: [199, 2026], modus: { years: 'und' } } as FilterState
pruefe('„beides“: aus den 1990ern und mit Termin 2026', filterTitles(alle, data, und, HEUTE, new Set()).map((t) => t.id - 900000), [4])
const hin = '#/datenbank?y=2024%2C199&xy=196'
pruefe('Adresse hin und zurück gleich', buildHash({ ...parseHash(hin), date: parseHash(hin).date }), hin)

console.log('Oberfläche:')
async function rendere(bauteil: unknown, props: Record<string, unknown>) {
  const dom = umgebung()
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(bauteil as never, props as never)))
  const knoepfe = () => dom.wurzel.finde((k) => k.tagName === 'BUTTON')
  return { dom, texte: () => knoepfe().map((k) => k.textContent.trim()), klick: (text: string) => act(async () => klicke(dom.wurzel, knoepfe().find((k) => k.textContent.trim() === text)!)), wurzel }
}
const meta = { genres: ['Action'], platforms: ['netflix'], keywords: [], years: [2002, 2001, 2000], providers: [] } as unknown as DataMeta
const gesetzt: FilterState[] = []
const feld = await rendere(FilterDetailsFeld, { meta, filters: EMPTY_FILTERS, onChange: (n: FilterState) => gesetzt.push(n), showConfidence: false })
const jahrPillen = () => feld.texte().filter((t) => /^(\d{4}(er)?|vor \d{4})$/.test(t))
if (!feld.texte().includes('2001')) await act(async () => klicke(feld.dom.wurzel, feld.dom.wurzel.finde((k) => k.tagName === 'BUTTON').find((k) => k.textContent.includes('mehr Filter'))!))
pruefe('das Feld zeigt die Jahre, dann die Jahrzehnte', jahrPillen(), ['2002', '2001', '2000', '1990er', '1980er', '1970er', 'vor 1970'])
await feld.klick('vor 1970')
pruefe('Klick auf „vor 1970“ wählt den Wert', gesetzt.at(-1)?.years, [196])
const suchfeld = feld.dom.wurzel.finde((k) => k.tagName === 'INPUT')[0]!
const suche = async (text: string) => {
  await act(async () => tippe(feld.dom.wurzel, suchfeld, text))
  return jahrPillen()
}
pruefe('die Filtersuche findet das Jahrzehnt', await suche('1990'), ['1990er'])
pruefe('… und „vor 1970“ neben keinem anderen', await suche('vor 19'), ['vor 1970'])
pruefe('… und mit „Jahr“ alle', (await suche('Jahr')).length, 7)
await act(async () => feld.wurzel.unmount())
feld.dom.entferne()

const schalter = async (years: number[]) => {
  const r = await rendere(FilterDetailsFeld, { meta, filters: { ...EMPTY_FILTERS, years }, onChange: () => {}, showConfidence: false })
  const da = r.texte().includes('egal')
  await act(async () => r.wurzel.unmount())
  r.dom.entferne()
  return da
}
pruefe('der Schalter „egal“ kommt erst ab zwei Werten', [await schalter([199]), await schalter([199, 2002])], [false, true])

const chips = await rendere(AktiveFilter, { filters: { ...EMPTY_FILTERS, years: [199, 2024], excluded: { ...EMPTY_FILTERS.excluded, years: [196] } }, onChange: () => {} })
pruefe('gesetzte Filter tragen den Namen, nicht den Wert', chips.texte().slice(0, 3), ['1990er', '2024', '⊘ vor 1970'])
await act(async () => chips.wurzel.unmount())
chips.dom.entferne()
pruefe('Suchhinweis nennt das Jahrzehnt', einheitName({ art: 'liste', feld: 'years' } as never, { ...EMPTY_FILTERS, years: [198, 2003] }, (g) => g), 'Jahr 1980er, 2003')

console.log('Bau:')
pruefe('die einzelnen Jahre reichen bis 2000, auch wenn der älteste Termin jünger ist', jahreImFilter([2003, 2002]), [2003, 2002, 2001, 2000])
pruefe('ein Termin vor 2000 verlängert sie nicht: dort stehen die Jahrzehnte', jahreImFilter([1994, 2001]), [2001, 2000])

if (verletzt) {
  console.error(`\ncheck-jahrzehnte-filter: ${verletzt} Zusicherung(en) rot.`)
  process.exit(1)
}
console.log('\ncheck-jahrzehnte-filter: alles grün')
