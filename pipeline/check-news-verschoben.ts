/**
 * Verschobene Disc unter neuer Kennung (`lib/news-verschoben.ts`): „verschoben“ nur, wenn eine Artikelquelle am heutigen Termin den alten Tag
 * überholt hat. Nachbildung der Fälle vom 23.12.2026 (Sakamoto Days, Bocchi, Inazuma Eleven; Dragon Ball bleibt „zurückgezogen“).
 */
import { festeUhr } from '../tools/feste-uhr.ts'
import { baueNews } from './lib/news.ts'
import { verschobeneDiscs } from './lib/news-verschoben.ts'
import { pflegeTerminverlauf, type DatiertNews, type TerminVerlauf } from './lib/news-verlauf.ts'
import type { NewsArt, PlatformId, Release, Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ARTIKEL = 'https://www.anime2you.de/news/'
const ANISEARCH = 'https://www.anisearch.de/article/1,x'
const ALT = '2026-12-04'
const NEU = '2026-12-18'
type Quelle = NonNullable<Release['quellen']>[number]
const q = (url: string, sagt: string, stand: Quelle['stand'], grund?: string): Quelle => ({ url, name: 'x', gesehenAm: '2026-12-20', sagt, stand, ...(grund ? { grund } : {}) })
const ueberholt = (url = `${ARTIKEL}1/`, alt = ALT, neu = NEU) => q(url, alt, 'ueberholt', `Termin verschoben auf: ${neu}`)
const geltend = (url = `${ARTIKEL}2/`, neu = NEU) => q(url, neu, 'aktuell')
const disc = (slug: string, titleId: number, tag: string, quellen: Quelle[], aus: Partial<Release> = {}): Release =>
  ({ slug, titleId, platform: 'disc', schedule: { firstEpisodeDate: tag }, quellen, ...aus }) as unknown as Release
const vol1 = (titleId: number, quellen = [ueberholt(), geltend()], aus: Partial<Release> = {}) => disc(`vol1-${titleId}`, titleId, NEU, quellen, aus)

/** Liefert je Fall, was der Verlauf über die alte Meldung unter `auto-<titelId>` sagt. */
function lauf(releases: Release[] | undefined, titelId: number, aus: { art?: NewsArt; platform?: PlatformId; datum?: string; jetzt?: DatiertNews[] } = {}) {
  const alt: TerminVerlauf = { datum: aus.datum ?? ALT, art: aus.art ?? 'disc', titelId, name: `T${titelId}`, wurzel: titelId, platform: aus.platform ?? 'disc', am: '2026-12-10' }
  const raus: DatiertNews[] = pflegeTerminverlauf({
    datiert: aus.jetzt ?? [],
    nachId: new Map<number, Title>(),
    historie: { termine: { [`auto-${titelId}`]: [alt] } },
    vorherige: [],
    name: (t) => t.titleDe!,
    wurzel: (t) => t.id,
    grenze: '2026-11-01',
    heute: '2026-12-23',
    nurOriginalton: new Set(),
    releases,
  })
  return { ersetzt: raus[0]?.ersetzt, zurueck: Boolean(raus[0]?.zurueckgezogen), anzahl: raus.length }
}

function zeigtVerschoben(name: string, releases: Release[], titelId: number, slug: string, quelle: string) {
  const e = lauf(releases, titelId)
  pruefe(name, e.anzahl === 1 && !e.zurueck && JSON.stringify(e.ersetzt) === JSON.stringify({ datum: NEU, release: slug, quelle }), e)
}

const andererBand = disc('vol2-900001', 900001, '2027-01-15', [geltend(`${ARTIKEL}3/`, '2027-01-15')])
zeigtVerschoben('Band 1 nennt die Verschiebung: verschoben auf den neuen Tag, Beleg ist die geltende Artikelquelle', [andererBand, vol1(900001)], 900001, 'vol1-900001', `${ARTIKEL}2/`)
zeigtVerschoben('ohne „aktuell“-Vermerk zählt die Artikelquelle, die den neuen Tag nennt', [vol1(900002, [ueberholt(), q(`${ARTIKEL}4/`, NEU, 'vermutlich-ueberholt')])], 900002, 'vol1-900002', `${ARTIKEL}4/`)
zeigtVerschoben('geltende Quelle vor einer älteren mit demselben Tag', [vol1(900003, [ueberholt(), q(`${ARTIKEL}5/`, NEU, 'vermutlich-ueberholt'), geltend()])], 900003, 'vol1-900003', `${ARTIKEL}2/`)
zeigtVerschoben('zwei Bände mit demselben neuen Tag: verschoben', [vol1(900004), disc('box-900004', 900004, NEU, [ueberholt(), geltend()])], 900004, 'vol1-900004', `${ARTIKEL}2/`)

const bleibt: [string, Release[], number, Parameters<typeof lauf>[2]?][] = [
  ['anderer Band ohne Vermerk (Dragon Ball)', [disc('a', 900011, '2027-02-19', [geltend(`${ARTIKEL}6/`, '2027-02-19')])], 900011],
  ['nur „Termin laut aniSearch“', [vol1(900012, [q(`${ARTIKEL}1/`, ALT, 'ueberholt', `Termin laut aniSearch: ${NEU}`), geltend()])], 900012],
  ['neuer Tag nur bei aniSearch', [vol1(900013, [ueberholt(), geltend(ANISEARCH)])], 900013],
  ['alter Tag nur bei aniSearch', [vol1(900014, [ueberholt(ANISEARCH), geltend()])], 900014],
  ['alte Quelle nicht überholt', [vol1(900015, [q(`${ARTIKEL}1/`, ALT, 'vermutlich-ueberholt', `Termin verschoben auf: ${NEU}`), geltend()])], 900015],
  ['Vermerk nennt einen anderen Tag als den heutigen', [vol1(900016, [ueberholt(`${ARTIKEL}1/`, ALT, '2026-12-11'), geltend()])], 900016],
  ['Vermerk gilt einem anderen alten Tag', [vol1(900017, [ueberholt(`${ARTIKEL}1/`, '2026-11-20'), geltend()])], 900017],
  ['keine Quelle nennt den neuen Tag', [vol1(900018, [ueberholt()])], 900018],
  ['am alten Tag steht noch ein Band', [vol1(900019), disc('vol2-900019', 900019, ALT, [])], 900019],
  ['zwei verschiedene neue Tage', [vol1(900020), disc('vol2-900020', 900020, '2027-01-15', [ueberholt(`${ARTIKEL}1/`, ALT, '2027-01-15'), geltend(`${ARTIKEL}7/`, '2027-01-15')])], 900020],
  ['anderer Titel', [vol1(900099)], 900021],
  ['Release ist kein Disc-Termin', [vol1(900022, undefined, { platform: 'netflix' })], 900022],
  ['widerlegter Termin', [vol1(900023, undefined, { widerlegt: true } as unknown as Partial<Release>)], 900023],
  ['Meldung eines Streams', [vol1(900024)], 900024, { platform: 'netflix', art: 'angekuendigt' }],
  ['Verspätung ist keine Terminaussage', [vol1(900025)], 900025, { art: 'verspaetet' }],
]
for (const [name, releases, titelId, aus] of bleibt) {
  const e = lauf(releases, titelId, aus)
  pruefe(`bleibt zurückgezogen: ${name}`, e.anzahl === 1 && e.zurueck && e.ersetzt === undefined, e)
}
pruefe('ohne Termine bleibt es beim Rückzug', lauf(undefined, 900030).zurueck)

/* Unter derselben Kennung verschoben: Tag, Kennung und Beleg der neuen Meldung, auch ohne Termine. */
const neueMeldung = { release: 'auto-900031', art: 'disc', platform: 'disc', datum: NEU, quelle: `${ARTIKEL}8/`, am: '2026-12-14', titel: { id: 900031 }, schluessel: 'n' } as unknown as DatiertNews
const gleiche = lauf(undefined, 900031, { jetzt: [neueMeldung] })
pruefe('gleiche Kennung: ersetzt durch die neue Meldung', !gleiche.zurueck && JSON.stringify(gleiche.ersetzt) === JSON.stringify({ datum: NEU, release: 'auto-900031', quelle: `${ARTIKEL}8/` }), gleiche)

/* Durch den echten Aufrufer: `baueNews` reicht die Termine an den Verlauf weiter. */
const uhrZurueck = festeUhr('2026-12-23T12:00:00Z')
const band = disc('vol1-900040', 900040, NEU, [ueberholt(), geltend()], { name: 'T', releaseType: 'disc', sources: [], year: 2026 })
const alteMeldung: TerminVerlauf = { datum: ALT, art: 'disc', titelId: 900040, name: 'T900040', wurzel: 900040, platform: 'disc', quelle: `${ARTIKEL}1/`, am: '2026-12-10' }
const news = baueNews([{ id: 900040, titleDe: 'T900040', streams: [] } as unknown as Title], [band], [], [], { zuerst: {}, termine: { 'auto-900040': [alteMeldung] } }, [], [], new Set(), [], [])
uhrZurueck()
const alt = news.flatMap((e) => e.meldungen).find((m) => m.release === 'auto-900040')
pruefe('baueNews: die alte Meldung zeigt „verschoben“', alt?.ersetzt?.release === 'vol1-900040' && !alt.zurueckgezogen, news)

const finde = verschobeneDiscs([vol1(900050)])
pruefe('Suche direkt: nur der belegte alte Tag findet ein Ziel', finde(900050, ALT)?.datum === NEU && finde(900050, '2026-11-20') === undefined)

if (fehler) process.exit(1)
