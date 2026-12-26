/**
 * Zusicherung: Der aniSearch-Link eines Titels führt zu seiner eigenen Seite (10.10.2026: Gachiakuta S2 verlinkte die von Staffel 1,
 * 1.831 Titel betroffen). Läuft in `check:logic`.
 */
import type { Title } from '../shared/types.ts'
import { eigenerAsZiel } from '../web/src/components/detail/plot.ts'
import { verweiseFuer } from '../web/src/components/detail/verweise.ts'

let fehler = 0
function pruefe(name: string, ok: boolean): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`)
}

const S2 = 'https://www.anisearch.de/anime/21122,gachiakuta-staffel-2'
const TMDB = { name: 'themoviedb.org', url: 'https://www.themoviedb.org/tv/1' }
const gachiakuta2 = { id: 1, titleEn: 'X', anisearchId: 21122 } as unknown as Title

pruefe('Beschreibung bei aniSearch: ihre Adresse gilt', eigenerAsZiel({ deSource: { name: 'anisearch.de', url: S2 }, asUrl: 'https://www.anisearch.de/anime/21122' }) === S2)
pruefe('Beschreibung bei TMDB: Ziel aus der eigenen Seite', eigenerAsZiel({ deSource: TMDB, asUrl: S2 }) === S2)
pruefe('ohne Beschreibung: Ziel aus der eigenen Seite', eigenerAsZiel({ asUrl: S2 }) === S2)
pruefe('ohne Eintrag oder noch nicht geladen: kein Ziel', eigenerAsZiel(null) === undefined && eigenerAsZiel(undefined) === undefined)
pruefe('Gachiakuta S2 ohne eigene Beschreibung verlinkt die eigene Kennung', verweiseFuer(gachiakuta2, eigenerAsZiel(null))[0]?.ziel === 'https://www.anisearch.de/anime/21122')

if (fehler > 0) process.exit(1)
console.log('check-verweis-ziel: ok')
