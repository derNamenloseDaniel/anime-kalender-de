/**
 * `lib/release-name.ts`: Name eines kuratierten Termins und die Zählung fremd benannter Filme (26.12.2026, Ghibli-Kacheln).
 *
 * Aufruf: npx tsx pipeline/check-film-name.ts
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import { filmeMitFremdemNamen, terminName } from './lib/release-name.ts'

const titel = { titleDe: 'Das Schloss im Himmel', titleEn: 'Castle in the Sky', titleRomaji: 'Tenkuu no Shiro Laputa' }
const film = { releaseType: 'movie' as const, slug: 's' }

assert.equal(terminName(film, titel), 'Das Schloss im Himmel')
assert.equal(terminName({ ...film, titleDe: 'Von Hand' }, titel), 'Von Hand')
assert.equal(terminName({ releaseType: 'weekly', slug: 's' }, titel), 'Castle in the Sky', 'Serien behalten ihren Namen')
assert.equal(terminName({ releaseType: 'batch', slug: 's' }, titel), 'Castle in the Sky')
assert.equal(terminName(film, { titleEn: 'Castle in the Sky', titleRomaji: 'Laputa' }), 'Castle in the Sky')
assert.equal(terminName(film, { titleRomaji: 'Laputa' }), 'Laputa')
assert.equal(terminName(film, undefined), 's')

const titelListe = [
  { id: 1, ...titel },
  { id: 2, titleDe: 'Pom Poko', titleEn: 'Pom Poko', titleRomaji: 'Heisei Tanuki Gassen Ponpoko' },
  { id: 3, titleEn: 'Only Yesterday', titleRomaji: 'Omoide Poroporo' },
  { id: 4, titleDe: 'Der Film', titleEn: 'The Movie Part 2', titleRomaji: 'Eiga' },
]
const termin = (slug: string, titleId: number, name: string, releaseType = 'movie') => ({ slug, titleId, name, releaseType }) as Release
const funde = filmeMitFremdemNamen(
  [
    termin('en', 1, 'Castle in the Sky'),
    termin('romaji', 1, 'Tenkuu no Shiro Laputa'),
    termin('deutsch', 1, 'Das Schloss im Himmel'),
    termin('eigener', 1, 'Laputa – Sondervorstellung'),
    termin('disc', 1, 'Castle in the Sky', 'disc'),
    termin('gleich', 2, 'Pom Poko'),
    termin('ohne-de', 3, 'Only Yesterday'),
    termin('teil', 4, 'The Movie Teil 2'),
    termin('unbekannt', 9, 'Castle in the Sky'),
  ],
  titelListe,
)
assert.deepEqual(funde.map((r) => r.slug), ['en', 'romaji', 'teil'])

/* Der Bau benennt den Film-Termin deutsch, die Serie nicht (`bau/05-releases.ts`). */
const eintrag = (slug: string, anilistId: number, releaseType: Release['releaseType']) => ({
  slug,
  anilistId,
  platform: 'netflix' as const,
  releaseType,
  schedule: { firstEpisodeDate: '2026-12-22', episodeCount: 1 },
  sources: ['https://example.org/meldung'],
})
const bestand = new Map([513, 514].map((id) => [id, { id, ...titel, streams: [] } as unknown as Title]))
const bauWurzel = mkdtempSync(join(tmpdir(), 'film-name-bau-'))
try {
  for (const ordner of ['data', join('public', 'data')]) mkdirSync(join(bauWurzel, ordner), { recursive: true })
  writeFileSync(join(bauWurzel, 'data', 'ankuendigungen.yaml'), 'eintraege: []')
  writeFileSync(join(bauWurzel, 'data', 'kino-ankuendigungen.yaml'), '[]')
  /* `baueReleases` schreibt nebenbei den Cartoon-Bestand: nie in den echten Arbeitsbaum. */
  process.env.AK_ROOT = bauWurzel
  const { baueReleases } = await import('./bau/05-releases.ts')
  const gebaut = baueReleases({
    curated: [eintrag('ein-film', 513, 'movie'), eintrag('eine-serie', 514, 'batch')],
    curatedIds: {},
    titles: bestand,
    tmdb: {},
    anisearchEpisodes: () => undefined,
    findCrunchyroll: () => undefined,
    crKalenderBis: undefined,
    crunchyroll: { window: { from: '2026-01-01', to: '2027-01-01' }, entries: [] },
  } as unknown as Parameters<typeof baueReleases>[0])
  assert.deepEqual(gebaut.releases.map((r) => r.name), ['Das Schloss im Himmel', 'Castle in the Sky'])
} finally {
  rmSync(bauWurzel, { recursive: true, force: true })
}

/* Die Bestandswache an einer Kulisse: rot mit fremdem Filmnamen, grün mit deutschem. */
const wurzel = mkdtempSync(join(tmpdir(), 'film-name-'))
try {
  const daten = join(wurzel, 'public', 'data')
  mkdirSync(daten, { recursive: true })
  writeFileSync(join(daten, 'titles.json'), JSON.stringify([{ id: 1, ...titel }]))
  const wache = (name: string) => {
    writeFileSync(join(daten, 'releases.json'), JSON.stringify([termin('a', 1, name), termin('b', 1, 'Das Schloss im Himmel')]))
    return spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('check-film-name-bestand.ts', import.meta.url)), wurzel], { encoding: 'utf8', timeout: 60_000 })
  }
  const rot = wache('Castle in the Sky')
  assert.equal(rot.status, 1, rot.stdout + rot.stderr)
  assert.match(rot.stdout, /film-name/)
  assert.match(rot.stderr, /1 von 2 Film-Terminen/)
  const gruen = wache('Das Schloss im Himmel')
  assert.equal(gruen.status, 0, gruen.stdout + gruen.stderr)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('✓ Filmnamen: Termin deutsch, Zählung und Bestandswache')
