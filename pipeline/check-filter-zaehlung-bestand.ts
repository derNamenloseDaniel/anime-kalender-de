/**
 * Rückrechnung der Chip-Zahlen am Bestand (`public/data`, Filterkonzept S5, 23.11.2026): Jede Zahl des Filterfensters muss der Trefferzahl entsprechen,
 * die `filterTitles` mit genau diesem einen Filter liefert (ungruppiert: Titel, gruppiert: Karten wie `groupByFranchise`). Pflichtfall: ein Termin mit
 * Plattform disc und Art movie zählt in der Art-Zahl „Disc" mit, wie im Filter (`istDiscWeg`), als Kunstfall. Liest `public/data`.
 * Mutationsprobe: Status-Chips, „kostenlos" oder `istDiscWeg` aus der Zählung nehmen macht die Zeilen rot.
 */
import { readFileSync } from 'node:fs'
import { PLATFORMS, RELEASE_TYPES, type PlatformId, type Release, type ReleaseType, type Title } from '../shared/types.ts'
import { todayIso } from '../shared/time.ts'
import { erstausgabeIstDiscWeg } from '../shared/verlag-anbieter.ts'
import { melde } from './lib/quarantaene.ts'
import { EMPTY_FILTERS, filterTitles, type FilterState } from '../web/src/lib/filters.ts'
import { groupByFranchise } from '../web/src/lib/db-gruppen.ts'
import { ordneListe } from '../web/src/lib/db-liste.ts'
import { titelQuelle } from '../web/src/lib/titel-quelle.ts'
import { istOhneBelegteSynchro } from '../web/src/lib/titel-sortierung.ts'
import { zaehleFilterGen, type FilterZaehlung } from '../web/src/lib/filter-zaehlung.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const lies = <T>(datei: string) => JSON.parse(readFileSync(new URL(`../public/data/${datei}`, import.meta.url), 'utf8')) as T
const titel = lies<Title[]>('titles.json')
const releasesByTitle = new Map<number, Release[]>()
for (const r of lies<Release[]>('releases.json')) releasesByTitle.set(r.titleId, [...(releasesByTitle.get(r.titleId) ?? []), r])
/* Die Quelle der Datenbank wie die Seite sie baut: Kern, alle Titel und die Cartoons (`cartoons.json`) — ohne sie blieb jede Cartoon-Zahl ungeprüft. */
const quelle = titelQuelle(lies<Title[]>('titles-core.json'), titel, undefined, false, lies<Title[]>('cartoons.json'))
const data = { releasesByTitle } as never
const heute = todayIso()

function zaehle(gruppiert: boolean, sort: string, suche = ''): FilterZaehlung {
  const gen = zaehleFilterGen(quelle, releasesByTitle, heute, gruppiert, sort, suche)
  for (;;) {
    const r = gen.next()
    if (r.done) return r.value
  }
}

/** Die Trefferzahl nach dem Antippen: derselbe Filter wie der Chip (`filterTitles`), dann die Liste der Seite (`ordneListe`) mit allen Gruppen samt „Ohne bekannten Termin". */
const treffer = (f: Partial<FilterState>, gruppiert: boolean, sort: string, suche = '') => {
  const liste = filterTitles(quelle, data, { ...EMPTY_FILTERS, ...f }, heute, new Set())
  const kacheln = gruppiert ? groupByFranchise(liste) : liste.map((t) => ({ main: t, members: [t] }))
  return ordneListe(kacheln, sort, suche, releasesByTitle, heute).liste.length
}

const CHIPS: { name: string; filter: Partial<FilterState>; zahl: (z: FilterZaehlung) => number | undefined }[] = [
  ...(Object.keys(PLATFORMS) as PlatformId[]).map((p) => ({ name: `Plattform ${p}`, filter: { platforms: [p] }, zahl: (z: FilterZaehlung) => z.platforms.get(p) })),
  ...(Object.keys(RELEASE_TYPES) as ReleaseType[]).map((a) => ({ name: `Art ${a}`, filter: { releaseTypes: [a] }, zahl: (z: FilterZaehlung) => z.releaseTypes.get(a) })),
  ...(['airing', 'tba', 'abgeschlossen', 'erschienen', 'unbekannt'] as const).map((s) => ({ name: `Status ${s}`, filter: { statuses: [s] }, zahl: (z: FilterZaehlung) => z.statuses.get(s) })),
  { name: 'Schnell kostenlos', filter: { kostenlosOnly: true }, zahl: (z) => z.schnell.kostenlos },
  { name: 'Schnell Cartoon', filter: { keywords: ['Cartoon'] }, zahl: (z) => z.schnell.cartoon },
  { name: 'Schnell Disc', filter: { releaseTypes: ['disc'] }, zahl: (z) => z.schnell.disc },
  { name: 'Schnell TV', filter: { platforms: ['tv'] }, zahl: (z) => z.schnell.tv },
]

