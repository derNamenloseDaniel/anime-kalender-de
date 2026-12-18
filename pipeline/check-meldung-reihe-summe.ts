/**
 * N-524 (18.12.2026): Eine Meldung ohne Staffelangabe hängt an dem ältesten Titel der Reihe (`reihe: true`). Nannte sie die Folgen der ganzen Reihe, stand die
 * Summe am einen Titel: Biene Maja bei RTL+ 104 statt 52 (2571 + 8373), Gantz bei Prime 26 statt 13 (384 + 395). Titel und Zahlen sind die wörtlichen aus
 * `public/data/titles.json` (Stand 18.12.2026), die Artikeladressen die der Termine `auto-2571-rtlplus` und `auto-384-primevideo`.
 */
import type { Release, Title } from '../shared/types.ts'
import { releasesAus, type Vorschlag } from './lib/meldungen.ts'
import { folgenIstReihenSumme, ohneReihenSumme, reihenSummeHinweis } from './lib/reihen-summe.ts'
import { REIHEN_HINWEIS } from './lib/titel-namensgleich.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, franchiseId: number, titleDe: string, jpYear: number, episodes: number, extra: Partial<Title> = {}): Title =>
  ({ id, franchiseId, titleDe, jpYear, episodes, format: 'TV', ...extra }) as Title

const MAJA = [titel(2571, 2571, 'Die Biene Maja', 1975, 52), titel(8373, 2571, 'Die Biene Maja', 1982, 52)]
const GANTZ = [titel(384, 384, 'Gantz', 2004, 13), titel(395, 384, 'Gantz', 2004, 13), titel(21496, 384, 'Gantz:O', 2016, 1, { format: 'MOVIE' })]
const EINZEL = [titel(7001, 7001, 'Einzelserie', 2010, 52)]
/** Zwei Staffeln mit verschiedenen Namen: die Meldung trifft genau eine, `reihe` bleibt aus. */
const ZWEI_NAMEN = [titel(7101, 7100, 'Serie Eins', 2010, 26), titel(7102, 7100, 'Serie Zwei', 2012, 26)]

const meldung = (name: string, folgen: number, platform: string, iso: string): Vorschlag => ({
  articleTitle: `»${name}«`,
  articleUrl: `https://www.anime2you.de/news/${folgen}${platform}/streaming-guide/`,
  publishedAt: '2026-12-13',
  category: 'streaming',
  platforms: [platform],
  dates: [{ iso, context: `Episoden: ${folgen} (komplett)` }],
  dub: 'ja',
  folgen,
  alreadyCurated: false,
}) as Vorschlag

const lauf = (v: Vorschlag, bestand: Title[]) => releasesAus([v], bestand, [], '2026-12-14')

// Summe zweier Staffeln: der Termin bleibt am ältesten Titel, die Zahl entfällt, der Hinweis steht.
const maja = lauf(meldung('Die Biene Maja', 104, 'rtlplus', '2026-12-15'), MAJA)
pruefe('Biene Maja 104 = 52 + 52: ein Termin am ältesten Titel 2571', maja.length === 1 && maja[0]!.titleId === 2571, maja)
pruefe('Biene Maja 104: keine Folgenzahl am Termin', maja[0]?.schedule.episodeCount === undefined, maja[0]?.schedule)
pruefe('Biene Maja 104: Tag und Art bleiben (batch ab 15.12.)', maja[0]?.schedule.firstEpisodeDate === '2026-12-15' && maja[0]?.releaseType === 'batch', maja[0])
pruefe('Biene Maja 104: Herkunft nennt die Reihen-Unsicherheit und die nicht übernommene Zahl', maja[0]?.herkunft?.includes(REIHEN_HINWEIS) === true && maja[0]?.herkunft?.includes('104 Folgen für die ganze Reihe') === true, maja[0]?.herkunft)

const gantz = lauf(meldung('Gantz', 26, 'primevideo', '2026-09-10'), GANTZ)
pruefe('Gantz 26 = 13 + 13 (Film mit 1 Folge unbeteiligt): Termin am Titel 384 ohne Folgenzahl', gantz.length === 1 && gantz[0]!.titleId === 384 && gantz[0]!.schedule.episodeCount === undefined, gantz)

