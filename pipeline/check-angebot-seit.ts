/**
 * Zusicherung: `ergaenzeAngebotSeit` (`pipeline/bau/13-3-angebot-seit.ts`) an einem Mini-Archiv — der Filter für Erfassungsstichtage wirkt schon ohne
 * Neubau (Prüfer-Auflage 13.10.2026). Mutationsprobe: ohne den Filter an `kandidaten` wird `Welle` rot.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-angebot-seit.ts`
 */
import type { MotnDaten } from './lib/motn.ts'
import type { Release, Title } from '../shared/types.ts'
import { ergaenzeAngebotSeit } from './bau/13-3-angebot-seit.ts'
import { STICHTAG_AB } from './bau/angebot-stichtag.ts'
import { erstausgabeBeimAnbieterBis } from '../shared/verlag-anbieter.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

type Dienste = Record<string, { seit: string }>
const archiv: Record<string, { imdbId: string; dienste: Dienste }> = {}
const tmdbZuImdb: Record<string, { imdbId: string }> = {}
const tmdbZuTitel: Record<string, { tmdbId: string; kind: string }> = {}
const titel = new Map<number, Title>()

/** Ein Titel (Kennung = Nummer) mit seinen MOTN-Diensten; `streams` führt jeden genannten Anbieter mit belegter Synchro. */
function titelMit(id: number, dienste: Dienste): void {
  archiv[`tt${id}`] = { imdbId: `tt${id}`, dienste }
  tmdbZuImdb[`tv/${id}`] = { imdbId: `tt${id}` }
  tmdbZuTitel[String(id)] = { tmdbId: String(id), kind: 'tv' }
  titel.set(id, { id, titleEn: `T${id}`, format: 'TV', episodes: 12, streams: Object.keys(dienste).map((platform) => ({ platform, url: `https://x.example/${id}`, dub: true })) } as unknown as Title)
}
/** Füllt einen Anbietertag mit `n` weiteren Shows, die nicht zu unseren Titeln gehören (nur das MOTN-Archiv kennt sie). */
function fuelle(anbieter: string, seit: string, n: number, ab: number): void {
  for (let i = 0; i < n; i++) archiv[`fremd-${anbieter}-${seit}-${i + ab}`] = { imdbId: `ttf${anbieter}${seit}${i + ab}`, dienste: { [anbieter]: { seit } } }
}

