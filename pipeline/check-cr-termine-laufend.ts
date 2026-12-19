/**
 * Zusicherungen für eine laufende Staffel, deren erste deutsche Folge länger als 21 Tage zurückliegt, wenn Blöcke und Titel nicht
 * aufgehen (`termineAusJuengstem` in `lib/crunchyroll-termine.ts`): Aoashi Staffel 2 (191788) verlor am 19.12.2026 ihren abgeleiteten
 * Termin, weil AniList die Folgenzahl geleert hatte und der Block älter als 21 Tage war.
 *
 * Ein Block mit mindestens zwei Folgen, lückenlos nummeriert, durchgehend im Wochenabstand, noch nicht vollständig deutsch und mit
 * einer Folge in den letzten 21 Tagen liefert den Termin — nur bis zur letzten belegten Folge, ohne geratene Länge.
 * Fälle mit wörtlichen Zeitstempeln aus `data/crunchyroll-dub.json` (Abruf 18.12.2026). „Jetzt“ ist fest eingespeist, nie die echte Uhr.
 *
 * Aufruf: npx tsx pipeline/check-cr-termine-laufend.ts
 */
import type { Title } from '../shared/types.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import { alleTermine, ausgelassen, termineAusSerie } from './lib/crunchyroll-termine.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const JETZT = Date.parse('2026-12-19T07:00:00Z')
const GRUND = 'Blöcke und Titel verschieden viele'

type Folge = [nummer: number, verfuegbarAb: string]
type Block = [name: string, deutsch: number, folgen: number, datiert: Folge[]]

const serie = (url: string, bloecke: Block[], seriesId?: string): CrSerie =>
  ({
    url,
    seriesId,
    katalog: 'de',
    staffeln: bloecke.map(([name, deutsch, folgen, datiert]) => ({
      name,
      deutsch,
      folgen,
      deutscheFolgen: datiert.map(([nummer, verfuegbarAb]) => ({ nummer, guid: `g${nummer}`, verfuegbarAb })),
    })),
  }) as unknown as CrSerie

const titel = (id: number, titleEn: string, jpYear: number, url: string, dub: boolean | undefined, episodes?: number): Title =>
  ({ id, titleEn, jpYear, episodes, titleRomaji: titleEn, streams: [{ platform: 'crunchyroll', url, dub }] }) as unknown as Title

function lauf(s: CrSerie, t: Title[], jetzt = JETZT) {
  const vorher = ausgelassen.length
  const raus = termineAusSerie(s, t, jetzt)
  return { raus, verworfen: ausgelassen.slice(vorher) }
}

/* --- Aoashi Staffel 2 (G4PH0WX5J): zwei Blöcke, der jüngere Titel ohne Folgenzahl --- */
const AO = 'https://www.crunchyroll.com/de/aoashi'
const aoEins: Folge[] = Array.from({ length: 24 }, (_, i): Folge => [i + 1, i < 12 ? '2026-03-04T17:30:00Z' : '2026-07-15T16:30:00Z'])
const aoZwei: Folge[] = [
  [1, '2026-10-25T09:00:00Z'], [2, '2026-11-01T10:00:00Z'], [3, '2026-11-08T10:00:00Z'], [4, '2026-11-15T10:00:00Z'],
  [5, '2026-11-22T10:00:00Z'], [6, '2026-11-29T09:00:00Z'], [7, '2026-12-06T09:00:00Z'], [8, '2026-12-13T09:00:00Z'],
]
const aoTitel = [titel(134732, 'Aoashi', 2022, AO, true, 24), titel(191788, 'Aoashi Season 2', 2026, AO, true)]
const aoSerie = (zwei: Folge[] = aoZwei, deutsch = zwei.length, folgen = 11, name = 'Staffel 2') =>
  serie(AO, [['Staffel 1', 24, 24, aoEins], [name, deutsch, folgen, zwei]], 'G4PH0WX5J')

const ao = lauf(aoSerie(), aoTitel)
const a = ao.raus[0]
pruefe('Aoashi S2: ein Termin für 191788, obwohl der Block 55 Tage alt ist und der Titel keine Folgenzahl trägt', ao.raus.length === 1 && a?.titleId === 191788, ao)
pruefe('Aoashi S2: Start 25.10., Ende bei der letzten belegten Folge (13.12.), acht Folgen, wöchentlich', a?.firstEpisodeDate === '2026-10-25' && a?.lastEpisodeDate === '2026-12-13' && a?.episodeCount === 8 && a?.rhythmus === 'weekly' && a?.datiert === 8, a)
pruefe('Aoashi S2: keine geratene Länge (kein zahlOffen), keine Uhrzeit bei gemischten Stempeln', a?.zahlOffen === undefined && a?.time === undefined, a)
pruefe('Aoashi S2: acht Beobachtungen, Folge 8 am 13.12.', Object.keys(a?.beobachtet ?? {}).length === 8 && a?.beobachtet[8] === '2026-12-13', a?.beobachtet)
pruefe('Aoashi S2: nichts verworfen', ao.verworfen.length === 0, ao.verworfen)

