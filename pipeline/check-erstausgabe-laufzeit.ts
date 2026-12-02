/**
 * „Im Angebot seit“ aus der aniSearch-Erstausgabe: ein genannter Zeitraum ist das Ende der Reihe, nicht der Starttag
 * (Nippon Sangoku, 02.12.2026: `lastEpisodeDate` stand am 05.04., `bis` und jpEnd am 21.06. → Status „abgeschlossen“ mitten in der Laufzeit).
 */
import { ergaenzeErstausgabeAngebot } from './bau/13-7-erstausgabe-angebot.ts'
import { releaseStatus } from '../shared/logic.ts'
import type { Release, Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, format: string, von: string, bis?: string) =>
  ({
    id,
    titleEn: `T${id}`,
    format,
    episodes: 12,
    streams: [{ platform: 'primevideo', url: `https://www.amazon.de/gp/video/detail/B${id}`, dub: true }],
    deErstausgabe: { von, ...(bis ? { bis } : {}), publisher: 'Amazon.com, Inc.', synchro: true },
  }) as unknown as Title

const releases: Release[] = []
ergaenzeErstausgabeAngebot({
  titles: [titel(900001, 'ONA', '2026-04-05', '2026-06-21'), titel(900002, 'TV', '2026-07-04'), titel(900003, 'MOVIE', '2026-05-01', '2026-05-09'), titel(900004, 'TV', '2026-07-04', '2026-07-04'), titel(900005, 'TV', '2026-07-04', '2026-06-01')],
  releases,
  kennungen: new Map([[900001, 1], [900002, 2], [900003, 3], [900004, 4], [900005, 5]]),
})
const von = (id: number) => releases.find((r) => r.titleId === id)!
pruefe('Zeitraum: die Reihe läuft bis `bis`', von(900001).schedule.lastEpisodeDate === '2026-06-21', von(900001).schedule)
pruefe('Zeitraum: der Start bleibt der Starttag', von(900001).schedule.firstEpisodeDate === '2026-04-05')
pruefe('Ohne `bis`: Ende = Start', von(900002).schedule.lastEpisodeDate === '2026-07-04')
pruefe('Film: Ende = Start, auch mit `bis`', von(900003).schedule.lastEpisodeDate === '2026-05-01', von(900003).schedule)
pruefe('`bis` = `von`: Ende = Start', von(900004).schedule.lastEpisodeDate === '2026-07-04')
pruefe('`bis` vor `von` (Quellenfehler): Ende = Start', von(900005).schedule.lastEpisodeDate === '2026-07-04', von(900005).schedule)
pruefe('Status mitten in der Laufzeit: läuft', releaseStatus(von(900001), '2026-05-10') === 'airing')
pruefe('Status nach `bis`: abgeschlossen', releaseStatus(von(900001), '2026-06-22') === 'abgeschlossen')

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-erstausgabe-laufzeit: alle Zusicherungen erfüllt.')
