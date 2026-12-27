/**
 * Widerspruch oder zwei Sendungen (N151): Kulissen nach echten Zeilen der Anime2You-Lesung (Silvester-Filme 1077600/1079536/1081013/1088443, YAIBA
 * 1059480/1059541, TV-Guide 1066723/1088255). Dazu die Verdrahtung in Bau und Entwurf und die tägliche Prüfung als Prozess in einer Wegwerf-Wurzel.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Title } from '../shared/types.ts'
import { termineAusClaude } from './bau/claude-termine.ts'
import { mitWiderspruechen, type GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { hatSendezeit, sendungsSchluessel, widersprechende } from './lib/anime2you-widerspruch.ts'
import { ROOT, type readJson } from './lib/util.ts'

let verletzt = 0
const gleich = (name: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const url = (id: string): string => `https://www.anime2you.de/news/${id}/kulisse/`
/** Eine gelesene Zeile; das Zitat nennt Titel und Uhrzeit, `mehr` überschreibt. */
function zeile(artikelId: string, uhrzeit: string | null, mehr: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag {
  const titel = mehr.titel ?? 'Kikis kleiner Lieferservice'
  return {
    titel,
    art: 'start',
    plattform: 'tv',
    anbieter: null,
    sender: 'ProSieben MAXX',
    datum: '2026-12-31',
    uhrzeit,
    wochentage: null,
    wochentag: null,
    sprache: 'deutsch',
    folgen: null,
    zitat: `${uhrzeit} Uhr: »${titel}« Sprache: Deutsch`,
    unsicher: null,
    warnungen: [],
    artikelId,
    artikel: 'Kulisse',
    quelle: url(artikelId),
    veroeffentlicht: '2026-12-23',
    gelesenAm: '2026-12-23',
    ...mehr,
  }
}
/** Je Zeile die Uhrzeiten, denen sie widerspricht („–“ ohne Warnung). */
const streit = (...liste: GespeicherterVorschlag[]): string[] =>
  mitWiderspruechen(liste).map((v) => {
    const w = v.warnungen.find((x) => x.startsWith('Uhrzeit widerspricht'))
    return w ? [...w.matchAll(/\d{2}:\d{2}/g)].map((m) => m[0]).join('+') : '–'
  })

console.log('\nTag und Sender')
gleich('Silvester: Erstsendung am 24.12., Zeile ohne Tag und ProSieben FUN sperren den 31.12. nicht', streit(
  zeile('900001', '09:10', { datum: '2026-12-24' }),
  zeile('900002', '07:30', { zitat: '09:10 Uhr: »Kikis kleiner Lieferservice« Wiederholung: 31. Dezember 2026 um 07:30 Uhr' }),
  zeile('900003', '08:00', { datum: null }),
  zeile('900004', '18:35', { datum: null, sender: 'ProSieben FUN' }),
), ['–', '–', '–', '–'])
gleich('zwei Sender am selben Tag sind zwei Sendungen', streit(zeile('900001', '20:15'), zeile('900002', '22:10', { sender: 'ProSieben FUN' }), zeile('900003', '20:15')), ['–', '–', '–'])
gleich('gleicher Sender, gleicher Tag, andere Zeit: beide gesperrt, auch bei anderer Schreibung', streit(zeile('900001', '18:25'), zeile('900002', '18:30', { sender: 'Pro-Sieben Maxx' }), zeile('900003', '18:25')), ['18:30', '18:25+18:25', '18:30'])
gleich('anderer Titel oder gleicher Artikel: kein Widerspruch', streit(zeile('900001', '18:25'), zeile('900001', '19:25'), zeile('900002', '18:30', { titel: 'Ponyo' })), ['–', '–', '–'])

console.log('\nZweimal am selben Tag')
const zweimal = [zeile('900001', '09:50'), zeile('900001', '20:15')]
gleich('ein Artikel nennt beide Sendungen, der andere nur eine', streit(...zweimal, zeile('900002', '20:15'), zeile('900003', '09:50')), ['–', '–', '–', '–'])
gleich('die dritte Uhrzeit nennt nur ein Artikel: gesperrt', streit(...zweimal, zeile('900002', '20:25')), ['20:25', '20:25', '09:50+20:15'])
gleich('die zweite Uhrzeit des Artikels gilt einem anderen Tag: gesperrt', streit(zeile('900001', '09:50'), zeile('900001', '20:15', { datum: '2027-01-01' }), zeile('900002', '20:15')), ['20:15', '–', '09:50'])

console.log('\nTV-Guide: Wochentag ohne Datum')
const guide = (veroeffentlicht: string, wochentage: string) => zeile('900009', '18:30', { datum: null, wochentage, veroeffentlicht })
const gegenGuide = (veroeffentlicht: string, wochentage: string): string[] => streit(zeile('900001', '18:25', { datum: '2026-11-05' }), guide(veroeffentlicht, wochentage))
gleich('„Donnerstag und Freitag“ in der Woche des 05.11. (Donnerstag): gesperrt', gegenGuide('2026-11-02', 'Donnerstag und Freitag'), ['18:30', '18:25'])
gleich('„Montag bis Freitag“ schließt den Donnerstag ein', gegenGuide('2026-11-01', 'Montag bis Freitag'), ['18:30', '18:25'])
gleich('anderer Wochentag derselben Woche: zwei Sendungen', gegenGuide('2026-11-02', 'Freitag'), ['–', '–'])
gleich('am Tag des Artikels und sieben Tage danach gilt er noch', [gegenGuide('2026-11-05', 'Donnerstag'), gegenGuide('2026-10-29', 'Donnerstag')], [['18:30', '18:25'], ['18:30', '18:25']])
gleich('acht Tage danach und einen Tag davor nicht mehr', [gegenGuide('2026-10-28', 'Donnerstag'), gegenGuide('2026-11-06', 'Donnerstag')], [['–', '–'], ['–', '–']])

console.log('\nFolgen')
const folge = (a: string, b: string, zeit = '18:55'): string[] => streit(zeile('900001', '18:30', { folgen: a }), zeile('900002', zeit, { folgen: b }))
gleich('andere Folge: zwei Sendungen', [folge('780', '781'), folge('781', '780'), folge('1 bis 3', '4'), folge('8', '6 und 7'), folge('20–24', '25'), folge('8–9', '7')], [['–', '–'], ['–', '–'], ['–', '–'], ['–', '–'], ['–', '–'], ['–', '–']])
gleich('gleiche oder unbekannte Folge: gesperrt', [folge('780–877', '780'), folge('1-3', '3'), folge('3', '1-3'), folge('zwölf', '13'), folge('Filme 4-6', '7')], Array(5).fill(['18:55', '18:30']))
gleich('14 Minuten auseinander ist es dieselbe Sendung, 15 Minuten nicht', [folge('24', '12', '18:44'), folge('24', '12', '18:45')], [['18:44', '18:30'], ['–', '–']])

console.log('\nWiederholung am selben Tag')
const erneut = (zitat: string, zeit: string, erste = zeile('900001', '09:50')): string[] => streit(erste, zeile('900002', zeit, { zitat }))
gleich('zwei Stunden später als Wiederholung: zwei Sendungen; knapp darunter gesperrt', [erneut('Um 11:50 Uhr als Wiederholung', '11:50'), erneut('Um 11:49 Uhr als Wiederholung', '11:49')], [['–', '–'], ['11:49', '09:50']])
gleich('„Wiederholung: 7:30 Uhr“ und „Wiederholung vom … um …“', [erneut('Wiederholung: 7:30 Uhr', '07:30'), erneut('Hinweis: Wiederholung vom 24. Dezember um 09:10 Uhr', '20:15')], [['–', '–'], ['–', '–']])
gleich('die Wiederholung im Zitat ist eine andere Zeit: die Zeile selbst ist die Erstsendung', erneut('20:15 Uhr: »Kiki« Wiederholung: 1. Januar um 01:50 Uhr', '20:15'), ['20:15', '09:50'])
gleich('beide Zeilen meinen die Wiederholung', erneut('als Wiederholung', '20:15', zeile('900001', '09:50', { zitat: 'als Wiederholung' })), ['20:15', '09:50'])

console.log('\nStream, Disc, Aktion')
const stream = (id: string, zeit: string, mehr: Partial<GespeicherterVorschlag> = {}) => zeile(id, zeit, { plattform: 'crunchyroll', anbieter: 'Crunchyroll', sender: null, ...mehr })
gleich('Stream: gleicher Anbieter gesperrt, auch wenn der Artikel ihn anders schreibt; anderer Anbieter nicht', streit(stream('900001', '17:00'), stream('900002', '18:00', { anbieter: 'Crunchyroll DE' }), stream('900003', '19:00', { plattform: 'netflix', anbieter: 'Netflix' })), ['18:00', '17:00', '–'])
gleich('Stream: Originalton und deutsche Fassung sind zwei Starts', streit(stream('900001', '16:00', { sprache: 'omu' }), stream('900002', '17:00')), ['–', '–'])
gleich('Stream: „deutsch+omu“ und „unklar“ können dieselbe Fassung meinen', [streit(stream('900001', '16:00', { sprache: 'deutsch+omu' }), stream('900002', '17:00')), streit(stream('900001', '16:00', { sprache: 'omu' }), stream('900002', '17:00', { sprache: 'unklar' }))], [['17:00', '16:00'], ['17:00', '16:00']])
const prime = (id: string, zeit: string, kanal?: string) => stream(id, zeit, { plattform: 'primevideo', anbieter: 'Prime Video', ...(kanal ? { kanal } : {}) })
gleich('Prime: zwei Kanäle sind zwei Wege, ein unbekannter Kanal nicht', [streit(prime('900001', '16:00', 'ADN'), prime('900002', '17:00', 'Aniverse')), streit(prime('900001', '16:00', 'ADN'), prime('900002', '17:00'))], [['–', '–'], ['17:00', '16:00']])
gleich('Anbieter außerhalb des Datenmodells zählt mit Namen', [streit(stream('900001', '16:00', { plattform: null, anbieter: 'A' }), stream('900002', '17:00', { plattform: null, anbieter: 'B' })), streit(stream('900001', '16:00', { plattform: null, anbieter: 'A' }), stream('900002', '17:00', { plattform: null, anbieter: 'a' }))], [['–', '–'], ['17:00', '16:00']])
gleich('Disc und Aktion haben keine Sendezeit', [streit(stream('900001', '16:00', { plattform: 'disc' }), stream('900002', '17:00', { plattform: 'disc' })), streit(stream('900001', '23:59', { art: 'aktion' }), stream('900002', '17:00')), streit(zeile('900001', null), zeile('900002', '17:00'))], [['–', '–'], ['–', '–'], ['–', '–']])

console.log('\nGespeicherte Warnungen')
const ALT = 'Uhrzeit widerspricht 18:35 (Artikel 1081013) – gegenlesen'
const NAME = 'sender „ProSieben MAXX“ steht nur im Artikeltext, nicht im Zitat – gegenlesen'
gleich('eine überholte fällt weg, die übrigen bleiben', mitWiderspruechen([zeile('900001', '07:30', { warnungen: [NAME, ALT] })])[0]!.warnungen, [NAME])
const echt = mitWiderspruechen([zeile('900001', '18:25', { warnungen: [ALT, NAME] }), zeile('900002', '18:30')])
gleich('eine echte steht einmal mit Uhrzeit und Artikel, auch nach dem zweiten Lauf', [echt[0]!.warnungen, mitWiderspruechen(echt)[0]!.warnungen], Array(2).fill([NAME, 'Uhrzeit widerspricht 18:30 (Artikel 900002) – gegenlesen']))

console.log('\nBausteine')
const prosieben = zeile('900001', '18:25')
gleich('sendungsSchluessel: Titel, Weg und Sender ohne Schreibweise', [sendungsSchluessel(prosieben), sendungsSchluessel(prime('900001', '18:25'))], ['kikiskleinerlieferservice|tv|prosiebenmaxx', 'kikiskleinerlieferservice|primevideo|'])
gleich('hatSendezeit: nur Zeilen mit Uhrzeit, keine Disc, keine Aktion', [prosieben, zeile('900001', null), stream('900001', '16:00', { plattform: 'disc' }), stream('900001', '23:59', { art: 'aktion' })].map(hatSendezeit), [true, false, false, false])
gleich('widersprechende: genau die Zeilen mit anderer Uhrzeit am selben Tag', widersprechende(prosieben, [prosieben, zeile('900002', '18:25'), zeile('900003', '18:30'), zeile('900004', '18:35', { datum: '2027-01-01' })]).map((w) => w.artikelId), ['900003'])

console.log('\nBau')
const film = { id: 900512, titleDe: 'Kikis kleiner Lieferservice', format: 'MOVIE', jpYear: 1989 } as Title
const bau = (...v: GespeicherterVorschlag[]): (string | undefined)[] =>
  termineAusClaude(new Map([[film.id, film]]), [], ((pfad: string, leer: unknown) => (pfad.includes('anime2you-extraktion') ? { gelesen: {}, vorschlaege: v } : leer)) as typeof readJson).releases.map((r) => `${r.schedule.firstEpisodeDate} ${r.schedule.time}`)
gleich('Silvester mit gespeicherter alter Warnung wird Termin', bau(zeile('900001', '07:30', { warnungen: [NAME, ALT] })), ['2026-12-31 07:30'])
gleich('zwei Artikel, zwei Uhrzeiten: kein Termin', bau(zeile('900001', '18:25'), zeile('900002', '18:30')), [])

console.log('\nEntwurf und tägliche Prüfung')
const hier = dirname(fileURLToPath(import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'a2y-gesperrt-'))
function laufe(skript: string, vorschlaege: GespeicherterVorschlag[], releases: unknown[], ...args: string[]): string[] {
  for (const [pfad, inhalt] of [[join('data', 'proposals', 'anime2you-extraktion.json'), { gelesen: {}, vorschlaege }], [join('public', 'data', 'releases.json'), releases]] as const) {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  }
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  const r = spawnSync(process.execPath, ['--import', 'tsx', join(hier, skript), ...args], { cwd: ROOT, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
  return `${r.status}\n${r.stdout.trimEnd()}`.split('\n')
}
const paar = (titel: string, tag: string, mehr: Partial<GespeicherterVorschlag> = {}) => [zeile('900011', '18:25', { titel, datum: tag, ...mehr }), zeile('900012', '18:30', { titel, datum: tag, unsicher: 'offen', ...mehr })]
const termin = (name: string, mehr: Record<string, unknown> = {}) => ({ name, platform: 'tv', sender: 'Pro-Sieben Maxx', schedule: { firstEpisodeDate: '2027-01-10' }, sources: ['https://example.org/'], ...mehr })
const pruefung = (vorschlaege: GespeicherterVorschlag[], releases: unknown[]): string[] => laufe('check-anime2you-gesperrt-bestand.ts', vorschlaege, releases, '--heute', '2027-01-10')
try {
  const zeilen = [
    ...paar('Offen', '2027-01-10'),
    ...paar('Vorbei', '2027-01-09'),
    ...paar('Eingetragen', '2027-01-10'),
    ...paar('Anderer Sender', '2027-01-10'),
    ...paar('Anderer Tag', '2027-01-10'),
    zeile('900013', '20:00', { titel: 'Frei', datum: '2027-01-10', warnungen: [ALT] }),
    zeile('900014', '16:00', { titel: 'Falscher Wochentag', datum: '2027-01-10', plattform: 'crunchyroll', sender: null, warnungen: ['2027-01-10 ist ein Sonntag, das Zitat nennt andere Wochentage – gegenlesen', NAME] }),
  ]
  const text = (titel: string) => `900011 „${titel}“ (ProSieben MAXX 2027-01-10 18:25: Uhrzeit widerspricht 18:30 (Artikel 900012) – gegenlesen)`
  gleich('Prüfung nennt jeden kommenden gesperrten Termin ohne Eintrag', pruefung(zeilen, [termin('Eingetragen: Staffel 2'), termin('Anderer Sender', { sender: 'RTL ZWEI' }), termin('Anderer Tag', { schedule: { firstEpisodeDate: '2027-01-11' } })]), [
    '0',
    'Gesperrte Anime2You-Termine ab 2027-01-10: 4 offen',
    `  ⚠ WARNUNG Anime2You-Termin gesperrt (Artikel lesen, richtige Angabe von Hand eintragen): 4: ${[text('Offen'), text('Anderer Sender'), text('Anderer Tag')].join(', ')}, 900014 „Falscher Wochentag“ (crunchyroll 2027-01-10 16:00: 2027-01-10 ist ein Sonntag, das Zitat nennt andere Wochentage – gegenlesen)`,
    'VERSTÖSSE: 0',
  ])
  gleich('ein Eintrag mit demselben Artikel erledigt den Fund auch unter anderem Namen, an anderem Anbieter nicht', [pruefung(paar('Offen', '2027-01-10'), [termin('Anders', { sources: [url('900011').slice(0, -1)] })])[1], pruefung(paar('Offen', '2027-01-10'), [termin('Offen', { platform: 'joyn' })])[1]], ['Gesperrte Anime2You-Termine ab 2027-01-10: 0 offen', 'Gesperrte Anime2You-Termine ab 2027-01-10: 1 offen'])
  const viele = Array.from({ length: 22 }, (_, i) => zeile(`9001${i + 10}`, '16:00', { titel: `Titel ${i}`, datum: '2027-01-10', warnungen: ['2027-01-10 ist ein Sonntag, …'] }))
  const lang = pruefung(viele, [termin('X')])[2]!
  gleich('nach zwanzig Funden nur noch die Zahl', [lang.includes(': 22: '), lang.includes('„Titel 19“'), lang.includes('„Titel 20“'), lang.endsWith(', … +2')], [true, true, false, true])
  gleich('ohne Termine wird nichts als geprüft behauptet', pruefung(zeilen, [])[1], `  ⚠ WARNUNG Gesperrte Anime2You-Termine: ${zeilen.length} Vorschläge und 0 Termine gelesen, nichts geprüft`)
  const yaml = join(wurzel, 'entwurf.yaml')
  laufe('anime2you-entwurf.ts', [zeile('900001', '07:30', { warnungen: [ALT] }), ...paar('Offen', '2027-01-10')], [], '--ausgabe', yaml)
  gleich('Entwurf: überholte Warnung sperrt nicht, echte sperrt', readFileSync(yaml, 'utf8').match(/^- slug: .*/gm), ['- slug: kikis-kleiner-lieferservice-prosieben-maxx'])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nWiderspruch oder zwei Sendungen: alle Zusicherungen erfüllt')
