/**
 * Die Quelle einer Disc-Meldung in der geschriebenen `news.json` (Issue 8049 A): der jüngste Artikel, der das Datum der Meldung
 * nennt, auch wenn die Belege je Anbieter entdoppelt werden. Fährt den echten News-Schritt (`schreibeKernUndNews`) gegen einen
 * Wegwerf-Ordner (`AK_ROOT`), ohne Netz.
 *
 *   npx tsx pipeline/check-news-disc-quelle-bau.ts
 */
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DataMeta, NewsEintrag, Quelle, Release, ReleaseEvent, Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'disc-quelle-bau-'))
const handDaten = join(import.meta.dirname, '..', 'data')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
for (const datei of readdirSync(handDaten).filter((d) => d.endsWith('.yaml'))) copyFileSync(join(handDaten, datei), join(wurzel, 'data', datei))
cpSync(join(handDaten, 'curated'), join(wurzel, 'data', 'curated'), { recursive: true })
process.env.AK_ROOT = wurzel
const { schreibeKernUndNews } = await import('./bau/13-5-kerndateien.ts')

const TAG = '2027-02-12'
/* Die Ankündigung trägt den Titel in der Adresse („gewidmet“) und schlüge den Sammelartikel in der Entdoppelung. */
const ALT = 'https://www.anime2you.de/news/900001/probe-blu-ray-komplettbox/'
const NEU = 'https://www.anime2you.de/news/900002/disc-termine-verschoben/'
const HAENDLER = 'https://www.anisearch.de/article/900003,probe-blu-ray'
const VERLAG = 'https://verlag.example.de/probe-vol1'
/* Ein zweiter Shop ohne Angabe: Der Bau bricht ab, wenn die Entdoppelung mehr als 30 % der Belege nimmt. */
const SHOP = 'https://shop.example.de/probe-vol1'

const q = (url: string, o: Partial<Quelle>): Quelle => ({ url, name: 'x', gesehenAm: '2026-11-01', stand: 'aktuell', ...o })
const titel = {
  id: 900001,
  franchiseId: 900001,
  slug: 'probe-900001',
  titleDe: 'Probe',
  jpYear: 2024,
  keywords: [],
  genres: [],
  streams: [],
} as unknown as Title
const disc = {
  slug: 'probe-vol1',
  titleId: titel.id,
  name: 'Probe: Vol. 1',
  platform: 'disc',
  releaseType: 'disc',
  year: 2027,
  schedule: { firstEpisodeDate: TAG },
  sources: [ALT, NEU, HAENDLER, VERLAG, SHOP],
  quellen: [
    q(ALT, { veroeffentlichtAm: '2026-09-21' }),
    q(NEU, { sagt: TAG, veroeffentlichtAm: '2026-12-19' }),
    q(HAENDLER, { sagt: '2027-01-29', stand: 'ueberholt' }),
  ],
} as unknown as Release
const meta = { generatedAt: '2026-12-23T00:00:00Z', titleCount: 1, releaseCount: 0, eventCount: 0 } as unknown as DataMeta

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  console.log(`  ${ok ? '✔' : '✖'} ${name}${ok || ist === undefined ? '' : ` — ${JSON.stringify(ist)}`}`)
  if (!ok) fehler++
}

try {
  writeFileSync(join(wurzel, 'data', 'news-historie.json'), JSON.stringify({ zuerst: {}, anbieter: {} }))
  writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify([titel]))
  schreibeKernUndNews({ releases: [disc], events: [] as ReleaseEvent[], titles: new Map([[titel.id, titel]]), meta, bekannteSeiten: new Map() })
  const news = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'news.json'), 'utf8')) as NewsEintrag[]
  const m = news.flatMap((e) => e.meldungen).find((x) => x.release === disc.slug)
  pruefe('Kulisse: die Disc-Meldung steht in news.json', m?.datum === TAG, news)
  pruefe('die Quelle ist der jüngste Artikel, der das Datum nennt', m?.quelle === NEU, m?.quelle)
  pruefe('je Anbieter ein Beleg, und zwar dieser; der Händler nennt einen anderen Tag und fehlt', JSON.stringify(m?.belege?.map((b) => b.url)) === JSON.stringify([NEU, VERLAG, SHOP]), m?.belege?.map((b) => b.url))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
console.log('\nQuelle der Disc-Meldung im Bau: grün.')