// Gegenfälle: die Zahl passt zu einem Titel oder zu keiner Summe → unverändert.
const ersteStaffel = lauf(meldung('Die Biene Maja', 52, 'rtlplus', '2026-12-15'), MAJA)
pruefe('Biene Maja 52 = eine Staffel: bleibt 52', ersteStaffel.length === 1 && ersteStaffel[0]!.schedule.episodeCount === 52 && !ersteStaffel[0]!.herkunft?.includes('für die ganze Reihe'), ersteStaffel[0])
const unpassend = lauf(meldung('Die Biene Maja', 70, 'rtlplus', '2026-12-15'), MAJA)
pruefe('Biene Maja 70 = keine Summe: bleibt 70 (nichts umgedeutet)', unpassend.length === 1 && unpassend[0]!.schedule.episodeCount === 70, unpassend[0])
const gantzUnpassend = lauf(meldung('Gantz', 20, 'primevideo', '2026-09-10'), GANTZ)
pruefe('Gantz 20 = keine Summe: bleibt 20', gantzUnpassend[0]?.schedule.episodeCount === 20, gantzUnpassend[0])
const DREI = [titel(7201, 7201, 'Dreiteiler', 2010, 13), titel(7202, 7201, 'Dreiteiler', 2011, 13), titel(7203, 7201, 'Dreiteiler', 2012, 13)]
const dreiteiler = lauf(meldung('Dreiteiler', 39, 'rtlplus', '2026-12-15'), DREI)
pruefe('Drei Staffeln zu 13, Zahl 39: die Werksprüfung nahm die Zahl schon weg, kein zweiter Hinweis', dreiteiler[0]?.schedule.episodeCount === undefined && !dreiteiler[0]?.herkunft?.includes('für die ganze Reihe'), dreiteiler[0])
const einzel = lauf(meldung('Einzelserie', 52, 'rtlplus', '2026-12-15'), EINZEL)
pruefe('Einzelstaffel 52 von 52: bleibt 52, keine Reihen-Unsicherheit', einzel[0]?.schedule.episodeCount === 52 && !einzel[0]?.herkunft?.includes(REIHEN_HINWEIS), einzel[0])
const einzelMehr = lauf(meldung('Einzelserie', 104, 'rtlplus', '2026-12-15'), EINZEL)
pruefe('Einzelstaffel mit 104: keine andere Staffel, also keine Summe: bleibt 104', einzelMehr[0]?.schedule.episodeCount === 104, einzelMehr[0])
const eindeutig = lauf(meldung('Serie Zwei', 52, 'rtlplus', '2026-12-15'), ZWEI_NAMEN)
pruefe('Name trifft genau eine Staffel (kein `reihe`): die Zahl bleibt bei diesem Titel', eindeutig.length === 1 && eindeutig[0]!.titleId === 7102 && eindeutig[0]!.schedule.episodeCount === 52, eindeutig[0])

// Die Helfer selbst.
const roh = { slug: 'x', titleId: 1, name: 'X', platform: 'rtlplus', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-15', episodeCount: 8, estimated: true }, herkunft: 'Aus Probe.' } as unknown as Release
const gekappt = ohneReihenSumme(roh, 16)
pruefe('ohneReihenSumme: nur episodeCount entfällt, Tag und Schätzung bleiben', gekappt.schedule.episodeCount === undefined && gekappt.schedule.firstEpisodeDate === '2026-12-15' && gekappt.schedule.estimated === true, gekappt.schedule)
pruefe('ohneReihenSumme: Herkunft trägt den Satz von reihenSummeHinweis, Eingabe bleibt unverändert', gekappt.herkunft === `Aus Probe. ${reihenSummeHinweis(16)}` && roh.schedule.episodeCount === 8, gekappt.herkunft)
const b = (id: number, e: number, f: number) => ({ id, episodes: e, franchiseId: f })
pruefe('Summe zweier Titel', folgenIstReihenSumme(104, b(2571, 52, 2571), [b(2571, 52, 2571), b(8373, 52, 2571)]))
pruefe('Summe aus drei Titeln (12 + 12 + 13 = 37)', folgenIstReihenSumme(37, b(1, 12, 1), [b(1, 12, 1), b(2, 12, 1), b(3, 13, 1)]))
pruefe('Zahl gleich dem eigenen Titel: keine Summe', !folgenIstReihenSumme(52, b(2571, 52, 2571), [b(2571, 52, 2571), b(8373, 52, 2571)]))
pruefe('Kleinere Zahl: keine Summe', !folgenIstReihenSumme(10, b(2571, 52, 2571), [b(2571, 52, 2571), b(8373, 52, 2571)]))
pruefe('Titel einer anderen Reihe zählen nicht', !folgenIstReihenSumme(104, b(2571, 52, 2571), [b(2571, 52, 2571), b(9, 52, 9)]))
pruefe('Basis ohne Folgenzahl: keine Summe', !folgenIstReihenSumme(104, b(5, 0, 5), [b(5, 0, 5), b(6, 104, 5)]))

if (fehler) {
  console.error(`${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('Reihen-Summe: alle Prüfungen bestanden')
