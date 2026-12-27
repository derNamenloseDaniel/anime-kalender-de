/**
 * Tag einer TV-Programmzeile (N135): Kulisse nach dem Silvester-Artikel (Anime2You 1079536, gekürzt), dazu die Fälle, in denen es keinen Tag geben darf,
 * und die tägliche Prüfung `check-tv-zeile-ohne-tag-bestand.ts` als Prozess in einer Wegwerf-Wurzel.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pruefeVorschlag } from './lib/anime2you-vorschlag.ts'
import { unbelastbarGrund } from './lib/anime2you-entwurf.ts'
import { tagDerProgrammzeile } from './lib/anime2you-tagzeile.ts'
import { istTvZeileOhneTag } from './lib/anime2you-tv-ohne-tag.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { ROOT } from './lib/util.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}
const gleich = (name: string, ist: unknown, soll: unknown): void => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), ist)

const block = (zeile: string, zusatz: string): string => `${zeile}\nLaufzeit: 103 Minuten\nSprache: Deutsch\n${zusatz}\nStream: Joyn (nach TV-Ausstrahlung)\nHandlung:\nEtwas passiert.`
const KIKI = '07:30 Uhr: »Kikis kleiner Lieferservice«'
const MARY = '18:15 Uhr: »Mary und die Blume der Hexen«'
const SILVESTER = [
  'ProSieben MAXX',
  '2. Dezember 2026 um 17:55 Uhr',
  'Sender wiederholt fünf der an Heiligabend ausgestrahlten Ghibli-Filme.',
  'Am 31. Dezember 2026 geht es bereits um 07:30 Uhr mit »Kikis kleiner Lieferservice« los.',
  'Anime-Filme am 31. Dezember 2026:',
  KIKI,
  MARY,
  block(KIKI, 'Hinweis: Wiederholung vom 24. Dezember 2026 um 09:10 Uhr'),
  block(MARY, 'Wiederholung: 1. Januar 2027 um 00:00 Uhr'),
].join('\n')
const UEBERSCHRIFT = 'ProSieben MAXX zeigt sieben Anime-Filme an Silvester 2026'
const zitatVon = (text: string, zeile: string): string => {
  const ab = text.lastIndexOf(zeile)
  return text.slice(ab, text.indexOf('Sprache: Deutsch', ab) + 'Sprache: Deutsch'.length)
}
const lies = (text: string, zeile: string, mehr: Record<string, unknown> = {}, titel = UEBERSCHRIFT) => {
  const [, uhrzeit, name] = /^(\d{2}:\d{2}) Uhr:\s*»([^«]+)«/.exec(zeile)!
  const roh = { titel: name, zitat: zitatVon(text, zeile), art: 'start', sprache: 'deutsch', plattform: 'tv', datum: null, uhrzeit, anbieter: null, sender: 'ProSieben MAXX', wochentage: null, folgen: null, unsicher: null, ...mehr }
  return pruefeVorschlag(roh, { text, titel, veroeffentlicht: '2026-12-02' })
}
const tag = (r: ReturnType<typeof lies>): string => ('ok' in r ? (r.ok.datum ?? 'ohne') : r.grund)

/* Der Anlass: beide Zeilen tragen den Tag der Liste, nicht den aus „Wiederholung“. */
gleich('Silvester: Tag aus der Datumszeile', [KIKI, MARY].map((z) => tag(lies(SILVESTER, z))), ['2026-12-31', '2026-12-31'])
const kiki = lies(SILVESTER, KIKI)
pruefe('Silvester: die Zeile ist belastbar, mit Wochentag und Vermerk', 'ok' in kiki && unbelastbarGrund(kiki.ok as GespeicherterVorschlag) === undefined && kiki.ok.wochentag === 'Donnerstag' && kiki.ok.warnungen.includes('Tag 2026-12-31 aus der Datumszeile über der Programmzeile'), kiki)
gleich('ein Tag des Modells aus „Wiederholung“ weicht der Datumszeile', [tag(lies(SILVESTER, KIKI, { datum: '2026-12-24' })), tag(lies(SILVESTER, MARY, { datum: '2027-01-01' }))], ['2026-12-31', '2026-12-31'])

