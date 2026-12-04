/**
 * Zusicherung: Eine TMDB-Liste nur mit „Folge N“-Platzhaltern überschreibt die aniSearch-Folgenliste nicht
 * (Yuna & Stitch 5027, 03.12.2026: 8 Sendungen ohne Folgennummer); eine TMDB-Liste mit echten Titeln führt weiter.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-tmdb-folgen-liste.ts`
 */
import { folgenListen } from './bau/08-news-tv.ts'
import { tmdbFolgenListen } from './lib/tmdb-folgen-liste.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const roh = {
  '1': { tmdbId: 11, folgen: [{ s: 1, e: 1, titel: 'Folge 1' }, { s: 1, e: 2, titel: 'Episode 2' }] },
  '2': { tmdbId: 22, folgen: [{ s: 1, e: 1, titel: 'Anfang' }, { s: 1, e: 2, titel: 'Folge 2' }, { s: 1, e: 3, titel: 'Ende' }] },
}
const liste = tmdbFolgenListen(roh)
pruefe('Platzhalterliste (2 Glieder, 0 echte Titel) fehlt ganz', liste['1'] === undefined, liste['1'])
pruefe('echte Liste bleibt, Platzhalter-Glied fällt heraus, Zählung bleibt (Anfang 1, Ende 3)', liste['2']?.folgen.map((f) => `${f.nr}:${f.dt}`).join() === '1:Anfang,3:Ende', liste['2'])

const folge = (nr: number, de: string) => ({ nr, de })
const dateien: Record<string, unknown> = {
  'data/anisearch.json': { '1': { anisearchId: 101 }, '2': { anisearchId: 102 } },
  'data/anisearch-folgen.json': {
    '101': { folgen: [folge(1, 'Eins'), folge(2, 'Zwei')] },
    '102': { folgen: [folge(1, 'Alt A'), folge(2, 'Alt B')] },
  },
  'data/tmdb-folgen.json': roh,
}
const lies = ((pfad: string, rueck: unknown) => {
  if (pfad in dateien) return dateien[pfad]
  if (['data/rtlplus-folgen.json', 'data/wikipedia-folgen.json', 'data/anisearch-mal-verworfen.json', 'data/adn-catalog.json'].includes(pfad)) return rueck
  throw new Error(`unerwarteter Pfad ${pfad}`)
}) as never
const kennungen = () => new Map<number, number>([[1, 101], [2, 102]])
const titles = new Map<number, Title>([1, 2].map((id) => [id, { id } as Title]))
const bau = folgenListen(titles, { lies, kennungen })
pruefe('Bau: Platzhalter-TMDB lässt aniSearch führen (Titel 1)', bau['1']?.seite === 'aniSearch' && bau['1'].folgen.length === 2, bau['1'])
pruefe('Bau: echte TMDB-Liste überschreibt aniSearch weiter (Titel 2)', bau['2']?.seite === 'TMDB' && bau['2'].folgen.length === 2, bau['2'])

if (verletzt) process.exit(1)
