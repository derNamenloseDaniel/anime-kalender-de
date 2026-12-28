/**
 * Zusicherungen zum Abgleich Fernsehprogramm gegen Kalender (`lib/tv-zeit-abgleich.ts`) und zur täglichen Prüfung `check-tv-zeiten-bestand.ts` als
 * Prozess in einer Wegwerf-Wurzel. Läuft in `check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ReleaseEvent } from '../shared/types.ts'
import type { TvSendung } from './fetch-tv-programm.ts'
import { tvZeitFunde } from './lib/tv-zeit-abgleich.ts'

let fehler = 0
function gleich(text: string, ist: unknown, soll: unknown): void {
  const [a, b] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (a === b) return
  fehler++
  console.error(`FEHLER ${text}:\n  ist  ${a}\n  soll ${b}`)
}

const HEUTE = '2026-12-28'
const sendung = (zeit: string, nr?: number, mehr: Partial<TvSendung> = {}, tag = HEUTE): TvSendung =>
  ({ titleId: 900001, titel: 'Probe', sender: 'Sender A', start: `${tag}T${zeit}:00+01:00`, gesehenAm: tag, ...(nr === undefined ? {} : { staffelFolge: nr }), ...mehr }) as TvSendung
const termin = (time: string | undefined, episode?: number, mehr: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id: `${time}-${episode}`, titleId: 900001, name: 'Probe', platform: 'tv', sender: 'SENDER A', releaseType: 'weekly', date: HEUTE, time, episode, ...mehr }) as ReleaseEvent
const funde = (guide: TvSendung[], events: ReleaseEvent[], programm: TvSendung[] = []) => tvZeitFunde(guide, programm, events, HEUTE).map((f) => `${f.art}: ${f.text}`)

gleich('gleiche Uhrzeit, Sender in anderer Schreibung: nichts', funde([sendung('18:30', 5), sendung('18:55', 6)], [termin('18:30', 5), termin('18:55', 6)]), [])
gleich('ohne Uhrzeit (One Piece)', funde([sendung('18:30', 5)], [termin(undefined, 5)]), ['ohne Uhrzeit: Probe Folge 5 (Sender A 2026-12-28): Programm 18:30'])
gleich('fünf Minuten daneben (Black Clover)', funde([sendung('16:45', 5)], [termin('16:50', 5)]), ['andere Uhrzeit: Probe Folge 5 (Sender A 2026-12-28): Kalender 16:50, Programm 16:45'])
gleich('zweite Folge zur Zeit der ersten (Akame)', funde([sendung('20:55', 12), sendung('21:20', 13)], [termin('20:55', 12), termin('20:55', 13)]), ['andere Uhrzeit: Probe Folge 13 (Sender A 2026-12-28): Kalender 20:55, Programm 21:20'])
gleich('Termin fehlt: ganz, an diesem Tag, bei diesem Sender, bei diesem Titel, diese Folge', funde([sendung('20:45', 131)], []).concat(funde([sendung('20:45', 131)], [termin('20:45', 131, { date: '2026-12-29' }), termin('20:45', 131, { sender: 'B' }), termin('20:45', 131, { titleId: 900002 }), termin('20:45', 130)])), [
  'fehlt: Probe Folge 131 (Sender A 2026-12-28 20:45)',
  'fehlt: Probe Folge 131 (Sender A 2026-12-28 20:45)',
])
gleich('nur Fernsehtermine zählen', funde([sendung('20:45', 1)], [termin('20:45', 1, { platform: 'netflix' })]).length, 1)
gleich('Vergangenes bleibt ruhig, heute zählt', [funde([sendung('18:30', 5, {}, '2026-12-27')], []), funde([sendung('18:30', 5)], []).length], [[], 1])

/* Ohne belegte Nummer (Film, gezählte Sendetage) entscheidet die nächste Uhrzeit. */
gleich('Film ohne Nummer', [funde([sendung('20:15')], [termin('20:15')]), funde([sendung('20:15')], [termin('20:20')])], [[], ['andere Uhrzeit: Probe (Sender A 2026-12-28): Kalender 20:20, Programm 20:15']])
gleich('Sichtungen zählen selbst, die Nummer des Guides gilt dort nicht', funde([sendung('18:00', 214), sendung('18:25', 215)], [termin('18:00', 23, { sichtung: true }), termin('18:25', 24, { sichtung: true })]), [])
gleich('von mehreren Terminen der nächste, einer ohne Uhrzeit zuerst', [funde([sendung('20:15')], [termin('06:00'), termin('20:15'), termin('23:00')]), funde([sendung('20:15')], [termin('20:15'), termin(undefined, undefined)]).length], [[], 1])

/* Guide und Programmseite dürfen sich um zehn Minuten unterscheiden, jede der beiden Uhrzeiten gilt. */
gleich('Uhrzeit der Programmseite gilt', funde([sendung('12:55', 5)], [termin('12:50', 5)], [sendung('12:50')]), [])
gleich('zehn Minuten sind der gleiche Platz, elf nicht', [funde([sendung('12:55', 5)], [termin('12:45', 5)], [sendung('12:45')]).length, funde([sendung('12:55', 5)], [termin('12:44', 5)], [sendung('12:44')]).length], [0, 1])

