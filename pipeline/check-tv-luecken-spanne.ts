/**
 * Test der Konvention „`episodeCount` einer TV-Sichtung ist die Spanne bis zur höchsten gesichteten Nummer“ (Analyse N-72, 10.12.2026).
 * Hat die Zählung Lücken (Wikipedia-Liste: Folge 1–3 und 53–55 gesichtet), steht am Release `ab + n − 1` = Endnummer, nicht die Zahl der Sichtungen;
 * Termine gibt es nur für beobachtete Nummern, und keiner trägt eine Gesamtzahl. Wer die Zahl auf „gesichtete Folgen“ ändert, verliert die Folgen 53–55.
 * Reiner Absicherungstest ohne neues Verhalten: Beleg ist die Mutationsliste `tools/mutationen/tv-luecken-spanne.json`.
 * Aufruf: npx tsx pipeline/check-tv-luecken-spanne.ts
 */
import type { Title } from '../shared/types.ts'
import { expandEvents, lastEpisodeDate } from '../shared/logic.ts'
import { releasesAusTvProgramm, type WikiListen } from './lib/tv-termine.ts'

let verletzt = 0
let gezaehlt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gezaehlt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ID = 900075
const TITEL = ['Anfang', 'Zweiter Morgen', 'Dritter Weg', 'Vierte Welle', 'Fünfter Berg', 'Sechster Wind']
const TITEL2 = ['Neustart', 'Der Spiegel', 'Rote Brücke', 'Stille Nacht', 'Goldener Pfad', 'Letzte Tür']
/* Liste ohne `url`: gezählt wird ab der ersten Folge der Liste, also zählt `nr` selbst (Staffel 1: 1–6, Staffel 2: 53–58). */
const wiki: WikiListen = {
  [String(ID)]: {
    seite: 'Testserie',
    folgen: [...TITEL.map((dt, i) => ({ nr: 1 + i, st: 1, dt })), ...TITEL2.map((dt, i) => ({ nr: 53 + i, st: 2, dt }))],
  },
}
const titleMit = (episodes?: number) => new Map([[ID, { id: ID, titleDe: 'Testserie', ...(episodes ? { episodes } : {}) } as Title]])
const sendung = (tag: string, folge: string) => ({ titleId: ID, titel: 'Testserie', folge, sender: 'ProSieben MAXX', start: `${tag}T15:00:00+01:00`, ende: `${tag}T15:25:00+01:00`, gesehenAm: '2026-12-10' })

/* Fall 1: zwei Folgen je Staffel plus je eine dritte; die Nummern 4–52 wurden nie gesichtet. */
const fall1 = [
  sendung('2026-12-01', TITEL[0]!),
  sendung('2026-12-02', TITEL[1]!),
  sendung('2026-12-03', TITEL[2]!),
  sendung('2026-12-04', TITEL2[0]!),
  sendung('2026-12-05', TITEL2[1]!),
  sendung('2026-12-07', TITEL2[2]!),
]
const r1 = releasesAusTvProgramm(fall1, titleMit(), [], wiki)
pruefe('Fall 1: genau ein TV-Release', r1.length === 1, r1.length)
const a = r1[0]!
const s1 = a.schedule
const beob1 = Object.keys(s1.observed ?? {}).map(Number)
pruefe('Fall 1: die Folgen kommen aus der Liste (folgenBelegt)', a.folgenBelegt === true, a.folgenBelegt)
pruefe('Fall 1: beobachtet sind genau 1, 2, 3, 53, 54, 55', JSON.stringify(beob1) === '[1,2,3,53,54,55]', beob1)
pruefe('Fall 1: episodeCount ist die Spanne 55, nicht die Zahl der Sichtungen (6)', s1.episodeCount === 55, s1.episodeCount)
pruefe('Fall 1: erste Nummer ist 1, kein firstEpisodeNumber', s1.firstEpisodeNumber === undefined, s1.firstEpisodeNumber)
pruefe('Fall 1: der Vermerk „nur gesichtet“ und „angenommen“ steht', s1.episodeCountNurGesichtet === true && s1.episodeCountAssumed === true, s1)
const t1 = expandEvents(a)
pruefe('Fall 1: genau 6 Termine, einer je beobachteter Nummer', t1.length === 6, t1.map((e) => e.episode))
pruefe('Fall 1: die Termine tragen die Nummern 1, 2, 3, 53, 54, 55', JSON.stringify(t1.map((e) => e.episode)) === '[1,2,3,53,54,55]', t1.map((e) => e.episode))
pruefe('Fall 1: keine Folge 4–52 als Termin', t1.every((e) => e.episode !== undefined && beob1.includes(e.episode)), t1.map((e) => e.episode))
pruefe('Fall 1: kein Termin trägt eine Gesamtzahl', t1.every((e) => e.episodeCount === undefined), t1.map((e) => e.episodeCount))
pruefe('Fall 1: der letzte Tag ist der Tag der Nummer 55', lastEpisodeDate(a) === '2026-12-07' && t1.at(-1)?.date === '2026-12-07', lastEpisodeDate(a))

/* Fall 2: nur die zweite Staffel gesichtet (53, 54): die Spanne beginnt bei 53. */
const fall2 = [sendung('2026-12-04', TITEL2[0]!), sendung('2026-12-05', TITEL2[1]!)]
const r2 = releasesAusTvProgramm(fall2, titleMit(), [], wiki)
const s2 = r2[0]?.schedule
const t2 = r2[0] ? expandEvents(r2[0]) : []
pruefe('Fall 2: erste Nummer 53', s2?.firstEpisodeNumber === 53, s2?.firstEpisodeNumber)
pruefe('Fall 2: episodeCount 2 (Spanne 53–54)', s2?.episodeCount === 2, s2?.episodeCount)
pruefe('Fall 2: 2 Termine mit den Nummern 53 und 54', JSON.stringify(t2.map((e) => e.episode)) === '[53,54]', t2.map((e) => e.episode))

/* Fall 3: dieselbe Sichtung bei bekannter Gesamtzahl 52 (kleiner als Nr 55): der Guard schaltet die Liste ab, gezählt wird 1..6 lückenlos. */
const r3 = releasesAusTvProgramm(fall1, titleMit(52), [], wiki)
const s3 = r3[0]?.schedule
pruefe('Fall 3: ohne Listenzuordnung (kein folgenBelegt)', r3[0]?.folgenBelegt === undefined, r3[0]?.folgenBelegt)
pruefe('Fall 3: lückenlos 1..6, episodeCount 6', s3?.episodeCount === 6 && JSON.stringify(Object.keys(s3.observed ?? {}).map(Number)) === '[1,2,3,4,5,6]', s3)

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log(`check-tv-luecken-spanne: ${gezaehlt} Zusicherungen erfüllt (Spanne, Termine nur für Beobachtetes, Anfang ab 53, Guard)`)