/* Welle: genau STICHTAG_AB Titel bei Crunchyroll am 31.03.2026 (der Titel selbst ist einer davon). */
titelMit(1, { crunchyroll: { seit: '2026-03-31' } })
fuelle('crunchyroll', '2026-03-31', STICHTAG_AB - 1, 0)
/* Knapp darunter: STICHTAG_AB - 1 Titel bei Netflix am 01.06.2026 — ein echter Tag. */
titelMit(2, { netflix: { seit: '2026-06-01' } })
fuelle('netflix', '2026-06-01', STICHTAG_AB - 2, 0)
/* Welle als frühester Anbieter, ein echter Tag als zweiter: der zweite gewinnt. */
titelMit(3, { crunchyroll: { seit: '2026-03-31' }, netflix: { seit: '2026-07-10' } })
/* Eine Welle vor 2026 (Netflix 05.03.2024, 14 Titel in `data/motn.json`): auch am Titel nicht. */
titelMit(4, { netflix: { seit: '2024-03-05' } })
fuelle('netflix', '2024-03-05', 13, 0)
/* Vor 2026, kein Stichtag: bleibt am Titel, aber kein Termin. */
titelMit(5, { primevideo: { seit: '2025-05-05' } })
/* Neulistung (Exception, 27.11.2026): Netflix ist laut aniSearch seit 13.10.2022 Verlag, der MOTN-Feed meldet am 25.11.2026 „new“. */
titelMit(6, { netflix: { seit: '2026-11-25' } })
titel.get(6)!.deErstausgabe = { von: '2022-10-13', publisher: 'Netflix, Inc.', synchro: true }
/* Gegenproben: Erstausgabe bei einem Disc-Verlag (Netflix ist neu) und Netflix-Erstausgabe erst nach dem Katalogdatum. */
titelMit(7, { netflix: { seit: '2026-11-25' } })
titel.get(7)!.deErstausgabe = { von: '2016-07-29', publisher: 'Kazé Deutschland', synchro: true }
titelMit(8, { netflix: { seit: '2026-11-25' } })
titel.get(8)!.deErstausgabe = { von: '2026-11-26', publisher: 'Netflix, Inc.', synchro: true }
/* Erstausgabe zwischen Jahresgrenze (2026-01-01) und Katalogdatum: auch das ist eine Neulistung, der Weg liegt am Erstausgabetag. */
titelMit(9, { netflix: { seit: '2026-11-25' } })
titel.get(9)!.deErstausgabe = { von: '2026-05-10', publisher: 'Netflix, Inc.', synchro: true }
/* Simulcast-Zeitraum (Wandance, Disney+): kein Einzeltag, das Katalogdatum bleibt unverändert. */
titelMit(10, { netflix: { seit: '2026-11-25' } })
titel.get(10)!.deErstausgabe = { von: '2025-10-08', bis: '2025-12-24', publisher: 'Netflix, Inc.', synchro: true }
/* Erstausgabe bei einem anderen Dienst (Crunchyroll): für Netflix bleibt es „Neu bei“. Katalogtag genau auf der Jahresgrenze: ein Termin. */
titelMit(11, { netflix: { seit: '2026-11-25' } })
titel.get(11)!.deErstausgabe = { von: '2022-10-13', publisher: 'Crunchyroll', synchro: true }
titelMit(12, { netflix: { seit: '2026-01-01' } })
/* Katalogdatum vor 2026 bleibt wie vorher: kein Termin, angebotSeit unverändert (keine Vergangenheitsflut). */
titelMit(13, { netflix: { seit: '2025-05-05' } })
titel.get(13)!.deErstausgabe = { von: '2019-04-01', publisher: 'Netflix, Inc.', synchro: true }
/* Ende des Stapels: zwei TV-Serien, die beim Listungstag noch in Japan liefen (Netflix, 07.01.2026 / 16.05.2026); Gegenfälle: Japan-Ende davor, am Tag, Film, ohne Ende. */
titelMit(14, { netflix: { seit: '2026-01-07' } })
titel.get(14)!.jpEnd = '2026-03-18'
titelMit(15, { netflix: { seit: '2026-05-16' } })
titel.get(15)!.jpEnd = '2026-06-20'
titelMit(16, { netflix: { seit: '2026-05-16' } })
titel.get(16)!.jpEnd = '2026-03-01'
titelMit(17, { netflix: { seit: '2026-05-16' } })
titel.get(17)!.jpEnd = '2026-05-16'
titelMit(18, { netflix: { seit: '2026-05-16' } })
titel.get(18)!.jpEnd = '2026-06-20'
titel.get(18)!.format = 'MOVIE'
titelMit(19, { netflix: { seit: '2026-05-16' } })

const slim = [...titel.values()].map((t) => ({ ...t }))
const releases: Release[] = []
ergaenzeAngebotSeit({
  slim: slim as never,
  releases,
  titles: titel,
  quellen: { motn: { shows: archiv, tmdb: tmdbZuImdb } as unknown as MotnDaten, tmdb: tmdbZuTitel },
})
const slimVon = (id: number) => slim.find((t) => t.id === id) as Title

