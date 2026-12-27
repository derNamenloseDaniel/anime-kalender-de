/**
 * Zusicherungen zu TV-, Stream- und Kino-Zeilen, die keinen Titel fanden (N155, 27.12.2026): Filmnamen (`lib/anime2you-filmname.ts`), Staffeln beim Streaming
 * (`lib/anime2you-stream-staffel.ts`) und Fernsehserien ohne Eintrag (`lib/anime2you-tv-serie.ts`). Titel und Zitate sind echte Zeilen aus
 * `data/proposals/anime2you-extraktion.json`, die Titel des Bestands mit ihren Kennungen, Namen und Folgenzahlen nachgebaut; Kennungen ab 900000 sind erdacht.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { filmKurznamen, filmSchreibweise } from './lib/anime2you-filmname.ts'
import { folgenGleich, streamStaffel } from './lib/anime2you-stream-staffel.ts'
import { istTvSerieMitTakt, tvSerienOhneEintrag } from './lib/anime2you-tv-serie.ts'
import { uebernahmeAus } from './lib/anime2you-uebernahme.ts'
import { ROOT } from './lib/util.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const titel = (id: number, format: string, episodes: number | undefined, titleDe: string, titleEn?: string, extra: Partial<Title> = {}): Title => ({ id, format, episodes, titleDe, titleEn, jpYear: 2020, ...extra }) as Title
const DANMACHI = 'DanMachi: Is It Wrong to Try to Pick Up Girls in a Dungeon?'
const bestand: Title[] = [
  titel(1029, 'MOVIE', 1, 'Tränen der Erinnerung: Only Yesterday', 'Only Yesterday'),
  titel(585, 'MOVIE', 1, 'Stimme des Herzens: Whisper of the Heart', 'Whisper of the Heart'),
  titel(512, 'MOVIE', 1, 'Kikis kleiner Lieferservice', 'Kiki’s Delivery Service'),
  titel(235, 'TV', 1000, 'Detektiv Conan', 'Case Closed'),
  titel(169754, 'MOVIE', 1, 'Detektiv Conan: Das 1-Million-Dollar-Pentagramm', 'Detective Conan: The Million-dollar Pentagram'),
  titel(900101, 'MOVIE', 1, 'Detektiv Conan: Das 2-Million-Dollar-Pentagramm'),
  /* Kurzname einer Reihe, kein Film: eine Serie oder ein zweiter Film beginnt genauso. */
  titel(101167, 'TV', 13, `${DANMACHI} Familia Myth`),
  titel(101166, 'MOVIE', 1, 'Is It Wrong: Arrow of the Orion', 'Arrow of the Orion'),
  titel(900102, 'TV', 12, 'Is It Wrong Again'),
  titel(900103, 'TV', 12, 'Is It Wrong'),
  titel(20919, 'MOVIE', 1, 'Project Itoh: Genocidal Organ', 'Genocidal Organ'),
  titel(20932, 'MOVIE', 1, 'Project Itoh: Harmony', 'Harmony'),
  titel(20709, 'MOVIE', 1, 'Sarusuberi: Miss Hokusai', 'Miss Hokusai'),
  /* Eine Serie mit angehängtem Originalnamen: der Kurzname gilt nur für Filme. */
  titel(900104, 'TV', 12, 'Garten der Lichter: Garden of Lights', 'Garden of Lights'),
  /* Der hintere Teil ist kein weiterer Name des Films. */
  titel(900105, 'MOVIE', 1, 'Wächter der Zeit: Aufbruch ins Morgen', 'Guardians of Time'),
  titel(101165, 'TV', 12, 'Goblin Slayer', undefined, { franchiseId: 101165 }),
  titel(108623, 'MOVIE', 1, 'Goblin Slayer: Goblin’s Crown', undefined, { franchiseId: 101165 }),
  titel(129188, 'TV', 12, 'Goblin Slayer 2', 'GOBLIN SLAYER II', { jpYear: 2023, franchiseId: 101165 }),
  titel(186497, 'TV', 14, 'The Ramparts of Ice', 'The Ramparts of Ice', { jpYear: 2026 }),
  titel(213805, 'TV', 13, 'The Ramparts of Ice: Staffel 2', 'The Ramparts of Ice Season 2', { jpYear: 2026, franchiseId: 186497 }),
  titel(154, 'TV', 64, 'Shaman King'),
  titel(33, 'TV', 25, 'Berserk'),
  titel(97643, 'TV', 12, 'Berserk 2', undefined, { franchiseId: 33 }),
  titel(1735, 'TV', 500, 'Naruto Shippuden'),
  titel(900109, 'TV', 12, 'Der lange Weg nach Ham'),
  /* Beide Staffeln tragen denselben deutschen Namen (wie Mushoku Tensei). */
  titel(900120, 'TV', 12, 'Nebelwald', 'Misty Forest'),
  titel(900121, 'TV', 10, 'Nebelwald', 'Misty Forest Season 2', { franchiseId: 900120 }),
]

