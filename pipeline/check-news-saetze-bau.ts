/**
 * Verdrahtung der Satzberichtigungen im Bau (28.12.2026): Der echte News-Schritt (`schreibeKernUndNews`) nimmt „Nach N Jahren endlich“ aus Meldung und
 * Gedächtnis, wenn der Titel schon im Stream lief, und ordnet Folgen über das Kennungsgedächtnis (`data/crunchyroll-series-ids.json`) ihrer Staffel zu.
 * Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`), ohne Netz. Regeln: `check-news-saetze-stimmen.ts`.
 */
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DataMeta, NewsEintrag, Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

festeUhr('2026-12-28T12:00:00Z')
const wurzel = mkdtempSync(join(tmpdir(), 'news-saetze-bau-'))
const handDaten = join(import.meta.dirname, '..', 'data')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
for (const datei of readdirSync(handDaten).filter((d) => d.endsWith('.yaml'))) copyFileSync(join(handDaten, datei), join(wurzel, 'data', datei))
cpSync(join(handDaten, 'curated'), join(wurzel, 'data', 'curated'), { recursive: true })
process.env.AK_ROOT = wurzel
const { schreibeKernUndNews } = await import('./bau/13-5-kerndateien.ts')

let fehler = 0
const gleich = (name: string, ist: unknown, soll: unknown): void => {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  console.log(`  ${ok ? '✔' : '✖'} ${name}${ok ? '' : ` — ${JSON.stringify(ist)}`}`)
  if (!ok) fehler++
}
const schreibe = (pfad: string[], was: unknown): void => writeFileSync(join(wurzel, ...pfad), JSON.stringify(was))
const lies = <T>(...pfad: string[]): T => JSON.parse(readFileSync(join(wurzel, ...pfad), 'utf8')) as T

const SERIE = 'GKENNUNG1'
const MIT = `https://www.crunchyroll.com/de/series/${SERIE}/probe`
const OHNE = 'https://www.crunchyroll.com/de/probe'
const titel = (id: number, mehr: object = {}): Title => ({ id, franchiseId: id, slug: `t-${id}`, titleDe: `T${id}`, keywords: [], genres: [], streams: [], ...mehr }) as unknown as Title
const cr = (id: number, url: string): Title => titel(id, { franchiseId: 900011, streams: [{ platform: 'crunchyroll', url, dub: true, zugang: 'abo' }] })
const termin = (slug: string, titleId: number, platform: string, tag: string, schedule: object = {}, platformUrl?: string): Release =>
  ({ slug, titleId, name: `T${titleId}`, platform, releaseType: 'batch', year: 2026, sources: ['https://www.anime2you.de/news/1/'], ...(platformUrl ? { platformUrl } : {}), schedule: { firstEpisodeDate: tag, ...schedule } }) as unknown as Release

const titles = [titel(900001, { jpYear: 2007 }), titel(900002, { jpYear: 2007 }), titel(900003, { jpYear: 2007 }), cr(900011, MIT), cr(900012, OHNE)]
const releases = [
  termin('gedaechtnis', 900001, 'disneyplus', '2027-01-06'),
  termin('frueher', 900002, 'disneyplus', '2026-08-05'),
  termin('spaeter', 900002, 'disneyplus', '2027-01-06', { firstEpisodeNumber: 13, episodeCount: 12 }),
  termin('erst', 900003, 'disneyplus', '2027-01-06'),
  termin('s2', 900012, 'crunchyroll', '2026-10-25', { episodeCount: 12 }, OHNE),
]
schreibe(['data', 'crunchyroll-series-ids.json'], { aufgeloestAm: '2026-12-28', adressen: { [OHNE]: { seriesId: SERIE } } })
schreibe(['data', 'crunchyroll-neu.json'], { folgen: [{ serieId: SERIE, serie: 'Probe', nummer: 10, verfuegbarAb: '2026-12-27T09:00:00.000Z', gesehenAm: '2026-12-27' }] })
const alterSatz = { jahre: 20, discSeitText: '17 Jahren' }
schreibe(['data', 'news-historie.json'], {
  zuerst: { 'angekuendigt:gedaechtnis:2027-01-06': '2026-12-25' },
  anbieter: { '900001:netflix': '0000-00-00' },
  felder: { 'angekuendigt:gedaechtnis:2027-01-06': alterSatz },
})
schreibe(['public', 'data', 'neu-mit-synchro.json'], [])

try {
  schreibeKernUndNews({ releases, events: [], titles: new Map(titles.map((t) => [t.id, t])), meta: { generatedAt: '2026-12-28T00:00:00Z', titleCount: 0, releaseCount: 0, eventCount: 0 } as unknown as DataMeta, bekannteSeiten: new Map() })
  const news = lies<NewsEintrag[]>('public', 'data', 'news.json')
  const meldungen = news.flatMap((e) => e.meldungen.map((m) => ({ am: e.am, titelId: e.titelId, ...m })))
  const zu = (slug: string) => meldungen.find((m) => m.release === slug)
  gleich('der Satz fehlt, wo ein Anbieter im Gedächtnis oder ein früherer Termin ihn widerlegt, und bleibt, wo er stimmt', ['gedaechtnis', 'spaeter', 'erst'].map((s) => zu(s)?.jahre ?? 0), [0, 0, 20])
  gleich('… der Tag der alten Meldung bleibt', zu('gedaechtnis')?.am, '2026-12-25')
  gleich('… auch im gespeicherten Gedächtnis', lies<{ felder: Record<string, object> }>('data', 'news-historie.json').felder['angekuendigt:gedaechtnis:2027-01-06'], {})
  gleich('die Fortsetzung nennt ihre Folgen', [zu('spaeter')?.von, zu('spaeter')?.bis], [13, 24])
  gleich('Folge 10 gehört zu Staffel 2, ihr Eintrag zur Reihe', meldungen.filter((m) => m.art === 'folgen').map((m) => [m.titelId, m.teilId, m.von]), [[900011, 900012, 10]])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
console.log('\nSatzberichtigungen im Bau: grün.')
