/**
 * `lib/cr-rueckkehr.ts` und die Auswahl des Dub-Abrufs (Issue 8043): Nach einer gemeldeten Rückkehr wird die Serie sofort neu gelesen,
 * auch im stündlichen `--nur-neu`-Lauf. Kulisse unter `AK_ROOT`, feste Uhr, kein Netz.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { Geschichten, Release, Title } from '../shared/types.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import type { AuswahlSchalter } from './lib/cr-dub-auswahl.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'cr-rueckkehr-'))
process.env.AK_ROOT = wurzel
const uhr = festeUhr('2026-12-24T12:00:00Z')
const { rueckkehrSeitJeSerie } = await import('./lib/cr-rueckkehr.ts')
const { waehleAdressen } = await import('./lib/cr-dub-auswahl.ts')

const HEUTE = '2026-12-24'
const DS = 'https://www.crunchyroll.com/de/demon-slayer-kimetsu-no-yaiba'
const DS_ID = 'https://www.crunchyroll.com/de/series/GY5P48XEY/demon-slayer-kimetsu-no-yaiba'
const ANDERE = 'https://www.crunchyroll.com/de/andere'
const serie = (url: string, seriesId: string, geprueftAm: string): CrSerie => ({ url, seriesId, geprueftAm, katalog: 'de', staffeln: [] }) as unknown as CrSerie
const titel = (id: number, urls: string[], entfernt: string[] = [], platform = 'crunchyroll'): Title =>
  ({ id, jpYear: 2019, streams: urls.map((url) => ({ platform, url })), entfernteStreams: entfernt.map((url) => ({ platform, url })) }) as unknown as Title
const zurueck = (am: string, platform = 'crunchyroll', art = 'rueckkehr') => ({ art, am, platform, beleg: { url: 'https://www.anime2you.de/x/', name: 'anime2you.de' } })
const release = (titleId: number, am: string, extra: object = { rueckkehr: true, platform: 'crunchyroll' }): Release => ({ titleId, schedule: { firstEpisodeDate: am }, ...extra }) as unknown as Release

const TITEL = [titel(101922, [DS]), titel(2, [ANDERE])]
const GESCHICHTE = { 101922: [zurueck('2026-12-22')] } as unknown as Geschichten
const BESTAND = new Map([[DS, serie(DS, 'GY5P48XEY', '2026-12-21')], [ANDERE, serie(ANDERE, 'GANDERE', '2026-12-21')]])
const je = (titles: Title[], geschichten: object, releases: Release[] = [], bestand = BESTAND) => [...rueckkehrSeitJeSerie(titles, geschichten as Geschichten, releases, bestand, HEUTE)]

assert.deepEqual(je(TITEL, GESCHICHTE), [['GY5P48XEY', '2026-12-22']])
assert.deepEqual(je([titel(101922, [], [DS])], GESCHICHTE), [['GY5P48XEY', '2026-12-22']], 'auch ein entfernter Weg')
assert.deepEqual(je([titel(101922, [DS_ID])], GESCHICHTE, [], new Map()), [['GY5P48XEY', '2026-12-22']], 'Kennung aus der Adresse')
assert.deepEqual(je([titel(101922, [DS])], GESCHICHTE, [], new Map()), [], 'ohne Kennung nichts')
assert.deepEqual(je([titel(101922, [DS], [], 'netflix')], GESCHICHTE), [])
assert.deepEqual(je(TITEL, { 101922: [zurueck('2026-12-22', 'netflix')] }), [])
assert.deepEqual(je(TITEL, { 101922: [zurueck('2026-12-22', 'crunchyroll', 'lief')] }), [])
assert.deepEqual(je(TITEL, { 101922: [zurueck('2026-12-25')] }), [], 'erst angekündigt')
assert.deepEqual(je(TITEL, { 101922: [zurueck(HEUTE)] }), [['GY5P48XEY', HEUTE]])
assert.deepEqual(je(TITEL, { 101922: [zurueck('2026-12-22'), zurueck('2026-03-01')] }), [['GY5P48XEY', '2026-12-22']])
assert.deepEqual(je(TITEL, {}, [release(101922, '2026-12-23')]), [['GY5P48XEY', '2026-12-23']])
assert.deepEqual(je(TITEL, {}, [release(101922, '2026-12-23', { platform: 'crunchyroll' })]), [], 'ohne `rueckkehr`')
assert.deepEqual(je(TITEL, {}, [release(101922, '2026-12-23', { rueckkehr: true, platform: 'netflix' })]), [])
/* Fünf Titel teilen die Adresse: die jüngste Rückkehr zählt. */
for (const reihe of [[3, 4], [4, 3]]) {
  assert.deepEqual(je(reihe.map((id) => titel(id, [DS])), { 3: [zurueck('2026-12-01')], 4: [zurueck('2026-12-20')] }), [['GY5P48XEY', '2026-12-20']])
}

// ---- in der Auswahl des Laufs ----
const schreibe = (pfad: string, inhalt: unknown): void => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
schreibe('data/crunchyroll-dub.json', { serien: [...BESTAND.values()] })
schreibe('public/data/releases.json', [])
const geschichte = (am: string) => `- anilistId: 101922\n  eintraege:\n    - art: rueckkehr\n      am: '${am}'\n      platform: crunchyroll\n      sources: ['https://www.anime2you.de/x/']\n      veroeffentlichtAm: '${am}'\n      zitat: 'wieder die deutsche Tonspur'\n`
const schalter: AuswahlSchalter = { neu: false, nurFehler: false, nurNeu: false, nurOffene: false, alterGesetzt: false, wiedervorlageTage: 28, fehlerTage: 7, limit: 0 }
const adressen = (mehr: Partial<AuswahlSchalter> = {}) => waehleAdressen(TITEL, 'de', { ...schalter, ...mehr }).adressen

assert.deepEqual(adressen(), [], 'ohne Rückkehr ist beides frisch')
schreibe('data/titel-geschichte.yaml', geschichte('2026-12-22'))
assert.deepEqual(adressen(), [DS], 'gelesen vor der Rückkehr')
assert.deepEqual(adressen({ nurNeu: true }), [DS], 'auch im stündlichen Lauf')
schreibe('data/titel-geschichte.yaml', geschichte('2026-12-21'))
assert.deepEqual(adressen(), [], 'am Tag der Rückkehr gelesen')
schreibe('data/titel-geschichte.yaml', '[]')
schreibe('public/data/releases.json', [release(101922, '2026-12-22')])
assert.deepEqual(adressen(), [DS], 'Release mit `rueckkehr`')

uhr()
rmSync(wurzel, { recursive: true, force: true })
console.log('✓ Rückkehr macht die Crunchyroll-Serie sofort fällig')