console.log('\nIm Angebot seit (Mini-Archiv):')
pruefe('Welle: der Titel bekommt weder Termin noch angebotSeit', !releases.some((r) => r.titleId === 1) && !titel.get(1)!.angebotSeit && !slimVon(1).angebotSeit, releases.map((r) => r.slug))
pruefe('ein Tag knapp unter der Schwelle bleibt ein Termin am Titel', releases.some((r) => r.titleId === 2 && r.schedule.firstEpisodeDate === '2026-06-01') && titel.get(2)!.angebotSeit?.date === '2026-06-01')
pruefe('Welle als frühester Anbieter: der nächste Anbieter (Netflix, 10.07.2026) gewinnt', titel.get(3)!.angebotSeit?.platform === 'netflix' && releases.some((r) => r.slug === 'motn-3-netflix'), titel.get(3)!.angebotSeit)
pruefe('Netflix 05.03.2024 (14 Titel): kein angebotSeit', !titel.get(4)!.angebotSeit && !slimVon(4).angebotSeit, titel.get(4)!.angebotSeit)
pruefe('vor 2026 ohne Welle: am Titel, aber kein Termin', titel.get(5)!.angebotSeit?.date === '2025-05-05' && !releases.some((r) => r.titleId === 5))
pruefe('Neulistung beim Erstausgabe-Anbieter: der Weg bleibt, am Erstausgabetag, nicht als „Neu bei Netflix“ am Katalogtag', releases.filter((r) => r.titleId === 6).map((r) => r.schedule.firstEpisodeDate).join() === '2022-10-13' && titel.get(6)!.angebotSeit?.date === '2022-10-13', releases.filter((r) => r.titleId === 6).map((r) => r.schedule.firstEpisodeDate))
pruefe('Erstausgabe bei einem Disc-Verlag: „Neu bei Netflix“ bleibt', releases.some((r) => r.slug === 'motn-7-netflix'))
pruefe('Netflix-Erstausgabe nach dem Katalogdatum: der Termin bleibt', releases.some((r) => r.slug === 'motn-8-netflix' && r.schedule.firstEpisodeDate === '2026-11-25'))
pruefe('Erstausgabe zwischen 01.01.2026 und Katalogdatum: der Weg liegt am Erstausgabetag', releases.some((r) => r.slug === 'motn-9-netflix' && r.schedule.firstEpisodeDate === '2026-05-10'), releases.filter((r) => r.titleId === 9).map((r) => r.schedule.firstEpisodeDate))
pruefe('Simulcast-Zeitraum (bis gesetzt): das Katalogdatum bleibt', releases.some((r) => r.slug === 'motn-10-netflix' && r.schedule.firstEpisodeDate === '2026-11-25'))
pruefe('Erstausgabe bei einem anderen Dienst: „Neu bei Netflix“ bleibt am Katalogtag', releases.some((r) => r.slug === 'motn-11-netflix' && r.schedule.firstEpisodeDate === '2026-11-25'))
pruefe('Katalogtag genau 01.01.2026: ein Termin', releases.some((r) => r.slug === 'motn-12-netflix'))
pruefe('Katalogdatum vor 2026: kein Termin, angebotSeit bleibt', !releases.some((r) => r.titleId === 13) && titel.get(13)!.angebotSeit?.date === '2025-05-05', titel.get(13)!.angebotSeit)
const ende = (id: number) => releases.find((r) => r.titleId === id)?.schedule.lastEpisodeDate
pruefe('TV, in Japan noch nicht fertig: Ende = Japan-Ende (Untergrenze, 18.03.2026)', ende(14) === '2026-03-18', ende(14))
pruefe('TV, in Japan noch nicht fertig: Ende = Japan-Ende (20.06.2026)', ende(15) === '2026-06-20', ende(15))
pruefe('Japan-Ende vor dem Listungstag: Stapel endet am Listungstag', ende(16) === '2026-05-16', ende(16))
pruefe('Japan-Ende am Listungstag: Stapel endet am Listungstag, ohne Vermerk', ende(17) === '2026-05-16' && !releases.find((r) => r.titleId === 17)?.herkunft)
pruefe('Film mit späterem jpEnd: Ende bleibt der Listungstag', ende(18) === '2026-05-16', ende(18))
pruefe('ohne jpEnd: Ende bleibt der Listungstag', ende(19) === '2026-05-16', ende(19))
pruefe('Japan-Ende als Ende ist vermerkt, der Start bleibt unmarkiert', !!releases.find((r) => r.titleId === 15)?.herkunft && !releases.find((r) => r.titleId === 15)!.schedule.estimated && !releases.find((r) => r.titleId === 16)?.herkunft)
const netflixErst = { von: '2026-11-25', publisher: 'Netflix, Inc.', synchro: true }
pruefe('Gleichtag: Erstausgabe am Katalogtag zählt als Neulistung', erstausgabeBeimAnbieterBis(netflixErst, 'netflix', '2026-11-25'))
pruefe('Erstausgabe einen Tag nach dem Katalogtag: keine Neulistung', !erstausgabeBeimAnbieterBis(netflixErst, 'netflix', '2026-11-24'))
pruefe('ohne Synchro-Marke: keine Neulistung', !erstausgabeBeimAnbieterBis({ ...netflixErst, synchro: false }, 'netflix', '2026-11-26'))

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nIm Angebot seit (Mini-Archiv): alle Zusicherungen erfüllt.')
