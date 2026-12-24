/**
 * Verdrahtung: Der echte Bauschritt `rolleTermineAus` übernimmt die Folgentage der Prime-Seite (`data/prime-folgentage.json`), auch für einen
 * automatischen Termin ohne eigene Adresse (Reborn as a Space Mercenary, 186541: die Adresse steht nur am Weg des Titels).
 * Kulisse über `AK_ROOT`. Aufruf: npx tsx pipeline/check-prime-folgentage-bau.ts (läuft in `check:logic`).
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'

/* Der Bauschritt schreibt Dateien nach `data/`: Er läuft gegen eine leere Kulisse (`AK_ROOT`), nie gegen das Repo. */
const kulisse = mkdtempSync(join(tmpdir(), 'prime-folgentage-bau-'))
mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
for (const datei of ['ohne-synchro-von-hand.yaml', 'kino-ankuendigungen.yaml']) writeFileSync(join(kulisse, 'data', datei), '[]\n')
const seite = (tage: Record<number, string>) => ({ gemessen: '2026-12-24T01:58:56Z', tage })
writeFileSync(
  join(kulisse, 'data', 'prime-folgentage.json'),
  JSON.stringify({ B0HG69RT1Y: seite({ 1: '2026-10-04', 2: '2026-10-11', 3: '2026-10-25' }), B0HKFFGQ7F: seite({ 1: '2026-10-04', 2: '2026-10-11' }) }),
)
process.env.AK_ROOT = kulisse
const { rolleTermineAus } = await import('./bau/10-termine.ts')

const url = (asin: string): string => `https://www.amazon.de/gp/video/detail/${asin}`
const titel = (id: number, asin: string): Title => ({ id, streams: [{ platform: 'primevideo', dub: true, url: url(asin), kanal: 'Crunchyroll' }] }) as unknown as Title
const release = (titleId: number, slug: string, start: string, mehr: Partial<Release>): Release =>
  ({
    slug,
    titleId,
    name: slug,
    platform: 'primevideo',
    kanal: 'Crunchyroll',
    releaseType: 'weekly',
    year: 2026,
    sources: ['https://www.anime2you.de/news/1'],
    schedule: { firstEpisodeDate: start, episodeCount: 4, estimated: true },
    ...mehr,
  }) as unknown as Release
try {
  const { events } = rolleTermineAus({
    releases: [release(900431, 'eigene-adresse', '2026-10-03', { platformUrl: url('B0HG69RT1Y') }), release(900432, 'adresse-am-weg', '2026-10-04', {})],
    titles: new Map([[900431, titel(900431, 'B0HG69RT1Y')], [900432, titel(900432, 'B0HKFFGQ7F')]]),
    jpStart: new Map(),
  })
  const je = (slug: string): string[] => events.filter((e) => e.releaseSlug === slug).map((e) => `${e.episode} ${e.date}${e.estimated ? ' ≈' : ''}`)
  assert.deepEqual(je('eigene-adresse'), ['1 2026-10-03', '2 2026-10-10', '3 2026-10-24', '4 2026-10-31 ≈'], 'eigene Adresse: Tage der Seite, die ausgefallene Woche bleibt leer')
  assert.deepEqual(je('adresse-am-weg'), ['1 2026-10-04', '2 2026-10-11', '3 2026-10-18 ≈', '4 2026-10-25 ≈'], 'ohne eigene Adresse zählt die des Weges')
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
console.log('check-prime-folgentage-bau: ok')
