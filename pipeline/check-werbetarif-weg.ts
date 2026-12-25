/**
 * Zusicherung: JustWatchs Werbetarif („Netflix Standard with Ads“) ist derselbe Weg wie der Anbieter
 * selbst — er erscheint nie als eigener Weg und belegt keinen der vier Plätze (03.11.2026).
 * Geprüft an zwei Kunstfällen und an jedem Titel mit Werbetarif-Angebot in `data/justwatch-audio.json`.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-werbetarif-weg.ts`
 */
import { providerName } from '../shared/mappings-anbieter.ts'
import { markenSchreibweise } from '../shared/marken.ts'
import type { Title } from '../shared/types.ts'
import { ergaenzeWegeOhneWeg, type JwEintrag } from './bau/11-2-2-wege-ohne-weg.ts'
import { readJson } from './lib/util.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('\nWerbetarif als eigener Weg:')
const namen: Record<string, string> = {
  'Netflix Standard with Ads': 'Netflix',
  'Amazon Prime Video with Ads': providerName('Amazon Prime Video'),
  'Amazon Prime Video Free with Ads': providerName('Amazon Prime Video'),
}
for (const [roh, soll] of Object.entries(namen)) {
  pruefe(`providerName("${roh}") == "${soll}"`, providerName(roh) === soll, providerName(roh))
}
pruefe('Kontrolle: „Netflix“ bleibt „Netflix“', providerName('Netflix') === 'Netflix')
pruefe('Kontrolle: „Ads“ im Namen ohne Werbetarif-Endung bleibt', providerName('Ads Plus Tv') === 'Ads Plus Tv', providerName('Ads Plus Tv'))

/* Marken in fester Schreibweise (25.12.2026: „Rtl+“ neben dem Kanal „RTL+“). */
const marken: Array<[string, string]> = [
  ['RTL+', 'RTL+'],
  ['rtl+ max amazon channel', 'RTL+ Max Amazon Channel'],
  ['HBO Max', 'HBO Max'],
  ['ard-plus', 'ARD Plus'],
  ['zdf-select', 'ZDF Select'],
  ['zdftivi amazon channel', 'ZDFtivi Amazon Channel'],
  ['prosieben-fun', 'ProSieben Fun'],
  ['kixi-select', 'KIXI'],
  ['primevideo-channel-kixi-select', 'Amazon Prime (KIXI)'],
  ['apple tv amazon channel', 'Apple TV Amazon Channel'],
  ['wow', 'WOW'],
  ['ard-plus-apple-tv-channel', 'ARD Plus Apple TV Channel'],
  ['wow fiction', 'Wow Fiction'],
  ['ardent plus', 'Ardent Plus'],
]
for (const [roh, soll] of marken) pruefe(`providerName("${roh}") == "${soll}"`, providerName(roh) === soll, providerName(roh))
pruefe('die Seite gleicht gespeicherte Namen an, ohne Klammern zu verlieren', markenSchreibweise('Amazon Prime (Rtl+ Max)') === 'Amazon Prime (RTL+ Max)')

/** Die Wege, die der Bau aus diesen JustWatch-Einträgen für Titel ohne Weg anlegt: je Titel die Namen. */
function wegeNamen(jw: Record<string, JwEintrag>, ids: number[]): Map<number, string[]> {
  const titles = new Map<number, Title>(ids.map((id) => [id, { id, streams: [], keywords: [], genres: [] } as unknown as Title]))
  const keine = new Set<string>()
  ergaenzeWegeOhneWeg({ titles, jw, handNein: keine, tmdbMehrdeutig: keine, istTot: () => false })
  return new Map(ids.map((id) => [id, (titles.get(id)?.watchLinks ?? []).map((w) => w.name)]))
}

const angebot = (anbieter: string) => ({ anbieter, art: 'FLATRATE', url: `https://example.invalid/${encodeURIComponent(anbieter)}` })
const kunst = wegeNamen(
  {
    '900001': { jwId: 'kunst1', angebote: [angebot('Netflix Standard with Ads'), angebot('Netflix')] },
    '900002': { jwId: 'kunst2', angebote: [angebot('Amazon Prime Video with Ads'), angebot('Amazon Prime Video Free with Ads')] },
  } as unknown as Record<string, JwEintrag>,
  [900001, 900002],
)
pruefe('Kunstfall: Werbetarif neben dem Anbieter ergibt einen Weg „Netflix“', kunst.get(900001)?.join() === 'Netflix', kunst.get(900001))
pruefe('Kunstfall: nur Werbetarife ergeben einen Weg „Amazon Prime Video“', kunst.get(900002)?.join() === 'Amazon Prime Video', kunst.get(900002))

/* Am Bestand jeder Titel mit Werbetarif-Angebot, nicht fünf feste (23.12.2026: nahm JustWatch den Tarif dort zurück, wurde die Kette rot). */
const jw = readJson<Record<string, JwEintrag>>('data/justwatch-audio.json', {})
const ids = Object.keys(jw).filter((id) => (jw[id]?.angebote ?? []).some((a) => /with ads/i.test(a.anbieter))).map(Number)
if (!ids.length) console.log('  ⚠ WARNUNG Werbetarif: kein Titel mit Werbetarif-Angebot in justwatch-audio.json, nur die Kunstfälle haben geprüft')
const je = [...wegeNamen(jw, ids)]
const mitAds = je.filter(([, namen]) => namen.some((n) => /\bads\b/i.test(n)))
const mehrfach = je.filter(([, namen]) => new Set(namen).size !== namen.length)
pruefe(`Bestand: kein Weg mit „Ads“ im Namen (${ids.length} Titel)`, mitAds.length === 0, mitAds.slice(0, 5))
pruefe('Bestand: jeder Name je Titel nur einmal', mehrfach.length === 0, mehrfach.slice(0, 5))

console.log(`\nWerbetarif-Weg: ${verletzt === 0 ? 'ok' : `${verletzt} Verstöße`} (${ids.length} Titel mit Werbetarif geprüft)`)
if (verletzt) process.exit(1)