/* Beide Adressen derselben Serie (`/de/aoashi`, `/de/series/<Kennung>/aoashi`): genau ein Termin, nie zwei für dieselbe Woche. */
const AO2 = 'https://www.crunchyroll.com/de/series/G4PH0WX5J/aoashi'
const beide = alleTermine(
  [aoSerie(), { ...aoSerie(), url: AO2 }],
  new Map([[AO, [aoTitel[1]!]], [AO2, [{ ...aoTitel[0]!, streams: [{ platform: 'crunchyroll', url: AO2, dub: true }] } as Title]]]),
  JETZT,
)
pruefe('Aoashi beide Adressen: genau ein Termin, für 191788', beide.length === 1 && beide[0]?.titleId === 191788, beide)

/* --- Black Clover Staffel 2 (GRE50KV36): Nummern zählen durch (171 bis 176), Vorgänger-Titel mit 170 Folgen --- */
const BC = 'https://www.crunchyroll.com/de/series/GRE50KV36/black-clover'
const bcEins: Folge[] = Array.from({ length: 12 }, (_, i): Folge => [i + 1, new Date(Date.parse('2020-01-05T16:00:00Z') + i * 7 * 86400000).toISOString().replace('.000Z', 'Z')])
const bcZwei: Folge[] = [[171, '2026-11-07T16:00:00Z'], [172, '2026-11-14T16:00:00Z'], [173, '2026-11-21T16:00:00Z'], [174, '2026-11-28T16:00:00Z'], [175, '2026-12-05T16:00:00Z'], [176, '2026-12-12T15:00:00Z']]
const bcSerie = serie(BC, [['Staffel 1', 12, 12, bcEins], ['Staffel 2', 6, 11, bcZwei]])
const bcTitel = [titel(97940, 'Black Clover', 2017, BC, true, 170), titel(195604, 'Black Clover Season 2', 2026, BC, true)]
const bc = lauf(bcSerie, bcTitel)
pruefe('Black Clover S2: zwei Blöcke, nur ein Titel mit Folgenzahl (Riegel 1 reißt): Termin für 195604', bc.raus.length === 1 && bc.raus[0]?.titleId === 195604, bc)
pruefe('Black Clover S2: Nummern 171 bis 176 zählen als Folge 1 bis 6, Ende 12.12.', JSON.stringify(bc.raus[0]?.beobachtet) === '{"1":"2026-11-07","2":"2026-11-14","3":"2026-11-21","4":"2026-11-28","5":"2026-12-05","6":"2026-12-12"}' && bc.raus[0]?.lastEpisodeDate === '2026-12-12', bc.raus[0])

/* --- Magic Knight Rayearth (GT00383994): ein Block, kein Titel mit Folgenzahl --- */
const RAY = 'https://www.crunchyroll.com/de/series/GT00383994'
const rayFolgen: Folge[] = [
  [1, '2026-10-28T15:15:00Z'], [2, '2026-11-04T16:15:00Z'], [3, '2026-11-11T16:30:00Z'], [4, '2026-11-18T16:30:00Z'],
  [5, '2026-11-25T15:15:00Z'], [6, '2026-12-02T15:15:00Z'], [7, '2026-12-09T15:15:00Z'], [8, '2026-12-16T15:15:00Z'],
]
const ray = lauf(serie(RAY, [['Staffel 1', 8, 10, rayFolgen]]), [titel(178868, 'Magic Knight Rayearth (2026)', 2026, RAY, true)])
pruefe('Rayearth: ein Block, ein Titel ohne Folgenzahl, Start 28.10.: Termin bis zur letzten belegten Folge (16.12.)', ray.raus.length === 1 && ray.raus[0]?.titleId === 178868 && ray.raus[0]?.lastEpisodeDate === '2026-12-16' && ray.raus[0]?.episodeCount === 8 && ray.raus[0]?.zahlOffen === undefined, ray)

