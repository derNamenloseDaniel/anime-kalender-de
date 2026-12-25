/**
 * Prozesstest zu den drei aniSearch-Sammlern (25.12.2026, Sekiro: No Defeat): Nennt `data/anisearch-ids-hand.yaml` eine andere Seite als die ID-Brücke, holt
 * `fetch-anisearch.ts` und `fetch-anisearch-titel.ts` die gebundene, auch wenn die der Brücke frisch im Bestand liegt, und nie mehr die der Brücke;
 * `fetch-anisearch-eintraege.ts` hält die freigewordene Seite nicht mehr für vergeben. Abrufe gehen an eine Attrappe, nie ins Netz; Wartezeiten entfallen.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-anisearch-handbindung-lauf.ts`
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = process.cwd()
const wurzel = mkdtempSync(join(tmpdir(), 'ak-handbindung-lauf-'))
let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

try {
  for (const d of ['data/anisearch-raw', 'data/curated', 'public/data']) mkdirSync(join(wurzel, d), { recursive: true })
  const schreibe = (ordner: string, name: string, inhalt: unknown) => writeFileSync(join(wurzel, ordner, name), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  const D = 'data'
  const P = join('public', 'data')
  /* Die Attrappe schreibt jede Adresse mit; `setTimeout` feuert sofort, damit die Pausen der Sammler den Test nicht bremsen. */
  const adressen = join(wurzel, 'adressen.txt')
  const attrappe = join(wurzel, 'attrappe.mjs')
  writeFileSync(
    attrappe,
    `import { appendFileSync } from 'node:fs'
const echt = globalThis.setTimeout
globalThis.setTimeout = (f, ms, ...a) => echt(f, 0, ...a)
globalThis.fetch = async (url) => {
  appendFileSync(${JSON.stringify(adressen)}, String(url) + '\\n')
  if (String(url).endsWith('/v1/anime/titles')) return Response.json({ 910201: 'a', 910202: 'b', 910203: 'c', 910299: 'd' })
  if (String(url).includes('/v1/anime/')) return Response.json({ results: [] })
  return new Response('', { status: 404 })
}
`,
  )
  /* 900201: Brücke 910201, gebunden 910299. 900202: richtige Seite. 900203: verworfen. Alle Seiten liegen frisch im Bestand und im Archiv. */
  schreibe(D, 'anime-ids.json', { updatedAt: '2999-01-01T00:00:00.000Z', anisearch: { 900201: 910201, 900202: 910202, 900203: 910203 } })
  schreibe(D, 'anisearch-ids-hand.yaml', '900201: 910299\n')
  schreibe(D, 'anisearch-mal-verworfen.json', { 800203: { anisearch: 910203, anilist: 900203, grund: 'Probe' } })
  for (const leer of ['kino-ankuendigungen.yaml', 'ankuendigungen.yaml']) schreibe(D, leer, '[]\n')
  for (const seite of [910201, 910202, 910203, 910299]) writeFileSync(join(wurzel, D, 'anisearch-raw', `${seite}.html.gz`), '')
  const frisch = '2999-01-01T00:00:00.000Z'
  const seite = (anisearchId: number) => ({ anisearchId, info: {}, streams: [], fetchedAt: frisch })
  const name = (anisearchId: number) => ({ titel: 'Probe', quelle: 'sprachblock', synonyme: ['x'], anisearchId, fetchedAt: frisch, stand: 3 })
  schreibe(P, 'titles.json', [{ id: 900201 }, { id: 900202 }, { id: 900203 }])
  schreibe(P, 'releases.json', [])
  schreibe(P, 'ohne-synchro.json', [])

  const lauf = (skript: string, args: string[], env: Record<string, string> = {}): { status: number | null; aus: string; geholt: string[] } => {
    rmSync(adressen, { force: true })
    const r = spawnSync(process.execPath, ['--import', pathToFileURL(attrappe).href, '--import', import.meta.resolve('tsx'), join(repo, 'pipeline', skript), ...args], {
      cwd: wurzel, // Archivseiten und Handdatei lesen die Sammler relativ zum Arbeitsordner
      env: { ...process.env, AK_ROOT: wurzel, ...env },
      encoding: 'utf8',
      timeout: 90_000,
      windowsHide: true,
    })
    return { status: r.status, aus: `${r.stdout}${r.stderr}`.slice(-600), geholt: existsSync(adressen) ? readFileSync(adressen, 'utf8').trim().split('\n') : [] }
  }

  console.log('\nfetch-anisearch.ts:')
  schreibe(D, 'anisearch.json', { 900201: seite(910201), 900202: seite(910202), 900203: seite(910203) })
  const a = lauf('fetch-anisearch.ts', ['--alter', '100000', '--limit', '5'])
  pruefe('holt genau die gebundene Seite', a.status === 0 && a.geholt.join() === 'https://www.anisearch.de/anime/910299', a)
  schreibe(D, 'anisearch.json', { 900201: seite(910299), 900202: seite(910202) })
  rmSync(join(wurzel, D, 'anisearch-archiv-weg.json'), { force: true })
  const b = lauf('fetch-anisearch.ts', ['--alter', '100000', '--limit', '5'])
  pruefe('liegt sie im Bestand, ist nichts mehr offen; die verworfene Seite auch nicht', b.status === 0 && b.geholt.length === 0, b)
  const c = lauf('fetch-anisearch.ts', ['--force', '--limit', '5'])
  pruefe('ein erzwungener Lauf nimmt nur geltende Seiten', c.status === 0 && c.geholt.map((u) => u.split('/').at(-1)).sort().join() === '910202,910299', c)

  console.log('\nfetch-anisearch-titel.ts:')
  schreibe(P, 'ohne-synchro.json', [{ id: 900201, format: 'TV', jpYear: 2027 }, { id: 900202, format: 'TV', jpYear: 2026 }, { id: 900203, format: 'TV', jpYear: 2025 }])
  schreibe(D, 'anisearch-titel.json', { 900201: name(910201), 900202: name(910202), 900203: name(910203) })
  const d = lauf('fetch-anisearch-titel.ts', ['--limit', '5'])
  pruefe('holt genau die gebundene Seite, obwohl der Name der anderen frisch ist', d.status === 0 && d.geholt.join() === 'https://www.anisearch.de/anime/910299', d)

  console.log('\nfetch-anisearch-eintraege.ts:')
  schreibe(D, 'anisearch.json', { 900201: seite(910201), 900202: seite(910202), 900203: seite(910203) })
  const e = lauf('fetch-anisearch-eintraege.ts', ['--limit', '5'], { ANISEARCH_TOKEN: 'probe' })
  pruefe('fragt nach den zwei Seiten, die kein Titel mehr trägt', e.status === 0 && e.geholt[1] === 'https://api.anisearch.com/v1/anime/910201,910203?lang=de' && e.geholt.length === 2, e)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nVERSTÖSSE: ${verletzt}` : '\nVERSTÖSSE: 0')
process.exit(verletzt ? 1 : 0)