/* Ohne eindeutigen Tag bleibt die Zeile ohne Tag. */
const liste = (kopf: string, zeilen: string[] = [KIKI, MARY]): string => ['ProSieben MAXX', kopf, ...zeilen, block(KIKI, 'Hinweis: neu'), block(MARY, 'Hinweis: neu')].join('\n')
const ohne = (text: string, titel = 'Filme im TV', zeile = KIKI) => tag(lies(text, zeile, {}, titel))
gleich('Datumszeilen', ['24. Dezember 2026:', 'Donnerstag, 31. Dezember', 'Programm an Silvester:', 'ab Freitag, 15. Januar:'].map((k) => ohne(liste(k))), ['2026-12-24', '2026-12-31', '2026-12-31', '2027-01-15'])
gleich('kein Tag: Spanne, zwei Tage, Takt, „heute“, Plan ohne Datum', [
  'Vom 24. bis 26. Dezember:', 'Am 24. und 31. Dezember:', 'Am 24. Dezember und am 31. Dezember:', 'Freitags ab dem 4. Dezember:', 'Heutiges Programm am 4. Dezember:', 'Freitags um 20:15 Uhr:',
].map((k) => ohne(liste(k), 'Filme an Silvester')), Array(6).fill('ohne'))
gleich('nach Mitternacht: nur die Zeilen davor', [ohne(liste('Am 31. Dezember:', [MARY, KIKI])), ohne(liste('Am 31. Dezember:', [MARY, KIKI]), 'Filme', MARY)], ['ohne', '2026-12-31'])
const zweiTage = liste('Am 24. Dezember:', [KIKI, 'Am 31. Dezember:', KIKI, MARY])
gleich('dieselbe Zeile an zwei Tagen ist nicht eindeutig, die andere schon', [ohne(zweiTage), ohne(zweiTage, 'Filme', MARY)], ['ohne', '2026-12-31'])

/* Ohne Datumszeile: nur der einzige Tag des Artikels, genannt in Überschrift oder Einleitung. */
const ohneKopf = (...oben: string[]): string => liste(['Das Programm im Überblick.', ...oben, 'Die Filme:'].join('\n'))
gleich('einziger Tag aus Überschrift oder Einleitung', [ohne(ohneKopf(), 'Anime an Silvester'), ohne(ohneKopf('Am 31. Dezember läuft Anime.'))], ['2026-12-31', '2026-12-31'])
gleich('nicht eindeutig: zweiter Tag, „morgen“, gar keiner, Tag nur unter der Liste', [
  ohne(ohneKopf('An Heiligabend lief mehr.'), 'Anime an Silvester'),
  ohne(ohneKopf('Schon morgen geht es los.'), 'Anime an Silvester'),
  ohne(ohneKopf()),
  ohne(`${ohneKopf()}\nStand 3. Januar`),
  ohne(`${ohneKopf()}\nStand 3. Januar\nMehr zum Thema.`),
  ohne(ohneKopf('Die Serie läuft täglich.'), 'Anime an Silvester'),
], Array(6).fill('ohne'))

/* Block ohne kompakte Liste: nur die Datumszeile unmittelbar darüber. */
const nurBlock = (...davor: string[]): string => ['ProSieben MAXX', ...davor, block(KIKI, 'Hinweis: neu')].join('\n')
gleich('Block ohne Liste: Datumszeile direkt darüber, sonst keiner', [ohne(nurBlock('Am 31. Dezember:')), ohne(nurBlock('Am 31. Dezember:', 'Ein Satz dazwischen.'))], ['2026-12-31', 'ohne'])
gleich('gleiche Uhrzeit zweier Zeilen ist kein Sprung über Mitternacht', ohne(liste('Am 31. Dezember:', ['07:30 Uhr: »Anderes«', KIKI])), '2026-12-31')
const einstellig = liste('Am 31. Dezember:', ['7:30 Uhr: »Kikis kleiner Lieferservice«'])
gleich('einstellige Stunde im Artikel', tagDerProgrammzeile({ zitat: '7:30 Uhr: »Kikis kleiner Lieferservice«', uhrzeit: '07:30' }, { text: einstellig, veroeffentlicht: '2026-12-02' }), '2026-12-31')

gleich('die Meldungszeile „… um 17:55 Uhr“ ist kein zweiter Tag', ohne(ohneKopf('2. Dezember 2026 um 17:55 Uhr'), 'Anime an Silvester'), '2026-12-31')
gleich('Kopf mit Wochentag, aber ohne Datum: kein Tag von anderswo', ohne(liste('Am Freitag:'), 'Anime an Silvester'), 'ohne')
gleich('steht die Sendung auch ohne Tag in einer Liste, ist sie nicht eindeutig', ohne(liste('Am 31. Dezember:', [KIKI, 'Am Freitag:', KIKI])), 'ohne')

/* Riegel an der Zeile selbst. */
const mitHinweis = zitatVon(SILVESTER, KIKI).concat('\nHinweis: Wiederholung vom 24. Dezember 2026 um 09:10 Uhr')
gleich('die Uhrzeit muss die der Zeile sein', tag(lies(SILVESTER, KIKI, { zitat: mitHinweis, uhrzeit: '09:10' })), 'ohne')
gleich('nur TV-Zeilen mit passender Uhrzeit', [tag(lies(SILVESTER, KIKI, { art: 'ankuendigung' })), tag(lies(SILVESTER, KIKI, { plattform: 'joyn', sender: null, anbieter: 'Joyn' })), tag(lies(SILVESTER, KIKI, { uhrzeit: null }))], ['ohne', 'ohne', 'ohne'])
const doppelt = `${KIKI}\n${MARY}`
gleich('Zitat mit zwei Sendungen oder mit Vortext: kein Tag', [doppelt, `Filme am 31. Dezember 2026:\n${KIKI}`].map((zitat) => tag(lies(SILVESTER, KIKI, { zitat, sprache: 'unklar' }))), ['ohne', 'ohne'])

