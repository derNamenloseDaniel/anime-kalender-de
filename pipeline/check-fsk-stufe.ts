/** Zusicherung der Umrechner Altersangabe → FSK-Stufe (ADN, TMDB, JustWatch): fehlende oder unlesbare Angabe ist keine Freigabe, nie „FSK 0“. Aufruf: `npm run check:logic`. */
import { stufeAusJustwatch } from './bau/11-2-1-fsk-justwatch.ts'
import { fskFromAdnAge } from './bau/titel-hilfen.ts'
import { lookupTmdb, parseFsk } from './lib/tmdb.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  if (!ok) verletzt++
  console.log(`  ${ok ? '✓' : '✖'} ${name}`)
}

const OHNE = [undefined, '', '  ', 'NR', 'o.A.', 'BPjM', 'Tous publics', '+']
for (const [name, um] of [['ADN', fskFromAdnAge], ['TMDB', parseFsk], ['JustWatch', stufeAusJustwatch]] as const) {
  const falsch = OHNE.filter((x) => um(x) !== undefined)
  pruefe(`${name}: fehlende oder unlesbare Angabe gibt keine Stufe ${falsch.length ? `(${JSON.stringify(falsch)})` : ''}`, falsch.length === 0)
}
pruefe('ADN: „0+“, „12+“, „18+“ bleiben Stufen', fskFromAdnAge('0+') === 0 && fskFromAdnAge('12+') === 12 && fskFromAdnAge('18+') === 18)
pruefe('ADN: 10+ ist keine Stufe', fskFromAdnAge('10+') === undefined)
pruefe('TMDB: „0“, „6“, „16“ bleiben Stufen, „14“ nicht', parseFsk('0') === 0 && parseFsk('6') === 6 && parseFsk('16') === 16 && parseFsk('14') === undefined)

// Verdrahtung: der echte Abruf gegen eine gestellte Antwort
const antwort = (rating: string) => async (url: string | URL | Request) => {
  const u = String(url)
  const body = u.includes('/search/') ? { results: [{ id: 5 }] } : u.includes('content_ratings') ? { results: [{ iso_3166_1: 'DE', rating }] } : { results: {} }
  return new Response(JSON.stringify(body))
}
const echt = globalThis.fetch
globalThis.fetch = antwort('NR')
const ohne = await lookupTmdb('k', 'x', undefined, false)
globalThis.fetch = antwort('12')
const mit = await lookupTmdb('k', 'x', undefined, false)
globalThis.fetch = echt
pruefe('TMDB-Abruf: „NR“ setzt keine FSK, „12“ setzt 12', ohne.tmdbId === 5 && ohne.fsk === undefined && mit.fsk === 12)
if (verletzt) process.exit(1)
