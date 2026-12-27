/**
 * **Ein einzelner belegter Termin ist weder eine Staffel noch ein Sendeplatz** (N162, 27.12.2026). Zwei Fälle:
 * „Bride of the Barrier Master“ (wöchentlich, ohne Folgenzahl) zeigte „Folge 1 von 1“; und ein Handtermin für genau eine
 * TV-Folge (Pokémon Horizonte, 02.01.2027) darf die Sichtungen der folgenden Samstage nicht verschlucken. Nur Kulissen.
 */
import { expandEvents } from '../shared/logic.ts'
import type { Release, Title } from '../shared/types.ts'
import type { TvSendung } from './fetch-tv-programm.ts'
import { releasesAusTvProgramm, sendungenAnhaengen } from './lib/tv-termine.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`FEHLER ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const woechentlich = (slug: string, schedule: Release['schedule'], mehr: Partial<Release> = {}): Release =>
  ({ slug, titleId: 900001, name: 'Kulisse', platform: 'netflix', releaseType: 'weekly', schedule, sources: [], year: 2027, ...mehr }) as Release

const zahlen = (r: Release) => expandEvents(r).map((e) => [e.date, e.episode ?? null, e.episodeCount ?? null])
pruefe('ohne Folgenzahl: eine Folge ohne Nenner', zahlen(woechentlich('a', { firstEpisodeDate: '2027-01-06' })), [['2027-01-06', 1, null]])
pruefe('belegte Folgenzahl 1 bleibt „1 von 1“', zahlen(woechentlich('b', { firstEpisodeDate: '2027-01-06', episodeCount: 1 })), [['2027-01-06', 1, 1]])
pruefe(
  'belegte Folgenzahl 2 behält den Nenner',
  zahlen(woechentlich('c', { firstEpisodeDate: '2027-01-06', episodeCount: 2 })),
  [['2027-01-06', 1, 2], ['2027-01-13', 2, 2]],
)

const titel = new Map<number, Title>([[900001, { id: 900001, titleDe: 'Kulisse', format: 'TV' } as Title]])
const sendung = (tag: string): TvSendung => ({ titleId: 900001, titel: 'Kulisse', sender: 'Sender A', start: `${tag}T12:55:00+01:00`, ende: `${tag}T13:20:00+01:00`, gesehenAm: tag })
const sichtungen = ['2026-12-19', '2027-01-02', '2027-01-09'].map(sendung)
const hand = (schedule: Release['schedule'], mehr: Partial<Release> = {}) => woechentlich('hand', schedule, { platform: 'tv', sender: 'Sender A', ...mehr })
const tage = (vorhanden: Release[]) => releasesAusTvProgramm(sichtungen, titel, vorhanden).flatMap((r) => Object.values(r.schedule.observed ?? {}).sort())

const einTag = hand({ firstEpisodeDate: '2027-01-02', firstEpisodeNumber: 5, episodeCount: 1 })
pruefe('Handtermin mit einer Folge ersetzt nur seinen Tag', tage([einTag]), ['2026-12-19', '2027-01-09'])
pruefe('Handtermin mit zwei Folgen ersetzt ab seinem Start', tage([hand({ firstEpisodeDate: '2027-01-02', episodeCount: 2 })]), ['2026-12-19'])
pruefe('Handtermin ohne Folgenzahl ersetzt ab seinem Start', tage([hand({ firstEpisodeDate: '2027-01-02' })]), ['2026-12-19'])
pruefe(
  'Film mit Folgenzahl 1 ersetzt ab seinem Start',
  tage([hand({ firstEpisodeDate: '2027-01-02', episodeCount: 1 }, { releaseType: 'movie' })]),
  ['2026-12-19'],
)
pruefe(
  'gesichtete Reihe mit einer Folge ersetzt ab ihrem Start',
  tage([hand({ firstEpisodeDate: '2027-01-02', episodeCount: 1 }, { tvLetzteSichtung: '2027-01-02' })]),
  ['2026-12-19'],
)

/* Sendungen: Der Handtermin eines Tages bekommt nur seine, die späteren bleiben beim laufenden Sendeplatz. */
const laufend = woechentlich('auto-a', { firstEpisodeDate: '2026-12-19' }, { platform: 'tv', sender: 'Sender A', tvLetzteSichtung: '2027-01-09' })
const handTermin = hand(einTag.schedule)
sendungenAnhaengen([laufend, handTermin], sichtungen, '2027-01-01')
pruefe('Sendungen am Tag des Handtermins', handTermin.sendungen?.map((s) => s.start), ['2027-01-02T12:55'])
pruefe('spätere Sendungen am laufenden Termin', laufend.sendungen?.map((s) => s.start), ['2027-01-09T12:55'])

if (fehler) process.exit(1)
console.log('Einzeltermin: Folgenzahl und TV-Ersatz stimmen.')