/* Die Bausteine einzeln: Überschrift fehlt, Zeile der Prüfung ohne Art. */
gleich('tagDerProgrammzeile ohne Überschrift: die Datumszeile reicht', tagDerProgrammzeile({ zitat: KIKI, uhrzeit: '07:30' }, { text: SILVESTER, veroeffentlicht: '2026-12-02' }), '2026-12-31')
const probe = { plattform: 'tv', sender: 'S', uhrzeit: '07:30', datum: null, wochentage: null, art: 'folgen' } as GespeicherterVorschlag
gleich('istTvZeileOhneTag: Programmzeile ja, Termin-Art „kino“ nein', [istTvZeileOhneTag(probe), istTvZeileOhneTag({ ...probe, art: 'kino' })], [true, false])

/* Tägliche Prüfung: eigene Wurzel, echter Prozess. */
const skript = join(dirname(fileURLToPath(import.meta.url)), 'check-tv-zeile-ohne-tag-bestand.ts')
const url = 'https://www.anime2you.de/news/900001/kulisse/'
const zeile = (titel: string, mehr: Partial<GespeicherterVorschlag> = {}) => ({ titel, artikelId: '900001', quelle: url, plattform: 'tv', sender: 'ProSieben MAXX', uhrzeit: '07:30', datum: null, wochentage: null, art: 'start', gelesenAm: '2027-01-05', veroeffentlicht: '2027-01-05', ...mehr })
const vorschlaege = [
  zeile('Fehlt A'),
  zeile('Nachgetragen', { uhrzeit: '09:00' }),
  zeile('Fehlt B', { uhrzeit: '11:00', art: 'folgen' }),
  zeile('Altbestand', { gelesenAm: '2026-12-27' }),
  zeile('Erster neuer Tag', { gelesenAm: '2026-12-28', veroeffentlicht: '2026-12-21' }),
  zeile('Zu alt', { veroeffentlicht: '2026-12-20' }),
  zeile('Wochenplatz', { wochentage: 'Freitag' }),
  zeile('Mit Tag', { datum: '2027-01-08' }),
  zeile('Ohne Sender', { sender: null }),
  zeile('Ohne Uhrzeit', { uhrzeit: null }),
  zeile('Pause', { art: 'pause' }),
  zeile('Stream', { plattform: 'joyn' }),
]
const eintrag = (mehr: Record<string, unknown>) => ({ platform: 'tv', sender: 'Pro-Sieben Maxx', schedule: { time: '09:00' }, sources: [url.slice(0, -1)], ...mehr })
const wurzel = mkdtempSync(join(tmpdir(), 'tv-ohne-tag-'))
function laufe(releases: unknown[]): string {
  for (const [pfad, inhalt] of [[join('data', 'proposals', 'anime2you-extraktion.json'), { gelesen: {}, vorschlaege }], [join('public', 'data', 'releases.json'), releases]] as const) {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  }
  const r = spawnSync(process.execPath, ['--import', 'tsx', skript, '--heute', '2027-01-20'], { cwd: ROOT, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
  return `${r.status}\n${r.stdout.trim()}`
}
try {
  gleich('Prüfung: nennt die offenen Zeilen mit Artikelnummer, Altbestand nur als Zahl', laufe([eintrag({}), eintrag({ sender: 'RTL ZWEI', schedule: { time: '07:30' } }), eintrag({ schedule: { time: '11:00' }, sources: ['https://example.org/'] })]).split('\n'), [
    '0',
    'TV-Zeilen ohne Tag: 3 offen, 1 im Altbestand (gelesen bis 2026-12-27, nicht erneut gemeldet)',
    'TV-Serien mit Sendetakt ohne Eintrag: 0 offen',
    '  ⚠ WARNUNG TV-Zeile ohne Tag (Artikel lesen, Termin von Hand nachtragen): 3: 900001 „Fehlt A“ (ProSieben MAXX 07:30), 900001 „Fehlt B“ (ProSieben MAXX 11:00), 900001 „Erster neuer Tag“ (ProSieben MAXX 07:30)',
    'VERSTÖSSE: 0',
  ])
  gleich('Prüfung: ohne Termine wird nichts als geprüft behauptet', laufe([]).split('\n')[1], `⚠ WARNUNG TV-Zeilen ohne Tag: ${vorschlaege.length} Vorschläge und 0 Termine gelesen, nichts geprüft`)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) process.exit(1)
