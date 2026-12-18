/**
 * Zusicherungen zu `entferneSuchadressen` (`bau/11-3-3-youtube-und-suche.ts`, 18.12.2026, Prüfer-Befund an #7128 „Folgelauf“):
 * Die Bereinigung erkennt Suchen genau wie der Bau-Wächter (`istSuchadresse`) und räumt auch Kauf- und Leihwege (`watchLinks`) ab.
 * Sonst bräche eine Suche aus einer automatischen Quelle (YouTube `results?search_query=`, `/suche`, `?query=`) den täglichen Bau ab,
 * bis jemand von Hand eingreift. Was fällt, steht auf der Liste `18-suchadressen.md` und im Log. Läuft in `check:logic`.
 */
import { entferneSuchadressen } from './bau/11-3-3-youtube-und-suche.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const titel = (id: number, streams: { platform: string; url: string }[], watchLinks: { name: string; url: string; kind: 'stream' | 'buy' }[] = []) =>
  ({ id, titleDe: `T${id}`, streams, watchLinks }) as unknown as Title

const AMAZON_EAN = 'https://www.amazon.de/s?k=4061229123456'
const titles = new Map<number, Title>([
  [1, titel(1, [{ platform: 'youtube', url: 'https://www.youtube.com/results?search_query=Heidi' }])],
  [2, titel(2, [{ platform: 'joyn', url: 'https://www.joyn.de/suche/heidi' }])],
  [3, titel(3, [{ platform: 'netflix', url: 'https://www.netflix.com/search?query=x' }, { platform: 'netflix', url: 'https://www.netflix.com/title/81' }])],
  [4, titel(4, [{ platform: 'primevideo', url: 'https://www.amazon.de/s?k=Yu-Gi-Oh' }])],
  [5, titel(5, [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/search?q=x' }])],
  [6, titel(6, [{ platform: 'rtlplus', url: 'https://plus.rtl.de/heidi-classics-p_269133' }])],
  [7, titel(7, [{ platform: 'primevideo', url: 'https://www.amazon.de/s?k=beantwortet' }])],
  [9, titel(9, [{ platform: 'primevideo', url: 'https://www.amazon.de/s?k=a' }, { platform: 'primevideo', url: 'https://www.amazon.de/gp/video/search?phrase=a&k=a' }])],
  [
    8,
    titel(8, [], [
      { name: 'Amazon', url: AMAZON_EAN, kind: 'buy' },
      { name: 'Videobuster', url: 'https://www.videobuster.de/titlesearch.php?search=x', kind: 'buy' },
      { name: 'Amazon Video', url: 'https://www.amazon.de/s?k=Film', kind: 'stream' },
      { name: 'Thalia', url: 'https://www.thalia.de/shop/home/artikeldetails/A1', kind: 'buy' },
    ]),
  ],
])
const suchOffen: { id: number; titel: string; plattform: string; url: string }[] = []
const zeilen: string[] = []
const vorher = console.log
console.log = (...a: unknown[]) => void zeilen.push(a.map(String).join(' '))
entferneSuchadressen({
  titles,
  crAdresseZu: (name) => (name === 'T5' ? 'https://www.crunchyroll.com/de/series/G5' : undefined),
  beantworteteSuchen: new Set(['7|primevideo']),
  suchOffen,
})
console.log = vorher

const wege = (id: number) => titles.get(id)!.streams.map((s) => s.url)
pruefe('YouTube-Suche (results?search_query=) fällt', wege(1).length === 0, wege(1))
pruefe('Pfad /suche fällt', wege(2).length === 0, wege(2))
pruefe('?query= fällt, die Titelseite daneben bleibt', wege(3).join() === 'https://www.netflix.com/title/81', wege(3))
pruefe('Amazon /s?k= fällt wie bisher', wege(4).length === 0, wege(4))
pruefe('Crunchyroll-Suche wird über den Katalog repariert', wege(5).join() === 'https://www.crunchyroll.com/de/series/G5', wege(5))
pruefe('Titelseite bleibt', wege(6).join() === 'https://plus.rtl.de/heidi-classics-p_269133', wege(6))
pruefe('beantwortete Suche fällt ohne Listeneintrag', wege(7).length === 0 && !suchOffen.some((o) => o.id === 7), suchOffen)

const links = titles.get(8)!.watchLinks!.map((w) => w.name)
pruefe('watchLinks: Suche eines Händlers, Stream-Suche und Disc-Kauflink über die Amazon-Suche fallen (keine Ausnahme mehr), die Produktseite bleibt', links.join() === 'Thalia', links)

const liste = suchOffen.map((o) => `${o.id}|${o.plattform}`).join()
pruefe('Liste: neue Suchen ohne Seite, Händler mit Namen; nicht 3 (Seite daneben), nicht 5 (repariert), nicht 7 (beantwortet); 9 zweimal (eine Suche ist keine Seite)', liste === '1|youtube,2|joyn,4|primevideo,9|primevideo,9|primevideo,8|Amazon,8|Videobuster,8|Amazon Video', liste)
pruefe('Log nennt Stream-Suchen (7: 1, 2, 3, 4, 7, 9 zweimal), Reparatur (1) und Kauf-/Leihwege (3)',
  zeilen.some((z) => z.includes('7 Suchadressen entfernt')) && zeilen.some((z) => z.includes('1 Suchadressen über den deutschen Katalog')) && zeilen.some((z) => z.includes('3 Kauf-/Leihwege mit Suchadresse entfernt (auf der Liste')),
  zeilen)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-suchadressen-entfernen: ok')
