/**
 * Von Hand gesetzte Kennungen kommen in denselben Takt wie gefundene (N202): `fetch-tmdb-titles.ts` holt ihren Inhalt über die Kennung, `fetch-anisearch.ts`
 * frischt eine gebundene, schon geholte Seite auf. Erst beide Abrufer als Prozess in einer Wegwerf-Wurzel mit gestellter Uhr und einer Attrappe statt des
 * Netzes, dann die Grenzen der Regeln. Aufruf: `node --import tsx tools/handkennungen-takt.test.ts`
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HEUTE = '2026-12-28'
const mittag = new Date(`${HEUTE}T12:00:00Z`)
const vorTagen = (n: number) => new Date(mittag.getTime() - n * 86_400_000).toISOString()
const repo = fileURLToPath(new URL('..', import.meta.url))

const ATTRAPPE = `
const { appendFileSync } = require('node:fs')
const warte = globalThis.setTimeout
globalThis.setTimeout = (f, _ms, ...rest) => warte(f, 0, ...rest)
globalThis.fetch = async (adresse) => {
  const a = String(adresse)
  appendFileSync(process.env.PROTOKOLL, a + String.fromCharCode(10))
  if (a.includes('/search/')) return Response.json({ results: [] })
  if (a.includes('/tv/404')) return new Response('', { status: 404 })
  if (a.includes('content_ratings')) return Response.json({ results: [] })
  if (a.includes('watch/providers')) return Response.json({ results: {} })
  if (a.includes('themoviedb.org')) return Response.json({ name: 'Von Hand', overview: 'Eine deutsche Handlung, die lang genug ist, um übernommen zu werden.', genres: [{ id: 16 }] })
  return new Response('', { status: 404 })
}
`

/** Ein Abrufer gegen eine Kulisse; gibt die gefragten Adressen und einen Leser für die geschriebenen Dateien. */
function lauf(skript: string, dateien: Record<string, unknown>, args: string[], pruefe: (l: { adressen: string; lies: (p: string) => any }) => void): void {
  const wurzel = mkdtempSync(join(tmpdir(), 'handkennung-'))
  try {
    for (const [pfad, inhalt] of Object.entries(dateien)) {
      mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
      writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
    }
    writeFileSync(join(wurzel, 'attrappe.cjs'), ATTRAPPE)
    const protokoll = join(wurzel, 'protokoll.txt')
    writeFileSync(protokoll, '')
    const versatz = mittag.getTime() - Date.now() // uhr-echt: der Versatz des Kindes zählt ab dem echten Jetzt
    const r = spawnSync(process.execPath, ['--require', join(repo, 'tools/uhr-versatz.cjs'), '--require', join(wurzel, 'attrappe.cjs'), '--import', import.meta.resolve('tsx'), join(repo, skript), ...args], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 60_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel, PROTOKOLL: protokoll, UHR_VERSATZ_MS: String(versatz), TMDB_API_KEY: 'attrappe' },
    })
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    pruefe({ adressen: readFileSync(protokoll, 'utf8'), lies: (p) => JSON.parse(readFileSync(join(wurzel, p), 'utf8')) })
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const titel = (id: number) => ({ id, titleRomaji: `Titel ${id}`, format: 'TV', jpYear: 2010, jpSeason: 'FALL', jpEnd: '2011-03-20' })
const leer = (tmdbId: number, tage: number) => ({ tmdbId, kind: 'tv', fetchedAt: vorTagen(tage) })
const voll = (tmdbId: number, tage: number) => ({ ...leer(tmdbId, tage), inhaltAm: vorTagen(tage), genreIds: [16], overviewDe: 'alt' })
const hand = (ids: [number, number][]) => ids.map(([anilistId, tmdbId]) => `- anilistId: ${anilistId}\n  tmdbId: ${tmdbId}\n  kind: tv\n`).join('')

