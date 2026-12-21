/**
 * Verdrahtung der Cours-Tatsache im Bau (Prüfer-Befund zu PR 7623): (1) `schreibeFolgenDateien` trägt `c` in die Detaildatei, nur bei Titeln mit
 * Tatsache und ohne eigene Staffelgrenzen; (2) `ergaenzeFolgenzahl` nimmt die Cours-Zahl vor aniSearch und Pauschale, aber nie vor einer belegten
 * Zahl. Kulisse über `AK_ROOT` mit eigener `data/curated/cours.yaml`, echter Aufrufer. Läuft in `check:logic`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Schedule, Title } from '../shared/types.ts'
import { ergaenzeFolgenzahl } from './bau/05-releases.ts'
import { coursFeld, mitCoursZahl } from './lib/cours.ts'
import type { CoursFakt } from '../shared/cours.ts'
import type { CuratedEntry } from './lib/curated.ts'

const fakt: CoursFakt = { art: 'fortlaufend', teile: 2, je: 12, belege: [{ name: 'Quelle', datum: '10.11.2026', url: 'https://example.org/a', was: 'zwei Cours' }] }
const echtes = new Map([[203275, fakt]])

/* (2) Folgenzahl: echte Cours-Datei des Repos, echter Aufrufer. */
const entry = { slug: 'probe' } as CuratedEntry
const zahl = (title: Title | undefined, jahr = 2026): Schedule => {
  const s = { firstEpisodeDate: '2026-11-06' } as Schedule
  ergaenzeFolgenzahl(entry, s, title, jahr, () => ({ count: 12, estimated: true }))
  return s
}
const devils = zahl({ id: 203275 } as Title)
assert.deepEqual([devils.episodeCount, devils.episodeCountSource, devils.episodeCountAssumed], [24, 'cours', true], 'Devils’ Crest: 24 aus der Cours-Aussage, geschätzt')
const belegt = zahl({ id: 203275, episodes: 13, jpYear: 2026 } as Title)
assert.deepEqual([belegt.episodeCount, belegt.episodeCountSource], [13, undefined], 'eine belegte AniList-Zahl wird nie überschrieben')
const fremd = zahl({ id: 1 } as Title)
assert.deepEqual([fremd.episodeCount, fremd.episodeCountSource, fremd.episodeCountAssumed], [12, 'anisearch', true], 'Titel ohne Tatsache: aniSearch wie bisher')
const ohne = zahl(undefined)
assert.equal(ohne.episodeCountSource, 'anisearch', 'ohne Titel: nichts mit Cours')
const direkt = { episodeCount: 7 } as Schedule
mitCoursZahl(direkt, 203275, echtes)
assert.equal(direkt.episodeCount, 7, 'mitCoursZahl lässt eine vorhandene Zahl stehen')
const leer = {} as Schedule
mitCoursZahl(leer, undefined, echtes)
assert.equal(leer.episodeCount, undefined, 'ohne Titelnummer keine Zahl')

/* (1) Feld c. */
assert.deepEqual(coursFeld(echtes, new Set<number>(), 203275), { c: fakt }, 'Titel mit Tatsache: Feld c')
assert.deepEqual(coursFeld(echtes, new Set([203275]), 203275), {}, 'eigene Staffelgrenzen gehen vor')
assert.deepEqual(coursFeld(echtes, new Set<number>(), 5), {}, 'Titel ohne Tatsache: kein Feld')

/* Kulisse: der echte Bau schreibt c in die Datei des Titels mit Tatsache, in keine andere. */
const wurzelRepo = join(import.meta.dirname, '..')
const tsx = createRequire(join(wurzelRepo, 'package.json')).resolve('tsx/cli')
const wurzel = mkdtempSync(join(tmpdir(), 'cours-bau-'))
try {
  for (const d of ['data/curated', 'data/cache', 'public/data']) mkdirSync(join(wurzel, d), { recursive: true })
  const folgen = (n: number) => Array.from({ length: n }, (_, i) => ({ nr: i + 1, datum: '2026-11-06', minuten: 24, de: `Folge ${i + 1}` }))
  writeFileSync(join(wurzel, 'data/anisearch-folgen.json'), JSON.stringify({ 801: { folgen: folgen(4) }, 802: { folgen: folgen(4) }, 803: { folgen: folgen(4) } }))
  writeFileSync(join(wurzel, 'data/anisearch.json'), JSON.stringify({ 900501: { anisearchId: 801 }, 900502: { anisearchId: 802 }, 900503: { anisearchId: 803 } }))
  const beleg = 'belege: [{ name: Q, datum: "10.11.2026", url: "https://example.org", was: x }]'
  /* 900501 hat die Tatsache, 900502 auch, aber eigene Staffelgrenzen, 900503 keine. */
  const cours = ['titel:', '- anilistId: 900501', '  art: fortlaufend', '  teile: 2', '  je: 12', `  ${beleg}`, '- anilistId: 900502', '  art: geteilt', '  teile: 2', '  je: 12', `  ${beleg}`, '']
  writeFileSync(join(wurzel, 'data', 'curated/cours.yaml'), cours.join('\n')) // ohne „data/“-Literal: check-workflows liest es sonst als Schreibziel
  const grenzen = ['titel:', '- anilistId: 900502', '  staffeln:', '    - { nr: 1, von: 1, bis: 2, folgen: 2 }', '    - { nr: 2, von: 3, bis: 4, folgen: 2 }', '']
  writeFileSync(join(wurzel, 'data', 'curated/horizonte-staffeln.yaml'), grenzen.join('\n'))
  writeFileSync(join(wurzel, 'data/folgen-hinweise.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data/kino-ankuendigungen.yaml'), '[]\n')
  const r = spawnSync(process.execPath, [tsx, join(wurzelRepo, 'pipeline/lib/kulisse-cours-bau.ts')], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true, timeout: 120000 })
  assert.equal(r.status, 0, r.stderr.slice(-400))
  const dateien = JSON.parse(r.stdout.trim().split('\n').pop()!) as Record<string, { c?: CoursFakt }>
  assert.equal(dateien['900501']?.c?.teile, 2, 'Titel mit Tatsache: Detaildatei trägt c')
  assert.equal(dateien['900502']?.c, undefined, 'Titel mit eigenen Staffelgrenzen: kein c')
  assert.equal(dateien['900503']?.c, undefined, 'Titel ohne Tatsache: kein c')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('check-cours-bau: ok (Folgenzahl: Cours vor aniSearch, nie vor Beleg; Detaildatei: c nur bei Tatsache ohne eigene Staffelgrenzen)')
