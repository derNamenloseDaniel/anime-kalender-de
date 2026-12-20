/**
 * Zusicherung: **Die Bauphase 9 ruft `hebeFolgenzahlDurchAnilistAuf()` wirklich auf** (Prüfer-Auflage PR 7619, 20.12.2026: ohne diesen Test bliebe ein gelöschter
 * Aufruf in `check:logic` grün). Fährt `pruefeSynchroJePlattform()` mit einem erfundenen Netflix-Release ohne Netz; läuft in `check:logic`.
 * Wurzel und Bestand gibt der Test als Parameter vor: kein Lesen von `public/data`, kein Schreiben nach `data/`.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { pruefeSynchroJePlattform } from './bau/09-synchro.ts'

const release = (slug: string, titleId: number): Release =>
  ({
    slug,
    titleId,
    name: slug,
    platform: 'netflix',
    releaseType: 'weekly',
    sources: ['https://www.netflix.com/title/1'],
    schedule: { firstEpisodeDate: '2026-10-04', episodeCount: 12, episodeCountAssumed: true },
  }) as unknown as Release

const titles = new Map<number, Title>([
  [1, { id: 1, episodes: 12, jpYear: 2026, streams: [] } as unknown as Title],
  [2, { id: 2, episodes: 13, jpYear: 2026, streams: [] } as unknown as Title],
])
const passt = release('passt', 1)
const weicht = release('weicht-ab', 2)

const schreibWurzel = mkdtempSync(join(tmpdir(), 'folgenzahl-anilist-'))
try {
  pruefeSynchroJePlattform({
    releases: [passt, weicht],
    titles,
    crBySeriesId: new Map(),
    tmdbMehrdeutig: new Set(),
    tmdbTitles: {},
    tvJeTmdb: new Set(),
    toteAdressen: new Set(),
    anisearch: {},
    verweiseEntfernt: [],
    katalogEintraege: [],
    adnKatalog: { scrapedAt: '', shows: [] } as never,
    adnVerweiseErgaenzt: 0,
    vorherTitles: [],
    schreibWurzel,
  })
} finally {
  rmSync(schreibWurzel, { recursive: true, force: true })
}

if (passt.schedule.episodeCountAssumed !== undefined) {
  console.error('FEHLER: Bauphase 9 löst die angenommene Folgenzahl trotz passender AniList-Zahl nicht ab', JSON.stringify(passt.schedule))
  process.exit(1)
}
if (weicht.schedule.episodeCountAssumed !== true) {
  console.error('FEHLER: Bauphase 9 löst eine Annahme ab, obwohl AniList eine andere Zahl führt', JSON.stringify(weicht.schedule))
  process.exit(1)
}
console.log('check-folgenzahl-anilist-bau: ok')
