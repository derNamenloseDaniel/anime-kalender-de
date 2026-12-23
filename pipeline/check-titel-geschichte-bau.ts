/**
 * Verdrahtung der belegten Geschichte im Bau (Issue 7938): Der echte News-Schritt (`schreibeKernUndNews`) schreibt `geschichte.json` und
 * nimmt „Nach N Jahren“ von der Meldung. Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`), ohne Netz.
 *
 *   npx tsx pipeline/check-titel-geschichte-bau.ts
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DataMeta, Geschichten, NewsEintrag, Release, ReleaseEvent, Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'titel-geschichte-bau-'))
const handDaten = join(import.meta.dirname, '..', 'data')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
for (const datei of readdirSync(handDaten).filter((d) => d.endsWith('.yaml'))) copyFileSync(join(handDaten, datei), join(wurzel, 'data', datei))
cpSync(join(handDaten, 'curated'), join(wurzel, 'data', 'curated'), { recursive: true })
process.env.AK_ROOT = wurzel
const { schreibeKernUndNews } = await import('./bau/13-5-kerndateien.ts')

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  console.log(`  ${ok ? '✔' : '✖'} ${name}${ok || ist === undefined ? '' : ` — ${JSON.stringify(ist)}`}`)
  if (!ok) fehler++
}

const HANDDATEI = join(wurzel, 'data', 'titel-geschichte.yaml')
const YAML = `- anilistId: 900001
  eintraege:
    - { art: lief, am: '2023-02-09', platform: primevideo, sources: ['https://www.anime2you.de/news/1/'], zitat: auf Deutsch, veroeffentlichtAm: '2023-01-25' }
`
const titel = {
  id: 900001,
  franchiseId: 900001,
  slug: 'probe-900001',
  titleDe: 'Probe',
  jpYear: 2014,
  keywords: [],
  genres: [],
  streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0PROBE', dub: true, zugang: 'abo' }],
} as unknown as Title
const meta = { generatedAt: '2026-12-23T00:00:00Z', titleCount: 0, releaseCount: 0, eventCount: 0 } as unknown as DataMeta
const lies = <T>(pfad: string): T => JSON.parse(readFileSync(join(wurzel, pfad), 'utf8')) as T

function bauSchritt(yaml: string | undefined) {
  if (yaml === undefined) rmSync(HANDDATEI, { force: true })
  else writeFileSync(HANDDATEI, yaml)
  writeFileSync(join(wurzel, 'data', 'news-historie.json'), JSON.stringify({ zuerst: {}, anbieter: {} }))
  writeFileSync(join(wurzel, 'public', 'data', 'neu-mit-synchro.json'), JSON.stringify([{ id: titel.id, seit: '2026-12-21' }]))
  rmSync(join(wurzel, 'public', 'data', 'news.json'), { force: true })
  schreibeKernUndNews({ releases: [] as Release[], events: [] as ReleaseEvent[], titles: new Map([[titel.id, titel]]), meta, bekannteSeiten: new Map() })
  const meldung = lies<NewsEintrag[]>('public/data/news.json').flatMap((e) => e.meldungen).find((m) => m.art === 'neu')
  return { meldung, geschichte: existsSync(join(wurzel, 'public', 'data', 'geschichte.json')) ? lies<Geschichten>('public/data/geschichte.json') : undefined }
}

try {
  const ohne = bauSchritt(undefined)
  pruefe('Kulisse: ohne Geschichte sagt die Meldung „Nach N Jahren“', ohne.meldung?.jahre === 12 && ohne.meldung.frueher === undefined, ohne.meldung)
  pruefe('ohne Handdatei ist geschichte.json leer', JSON.stringify(ohne.geschichte) === '{}', ohne.geschichte)
  const mit = bauSchritt(YAML)
  pruefe('mit Geschichte: keine Jahre, „wieder“', mit.meldung !== undefined && mit.meldung.jahre === undefined && mit.meldung.frueher === 'gleich', mit.meldung)
  pruefe('geschichte.json trägt den Eintrag', mit.geschichte?.[900001]?.[0]?.art === 'lief', mit.geschichte)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
console.log('\nBau-Verdrahtung der Geschichte: grün.')
