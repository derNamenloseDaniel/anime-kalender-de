/**
 * Verdrahtung: `ladeQuellen()` (Bau, Phase 01) setzt die geteilten Filme, danach liefern Cover-, Großplakat- und Banner-Leser nichts für sie.
 * Läuft gegen eine Wegwerf-Wurzel (`AK_ROOT`). Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { SynopsisEintrag } from './bau/13-1-anreichern.ts'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-geteilt-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data'), { recursive: true })
const schreibe = (name: string, daten: unknown): void => writeFileSync(join(wurzel, 'data', name), JSON.stringify(daten))
const film = { tmdbId: 904759, kind: 'movie' }
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
for (const y of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml']) writeFileSync(join(wurzel, 'data', y), '[]')
mkdirSync(join(wurzel, 'data', 'cache'), { recursive: true })
/* Kurzformen, die den Serien-Treffer ihrer TV-Serie nicht erben: 900011/900012 (ONA, OVA) tragen nur den JustWatch-Treffer, 900021/900022 (Specials) einen eigenen TMDB-Treffer. */
const medium = (id: number, name: string, format: string): unknown => ({ id, idMal: null, title: { romaji: name, english: name, native: null }, format, status: 'FINISHED', episodes: 4 })
const medien = [
  medium(1, 'x', 'TV'), medium(900010, 'Reihe Alpha', 'TV'), medium(900011, 'Folge Eins', 'ONA'), medium(900012, 'Folge Zwei', 'OVA'),
  medium(900020, 'Reihe Beta', 'TV'), medium(900021, 'Sonder Eins', 'SPECIAL'), medium(900022, 'Sonder Zwei', 'SPECIAL'),
]
writeFileSync(join(wurzel, 'data', 'cache', 'anilist-by-id.json'), JSON.stringify(Object.fromEntries(medien.map((m) => [(m as { id: number }).id, m]))))
const serie = { tmdbId: 55, kind: 'tv', nameDe: 'Reihe Beta' }
schreibe('tmdb-titles.json', { '900001': film, '900002': film, '900003': { tmdbId: 5, kind: 'movie' }, '900020': serie, '900021': serie, '900022': serie })
schreibe('justwatch-audio.json', Object.fromEntries(['900010', '900011', '900012'].map((id) => [id, { jwId: 'ts9', jwPfad: '/de/Serie/Reihe-Alpha' }])))
const plakat = { p: '/k.jpg', w: 2000, h: 3000 }
const alle = ['900001', '900002', '900003', '900011', '900012', '900021', '900022']
schreibe('tmdb-poster.json', Object.fromEntries(alle.map((id) => [id, plakat])))
schreibe('tmdb-banner.json', Object.fromEntries(alle.map((id) => [id, plakat])))

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

try {
  const { ladeQuellen } = await import('./bau/01-quellen.ts')
  const { coverFuer } = await import('./bau/cover-regel.ts')
  const { bannerNachRegel } = await import('./bau/produkt-regel.ts')
  const { ergaenzeCoverGross } = await import('./bau/cover-gross.ts')
  const { ladeGeteilteFilme, setzeBildsperre, ohneGeteilteFilme } = await import('./lib/tmdb-eindeutig.ts')
  console.log('\nTMDB-Plakat geteilter Filme im Bau')
  ladeQuellen()
  const syn: Record<number, SynopsisEintrag> = {}
  ergaenzeCoverGross(syn, [900001, 900002, 900003].map((id) => ({ id }) as Title))
  pruefe('Cover: geteilter Film ohne Plakat, anderer Titel mit', coverFuer(900001, undefined) === undefined && coverFuer(900002, 'bisher') === 'bisher' && coverFuer(900003, undefined)?.endsWith('/k.jpg') === true)
  pruefe('Banner: geteilter Film fällt auf AniList zurück, anderer Titel mit TMDB', bannerNachRegel(900001, 'anilist') === 'anilist' && bannerNachRegel(900003, 'anilist') !== 'anilist')
  pruefe('Bestandsprüfung bekommt dieselbe Menge aus dem Bau (Datei, nicht neu gerechnet)', [...ladeGeteilteFilme({})].sort().join() === '900001,900002,900011,900012,900021,900022', [...ladeGeteilteFilme({})])
  pruefe('Großplakat (cg): nur der Titel mit eigenem Film', !syn[900001]?.cg && !syn[900002]?.cg && Boolean(syn[900003]?.cg), syn)
  /* Nur über JustWatch gesperrt (900011, 900012): Plakat und Banner bleiben. Mit eigenem verworfenem TMDB-Treffer (900021, 900022): sie fallen weg. */
  const synKurz: Record<number, SynopsisEintrag> = {}
  ergaenzeCoverGross(synKurz, [900011, 900012, 900021, 900022].map((id) => ({ id }) as Title))
  pruefe('Kurzform nur mit JustWatch-Sperre behält Plakat (Cover, Großplakat), das Banner fällt auf AniList', [900011, 900012].every((id) => coverFuer(id, undefined)?.endsWith('/k.jpg') && Boolean(synKurz[id]?.cg) && bannerNachRegel(id, 'anilist') === 'anilist'), synKurz)
  pruefe('Kurzform mit eigenem verworfenem TMDB-Serientreffer verliert Plakat und Banner', [900021, 900022].every((id) => coverFuer(id, undefined) === undefined && !synKurz[id]?.cg && bannerNachRegel(id, 'anilist') === 'anilist'), synKurz)
  /* setzeBildsperre allein: Datei und Banner tragen die volle Sperre, das Plakat nur die ohne JustWatch-Titel. */
  setzeBildsperre(new Set(['1', '2']), new Set(['2']))
  const plakate = Object.keys(ohneGeteilteFilme({ 1: { p: '/a' }, 2: { p: '/b' } }, 'Plakate (Probe)')).join()
  const banner = Object.keys(ohneGeteilteFilme({ 1: { p: '/a' }, 2: { p: '/b' } }, 'Banner (Probe)')).join()
  pruefe('setzeBildsperre: Datei und Banner voll, Plakat ohne den JustWatch-Titel', [...ladeGeteilteFilme({})].join() === '1,2' && plakate === '2' && banner === '', { plakate, banner })
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
if (verletzt) process.exit(1)
console.log('TMDB-Plakat geteilter Filme im Bau: 7 Zusicherungen ✓')
