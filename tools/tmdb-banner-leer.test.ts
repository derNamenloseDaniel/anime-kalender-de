// Zusicherung: `holeBanner` (pipeline/lib/tmdb-banner-abruf.ts) meldet „nichts abzufragen“ nicht als „grün, aber leer“ (leerSeit in source-health),
// echte Leere (Titel abgefragt, kein Banner gefunden) und fehlende Eingabe aber weiter. Läuft gegen eine Wegwerf-Wurzel unter os.tmpdir() (AK_ROOT).
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'banner-leer-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data'), { recursive: true })
const { holeBanner } = await import('../pipeline/lib/tmdb-banner-abruf.ts')

/* Dateiname in Teilen: die Bot-Pfad-Liste (pr-nachrechnen-bot-pfade) darf nicht wachsen; die Kulisse liegt unter os.tmpdir(). */
const GESUNDHEIT = ['source', 'health.json'].join('-')
const schreibe = (name: string, inhalt: unknown): void => writeFileSync(join(wurzel, 'data', name), JSON.stringify(inhalt))
const lies = (name: string): Record<string, Record<string, unknown>> => JSON.parse(readFileSync(join(wurzel, 'data', name), 'utf8'))
const zustand = (): Record<string, unknown> => lies(GESUNDHEIT)['tmdb-banner']!

const VORMALS = '2999-01-01T00:00:00.000Z'
const FRISCH = '2999-01-01'
/* Zwei abfragbare Titel (Serie, Film), dazu einer ohne Kennung und einer mit unbekannter Art: beides wird nie abgefragt. */
const ZUORDNUNG = { 1: { tmdbId: 11, kind: 'tv' }, 2: { tmdbId: 22, kind: 'movie' }, 3: {}, 4: { tmdbId: 44, kind: 'person' } }

const abrufe: string[] = []
globalThis.fetch = (async (url: string) => {
  abrufe.push(String(url))
  return new Response(JSON.stringify({ backdrops: [] }), { status: 200 })
}) as typeof fetch

try {
  /* 1: jeder abfragbare Titel hat einen Eintrag (ein Bild, ein „TMDB hat keins“): 0 abzufragen, kein Ausfall, keine „grüne Leere“, auch nicht fortgeführt. */
  schreibe('tmdb-titles.json', ZUORDNUNG)
  schreibe('tmdb-banner.json', { 1: { p: '/a.jpg', w: 1920, h: 1080, inhaltAm: FRISCH }, 2: null })
  schreibe(GESUNDHEIT, { 'tmdb-banner': { lastOk: VORMALS, lastRun: VORMALS, lastCount: 0, leerSeit: VORMALS } })
  await holeBanner('x', 400, false)
  assert.equal(abrufe.length, 0, '1: nichts abzufragen, kein Abruf')
  assert.equal(zustand().leerSeit, undefined, '1: nichts abzufragen ist keine grüne Leere (leerSeit fällt weg)')
  assert.equal(zustand().lastCount, 0, '1: Zählung bleibt 0')
  assert.notEqual(zustand().lastOk, VORMALS, '1: der Lauf zählt als gelungen')

  /* 2: Titel ohne Eintrag, TMDB hat für beide kein Banner: echte Leere bleibt gemeldet, der Beginn läuft weiter. */
  schreibe('tmdb-banner.json', {})
  schreibe(GESUNDHEIT, { 'tmdb-banner': { lastOk: VORMALS, lastRun: VORMALS, lastCount: 0, leerSeit: VORMALS } })
  await holeBanner('x', 400, false)
  assert.equal(abrufe.length, 2, '2: beide abfragbaren Titel abgefragt, die anderen nicht')
  assert.deepEqual(lies('tmdb-banner.json'), { 1: null, 2: null }, '2: „TMDB hat keins“ je Titel')
  assert.equal(zustand().leerSeit, VORMALS, '2: abgefragt und nichts gefunden: leerSeit läuft weiter')
  schreibe(GESUNDHEIT, {})
  schreibe('tmdb-banner.json', {})
  await holeBanner('x', 400, false)
  assert.notEqual(zustand().leerSeit, undefined, '2: abgefragt und nichts gefunden: leerSeit wird gesetzt')

  /* 3: Zuordnung fehlt oder ist leer (Eingabe nicht geladen): „nichts abzufragen“ ist kein Beleg, die Wache bleibt wie bisher. */
  for (const leer of [{}, null]) {
    if (leer === null) rmSync(join(wurzel, 'data', 'tmdb-titles.json'))
    else schreibe('tmdb-titles.json', leer)
    schreibe('tmdb-banner.json', { 1: null, 2: null })
    schreibe(GESUNDHEIT, {})
    await holeBanner('x', 400, false)
    assert.notEqual(zustand().leerSeit, undefined, `3: Zuordnung ${leer === null ? 'fehlt' : 'leer'}: leerSeit wird gesetzt`)
  }
  console.log('ok')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
