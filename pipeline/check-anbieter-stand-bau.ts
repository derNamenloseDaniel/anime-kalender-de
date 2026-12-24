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
    releases: lies<{ slug: string; gemeldet?: string; platformUrl?: string }[]>('releases.json'),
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

  /*
   * Der Stand wird erst berechnet, wenn Adressen und Belege stehen (24.12.2026): Dieser Prime-Termin nennt keine Seite, er bekommt
   * sie beim Schreiben vom Weg. Genau diese Seite ist nach dem Start gemessen, also ist er bestätigt; vorher stand er als „gemeldet“ da.
   */
  writeFileSync(join(wurzel, 'data', 'curated', 'probe.yaml'), eintrag('probe-ohne-seite', 'primevideo', 'https://www.anime2you.de/news/2/probe/'))
  const seite = 'https://www.amazon.de/gp/video/detail/B0PROBE0001'
  const spaet = baue(`- anilistId: 900001\n  platform: primevideo\n  url: ${seite}\n  dub: true\n  checkedAt: '2026-11-01'\n`)
  assert.deepEqual(spaet.releases.filter((r) => r.slug === 'probe-ohne-seite').map((r) => r.platformUrl), [seite])
  assert.deepEqual(marke(spaet.releases, 'probe-ohne-seite'), [null])
  assert.deepEqual(marke(spaet.events, 'probe-ohne-seite'), [null])
  assert.deepEqual(spaet.meta.anbieterStand, { Anime2You: { gemeldet: 0, bestaetigt: 1, widerlegt: 0 } })
  /*
   * Die Verdrahtung von `shared/rueckkehr-nachmessen.ts` (Issue 8043): Der Netflix-Termin ist eine Rückkehr, der Beleg nennt nur Folge 12
   * und ist älter. Im Bau verliert der Weg die Folgenangabe und trägt das Magazin, der Termin ebenso.
   */
  writeFileSync(join(wurzel, 'data', 'curated', 'probe.yaml'), eintrag('probe-zurueck', 'netflix', 'https://www.anime2you.de/news/3/probe/') + '  rueckkehr: true\n')
  const zurueck = baue("- anilistId: 900001\n  platform: netflix\n  dub: true\n  dubRanges:\n    - { from: 12, to: 12, dub: true }\n  checkedAt: '2026-08-01'\n")
  const weg = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'titles.json'), 'utf8'))
    .flatMap((t: { streams?: { platform: string; nachzumessen?: boolean; gemeldet?: string; dubRanges?: unknown; dub?: boolean }[] }) => t.streams ?? [])
    .filter((s: { platform: string }) => s.platform === 'netflix')
  assert.deepEqual(weg.map((s: Record<string, unknown>) => [s.nachzumessen, s.gemeldet, s.dubRanges, s.dub]), [[true, 'Anime2You', undefined, true]])
  assert.deepEqual(marke(zurueck.releases, 'probe-zurueck'), ['Anime2You'])
  assert.deepEqual(marke(zurueck.events, 'probe-zurueck'), ['Anime2You'])
  /* Der Beleg am Weg (`dubBeleg`) zählt ebenso; die Kulisse kennt keinen Katalog, darum hier nur die Reihenfolge im Bau. */
  const schreiben = readFileSync(join(import.meta.dirname, 'bau', '13-schreiben.ts'), 'utf8')
  const stelle = (aufruf: string): number => schreiben.indexOf(`  ${aufruf}(`)
  const stand = stelle('setzeAnbieterStand')
  assert.ok(stelle('kennzeichneBelegeAusDateien') > 0 && stand > stelle('kennzeichneBelegeAusDateien'), 'Stand nach den Belegen')
  assert.ok(stelle('streicheGesperrteBelegeImBau') > 0 && stand > stelle('streicheGesperrteBelegeImBau'), 'Stand nach den gestrichenen Belegen')
  assert.ok(stand < schreiben.indexOf('= baueAuslieferung('), 'Stand vor der Auslieferung')
  /* Kanalwege widerlegter Termine entfallen vorher, solange ein Sammeltitel noch ungeteilt ist. */
  const bau = readFileSync(join(import.meta.dirname, 'build.ts'), 'utf8')
  const kanalwege = bau.indexOf('\n  entferneKanalWege(titles, rest.ohneAngebot, releases)')
  assert.ok(kanalwege > 0 && kanalwege < bau.indexOf('= teileStaffelTitel('), 'Kanalwege widerlegter Termine vor der Teilung entfernt')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('✓ Anbieterstand im Bau: gemeldet an Release, Termin und Meta; widerlegt entfällt, auch im nächsten Lauf')
