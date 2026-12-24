/**
 * Verdrahtung von `shared/anbieter-stand.ts`: das echte `pipeline/build.ts` als Prozess gegen eine Kulisse (`AK_ROOT`).
 * Ohne Beleg trägt der Netflix-Termin laut Magazin `gemeldet` an Release und Termin, `meta.anbieterStand` zählt ihn; mit dem
 * Handbeleg „nicht da“ gibt es ihn nicht, auch nicht im nächsten Lauf. Danach erzeugt `tools/extension-offene-amazon.mjs` auf
 * demselben Bestand die Prüfliste: Der gemeldete Prime-Termin steht mit dem Grund darauf (`mitFaelligen`). Aufruf: npx tsx pipeline/check-anbieter-stand-bau.ts
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const medium = {
  id: 900001,
  idMal: 900101,
  title: { romaji: 'Anbieterstand Probe', english: null, native: null },
  format: 'TV',
  status: 'FINISHED',
  episodes: 12,
  duration: 24,
  season: 'FALL',
  seasonYear: 2026,
  startDate: { year: 2026, month: 10, day: 3 },
  genres: ['Action'],
  tags: [],
  externalLinks: [],
  studios: { nodes: [] },
  coverImage: { large: null, extraLarge: null },
  bannerImage: null,
  averageScore: null,
  countryOfOrigin: 'JP',
  isAdult: false,
  description: null,
}
const eintrag = (slug: string, platform: string, quelle: string): string => `- slug: ${slug}
  anilistId: 900001
  search: "Anbieterstand Probe"
  platform: ${platform}
  releaseType: batch
  schedule:
    firstEpisodeDate: "2026-10-03"
    episodeCount: 12
  sources:
    - ${quelle}
`
const KURATIERT =
  eintrag('probe-netflix', 'netflix', 'https://www.anime2you.de/news/1/probe/') +
  eintrag('probe-prime', 'primevideo', 'https://www.anime2you.de/news/2/probe/') +
  '  platformUrl: https://www.amazon.de/dp/B0PROBE0001\n' +
  eintrag('probe-crunchyroll', 'crunchyroll', 'https://www.crunchyroll.com/de/news/2026/10/1/probe')

/** Handdateien, die der Bau voraussetzt (ohne sie bricht er mit ENOENT ab). */
const HAND = ['kino-ankuendigungen.yaml', 'ohne-synchro-von-hand.yaml', 'ankuendigungen.yaml', 'anisearch-ids-hand.yaml', 'fanservice-urteil.yaml', 'shop-wege-falsches-ziel.yaml', 'synchron-forum-treffer.yaml', 'offizielle-meldungen.yaml', 'folgen-hinweise.yaml']

/* Der Lader als Adresse: im Arbeitsordner der Kulisse gibt es kein `node_modules`. */
const TSX = import.meta.resolve('tsx')
/* Ebenso die Pfadkürzel (`@shared`): tsx sucht die tsconfig sonst im Arbeitsordner. */
const TSCONFIG = join(import.meta.dirname, '..', 'tsconfig.json')
const wurzel = mkdtempSync(join(tmpdir(), 'anbieter-stand-bau-'))
mkdirSync(join(wurzel, 'data', 'cache'), { recursive: true })
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
/* Der Bau ruft das Kennungen-Werkzeug relativ zum Arbeitsordner auf: Es läuft in der Kulisse, sonst läse und schriebe es den echten Bestand. */
mkdirSync(join(wurzel, 'tools'), { recursive: true })
copyFileSync(join(import.meta.dirname, '..', 'tools', 'kennungen-erzeugen.mjs'), join(wurzel, 'tools', 'kennungen-erzeugen.mjs'))
for (const datei of HAND) copyFileSync(join(import.meta.dirname, '..', 'data', datei), join(wurzel, 'data', datei))
writeFileSync(join(wurzel, 'data', 'cache', 'anilist-media.json'), JSON.stringify({ '900101': medium }))
writeFileSync(join(wurzel, 'data', 'curated', 'probe.yaml'), KURATIERT)

function baue(handbeleg: string) {
  writeFileSync(join(wurzel, 'data', 'dub-confirmed.yaml'), handbeleg)
  const lauf = spawnSync(process.execPath, ['--import', TSX, join(import.meta.dirname, 'build.ts')], {
    cwd: wurzel,
    env: { ...process.env, TSX_TSCONFIG_PATH: TSCONFIG, AK_ROOT: wurzel, AK_PHASE_ZUSTAND: '', AK_PHASE_TITEL: '' },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
  })
  assert.equal(lauf.status, 0, `Bau bricht ab:\n${lauf.stderr.slice(-1500)}\n${lauf.stdout.slice(-800)}`)
  const lies = <T>(name: string): T => JSON.parse(readFileSync(join(wurzel, 'public', 'data', name), 'utf8')) as T
  return {
    releases: lies<{ slug: string; gemeldet?: string }[]>('releases.json'),
    events: lies<{ releaseSlug: string; gemeldet?: string }[]>('events.json'),
    meta: lies<{ anbieterStand?: unknown }>('meta.json'),
  }
}
const marke = (liste: { slug?: string; releaseSlug?: string; gemeldet?: string }[], slug: string) =>
  [...new Set(liste.filter((e) => (e.releaseSlug ?? e.slug) === slug).map((e) => e.gemeldet ?? null))]

try {
  const offen = baue('[]\n')
  assert.deepEqual(marke(offen.releases, 'probe-netflix'), ['Anime2You'])
  assert.deepEqual(marke(offen.events, 'probe-netflix'), ['Anime2You'])
  assert.deepEqual(marke(offen.events, 'probe-crunchyroll'), [null])
  assert.deepEqual(offen.meta.anbieterStand, { Anime2You: { gemeldet: 2, bestaetigt: 0, widerlegt: 0 } })

  const nein = "- anilistId: 900001\n  platform: netflix\n  available: false\n  checkedAt: '2026-11-01'\n"
  for (const lauf of [1, 2]) {
    const weg = baue(nein)
    assert.deepEqual(weg.releases.map((r) => r.slug).sort(), ['probe-crunchyroll', 'probe-prime'], `Lauf ${lauf}`)
    assert.equal(weg.events.some((e) => e.releaseSlug === 'probe-netflix'), false, `Lauf ${lauf}`)
    assert.deepEqual(weg.meta.anbieterStand, { Anime2You: { gemeldet: 1, bestaetigt: 0, widerlegt: 1 } }, `Lauf ${lauf}`)
  }

  /* Der Aufrufer der Prüfliste: das Werkzeug selbst, gegen den eben gebauten Bestand. */
  mkdirSync(join(wurzel, 'extension'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'link-check.json'), '{}')
  const liste = spawnSync(process.execPath, ['--import', TSX, join(import.meta.dirname, '..', 'tools', 'extension-offene-amazon.mjs')], {
    cwd: wurzel,
    env: { ...process.env, TSX_TSCONFIG_PATH: TSCONFIG, AK_ROOT: wurzel },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
  })
  assert.equal(liste.status, 0, `Prüfliste bricht ab:\n${liste.stderr.slice(-1500)}`)
  const text = readFileSync(join(wurzel, 'extension', 'offene-amazon.js'), 'utf8')
  const prime = JSON.parse(text.replace('globalThis.AK_OFFENE_AMAZON = ', '')).B0PROBE0001
  assert.match(prime?.erneut ?? '', /nur laut Anime2You: Titel mit deutschem Ton da\? Bitte melden/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('✓ Anbieterstand im Bau: gemeldet an Release, Termin und Meta; widerlegt entfällt, auch im nächsten Lauf')