// TMDB: 1 nie geholt, 2 älter als 60 Tage, 3 frisch, 4 Abruf scheitert, 5 `ohne`, 6 Handzeile ganz neu
lauf(
  'pipeline/fetch-tmdb-titles.ts',
  {
    'public/data/titles.json': [1, 2, 3, 4, 5, 6].map(titel),
    'data/tmdb-titles.json': { 1: leer(101, 2), 2: voll(102, 61), 3: voll(103, 59), 4: voll(404, 61) },
    'data/tmdb-von-hand.yaml': `${hand([[1, 101], [2, 102], [3, 103], [4, 404], [6, 106]])}- anilistId: 5\n  ohne: true\n`,
  },
  [],
  ({ adressen, lies }) => {
    assert.ok(!adressen.includes('/search/'), 'eine Handkennung wird nicht gesucht')
    assert.deepEqual([...new Set([...adressen.matchAll(/\/tv\/(\d+)\?/g)].map((m) => Number(m[1])))].sort(), [101, 102, 106, 404])
    const c = lies('data/tmdb-titles.json')
    assert.equal(c[1].nameDe, 'Von Hand', 'nie geholt: jetzt mit Inhalt, auch wenn die Zeile erst zwei Tage alt ist')
    assert.ok(c[2].overviewDe.startsWith('Eine deutsche'), 'nach 60 Tagen aufgefrischt')
    assert.equal(c[3].overviewDe, 'alt', 'frisch: bleibt')
    assert.deepEqual([c[4].overviewDe, c[4].tmdbId], ['alt', 404], 'gescheitert: der Inhalt bleibt')
    assert.equal(c[5], undefined, '`ohne` wird nie gesucht')
    assert.equal(c[6].nameDe, 'Von Hand', 'neue Handzeile im selben Lauf')
  },
)

// aniSearch: die gebundene, geholte Seite wird aufgefrischt; die ungeholte bleibt dem Archivvorrang
const seite = (anisearchId: number, tage: number) => ({ anisearchId, info: [], fetchedAt: vorTagen(tage) })
const archiv = (ids: number[]) => Object.fromEntries(ids.map((id) => [`data/anisearch-raw/${id}.html.gz`, '']))
lauf(
  'pipeline/fetch-anisearch.ts',
  {
    'public/data/titles.json': [titel(21), titel(22), titel(23)],
    'data/anime-ids.json': { updatedAt: vorTagen(0), anisearch: { 23: 9023 } },
    'data/anisearch-ids-hand.yaml': '21: 9021\n22: 9022\n',
    'data/anisearch.json': { 21: seite(9021, 40), 23: seite(9023, 5) },
    ...archiv([9021, 9022, 9023]),
  },
  ['--limit', '5'],
  ({ adressen }) => {
    assert.deepEqual([...adressen.matchAll(/anime\/(\d+)/g)].map((m) => Number(m[1])), [9021])
  },
)

const { mitHandAbrufen } = await import('../pipeline/lib/anisearch-verworfen.ts')
const { lookupKennung } = await import('../pipeline/lib/tmdb-titel-lookup.ts')
const bindung = new Map([['1', 10], ['2', 20], ['3', 30]])
assert.deepEqual(mitHandAbrufen({ 3: 33, 4: 40 }, { 1: { anisearchId: 10 }, 2: { anisearchId: 99 }, 3: { anisearchId: 30 } }, bindung), { 1: 10, 3: 33, 4: 40 }, 'nur die geholte Handseite; die Brücke geht vor')
const halb = async (adresse: string) => {
  if (adresse.includes('content_ratings')) throw new Error('503')
  return { name: 'Von Hand' } as never
}
assert.deepEqual(await lookupKennung('k', 7, 'tv', halb as never, async () => {}), { miss: true, suchfehler: true }, 'eine halbe Antwort ersetzt nichts')
console.log('handkennungen-takt: 2 Abrufer, Auswahl der Handseiten, halbe Antwort')
