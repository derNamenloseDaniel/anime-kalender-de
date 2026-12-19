/**
 * Zusicherung: Eine TMDB-Liste nur mit „Folge N“-Platzhaltern überschreibt die aniSearch-Folgenliste nicht
 * (Yuna & Stitch 5027, 03.12.2026: 8 Sendungen ohne Folgennummer); eine TMDB-Liste mit echten Titeln führt weiter.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-tmdb-folgen-liste.ts`
 */
import { folgenListen } from './bau/08-news-tv.ts'
import { tmdbFolgenListen, wikiMitTmdbAnhang } from './lib/tmdb-folgen-liste.ts'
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

// Wikipedia-Liste kürzer als TMDB: TMDB-Folgen darüber werden angehängt (Super Wings, My Hero Academia), sonst nicht.
const wf = (titel: string[], ab = 1) => ({ seite: 'Test (Anime)/Episodenliste', folgen: titel.map((dt, i) => ({ nr: ab + i, dt })) })
const tm = (titel: string[]) => ({ tmdbId: 7, folgen: titel.map((t, i) => ({ s: 1, e: i + 1, titel: t })) })
const rohAn = {
  kurz: tm(['Alpha eins', 'Beta zwei', 'Gamma drei', 'Delta vier', 'Folge 5', 'Zeta sechs']),
  gleich: tm(['Alpha eins', 'Beta zwei', 'Gamma drei']),
  halb: tm(['Alpha eins', 'Alpha eins zweiter Teil', 'Beta zwei', 'Beta zwei zweiter Teil', 'Gamma drei', 'Gamma drei zweiter Teil', 'Delta vier', 'Delta vier zweiter Teil']),
  versetzt: tm(['Vorlauf a', 'Vorlauf b', 'Alpha eins', 'Beta zwei', 'Gamma drei', 'Delta vier']),
  franchise: tm(['Alpha eins', 'Beta zwei', 'Gamma drei', 'Delta vier', 'Epsilon fünf', 'Zeta sechs']),
}
const tmdbAn = tmdbFolgenListen(rohAn)
const wikiAn = {
  kurz: wf(['Alpha eins', 'Beta zwei', 'Gamma drei']),
  gleich: wf(['Alpha eins', 'Beta zwei', 'Gamma drei']),
  halb: wf(['Alpha eins', 'Beta zwei', 'Gamma drei', 'Delta vier']),
  versetzt: wf(['Alpha eins', 'Beta zwei', 'Gamma drei']),
  franchise: wf(['Gamma drei', 'Delta vier', 'Epsilon fünf'], 3),
}
const mitAn = wikiMitTmdbAnhang(wikiAn, tmdbAn)
const nrDt = (id: keyof typeof wikiAn) => mitAn[id]!.folgen.map((f) => `${f.nr}:${f.dt}`).join()
pruefe('Anhang: kürzere Wikipedia-Liste behält ihre Folgen und bekommt die TMDB-Folgen darüber, Platzhalter „Folge 5“ fehlt (Nr. 4 und 6)', nrDt('kurz') === '1:Alpha eins,2:Beta zwei,3:Gamma drei,4:Delta vier,6:Zeta sechs', nrDt('kurz'))
pruefe('Anhang: vermerkt erste angehängte Nummer und TMDB-Seite', mitAn.kurz?.anhang?.ab === 4 && mitAn.kurz.anhang.url === 'https://www.themoviedb.org/tv/7', mitAn.kurz?.anhang)
pruefe('Anhang: seite der Wikipedia-Liste bleibt', mitAn.kurz?.seite === 'Test (Anime)/Episodenliste', mitAn.kurz?.seite)
pruefe('Anhang: gleich lange Liste bleibt ohne Anhang (gleiche Zeiger, kein anhang)', mitAn.gleich === wikiAn.gleich && mitAn.gleich?.anhang === undefined)
pruefe('Anhang: TMDB zählt Halbfolgen (Bereich bis 4 trifft 2 von 4): kein Anhang', mitAn.halb === wikiAn.halb, nrDt('halb'))
pruefe('Anhang: TMDB zählt um zwei versetzt (Bereich bis 3 trifft 2 von 3): kein Anhang', mitAn.versetzt === wikiAn.versetzt, nrDt('versetzt'))
pruefe('Anhang: Wikipedia zählt franchiseweit (beginnt nicht bei 1): kein Anhang', mitAn.franchise === wikiAn.franchise, nrDt('franchise'))
pruefe('Anhang: Kennung ohne TMDB-Liste bleibt unverändert', wikiMitTmdbAnhang({ x: wikiAn.kurz }, {}).x === wikiAn.kurz)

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