/* „Relevanz" listet laufende Staffeln einer Reihe einzeln, jede andere Sortierung eine Karte je Reihe (`ordneListe`). */
/* Mit Suchtext fasst sie keine Staffeln zusammen (`istGruppiert`); der Suchtext geht hier nur an die Ordnung, der Filter bleibt der eine Chip. */
for (const [gruppiert, sort, suche] of [[false, 'relevanz', ''], [true, 'relevanz', ''], [true, 'titel', ''], [true, 'relevanz', 'wolf']] as const) {
  console.log(`\nChip-Zahl = Treffer des einen Filters (${gruppiert ? `Karten, Staffeln zusammengefasst, Sortierung ${sort}${suche ? `, Suchtext „${suche}"` : ''}` : 'Titel'}), ${quelle.length} Titel:`)
  const z = zaehle(gruppiert, sort, suche)
  for (const c of CHIPS) {
    const soll = treffer(c.filter, gruppiert, sort, suche)
    const ist = c.zahl(z)
    pruefe(`${c.name}: ${soll}`, ist === soll, { gezaehlt: ist, filter: soll })
  }
}

console.log('\nDisc-Zahl unabhängig von der Weg-Logik, direkt aus den Releases (Plattform disc ODER Art disc) und der Erstausgabe beim Disc-Verlag (F156):')
{
  /* Hinter dem Schalter „ohne deutsche Synchro“ zählt der Filter nicht mit (Hell Mode, 31.12.2026: nur ein geschätzter Disc-Termin). */
  const versteckt = new Set(titel.filter(istOhneBelegteSynchro).map((t) => t.id))
  const direkt = new Set<number>()
  for (const [id, rs] of releasesByTitle) if (!versteckt.has(id) && rs.some((r) => r.platform === 'disc' || r.releaseType === 'disc')) direkt.add(id)
  for (const t of quelle) if (erstausgabeIstDiscWeg(t.deErstausgabe)) direkt.add(t.id)
  const z = zaehle(false, 'relevanz')
  pruefe(`Art Disc zählt ${direkt.size} Titel`, z.releaseTypes.get('disc') === direkt.size, z.releaseTypes.get('disc'))
  pruefe('Plattform Disc und Schnell-Chip Disc zählen dasselbe', z.platforms.get('disc') === direkt.size && z.schnell.disc === direkt.size, [z.platforms.get('disc'), z.schnell.disc])
  /* Titelmarke: wer nur auf einer Seite steht, trägt den Widerspruch; der Bau stellt ihn zurück, statt den ganzen Bestand zu sperren. */
  const perFilter = new Set(filterTitles(quelle, data, { ...EMPTY_FILTERS, releaseTypes: ['disc'] }, heute, new Set()).map((t) => t.id))
  const abweichend = [...new Set([...direkt, ...perFilter])].filter((id) => direkt.has(id) !== perFilter.has(id))
  for (const id of abweichend) melde(id, 'filter-zaehlung', 'Disc-Weg laut Releases und laut Filter verschieden')
  pruefe('Filter „Art Disc" trifft genau diese Titel', abweichend.length === 0, abweichend.slice(0, 10))
}

console.log('\nPflichtfall: Disc-Weg neben einer anderen Art, und Disc-Plattform mit Art movie')
/*
  Nicht an einem Titel festgemacht (23.12.2026: vorher 544 — fiel sein automatischer Disc-Termin weg, blieb der Titel und der Lauf wurde rot):
  Am Bestand jeder Titel mit Disc-Termin und zugleich einem anderen Termin, dazu erfundene Titel für die Form „Plattform disc, Art movie".
*/
{
  const artDisc = (liste: Title[], rs: Map<number, Release[]>) => new Set(filterTitles(liste, { releasesByTitle: rs } as never, { ...EMPTY_FILTERS, releaseTypes: ['disc'] }, heute, new Set()).map((t) => t.id))
  const istDisc = (r: Release) => r.platform === 'disc' || r.releaseType === 'disc'
  const gemischt = titel.filter((t) => {
    const rs = releasesByTitle.get(t.id) ?? []
    return rs.some(istDisc) && rs.some((r) => !istDisc(r))
  })
  if (!gemischt.length) console.log('  ⚠ WARNUNG Filter „Art Disc": kein Titel mit Disc-Termin und anderem Termin im Bestand, nur der Kunstfall hat geprüft')
  const imFilter = artDisc(titel, releasesByTitle)
  const fehlt = gemischt.filter((t) => !imFilter.has(t.id)).map((t) => t.id)
  for (const id of fehlt) melde(id, 'filter-zaehlung', 'Disc-Termin, aber nicht im Filter „Art Disc"')
  pruefe(`der Filter „Art Disc" lässt jeden Titel mit gemischten Terminen durch (${gemischt.length})`, fehlt.length === 0, fehlt.slice(0, 10))

  const kunstTitel = [900001, 900002, 900003].map((id) => ({ id, titleDe: `Kunst ${id}`, streams: [], watchLinks: [], genres: [] }) as unknown as Title)
  const termin = (titleId: number, platform: string, releaseType: string) => ({ slug: `kunst-${titleId}-${platform}`, titleId, platform, releaseType, name: 'Kunst', year: 2020, schedule: { firstEpisodeDate: '2020-01-01' } }) as unknown as Release
  const kunstReleases = new Map([
    [900001, [termin(900001, 'disc', 'movie')]],
    [900002, [termin(900002, 'kino', 'movie')]],
    [900003, [termin(900003, 'kino', 'movie'), termin(900003, 'disc', 'movie')]],
  ])
  const durch = [...artDisc(kunstTitel, kunstReleases)].sort()
  pruefe('Kunstfall: Plattform disc mit Art movie zählt als Disc, Kino allein nicht', durch.join() === '900001,900003', durch)
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
console.log('VERSTÖSSE: 0')
