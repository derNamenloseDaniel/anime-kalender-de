/**
 * Ein Tag, bis zu dem etwas läuft, ist kein Starttermin (`lib/frist-datum.ts`, 25.12.2026): Anime2You 1088709 „Noch bis zum 4. Januar 2027 könnt ihr alle
 * zehn Anime-Filme …“ stand als Start am 04.01.2027 auf der Liste der fehlenden Termine. Läuft über die echten Leser (`terminDerMeldung`, `releasesAus`,
 * `einzelOhneRelease`) mit erfundenen Meldungen. Aufruf: `npx tsx pipeline/check-frist-datum.ts`.
 */
import type { Release, Title } from '../shared/types.ts'
import { istFristTag } from './lib/frist-datum.ts'
import { leereVerluste, releasesAus, terminDerMeldung, type Vorschlag } from './lib/meldungen.ts'
import { einzelOhneRelease } from './lib/sammel-unzugeordnet.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

console.log('\nEnde oder Start?')
const FAELLE: [string, string, string | undefined, boolean][] = [
  ['Noch bis zum 4. Januar 2027 könnt ihr alle zehn Filme streamen', '2027-01-04', 'bis zum', true],
  ['steht nur noch bis 25. Dezember 2026 zur Verfügung', '2026-12-25', 'bis', true],
  ['Bis einschließlich 31. März 2027', '2027-03-31', 'Umlaut, Zusatz, großes B', true],
  ['bis spätestens zum 9. Mai', '2027-05-09', 'zwei Zusätze, einstelliger Tag', true],
  ['In der Woche vom 21. bis 27. Dezember 2026', '2026-12-27', 'Ende eines Zeitraums', true],
  ['In der Woche vom 21. bis 27. Dezember 2026', '2026-12-21', 'Anfang eines Zeitraums', false],
  ['ab dem 4. Januar 2027 bei Netflix', '2027-01-04', 'Start', false],
  ['ab dem 4. Februar, bis zum 4. Januar läuft die Aktion', '2027-02-04', 'gleicher Tag, anderer Monat', false],
  ['ab dem 5. Januar, bis zum 4. Januar läuft die Aktion', '2027-01-05', 'gleicher Monat, anderer Tag', false],
  ['Die Aktion läuft bis zum 1. Januar und bis zum 4. Januar', '2027-01-04', 'zweite Frist im Text', true],
  ['nur am 14. Dezember 2026 bis 23:59 Uhr', '2026-12-14', 'Uhrzeit nach bis', false],
  ['Weltbis zum 4. Januar', '2027-01-04', 'bis nur als eigenes Wort', false],
  ['bis zum 4. Quartal', '2027-01-04', 'kein Monat', false],
]
for (const [context, iso, art, soll] of FAELLE) pruefe(`${art}: „${context}“`, istFristTag({ iso, context }), soll)
pruefe('ohne Text oder ohne Tag ist es keine Frist', [istFristTag({ iso: '2027-01-04' }), istFristTag({ context: 'bis zum 4. Januar' })], [false, false])

console.log('\nIn den Lesern der Meldungen')
const [EINS, ZWEI, DREI] = [900601, 900602, 900603]
const titel = (id: number, name: string): Title => ({ id, titleDe: name, titleRomaji: name, format: 'MOVIE', episodes: 1, jpYear: 1990, streams: [], keywords: [], genres: [] }) as unknown as Title
const alle = [titel(EINS, 'Kulisse Eins'), titel(ZWEI, 'Kulisse Zwei'), titel(DREI, 'Kulisse Drei')]
const meldung = (name: string, dates: { iso: string; context: string }[]): Vorschlag =>
  ({ articleTitle: `»${name}« auf Deutsch bei Prime Video`, articleUrl: `https://www.anime2you.de/news/9/${name.replace(/\W/g, '')}/`, publishedAt: '2026-12-22', category: 'streaming', platforms: ['primevideo'], dates, dub: 'ja', alreadyCurated: false }) as unknown as Vorschlag
const frist = { iso: '2027-01-04', context: 'Noch bis zum 4. Januar 2027 mit deutscher Synchronisation' }
const start = { iso: '2026-12-28', context: 'ab dem 28. Dezember 2026 mit deutscher Synchronisation' }
pruefe('nur ein Ende: kein Termin', terminDerMeldung(meldung('A', [frist])), undefined)
pruefe('Ende vor dem Start genannt: der Start gilt', terminDerMeldung(meldung('A', [frist, start])), '2026-12-28')
pruefe('verschoben: das Ende ist nicht der neue Tag', terminDerMeldung({ ...meldung('A', [start, frist]), pause: 'verschoben' }), '2026-12-28')

const meldungen = [meldung('Kulisse Eins', [frist]), meldung('Kulisse Zwei', [start]), meldung('Kulisse Drei', [frist, start])]
const ohneTitel = [meldung('Zehn Klassiker', [frist]), meldung('Unbekannt', [start])]
const verluste = leereVerluste()
const releases: Release[] = releasesAus([...meldungen, ...ohneTitel], alle, [], '2026-12-25', undefined, undefined, [], verluste)
pruefe('Releases nur aus Startterminen', releases.map((r) => [r.titleId, r.schedule.firstEpisodeDate]), [[ZWEI, '2026-12-28'], [DREI, '2026-12-28']])
pruefe('auf der Liste der fehlenden Termine steht nur der mit Start', einzelOhneRelease(verluste, []).map((e) => [e.titel, e.tag]), [['Unbekannt', '2026-12-28']])

console.log(fehler ? `\nFrist statt Start: ${fehler} Fälle rot` : '\nFrist statt Start: alle Fälle grün')
process.exit(fehler ? 1 : 0)
