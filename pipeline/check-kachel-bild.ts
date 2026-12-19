/**
 * **Kachelbilder der Datenbank: kleiner und in der richtigen Reihenfolge** (N-632, 19.12.2026; Befund CI-Lighthouse 19.12.: Seite „Titel“ LCP 7474 ms, 1775 KB vor dem Kachelbild).
 *
 * Geprüft wird:
 * 1. `kachelCover` (web/src/lib/kachel-bild.ts): AniList `medium` statt `large`, TMDB höchstens `w342` statt `w500`, `sizes` unverändert, ohne Adresse leer.
 * Aufruf: `npx tsx pipeline/check-kachel-bild.ts`; Tor: `tools/check-logic-liste.txt`.
 */
import { kachelCover, KACHEL_SIZES } from '../web/src/lib/kachel-bild.ts'

let verletzt = 0
let gesamt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gesamt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const anilist = (n: string) => `https://s4.anilist.co/file/anilistcdn/media/anime/cover/${n}/bx21-abc.png`
const tmdb = (w: string) => `https://image.tmdb.org/t/p/${w}/abc.jpg`

console.log('\nkachelCover: kleinste passende Fassung bis Dichte 1,5 (Kachel 262 px, also bis 393 Pixel):')
const a = kachelCover(anilist('large'))
pruefe('AniList large gespeichert: src ist medium', a.src === anilist('medium'), a)
pruefe('AniList: srcset nur small und medium, kein large', a.srcSet === `${anilist('small')} 100w, ${anilist('medium')} 230w`, a)
const t = kachelCover(tmdb('w500'))
pruefe('TMDB w500 gespeichert: src ist w342', t.src === tmdb('w342'), t)
pruefe('TMDB: srcset endet bei w342, kein w500', t.srcSet === `${tmdb('w92')} 92w, ${tmdb('w154')} 154w, ${tmdb('w185')} 185w, ${tmdb('w342')} 342w`, t)
pruefe('sizes ist die der Kachel', a.sizes === KACHEL_SIZES && t.sizes === KACHEL_SIZES && KACHEL_SIZES.endsWith('50vw'), [a.sizes, t.sizes])
pruefe('ältere AniList-Einträge mit nur medium: unverändert medium', kachelCover(anilist('medium')).src === anilist('medium'))
pruefe('ohne Adresse: leer', JSON.stringify(kachelCover(undefined)) === '{}')

console.log(`\n${gesamt - verletzt} von ${gesamt} Prüfungen bestanden`)
process.exit(verletzt === 0 ? 0 : 1)
