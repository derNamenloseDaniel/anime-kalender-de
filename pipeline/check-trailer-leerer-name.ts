/** Kanalindex-Weg: ein leerer Name oder Filmteil trifft nie (02.12.2026: 16 Filme trugen den Kotobuki-Serientrailer). */
import { ausIndex } from './fetch-trailer.ts'
import { macheAblehner, neueAblehnungen } from './lib/trailer-ablehnung.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const video = (id: string, titel: string) => ({ video: id, titel, am: '2026-11-01', kanal: 'KinoCheck Anime' })
const kotobuki = video('VZnUZ5GYk2w', 'TRAILER - The Magnificent Kotobuki - Deutsch (Gerb Dub)')
const richtig = video('RICHTIG12345', 'Labyrinth Trailer Deutsch (2026)')
const suche = (tmdbName: string | undefined, index = [kotobuki, richtig], titleEn = 'Labyrinth') =>
  ausIndex({ id: 1, titleEn, format: 'MOVIE' }, index, tmdbName, macheAblehner([]), neueAblehnungen())

console.log('\nKanalindex: leere Namen')
pruefe('rein CJK-Name aus TMDB (wird zu "") nimmt den Trailer mit leerem Filmteil nicht', suche('迷宮のしおり', [kotobuki], 'Meikyuu') === null, suche('迷宮のしおり', [kotobuki], 'Meikyuu'))
pruefe('nur CJK-Namen, nichts Lesbares: kein Treffer', ausIndex({ id: 2, titleDe: '花', format: 'MOVIE' }, [kotobuki], undefined, macheAblehner([]), neueAblehnungen()) === null)
pruefe('leerer Filmteil trifft auch mit lesbarem Namen nicht', suche(undefined, [kotobuki]) === null, suche(undefined, [kotobuki]))

console.log('\nKanalindex: richtiger Treffer bleibt')
pruefe('lesbarer Name trifft seinen Trailer, auch neben einem CJK-Namen', suche('迷宮のしおり')?.video === 'RICHTIG12345', suche('迷宮のしおり'))
pruefe('ohne CJK-Name derselbe Treffer', suche(undefined)?.video === 'RICHTIG12345')

console.log(`Trailer-leerer-Name: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
