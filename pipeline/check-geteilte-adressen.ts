/**
 * Zusicherungen zu `bau/geteilte-adressen.ts` (16.11.2026, Mängel-Register, Iruma-kun 107693/184492): `sharedWith` zählt Einträge je
 * Adresse, ein Weg ohne Adresse teilt nichts, und der Wege-Abschluss vermerkt auch Wege, die erst in Phase 11 entstehen.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-geteilte-adressen.ts`
 */
import type { StreamLink, Title } from '../shared/types.ts'
import { schliesseWegeAb } from './bau/11-wege-abschluss.ts'
import { vermerkeGeteilteAdressen } from './bau/geteilte-adressen.ts'
import { suchadressenInTemp } from './lib/suchadressen-temp.ts'
import { geteilteAdresse, geteilteAdressen } from './lib/teilseiten.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const DISNEY = 'https://www.disneyplus.com/browse/entity-b042544d-cd7d-40c6-9be4-db79666a1b51'
const weg = (url: string, platform = 'disneyplus'): StreamLink => ({ platform, url, zugang: 'abo' }) as StreamLink
const titel = (id: number, streams: StreamLink[]): Title => ({ id, jpYear: 2021, streams, watchLinks: [], keywords: [], genres: [] }) as unknown as Title

console.log('Regel:')
{
  const a = titel(1, [weg(DISNEY), weg('')])
  const b = titel(2, [weg(DISNEY), weg('')])
  const c = titel(3, [weg(`${DISNEY}-x`)])
  const n = vermerkeGeteilteAdressen([a, b, c])
  pruefe('zwei Titel, eine Adresse: beide Wege tragen sharedWith 2', n === 2 && a.streams[0]!.sharedWith === 2 && b.streams[0]!.sharedWith === 2, { n })
  pruefe('Grenzfall: zwei Wege mit leerer Adresse teilen nichts', a.streams[1]!.sharedWith === undefined && b.streams[1]!.sharedWith === undefined)
  pruefe('ein einzelner Weg bleibt ohne sharedWith', c.streams[0]!.sharedWith === undefined)
  b.streams = []
  vermerkeGeteilteAdressen([a, b, c])
  pruefe('Zweitlauf nach entferntem Weg: der Rest sharedWith fällt weg', a.streams[0]!.sharedWith === undefined, a.streams[0])
  const einmalig = [titel(4, [weg(DISNEY)]), titel(5, [weg(DISNEY)])]
  const gen = (function* () { yield* einmalig })()
  pruefe('ein Iterator (titles.values()) genügt, er wird nur einmal gelesen', vermerkeGeteilteAdressen(gen) === 2)
}

console.log('\nPrime: Schreibweisen derselben Seite (Nachtfund S9, B0F5HDQBTM an 184591 und 199112):')
{
  const VIDEO = 'https://www.amazon.de/gp/video/detail/B0F5HDQBTM'
  const DP = 'https://www.amazon.de/dp/B0F5HDQBTM?tag=anisearch.de-21'
  pruefe('geteilteAdresse: Prime-/dp/ mit tag wird zur Video-Adresse', geteilteAdresse({ platform: 'primevideo', url: DP }) === VIDEO, geteilteAdresse({ platform: 'primevideo', url: DP }))
  pruefe('geteilteAdresse: andere Plattform bleibt wörtlich', geteilteAdresse({ platform: 'netflix', url: DP }) === DP && geteilteAdresse({ platform: 'disneyplus', url: DISNEY }) === DISNEY)
  const grund = titel(900184, [weg(VIDEO, 'primevideo')])
  const teil = titel(900199, [weg(DP, 'primevideo')])
  const fremd = titel(900200, [weg('https://www.amazon.de/dp/B0F39ZGHQ8', 'primevideo')])
  const n = vermerkeGeteilteAdressen([grund, teil, fremd])
  pruefe('Video-Adresse und /dp/ mit tag an zwei Titeln: beide sharedWith 2', n === 2 && grund.streams[0]!.sharedWith === 2 && teil.streams[0]!.sharedWith === 2, { n, a: grund.streams[0], b: teil.streams[0] })
  pruefe('andere ASIN dazwischen bleibt ohne sharedWith', fremd.streams[0]!.sharedWith === undefined, fremd.streams[0])
  pruefe('die Adressen selbst bleiben ungerichtet (das macht Phase 13-1)', teil.streams[0]!.url === DP, teil.streams[0]!.url)
  const gruppen = geteilteAdressen(new Map([grund, fremd, teil].map((t) => [t.id, t])), 'primevideo')
  pruefe('Teilseiten (geteilteAdressen) sehen beide Titel unter der gerichteten Adresse', gruppen.size === 1 && gruppen.get(VIDEO)?.map((e) => e.title.id).join() === '900184,900199', [...gruppen].map(([k, v]) => [k, v.map((e) => e.title.id)]))
  const doppelt = titel(900201, [weg(VIDEO, 'primevideo'), weg(DP, 'primevideo')])
  vermerkeGeteilteAdressen([doppelt])
  pruefe('beide Schreibweisen an einem Titel: kein sharedWith (ein Eintrag)', doppelt.streams.every((s) => s.sharedWith === undefined), doppelt.streams)
  const gleich = titel(900204, [weg(DISNEY), weg(DISNEY)])
  vermerkeGeteilteAdressen([gleich, titel(900205, [weg(DISNEY)])])
  pruefe('zwei gleiche Wege an einem Titel und einer an einem zweiten: sharedWith 2 (Einträge, nicht Wege)', gleich.streams.every((s) => s.sharedWith === 2), gleich.streams)
  const kauf = [titel(900202, [weg(VIDEO, 'amazon')]), titel(900203, [weg(DP, 'amazon')])]
  vermerkeGeteilteAdressen(kauf)
  pruefe('nur Prime wird gerichtet: andere Plattform mit /dp/ bleibt getrennt', kauf.every((t) => t.streams[0]!.sharedWith === undefined), kauf.map((t) => t.streams[0]))
}

console.log('\nVerdrahtung (schliesseWegeAb):')
{
  suchadressenInTemp()
  const a = titel(9000050, [weg(DISNEY)])
  const b = titel(9000051, [weg(DISNEY)])
  schliesseWegeAb({
    titles: new Map([[a.id, a], [b.id, b]]),
    anisearch: {},
    releases: [],
    zugangJeAdresse: new Map(),
    tmdbMehrdeutig: new Set(),
    toteAdressen: new Set(),
    linkBefunde: {},
    verweiseEntfernt: [],
    crAdresseZu: () => undefined,
    beantworteteSuchen: new Set(),
    suchOffen: [],
    alleChecks: [],
    lautPruefungTot: () => false,
    checksJePlattform: new Map(),
    belegFuer: () => undefined,
  })
  const gesetzt = [a, b].map((t) => t.streams.find((s) => s.url === DISNEY)?.sharedWith)
  pruefe('nach dem Abschluss tragen beide Disney+-Wege sharedWith 2', gesetzt.every((x) => x === 2), gesetzt)
}

if (verletzt) {
  console.error(`${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('check-geteilte-adressen: ok')
