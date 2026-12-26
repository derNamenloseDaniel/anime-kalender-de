/**
 * Zusicherung (Daniel, 26.12.2026, F196): Die Saisonseite ordnet nach Stand der deutschen Fassung, erst innerhalb einer Stufe nach Datum.
 * Auf Deutsch, bestätigt, angekündigt, abgeleiteter Termin, noch offen. Gilt im Ausblick und in „Aktuelle“. Feste Zeit, keine Uhr.
 */
import type { Release, Title } from '../shared/types.ts'
import { ausblickGruppen } from '../web/src/lib/saison-ausblick.ts'
import { nachStufe, zeilenDerSaison, type SaisonKatalogTitel, type SaisonZeile, type Stufe } from '../web/src/lib/saison.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const HEUTE = '2026-12-26'
const ids = (z: SaisonZeile[]): string => z.map((x) => x.id).join()

const stufen: Stufe[] = ['offen', 'ungeklaert', 'termin', 'angekuendigt', 'bestaetigt', 'auf-deutsch']
const sortiert = stufen.map((stufe, id) => ({ id, stufe }) as SaisonZeile).sort(nachStufe)
pruefe('alle sechs Stufen in fester Folge', sortiert.map((z) => z.stufe).join() === 'auf-deutsch,bestaetigt,angekuendigt,termin,ungeklaert,offen', sortiert.map((z) => z.stufe))

const kat = (id: number, jpStart: string, mehr: Partial<SaisonKatalogTitel> = {}): SaisonKatalogTitel => ({ id, jpStart, jpSeason: 'WINTER', jpYear: 2027, ...mehr })
const titel = { id: 50, slug: 't', format: 'TV', jpYear: 2027, jpSeason: 'WINTER', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true }], watchLinks: [] } as unknown as Title
const katalog = [kat(1, '2027-01-02'), kat(2, '2027-01-20', { angekuendigt: true }), kat(3, '2027-01-05', { angekuendigt: true }), kat(4, '2027-01-01'), kat(5, '2027-01', { angekuendigt: true })]

console.log('\nAusblick')
const winter = ausblickGruppen([titel], new Map<number, Release[]>(), { jp: { 50: '2027-01-30' }, katalog }, undefined, HEUTE)[0]!
pruefe('bestätigt vor angekündigt vor offen, je Stufe das frühere Datum zuerst, Monat nach Tag', ids(winter.zeilen) === '50,3,2,5,4,1', ids(winter.zeilen))

console.log('\nAktuelle')
const mitDeutsch = [...katalog, kat(6, '2027-01-08', { deutsch: true, deVon: '2027-01-09' }), kat(7, '2027-01-07', { deutsch: true })]
const jetzt = zeilenDerSaison([], new Map(), { jahr: 2027, saison: 'WINTER' }, { jp: {}, katalog: mitDeutsch }, '2027-01-10')
pruefe('erschienen zuerst, dann bestätigt, angekündigt, offen', ids(jetzt) === '6,7,5,3,2,4,1', ids(jetzt))

if (verletzt) {
  console.error(`\n✖ ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\n✓ Die Saisonseite ordnet nach Stand der deutschen Fassung')
