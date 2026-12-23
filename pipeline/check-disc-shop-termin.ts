/**
 * Ein übernommener Shop-Termin trägt den Shop im Namen (`lib/disc-shop-termin.ts`), geprüft am echten `releasesAus`.
 * Aufruf: npx tsx pipeline/check-disc-shop-termin.ts
 */
import assert from 'node:assert/strict'
import type { Title } from '../shared/types.ts'
import { releasesAus, type Vorschlag } from './lib/meldungen.ts'
import { shopZusatz } from './lib/disc-shop-termin.ts'
import { discSchluessel } from './lib/disc-verschiebungen.ts'

const SATZ = 'ist voraussichtlich ab dem 19. Februar 2027 im polyband-Shop und ab dem 26. Februar 2027 im regulären Handel'
const titel = [{ id: 900001, titleDe: 'Probe Blau', format: 'TV', streams: [] }] as unknown as Title[]

function name(context: string, category = 'disc', iso = '2027-02-19'): string | undefined {
  const v = { articleTitle: '»Probe Blau« erhält Blu-ray-Edition', articleUrl: 'https://www.anime2you.de/news/900001/', publishedAt: '2026-12-09', category, platforms: [category === 'disc' ? 'disc' : 'netflix'], dates: [{ iso, context }], dub: 'ja' } as Vorschlag
  return releasesAus([v], titel, [], '2026-12-23')[0]?.name
}

let fehler = 0
function fall(was: string, ist: () => unknown, soll: unknown): void {
  try {
    assert.deepEqual(ist(), soll)
    console.log(`ok   ${was}`)
  } catch (e) {
    fehler++
    console.log(`FEHL ${was}: ${(e as Error).message}`)
  }
}

fall('Shop-Tag: der Shop steht im Namen', () => name(SATZ), 'Probe Blau (polyband-Shop)')
fall('Handelstag desselben Satzes: kein Zusatz', () => name(SATZ, 'disc', '2027-02-26'), 'Probe Blau')
fall('Termin ohne Shop: kein Zusatz', () => name('erscheint am 19. Februar 2027 auf Blu-ray'), 'Probe Blau')
fall('kein Disc-Termin: kein Zusatz', () => name(SATZ, 'streaming'), 'Probe Blau')
fall('der Vergleichsname bleibt derselbe', () => discSchluessel(name(SATZ)!), 'probe blau')

const d = (context: string, iso = '2027-02-09') => [{ iso, context }]
fall('„9.“ passt nicht in „19.“', () => shopZusatz(d(SATZ), '2027-02-09'), '')
fall('anderes Jahr passt nicht', () => shopZusatz(d('ab 9. Februar 2028 im polyband-Shop', '2027-02-09'), '2027-02-09'), '')
fall('anderer Monat passt nicht', () => shopZusatz(d('ab 9. März 2027 im polyband-Shop'), '2027-02-09'), '')
fall('nur der Satz zum eigenen Tag zählt', () => shopZusatz([{ iso: '2027-02-26', context: 'ab 9. Februar 2027 im polyband-Shop' }], '2027-02-09'), '')
fall('der zweite Eintrag zum Tag zählt auch', () => shopZusatz([...d('ohne Shop'), ...d('am 9. Februar 2027 im AniMoon-Shop')], '2027-02-09'), ' (AniMoon-Shop)')
fall('ohne Daten nichts', () => shopZusatz(undefined, '2027-02-09'), '')

console.log(fehler ? `${fehler} Fälle rot` : 'Shop-Termin im Namen: alle Fälle grün')
process.exit(fehler ? 1 : 0)