const lesung = (plattform: string, name: string, zitat: string, datum: string, extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag => ({
  titel: name,
  zitat,
  art: 'start',
  sprache: 'deutsch+omu',
  plattform: plattform as GespeicherterVorschlag['plattform'],
  datum,
  uhrzeit: null,
  anbieter: null,
  sender: plattform === 'tv' ? 'ProSieben MAXX' : null,
  wochentage: null,
  folgen: null,
  unsicher: null,
  wochentag: null,
  warnungen: [],
  artikelId: '1088443',
  artikel: 'Ghibli-Marathon',
  quelle: 'https://www.anime2you.de/news/1088443/prosieben-maxx-heiligabend-ghibli-marathon/',
  veroeffentlicht: '2026-12-21',
  gelesenAm: '2026-12-21',
  ...extra,
})
const lauf = (v: GespeicherterVorschlag, vorhanden: Release[] = []) => uebernahmeAus({ vorschlaege: [v], titel: bestand, vorhanden, heute: '2026-12-27' })
const ergebnis = (v: GespeicherterVorschlag): string => {
  const e = lauf(v)
  return e.releases.map((r) => `${r.titleId} ${r.schedule.firstEpisodeDate}`).join() || (e.verluste[0]?.grund ?? 'nichts')
}
const film = (name: string, plattform = 'tv') => ergebnis(lesung(plattform, name, `31. Dezember 2026 um 11:15 Uhr: »${name}« Sprache: Deutsch`, '2026-12-31', { uhrzeit: '11:15', sprache: 'deutsch' }))

console.log('\nFilm ohne den angehängten Originalnamen')
gleich('Tränen der Erinnerung im Fernsehen', film('Tränen der Erinnerung'), '1029 2026-12-31')
gleich('Stimme des Herzens im Fernsehen', film('Stimme des Herzens'), '585 2026-12-31')
gleich('ebenso beim Streaming und im Kino', [film('Stimme des Herzens', 'joyn'), film('Stimme des Herzens', 'kino')], ['585 2026-12-31', '585 2026-12-31'])
gleich('der Kurzname muss ganz sein', [film('Tränen'), film('Stimme des'), film('Stimme des Herzens 2')], ['ohneTitel', 'ohneTitel', 'ohneTitel'])
gleich('Reihe mit zwei Filmen: keiner wird geraten', film('Project Itoh'), 'ohneTitel')
gleich('eine Serie heißt so: der Film bekommt den Namen nicht', filmKurznamen(bestand).get(101166), undefined)
gleich('nur eine längere Serie beginnt so: auch dann nicht', filmKurznamen(bestand.filter((t) => t.id !== 900103)).get(101166), undefined)
gleich('nur eine Serie genau dieses Namens: auch dann nicht', filmKurznamen(bestand.filter((t) => t.id !== 900102)).get(101166), undefined)
gleich('ohne diese Serien gälte er', filmKurznamen(bestand.filter((t) => ![900102, 900103].includes(t.id))).get(101166), ['Is It Wrong'])
gleich('ein einzelnes Wort ist kein Kurzname', film('Sarusuberi'), 'ohneTitel')
gleich('eine Serie bekommt keinen Kurznamen', film('Garten der Lichter', 'joyn'), 'ohneTitel')
gleich('Untertitel, der kein eigener Name ist: Verlust', film('Wächter der Zeit'), 'ohneTitel')
gleich('auch ein Name mit Zeichen am Anfang zählt als Reihe', filmKurznamen([titel(900107, 'MOVIE', 1, 'Stille Nacht: Silent Night', 'Silent Night'), titel(900108, 'TV', 12, '– Stille Nacht –')]).size, 0)
gleich('die Schreibweise hilft nur Filmen', film('Der lange Weg nach Hamm'), 'ohneTitel')
gleich('zwei Wörter reichen, und jeder Name des Films zählt', filmKurznamen([titel(900106, 'MOVIE', 1, 'Stille Nacht: Silent Night', 'Silent Night', { titleRomaji: 'Shizuka Yoru - Silent Night' })]).get(900106), ['Stille Nacht', 'Shizuka Yoru'])
gleich('ohne Film gibt es keine Kurznamen', filmKurznamen([titel(900104, 'TV', 12, 'A B: C D', 'C D')]).size, 0)
const HAND = { slug: 'hand', titleId: 1029, platform: 'tv', sender: 'ProSieben MAXX', name: 'Tränen', releaseType: 'movie', schedule: { firstEpisodeDate: '2026-12-31' }, sources: ['https://example.org/'] } as unknown as Release
const mitHand = lauf(lesung('tv', 'Tränen der Erinnerung', '31. Dezember 2026: »Tränen der Erinnerung«', '2026-12-31'), [HAND])
gleich('neben dem Handeintrag entsteht kein zweiter Termin', [mitHand.releases.length, mitHand.gezaehlt.schonBelegt], [0, 1])

console.log('\nFilmnummer und Schreibweise')
gleich('Conan Film 27, Pentagram mit einem m', film('Detektiv Conan Film 27: Das 1-Million-Dollar-Pentagram'), '169754 2026-12-31')
gleich('ohne Filmnummer ebenso', film('Detektiv Conan: Das 1-Million-Dollar-Pentagram'), '169754 2026-12-31')
gleich('andere Zahl im Namen, anderer Film', film('Detektiv Conan: Das 2-Million-Dollar-Pentagram'), '900101 2026-12-31')
gleich('unbekannter Film der Reihe bleibt Verlust', film('Detektiv Conan Film 28: Der Flashback des Einäugigen'), 'ohneTitel')
gleich('nur die Filmnummer ohne Namen: die Serie ist nicht gemeint', film('Detektiv Conan Film 27'), 'ohneTitel')
gleich('römische Zahlen und Ziffern bleiben verschieden', [filmSchreibweise('Der lange Weg II') === filmSchreibweise('Der lange Weg I'), filmSchreibweise('Der lange Weg 22') === filmSchreibweise('Der lange Weg 2')], [false, false])
gleich('drei Wörter reichen nicht, vier schon', [filmSchreibweise('Der lange Weg'), filmSchreibweise('Der lange Weg heim')], [undefined, 'derlangewegheim'])

console.log('\nStaffel beim Streaming')
const GOBLIN = 'Ab 1. November: »Goblin Slayer« – Staffel 2 Episoden: 12 (komplett) Sprache: Deutsch, Japanisch (UT)'
const RAMPARTS = 'Die zweite Staffel von »The Ramparts of Ice« umfasst insgesamt 13 Episoden, die seit dem 1. Oktober 2026 jeden Donnerstag auf Deutsch veröffentlicht werden.'
const stream = (name: string, zitat: string, folgen: string | null, plattform = 'primevideo') => ergebnis(lesung(plattform, name, zitat, '2026-11-01', { folgen }))
gleich('Goblin Slayer – Staffel 2', stream('Goblin Slayer – Staffel 2', GOBLIN, '12'), '129188 2026-11-01')
gleich('die Staffel steht nur im Zitat', stream('Goblin Slayer', GOBLIN, '12 (komplett)'), '129188 2026-11-01')
gleich('„Die zweite Staffel von …“', stream('The Ramparts of Ice', RAMPARTS, '13', 'netflix'), '213805 2026-11-01')
const gleicherName = lauf(lesung('netflix', 'Nebelwald', '5. Februar: »Nebelwald« – Staffel 2 Episoden: 10 (komplett)', '2027-02-05', { folgen: '10' })).releases
gleich('heißen beide Staffeln gleich, nennt der Termin die Staffel', gleicherName.map((r) => [r.titleId, r.name]), [[900121, 'Nebelwald – Staffel 2']])
gleich('andere Folgenzahl: der Anbieter zählt anders', stream('Goblin Slayer – Staffel 2', GOBLIN.replace('12', '24'), '24'), 'ohneTeil')
gleich('ohne Folgenzahl kein Titel', stream('Goblin Slayer – Staffel 2', GOBLIN, null), 'ohneTeil')
gleich('Shaman King Staffel 4 gibt es bei uns nicht als Titel', stream('Shaman King – Staffel 4', '12. November: »Shaman King« – Staffel 4 Episoden: 16 (komplett)', '16'), 'ohneTeil')
gleich('Part 2 ist keine Staffel 2', stream('Berserk – Part 2', '24. Dezember: »Berserk« – Part 2 Episoden: 12', '12'), 'ohneTitel')
gleich('Fernsehen und Kino zählen nicht als Streaming', [streamStaffel(lesung('tv', 'Goblin Slayer', GOBLIN, '2026-11-01')), streamStaffel(lesung('kino', 'Goblin Slayer', GOBLIN, '2026-11-01')), streamStaffel(lesung('disc', 'Goblin Slayer', GOBLIN, '2026-11-01'))], [undefined, undefined, undefined])
const staffel = (zitat: string, name = 'Goblin Slayer') => streamStaffel({ titel: name, zitat, plattform: 'netflix' })?.staffel
gleich('Bereiche und Paare sind keine Staffel', [staffel('»Goblin Slayer« – Staffel 2 und 3'), staffel('»Goblin Slayer« – Staffel 2–4'), staffel('»Goblin Slayer« – Staffel 2 bis 4'), staffel('Die ersten und zweiten Staffel von »Goblin Slayer«')], [undefined, undefined, undefined, undefined])
gleich('zwei Staffeln im Zitat: offen', staffel('»Goblin Slayer« – Staffel 2, danach Staffel 3'), undefined)
gleich('Staffel 1 braucht diesen Weg nicht', staffel('»Goblin Slayer« – Staffel 1'), undefined)
gleich('die Staffel eines anderen Titels zählt nicht', [staffel('»Goblin Slayer« und die zweite Staffel von »Berserk«'), staffel('»Berserk« – Staffel 2 und »Goblin Slayer«')], [undefined, undefined])
gleich('Staffel und Teil zusammen: offen', staffel('»Goblin Slayer« – Staffel 2 (Teil 2)'), undefined)
gleich('zweistellig und mit Ziffer davor', [staffel('»Goblin Slayer« – Staffel 12'), staffel('2. Staffel von »Goblin Slayer«')], [12, 2])
gleich('der Titel steht zweimal, die Staffel erst beim zweiten Mal', staffel('»Goblin Slayer« kehrt zurück: »Goblin Slayer« – Staffel 2'), 2)
const NARUTO = '6. Januar: »Naruto Shippuden« – Staffel 6 Episoden: 65 (Folge 284 bis 348)'
gleich('durchgezählte Serie behält ihren Folgenbereich', lauf(lesung('disneyplus', 'Naruto Shippuden', NARUTO, '2027-01-06', { folgen: '284–348' })).releases.map((r) => [r.titleId, r.name]), [[1735, 'Naruto Shippuden – Staffel 6']])
const zwoelf = titel(900110, 'TV', 12, 'X')
gleich('folgenGleich: nur die ganze Zahl', ['12', '12 (komplett)', '1–12', '13', null].map((folgen) => folgenGleich({ folgen }, zwoelf)), [true, true, false, false, false])
gleich('folgenGleich: unbekannte Folgenzahl des Titels', folgenGleich({ folgen: '12' }, titel(900111, 'TV', undefined, 'X')), false)

console.log('\nFernsehserie mit Sendetakt ohne Eintrag')
const serie = (name: string, extra: Partial<GespeicherterVorschlag> = {}) =>
  lesung('tv', name, `»${name}« ist ab dem 11. Januar 2027 jeden Montag zu sehen.`, '2027-01-11', { artikelId: '900001', quelle: 'https://www.anime2you.de/news/900001/kulisse/', wochentage: 'jeden Montag', uhrzeit: '21:45', sender: 'ProSieben FUN', gelesenAm: '2027-01-05', veroeffentlicht: '2027-01-05', ...extra })
const eintrag = (extra: Record<string, unknown>): Release => ({ platform: 'tv', sender: 'ProSieben Fun', schedule: { firstEpisodeDate: '2027-01-11', time: '21:45' }, sources: ['https://example.org/'], ...extra }) as unknown as Release
const HEUTE = '2027-01-20'
const offen = (v: GespeicherterVorschlag, r: Release[] = []) => tvSerienOhneEintrag([v], r, HEUTE).length
gleich('Serie mit Tag und Takt fehlt', offen(serie('Fehlt')), 1)
gleich('gleicher Sender, gleicher Beginn: eingetragen', offen(serie('A'), [eintrag({})]), 0)
gleich('Eintrag nennt den Artikel, Uhrzeit anders: eingetragen', offen(serie('A'), [eintrag({ schedule: {}, sources: ['https://www.anime2you.de/news/900001/kulisse'] })]), 0)
gleich('anderer Sender, anderer Tag, andere Zeit, kein Fernsehen: fehlt weiter', [{ sender: 'RTL ZWEI' }, { schedule: { firstEpisodeDate: '2027-01-18', time: '21:45' } }, { schedule: { firstEpisodeDate: '2027-01-11', time: '22:35' } }, { platform: 'joyn' }].map((x) => offen(serie('A'), [eintrag(x)])), [1, 1, 1, 1])
gleich('ohne Uhrzeit zählt der gleiche Tag allein nicht', offen(serie('A', { uhrzeit: null }), [eintrag({ schedule: { firstEpisodeDate: '2027-01-11' } })]), 1)
gleich('kein Takt, kein Tag, kein Sender, Pause, Stream: nicht gemeint', [{ wochentage: null }, { datum: null }, { sender: null }, { art: 'pause' }, { plattform: 'joyn' }].map((x) => istTvSerieMitTakt(serie('A', x as Partial<GespeicherterVorschlag>))), [false, false, false, false, false])
gleich('laufende Folgen zählen wie ein Start', istTvSerieMitTakt(serie('A', { art: 'folgen' })), true)
gleich('Altbestand bis 27.12., Meldefrist 30 Tage', [{ gelesenAm: '2026-12-27' }, { gelesenAm: '2026-12-28' }, { veroeffentlicht: '2026-12-21' }, { veroeffentlicht: '2026-12-20' }].map((x) => offen(serie('A', x))), [0, 1, 1, 0])

/* Die tägliche Prüfung nennt sie, als echter Prozess in eigener Wurzel. */
const skript = join(dirname(fileURLToPath(import.meta.url)), 'check-tv-zeile-ohne-tag-bestand.ts')
const wurzel = mkdtempSync(join(tmpdir(), 'tv-serie-'))
try {
  const vorschlaege = [serie('Fehlt A'), serie('Steht drin', { uhrzeit: '22:35' }), serie('Fehlt B', { sender: 'ProSieben MAXX', datum: '2027-01-12', wochentage: 'Montag bis Freitag' })]
  const releases = [eintrag({ schedule: { firstEpisodeDate: '2027-01-11', time: '22:35' } })]
  for (const [pfad, inhalt] of [[join('data', 'proposals', 'anime2you-extraktion.json'), { gelesen: {}, vorschlaege }], [join('public', 'data', 'releases.json'), releases]] as const) {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  }
  const r = spawnSync(process.execPath, ['--import', 'tsx', skript, '--heute', HEUTE], { cwd: ROOT, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
  gleich('Prüfung: nennt beide fehlenden Serien, Exit 0', [r.status, ...r.stdout.trim().split('\n').slice(1)], [
    0,
    'TV-Serien mit Sendetakt ohne Eintrag: 2 offen',
    '  ⚠ WARNUNG TV-Serie ohne Eintrag (Artikel lesen, Sendetakt von Hand nachtragen): 2: 900001 „Fehlt A“ (ProSieben FUN ab 2027-01-11, jeden Montag), 900001 „Fehlt B“ (ProSieben MAXX ab 2027-01-12, Montag bis Freitag)',
    'VERSTÖSSE: 0',
  ])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
