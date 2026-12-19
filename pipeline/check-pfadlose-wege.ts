/**
 * Zusicherung: `istPfadlos` und `reparierePfadloseWege` (09-1-3-pfadlose-wege.ts) halten die Startseite eines Anbieters aus den Wegen heraus —
 * auch die mit Sprachteil (`crunchyroll.com/de/`, N-682: AniList führte bei zwei Ankündigungen die Crunchyroll-Startseite, `germanizeUrl` machte
 * `/de/` daraus, der Filter hielt sie für eine Titelseite, beide Titel teilten dann „dieselbe“ Adresse, Mangel adresse-mehrfach).
 * Jeder Fall hat mindestens zwei Glieder je Rolle (Startseite und echte Serienadresse); die Erwartungen stehen als Literale da.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-pfadlose-wege.ts`
 */
import type { StreamLink, Title } from '../shared/types.ts'
import { istPfadlos, reparierePfadloseWege } from './bau/09-1-3-pfadlose-wege.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('istPfadlos')
const SOLL: [string, boolean][] = [
  ['https://www.crunchyroll.com', true],
  ['https://www.crunchyroll.com/', true],
  ['https://www.crunchyroll.com/de/', true],
  ['https://www.crunchyroll.com/de', true],
  ['https://www.disneyplus.com/de-de', true],
  ['https://www.netflix.com/de/', true],
  ['kein url', true],
  ['https://www.crunchyroll.com/de/series/GT00392347/sss-class-revival-hunter', false],
  ['https://www.crunchyroll.com/series/GG5H5XQ7D/kaiju-no-8', false],
  ['https://www.netflix.com/title/81234567', false],
  ['https://www.joyn.de/serien/jw-5', false],
  ['https://www.crunchyroll.com/de/search', false],
]
for (const [url, erwartet] of SOLL) pruefe(`${url} → ${erwartet}`, istPfadlos(url) === erwartet, istPfadlos(url))

console.log('reparierePfadloseWege')
const titel = (id: number, streams: StreamLink[]): Title => ({ id, titleEn: `Titel ${id}`, streams }) as unknown as Title
const titles = new Map<number, Title>([
  [1, titel(1, [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/' }])],
  [2, titel(2, [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/' }])],
  [3, titel(3, [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/GKAI00003/kaiju-no-3' }])],
  [4, titel(4, [{ platform: 'netflix', url: 'https://www.netflix.com/title/80000004' }])],
])
const ergebnis = reparierePfadloseWege({ alleChecks: [], titles, crAdresseZu: () => undefined })
const urls = (id: number): string[] => titles.get(id)!.streams.map((s) => s.url)
pruefe('Titel 1 verliert die Crunchyroll-Startseite', urls(1).length === 0, urls(1))
pruefe('Titel 2 verliert die Crunchyroll-Startseite', urls(2).length === 0, urls(2))
pruefe('Titel 3 behält die Serienadresse', urls(3).join() === 'https://www.crunchyroll.com/de/series/GKAI00003/kaiju-no-3', urls(3))
pruefe('Titel 4 behält die Netflix-Adresse', urls(4).join() === 'https://www.netflix.com/title/80000004', urls(4))
pruefe('Beide Startseiten stehen als offene Suche (Titel 1 und 2)', JSON.stringify(ergebnis.suchOffen.map((s) => s.id)) === '[1,2]', ergebnis.suchOffen)

const mitKatalog = new Map<number, Title>([[5, { id: 5, titleEn: 'Kaiju No. 5', streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/' }] } as unknown as Title], [6, titel(6, [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/' }])]])
reparierePfadloseWege({ alleChecks: [], titles: mitKatalog, crAdresseZu: (name) => (name === 'Kaiju No. 5' ? 'https://www.crunchyroll.com/de/series/GKAI00005/kaiju-no-5' : undefined) })
pruefe('Titel 5 bekommt die Katalogadresse statt der Startseite', mitKatalog.get(5)!.streams.map((s) => s.url).join() === 'https://www.crunchyroll.com/de/series/GKAI00005/kaiju-no-5')
pruefe('Titel 6 ohne Katalogtreffer verliert die Startseite', mitKatalog.get(6)!.streams.length === 0)

if (verletzt) {
  console.error(`check-pfadlose-wege: ${verletzt} Verstoß/Verstöße`)
  process.exit(1)
}
console.log('check-pfadlose-wege: ok (19 Zusicherungen)')