/* Was nur die Programmseite nennt: abweichende Uhrzeit ja, Nachtwiederholung nein. */
gleich('Programmseite allein: gleich, daneben, ohne Uhrzeit', [funde([], [termin('21:15', 1)], [sendung('21:15')]), funde([], [termin('21:15', 1)], [sendung('21:20')]).length, funde([], [termin(undefined, 1)], [sendung('21:20')]).length], [[], 1, 1])
gleich('Programmseite allein: 45 Minuten gehören noch dazu, 46 sind eine andere Sendung', [funde([], [termin('21:15', 1)], [sendung('22:00')]).length, funde([], [termin('21:15', 1)], [sendung('22:01')]).length], [1, 0])
gleich('Programmseite allein: kein Termin ist kein Fund', funde([], [], [sendung('05:15')]), [])
gleich('Programmseite allein: verglichen wird mit dem nächsten Termin, zehn Stunden sind nicht nah', [funde([], [termin('06:00', 1), termin('21:10', 2)], [sendung('21:15')]).length, funde([], [termin('10:15', 1)], [sendung('20:20')]).length], [1, 0])
gleich('beide Quellen nennen den Platz: ein Fund, elf Minuten auseinander zwei', [funde([sendung('12:55', 5)], [termin(undefined, 5)], [sendung('12:45')]).length, funde([sendung('12:55', 5)], [termin(undefined, 5)], [sendung('12:44')]).length], [1, 2])
gleich('zwei Sendungen der Programmseite kurz nacheinander, beide im Kalender', funde([], [termin('17:10', 1), termin('17:35', 2)], [sendung('17:10'), sendung('17:35')]), [])

/* Tägliche Prüfung: eigene Wurzel, echter Prozess. */
const skript = join(dirname(fileURLToPath(import.meta.url)), 'check-tv-zeiten-bestand.ts')
const wurzel = mkdtempSync(join(tmpdir(), 'tv-zeiten-'))
const g = (titel: string, zeit: string, nr: number) => ({ sender: 'TOGGO plus', titel, tag: '2027-01-02', zeit, nr })
const tvEvent = (titleId: number, name: string, episode: number, time?: string) => ({ id: `${titleId}`, titleId, name, platform: 'tv', sender: 'TOGGO plus', releaseType: 'weekly', date: '2027-01-02', episode, ...(time ? { time } : {}) })
const titel = [900001, 900002, 900003].map((id) => ({ id, titleDe: `Kulisse ${id}`, format: 'TV', episodes: 200, streams: [] }))
const programmSeite = { a: { titleId: 900001, titel: 'x', sender: 'RTL', start: '2027-01-01T10:00:00+01:00', gesehenAm: '2027-01-01' } }
const guides = { 7: { geaendert: 'a', gelesenAm: '2026-12-28', montag: '2026-12-28', link: 'https://example.org/', sender: ['TOGGO plus'], eintraege: [g('Kulisse 900001', '20:45', 131), g('Kulisse 900002', '21:15', 1), g('Kulisse 900003', '13:50', 141)] } }
function laufe(events: unknown[], programm: unknown): string[] {
  for (const [pfad, inhalt] of [[join('data', 'tv-programm.json'), programm], [join('public', 'data', 'events.json'), events], [join('public', 'data', 'titles.json'), titel]] as const) {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  }
  const r = spawnSync(process.execPath, ['--import', 'tsx', skript, '--heute', '2026-12-28'], { cwd: join(dirname(skript), '..'), env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
  return `${r.status}\n${r.stdout.trimEnd()}`.split('\n')
}
try {
  gleich('Prüfung: je Art eine Zeile, Exit 0', laufe([tvEvent(900002, 'Kulisse 900002', 1, '21:10'), tvEvent(900003, 'Kulisse 900003', 141)], { guides, sendungen: programmSeite }), [
    '0',
    'TV-Zeiten: 4 kommende Sendungen gegen den Kalender gehalten, 3 Abweichungen',
    '  ⚠ WARNUNG TV-Termin fehlt (Programm gegen Kalender): 1: Kulisse 900001 Folge 131 (TOGGO plus 2027-01-02 20:45)',
    '  ⚠ WARNUNG TV-Termin ohne Uhrzeit (Programm gegen Kalender): 1: Kulisse 900003 Folge 141 (TOGGO plus 2027-01-02): Programm 13:50',
    '  ⚠ WARNUNG TV-Termin andere Uhrzeit (Programm gegen Kalender): 1: Kulisse 900002 Folge 1 (TOGGO plus 2027-01-02): Kalender 21:10, Programm 21:15',
    'VERSTÖSSE: 0',
  ])
  gleich('Prüfung: alles gleich, keine Warnung', laufe([tvEvent(900001, 'Kulisse 900001', 131, '20:45'), tvEvent(900002, 'Kulisse 900002', 1, '21:15'), tvEvent(900003, 'Kulisse 900003', 141, '13:50')], { guides, sendungen: programmSeite }), [
    '0',
    'TV-Zeiten: 4 kommende Sendungen gegen den Kalender gehalten, 0 Abweichungen',
    'VERSTÖSSE: 0',
  ])
  for (const [was, events, programm, zahlen] of [
    ['kein Kalender', [], { guides, sendungen: programmSeite }, '3 Sendungen aus TV-Guides, 1 aus Programmseiten, 0 TV-Termine'],
    ['kein Guide', [tvEvent(900001, 'K', 1, '20:45')], { sendungen: programmSeite }, '0 Sendungen aus TV-Guides, 1 aus Programmseiten, 1 TV-Termine'],
    ['keine Programmseite', [tvEvent(900001, 'K', 1, '20:45')], { guides }, '3 Sendungen aus TV-Guides, 0 aus Programmseiten, 1 TV-Termine'],
  ] as [string, unknown[], unknown, string][])
    gleich(`Prüfung: ${was}, nichts als geprüft behauptet`, laufe(events, programm), ['0', `  ⚠ WARNUNG TV-Zeiten: ${zahlen} gelesen, nichts verglichen`, 'VERSTÖSSE: 0'])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) {
  console.error(`check-tv-zeiten: ${fehler} Fehler`)
  process.exit(1)
}
console.log('check-tv-zeiten: ok')
