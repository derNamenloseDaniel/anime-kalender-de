/**
 * Zusicherung (28.12.2026): Die zwei echten Bauschritte der Saison lesen und schreiben, was sie sollen, in einer Wegwerf-Wurzel mit fester Uhr:
 * `schreibeSaisonDatei` (`saison.json`, `saison-ausblick.json`) und danach `schreibeSaisonKopf`, die den Japan-Tag aus der frischen `saison.json` nimmt.
 * Dazu die Ränder des Fensters und ein Titel außerhalb des Kerns mit belegtem Deutsch.
 * Aufruf: `npx tsx tools/saison-dateien-schreiben.test.ts`
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import type { SaisonKatalogTitel } from '../web/src/lib/saison.ts'
import { festeUhr } from './feste-uhr.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'saison-dateien-'))
const daten = join(wurzel, 'public', 'data')
mkdirSync(daten, { recursive: true })
/* Handdateien, die `grundlagen.ts` beim Laden liest: leer. */
mkdirSync(join(wurzel, 'data'))
for (const name of ['kino-ankuendigungen.yaml', 'ankuendigungen.yaml']) writeFileSync(join(wurzel, 'data', name), '[]')
process.env.AK_ROOT = wurzel
const zurueck = festeUhr('2027-01-01T11:00:00Z')
const lies = (name: string) => JSON.parse(readFileSync(join(daten, name), 'utf8'))
const schreibe = (name: string, inhalt: unknown) => writeFileSync(join(daten, name), JSON.stringify(inhalt))

const titel = (id: number, mehr: Partial<Title>): Title => ({ id, format: 'TV', titleRomaji: `Titel ${id}`, streams: [], ...mehr }) as unknown as Title
const release = (titleId: number, firstEpisodeDate: string, platform = 'netflix'): Release => ({ titleId, platform, schedule: { firstEpisodeDate } }) as unknown as Release
const dub = [{ platform: 'netflix', url: 'https://example.invalid/n', dub: true, dubRanges: [{ from: 1, to: 2, dub: true }] }] as Title['streams']
const synchroAnkuendigung = { anbieter: 'Crunchyroll', quelle: 'https://example.invalid/a', stand: '2026-12-15' }

/* Kern: Winter ohne Saison laut AniList (nur der Japan-Tag sagt es), Herbst. Außerhalb: erster und letzter Tag des Fensters, belegtes Deutsch, danach. */
const winter = titel(900801, { jpYear: 2026, streams: dub })
const herbst = titel(900802, { jpYear: 2026, jpSeason: 'FALL', streams: dub })
const titles = [
  { ...winter, jpStartTag: '2027-01-01' },
  { ...herbst, jpStartTag: '2026-10-01' },
  titel(900803, { jpYear: 2027, jpSeason: 'SPRING', jpStartTag: '2027-06-31', streams: dub }),
  titel(900804, { jpYear: 2027, jpSeason: 'SUMMER', jpStartTag: '2027-07-01' }),
]
const releases = [release(900801, '2026-12-31'), release(900802, '2026-10-01'), release(900803, '2027-06-20')]
const ohne = [
  titel(900811, { jpStart: '2027-04-01' }),
  titel(900812, { jpStart: '2027-06-31' }),
  titel(900813, { jpStart: '2027-02-01' }),
  titel(900814, { jpStart: '2026-10-01', synchroAnkuendigung }),
  titel(900815, { jpStart: '2026-09-30', synchroAnkuendigung }),
  titel(900816, { jpStart: '2027-09' }),
  titel(900817, { jpStart: '2026-12-31' }),
  titel(900818, { jpStart: '2027-01' }),
  titel(900819, { jpStart: '2027' }),
]

try {
  schreibe('ohne-synchro.json', ohne)
  schreibe('titles-core.json', [winter, herbst])
  schreibe('releases.json', releases)
  const { schreibeSaisonDatei } = await import('../pipeline/bau/saison-datei.ts')
  const { schreibeSaisonKopf } = await import('../pipeline/bau/13-14-2-saison-kopf.ts')

  schreibeSaisonDatei(new Map(titles.map((t) => [t.id, t])), releases)
  const saison = lies('saison.json') as { jp: Record<string, string>; katalog: SaisonKatalogTitel[] }
  assert.deepEqual(saison.jp, { 900801: '2027-01-01', 900802: '2026-10-01', 900803: '2027-06-31' }, 'Japan-Tage bis zum letzten Tag des Fensters')
  assert.deepEqual(saison.katalog.map((k) => k.id), [900803, 900811, 900812, 900813, 900814, 900818], 'Winter und Frühling samt den offenen, vom Herbst nur die angekündigte; der Kern steht nicht darin')
  assert.deepEqual(saison.katalog[0], { id: 900803, titleRomaji: 'Titel 900803', jpStart: '2027-06-31', jpSeason: 'SPRING', jpYear: 2027, deutsch: true, deVon: '2027-06-20', anbieter: ['netflix'] }, 'belegtes Deutsch mit Tag und Anbieter')
  assert.deepEqual(saison.katalog[4], { id: 900814, titleRomaji: 'Titel 900814', jpStart: '2026-10-01', angekuendigt: true, anbieter: ['crunchyroll'] }, 'Ankündigung mit Anbieter')
  assert.deepEqual((lies('saison-ausblick.json') as { katalog: SaisonKatalogTitel[] }).katalog.map((k) => k.id), [900804, 900816, 900819], 'Ausblick: was danach startet, ohne die Titel aus saison.json')

  schreibeSaisonKopf()
  const kopf = lies('saison-kopf.json') as { stand: string; titles: Title[]; releases: Release[] }
  assert.deepEqual([kopf.stand, kopf.titles.map((t) => t.id), kopf.releases.map((r) => r.titleId)], ['2027-01-01', [900801], [900801]], 'Kopfdatei: der Winter-Titel, den nur der Japan-Tag zuordnet')
} finally {
  zurueck()
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('saison-dateien-schreiben: ok')