/* --- Mit Folgenzahl am Titel: die belegte Werkszahl zählt wie beim frischen Block --- */
const bcDrei = serie(BC, [['Staffel 1', 12, 12, bcEins], ['Film', 1, 1, [[1, '2023-05-01T10:00:00Z']]], ['Staffel 2', 6, 11, bcZwei]])
const mitZahl = lauf(bcDrei, [bcTitel[0]!, titel(195604, 'Black Clover Season 2', 2026, BC, true, 24)])
pruefe('Titel mit Folgenzahl 24, Block läuft seit 6 Wochen: Termin mit 24 erwarteten Folgen, Ende offen', mitZahl.raus[0]?.titleId === 195604 && mitZahl.raus[0]?.episodeCount === 24 && mitZahl.raus[0]?.lastEpisodeDate === undefined, mitZahl)

/* --- Was weiter ausgelassen bleibt --- */
const ohneTermin = (s: CrSerie, t: Title[], jetzt = JETZT) => {
  const r = lauf(s, t, jetzt)
  return r.raus.length === 0 && r.verworfen[0]?.grund === GRUND ? true : r
}
const psy: Folge[] = [[1, '2026-10-26T14:30:00Z'], [2, '2026-11-02T15:30:00Z'], [3, '2026-11-09T15:30:00Z'], [4, '2026-11-16T15:30:00Z'], [5, '2026-11-30T14:30:00Z'], [6, '2026-12-07T14:30:00Z']]
const PSY = 'https://www.crunchyroll.com/de/series/GT00371866'
pruefe('Psyren: zwei Wochen Pause (16.11. bis 30.11.): nicht durchgehend wöchentlich, bleibt ausgelassen', ohneTermin(serie(PSY, [['Staffel 1', 6, 7, psy]]), [titel(204011, 'PSYREN', 2026, PSY, true)]) === true)
pruefe('Aoashi: Pause nach der letzten Folge 28 Tage: abgesetzt, bleibt ausgelassen', ohneTermin(aoSerie(), aoTitel, Date.parse('2027-01-10T07:00:00Z')) === true)
pruefe('Aoashi: genau 21 Tage nach der letzten Folge (Tagesanfang): nicht mehr laufend', ohneTermin(aoSerie(), aoTitel, Date.parse('2027-01-03T00:00:00Z')) === true)
pruefe('Aoashi: 20 Tage nach der letzten Folge: laufend', lauf(aoSerie(), aoTitel, Date.parse('2027-01-02T00:00:00Z')).raus.length === 1)
pruefe('Aoashi: Block vollständig deutsch (8 von 8) und alt: Katalog-Altbestand, bleibt ausgelassen', ohneTermin(aoSerie(aoZwei, 8, 8), aoTitel) === true)
pruefe('Aoashi: Lücke in den Nummern (1 bis 7, dann 9): nicht lückenlos, bleibt ausgelassen', ohneTermin(aoSerie([...aoZwei.slice(0, 7), [9, '2026-12-13T09:00:00Z']], 8, 11), aoTitel) === true)
pruefe('Aoashi: Folgen 1 und 2 am selben Tag, danach wöchentlich: kein durchgehender Wochentakt, bleibt ausgelassen', ohneTermin(aoSerie([[1, '2026-10-25T09:00:00Z'], ...aoZwei.map(([n, d]): Folge => [n + 1, d])], 9, 11), aoTitel) === true)
const dreiTage: Folge[] = Array.from({ length: 8 }, (_, i): Folge => [i + 1, new Date(Date.parse('2026-11-14T10:00:00Z') + i * 3 * 86400000).toISOString().replace('.000Z', 'Z')])
pruefe('Aoashi: alle drei Tage eine Folge (14.11. bis 05.12.): kein Wochentakt, bleibt ausgelassen', ohneTermin(aoSerie(dreiTage, 8, 11), aoTitel) === true)
pruefe('Aoashi: Block „Staffel 3“ gegen Titel „Season 2“: nicht eindeutig, bleibt ausgelassen', ohneTermin(aoSerie(aoZwei, 8, 11, 'Staffel 3'), aoTitel) === true)
pruefe('Aoashi: nur eine Folge (einzelne Woche): kein Wochentakt belegt, bleibt ausgelassen', ohneTermin(aoSerie([[1, '2026-11-01T10:00:00Z']], 1, 11), aoTitel) === true)
pruefe('Aoashi: belegtes Nein am jüngsten Titel: kein Termin', ohneTermin(aoSerie(), [aoTitel[0]!, titel(191788, 'Aoashi Season 2', 2026, AO, false)]) === true)

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
