/**
 * Zusicherungen zu den Disc-Zeilen einer Produktliste (N147, 27.12.2026, `lib/anime2you-disc-zeile.ts`). Titel und Zitate sind echte Einträge aus
 * `data/proposals/anime2you-extraktion.json` (Artikel 1073198, 1073531, 1076257, 1079883, 1082972, 1085891), die Titel des Bestands mit ihren Kennungen, Namen und
 * Jahren nachgebaut. Zu jeder gelösten Klasse gehören Gegenproben: ähnlicher Titel, andere Staffel, Neuauflage, Film gegen Serie.
 */
import type { Release, Title } from '../shared/types.ts'
import { discSerien, discTitel, discZeile, kettenglied, staffelZusatz } from './lib/anime2you-disc-zeile.ts'
import { ohneProduktzusatz } from './lib/anime2you-produktzusatz.ts'
import { uebernahmeAus } from './lib/anime2you-uebernahme.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown): void => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), ist)

const lesung = (titel: string, zitat: string, datum: string, extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag => ({
  titel,
  zitat,
  art: 'disc',
  sprache: 'unklar',
  plattform: 'disc',
  datum,
  uhrzeit: null,
  anbieter: 'Crunchyroll',
  sender: null,
  wochentage: null,
  folgen: null,
  unsicher: null,
  wochentag: null,
  warnungen: [],
  artikelId: '1073531',
  artikel: 'Elf Neuheiten',
  quelle: 'https://www.anime2you.de/news/1073531/akiba-pass-shop-elf-crunchyroll-neuheiten/',
  veroeffentlicht: '2026-11-19',
  gelesenAm: '2026-11-19',
  ...extra,
})
const titel = (id: number, jpYear: number | undefined, titleDe: string, titleEn?: string, extra: Partial<Title> = {}): Title => ({ id, titleDe, titleEn, format: 'TV', jpYear, ...extra }) as Title

const MUSHOKU = 'Mushoku Tensei: Jobless Reincarnation'
const GIRLFRIENDS = 'The 100 Girlfriends Who Really, Really, Really, Really, REALLY Love You'
const BOFURI = 'Bofuri: I Don’t Want to Get Hurt, So I’ll Max Out My Defense.'
const bestand: Title[] = [
  titel(108465, 2021, MUSHOKU, MUSHOKU),
  titel(127720, 2021, `${MUSHOKU} Cour 2`, `${MUSHOKU} Cour 2`, { franchiseId: 108465 }),
  titel(146065, 2023, MUSHOKU, `${MUSHOKU} Season 2`, { franchiseId: 108465 }),
  titel(166873, 2024, `${MUSHOKU} - Staffel 2 Cour 2`, `${MUSHOKU} Season 2 Part 2`, { franchiseId: 108465 }),
  titel(178789, 2026, MUSHOKU, `${MUSHOKU} Season 3`, { franchiseId: 108465 }),
  titel(140960, 2022, 'Spy × Family', 'SPY x FAMILY'),
  titel(142838, 2022, 'Spy × Family (Cour 2)', 'SPY x FAMILY Cour 2', { franchiseId: 140960 }),
  titel(158927, 2023, 'Spy × Family: Staffel 2', 'SPY x FAMILY Season 2', { franchiseId: 140960 }),
  titel(158928, 2023, 'Spy × Family Code: White', 'SPY x FAMILY CODE: White', { format: 'MOVIE', franchiseId: 140960 }),
  titel(9041, 2011, 'Infinite Stratos', 'Infinite Stratos'),
  titel(10794, 2011, 'Infinite Stratos OVA', undefined, { format: 'OVA', franchiseId: 9041 }),
  titel(18247, 2013, 'Infinite Stratos 2', 'Infinite Stratos 2', { franchiseId: 9041 }),
  titel(162694, 2023, GIRLFRIENDS, GIRLFRIENDS, { franchiseId: 162694 }),
  titel(172258, 2025, GIRLFRIENDS, `${GIRLFRIENDS} Season 2`, { franchiseId: 162694 }),
  titel(200637, 2026, GIRLFRIENDS, `${GIRLFRIENDS} Season 3`, { franchiseId: 162694 }),
  titel(106479, 2020, BOFURI),
  titel(116867, 2023, `${BOFURI} Staffel 2`, undefined, { franchiseId: 106479 }),
  titel(158559, 2024, '2.5 Dimensional Seduction'),
  titel(185515, undefined, '2.5 Dimensional Seduction', '2.5 Dimensional Seduction 2nd Season'),
  titel(113415, 2020, 'Jujutsu Kaisen'),
  titel(145064, 2023, 'Jujutsu Kaisen: Staffel 2'),
  titel(161645, 2023, 'Die Tagebücher der Apothekerin', 'The Apothecary Diaries'),
  titel(176301, 2025, 'Die Tagebücher der Apothekerin: Staffel 2', 'The Apothecary Diaries Season 2'),
  titel(21776, 2017, 'Miss Kobayashi’s Dragon Maid'),
  titel(107717, 2021, 'Miss Kobayashi’s Dragon Maid S'),
  titel(16498, 2013, 'Attack on Titan'),
  titel(20958, 2017, 'Attack on Titan: Staffel 2', undefined, { franchiseId: 16498 }),
  titel(110277, 2021, 'Attack on Titan: Final Season', undefined, { franchiseId: 16498 }),
  titel(143277, 2022, 'Urusei Yatsura', 'Urusei Yatsura (2022) Seasons 1 & 2'),
  titel(155645, 2024, 'Urusei Yatsura: Staffel 2', 'Urusei Yatsura (2022) Seasons 3 & 4', { franchiseId: 143277 }),
  /* Neuauflage: zwei Reihen beginnen mit demselben Namen. */
  titel(2966, 2008, 'Spice and Wolf'),
  titel(5341, 2009, 'Spice and Wolf II', undefined, { franchiseId: 2966 }),
  titel(145728, 2024, 'Spice and Wolf: Merchant Meets the Wise Wolf', undefined, { franchiseId: 2966 }),
  /* Nur der spätere Titel einer Reihe steht im Bestand, die erste Serie nicht (Kennung der Reihe zeigt auf sie). */
  titel(900011, 2024, 'Fremdes Land: Die Rückkehr', undefined, { franchiseId: 900010 }),
  titel(900012, 2025, 'Fremdes Land: Die Rückkehr Staffel 2', undefined, { franchiseId: 900010 }),
  /* Serie und Film heißen gleich. */
  titel(900021, 2020, 'Nachtgarten'),
  titel(900022, 2022, 'Nachtgarten', undefined, { format: 'MOVIE' }),
  /* Der Kurzname gehört genau einem anderen Titel. */
  titel(900031, 2019, 'Sternwarte', undefined, { format: 'MOVIE' }),
  titel(900032, 2020, 'Sternwarte: Akte Nord', undefined, { franchiseId: 900032 }),
  titel(900033, 2022, 'Sternwarte: Akte Nord Staffel 2', undefined, { franchiseId: 900032 }),
  titel(900041, 2025, 'Kurzname: Das lange Werk', undefined, { franchiseId: 900041 }),
  titel(900042, 2028, 'Kurzname: Das lange Werk Staffel 2', undefined, { franchiseId: 900041 }),
]
const lauf = (v: GespeicherterVorschlag[], vorhanden: Release[] = [], alle = bestand) => uebernahmeAus({ vorschlaege: v, titel: alle, vorhanden, heute: '2026-12-27' })
/** Eine Zeile der Tabelle: `titel` ist die Lesung (oft ohne Zusatz), das Zitat trägt das ganze Produkt und den Tag. */
const zeile = (name: string, produkt = name, datum = '2027-02-05') => lesung(name, `${produkt} ${datum.slice(8)}.${datum.slice(5, 7)}. DVD & Blu-ray`, datum)
const ergebnis = (v: GespeicherterVorschlag, alle = bestand): string => {
  const e = lauf([v], [], alle)
  return e.releases.map((r) => `${r.titleId} ${r.name}`).join() || (e.verluste[0]?.grund ?? 'nichts')
}

console.log('\nProdukt aus dem Zitat')
gleich('Der Zusatz steht nur im Zitat', discZeile(zeile('Spy x Family', 'Spy x Family – Staffel 2 (Gesamtausgabe mit Sammelschuber)')), { name: 'Spy x Family – Staffel 2 (Gesamtausgabe mit Sammelschuber)', kopf: 'Spy x Family', staffel: 2 })
gleich('Der Zusatz steht halb im Titel, halb im Zitat', discZeile(zeile('Infinite Stratos – Staffel 2', 'Infinite Stratos – Staffel 2 (Komplettbox)'))?.name, 'Infinite Stratos – Staffel 2 (Komplettbox)')
gleich('Ohne Zusatz gibt es kein Produkt, der alte Weg gilt', discZeile(zeile('Clevatess')), undefined)
const LISTE = '4. Dezember 2026: Anime Format A Gatherer’s Adventure in Isekai (Komplettbox) Blu-ray Die Tagebücher der Apothekerin – Staffel 2 – Vol. 1 DVD & Blu-ray Jujutsu Kaisen – Staffel 1 (Limited Steelbook Edition) Blu-ray Miss Kobayashi’s Dragon Maid – Staffel 1 (Limited Steelbook Edition) Blu-ray'
gleich('Liste: nur die eigene Zeile zählt', discZeile(lesung('Jujutsu Kaisen', LISTE, '2026-12-04'))?.name, 'Jujutsu Kaisen – Staffel 1 (Limited Steelbook Edition)')
gleich('Liste: gerades und krummes Apostroph sind dasselbe', discZeile(lesung("Miss Kobayashi's Dragon Maid", LISTE, '2026-12-04'))?.staffel, 1)
gleich('Liste: erste Zeile nach dem Datum der Überschrift', discZeile(lesung('Jujutsu Kaisen', '15. Januar 2027: Jujutsu Kaisen – Staffel 2 – Vol. 2 Blu-ray', '2027-01-15'))?.staffel, 2)
gleich('Gegenprobe: derselbe Titel mit zwei Produkten', discZeile(lesung("Miss Kobayashi's Dragon Maid", `${LISTE} Miss Kobayashi’s Dragon Maid – Staffel 2 (Limited Steelbook Edition) Blu-ray`, '2026-12-04')), undefined)
gleich('Gegenprobe: der Titel ist das Ende eines längeren Namens', discZeile(zeile('Dragon Ball', 'Super Dragon Ball – Staffel 2 (Komplettbox)')), undefined)
gleich('Gegenprobe: der Titel ist der Untertitel eines anderen', discZeile(zeile('Stone Wars', 'Dr. Stone: Stone Wars – Staffel 2 (Komplettbox)')), undefined)
gleich('Gegenprobe: hinter dem Titel geht der Name weiter („Jujutsu Kaisen 0“)', discZeile(zeile('Jujutsu Kaisen', 'Jujutsu Kaisen 0 (Steelbook)')), undefined)
gleich('Gegenprobe: Fließtext', discZeile(lesung('Spy x Family', 'Die Gesamtausgabe der zweiten »Spy x Family«-Staffel erscheint am 19. Februar 2027.', '2027-02-19')), undefined)
gleich('Gegenprobe: Filmbox ist keine Ausgabe der Serie', discZeile(zeile('Dragon Ball Z', 'Dragon Ball Z – Movies Box – Vol. 2')), undefined)
gleich('Gegenprobe: Streaming ist keine Disc-Zeile', discZeile({ ...zeile('Spy x Family', 'Spy x Family – Staffel 2 (Komplettbox)'), plattform: 'netflix' }), undefined)

console.log('\nAusgabe-Wörter')
const ausgabe = (s: string) => ohneProduktzusatz(s)?.kopf
gleich('Mediabook', ausgabe('Prinzessin Mononoke (Limited Mediabook Edition)'), 'Prinzessin Mononoke')
gleich('Standard', ausgabe('Attack on Titan: The Last Attack (Standard)'), 'Attack on Titan: The Last Attack')
gleich('4K-Steelbook', ausgabe('Attack on Titan: The Last Attack (4K-Steelbook)'), 'Attack on Titan: The Last Attack')
gleich('Doppelcover-Schuber', ausgabe('Loner Life in Another World – Vol. 1 (Limited Edition mit Doppelcover-Schuber)'), 'Loner Life in Another World')
gleich('Komplettbox im limitierten Steelbook', ausgabe('Afro Samurai (Komplettbox im limitierten Steelbook)'), 'Afro Samurai')
gleich('Fußnotenziffer am Wort', ohneProduktzusatz('Spy x Family – Staffel 1 (Steelbook3)'), { kopf: 'Spy x Family', staffel: 1 })
gleich('Gegenprobe: „Box3“ ist eine Nummer, keine Fußnote', ausgabe('Dragon Ball Z – Box3'), undefined)
gleich('Gegenprobe: „inklusive Film“ ist mehr als eine Ausgabe', ausgabe('Cyborg 009: Call of Justice (inklusive Film)'), undefined)

console.log('\nNamensglieder')
gleich('Season 2 Part 2', kettenglied('Mushoku Tensei: Jobless Reincarnation Season 2 Part 2'), { grund: 'mushoku tensei jobless reincarnation', staffeln: [2], teile: [2] })
gleich('2nd Season', kettenglied('Tsuki ga Michibiku Isekai Douchuu 2nd Season').staffeln, [2])
gleich('(Cour 2) ist ein Teil, keine Staffel', kettenglied('Spy × Family (Cour 2)'), { grund: 'spy family', staffeln: [], teile: [2] })
gleich('römische Zahl', kettenglied('Spice and Wolf II'), { grund: 'spice and wolf', staffeln: [2], teile: [] })
gleich('römische Zahl IX', kettenglied('Reihe IX').staffeln, [9])
gleich('Gegenprobe: „Beyblade X“ und „Mob Psycho 100“ tragen keine Staffel', [kettenglied('Beyblade X').staffeln, kettenglied('Mob Psycho 100').staffeln], [[], []])

console.log('\nKlasse 1: die Staffel steht nur im Zitat')
gleich('Spy x Family Staffel 2 geht an die Staffel 2', ergebnis(zeile('Spy x Family', 'Spy x Family – Staffel 2 (Gesamtausgabe mit Sammelschuber)')), '158927 Spy × Family: Staffel 2')
gleich('Die Tagebücher der Apothekerin Staffel 2 Vol. 1 aus der Liste', ergebnis(lesung('Die Tagebücher der Apothekerin', LISTE, '2026-12-04')), '176301 Die Tagebücher der Apothekerin: Staffel 2 – Vol. 1')
gleich('Jujutsu Kaisen Staffel 1 aus der Liste: andere Staffeln der Liste zählen nicht', ergebnis(lesung('Jujutsu Kaisen', LISTE, '2026-12-04')), '113415 Jujutsu Kaisen')
gleich('Miss Kobayashi Staffel 1 aus der Liste, obwohl die Serie „S“ gleich beginnt', ergebnis(lesung("Miss Kobayashi's Dragon Maid", LISTE, '2026-12-04')), '21776 Miss Kobayashi’s Dragon Maid')
gleich('Attack on Titan Staffel 2: der genaue Name gilt, auch wenn „Final Season“ gleich beginnt', ergebnis(zeile('Attack on Titan', 'Attack on Titan – Staffel 2 (Komplettbox)')), '20958 Attack on Titan: Staffel 2')
gleich('Infinite Stratos Staffel 2 heißt im Bestand „Infinite Stratos 2“', ergebnis(zeile('Infinite Stratos – Staffel 2 (Komplettbox)')), '18247 Infinite Stratos 2')
gleich('Gegenprobe: Staffel 3 gibt es im Bestand nicht', ergebnis(zeile('Infinite Stratos – Staffel 3 (Komplettbox)')), 'ohneTeil')
gleich('Gegenprobe: ein Cour ist nicht die Staffel', ergebnis(zeile('Spy x Family – Staffel 2 (Komplettbox)'), bestand.filter((t) => t.id !== 158927)), 'ohneTeil')
gleich('Gegenprobe: Filmbox geht nicht an die Serie', ergebnis(zeile('Infinite Stratos', 'Infinite Stratos – Movies Box – Vol. 2')), 'ohneTeil')

console.log('\nKlasse 2: mehrere Staffeln tragen denselben Namen')
gleich('Mushoku Tensei Staffel 1 ist der Titel ohne Zahl', ergebnis(zeile(`${MUSHOKU} – Staffel 1 (Gesamtausgabe mit Schuber)`)), `108465 ${MUSHOKU}`)
gleich('dieselbe Zeile mit kurzem Titel der Lesung', ergebnis(zeile(MUSHOKU, `${MUSHOKU} – Staffel 1 (Gesamtausgabe mit Sammelschuber)`)), `108465 ${MUSHOKU}`)
gleich('Staffel 2 geht an Season 2, nicht an Season 2 Part 2; der Name nennt die Staffel', ergebnis(zeile(`${MUSHOKU} – Staffel 2 (Komplettbox)`)), `146065 ${MUSHOKU} – Staffel 2`)
gleich('Gegenprobe: ohne Staffel bleibt es mehrdeutig', ergebnis(zeile(`${MUSHOKU} (Komplettbox)`)), 'mehrdeutig')
gleich('2.5 Dimensional Seduction: Staffel 2 hat noch keinen Start, die Disc ist Staffel 1', ergebnis(zeile('2.5 Dimensional Seduction – Vol. 4 (Limited Edition)')), '158559 2.5 Dimensional Seduction – Vol. 4')
gleich('Gegenprobe: ist Staffel 2 erschienen, bleibt es mehrdeutig', ergebnis(zeile('2.5 Dimensional Seduction – Vol. 4 (Limited Edition)'), bestand.map((t) => (t.id === 185515 ? { ...t, jpYear: 2027 } : t))), 'mehrdeutig')
gleich('Gegenprobe: ist nur Staffel 2 erschienen, geht eine Zeile ohne Staffel nie an sie', ergebnis(zeile('2.5 Dimensional Seduction – Vol. 4 (Limited Edition)'), bestand.map((t) => (t.id === 185515 ? { ...t, jpYear: 2026 } : t.id === 158559 ? { ...t, jpYear: 2028 } : t))), 'mehrdeutig')
gleich('Serie und Film gleichen Namens: „Staffel 1“ meint die Serie', ergebnis(zeile('Nachtgarten – Staffel 1 (Komplettbox)')), '900021 Nachtgarten')
gleich('Gegenprobe: Serie und Film gleichen Namens ohne Staffel bleiben mehrdeutig', ergebnis(zeile('Nachtgarten (Steelbook)')), 'mehrdeutig')

console.log('\nKlasse 3: Kurzname mit Staffel')
gleich('The 100 Girlfriends Staffel 2 Vol. 2', ergebnis(zeile('The 100 Girlfriends', 'The 100 Girlfriends – Staffel 2 – Vol. 2')), `172258 ${GIRLFRIENDS} – Staffel 2 – Vol. 2`)
gleich('BOFURI Staffel 2', ergebnis(zeile('BOFURI – Staffel 2 (Gesamtausgabe mit Schuber)')), `116867 ${BOFURI} Staffel 2`)
gleich('Gegenprobe: Kurzname ohne Staffel', ergebnis(zeile('BOFURI (Gesamtausgabe mit Schuber)')), 'ohneTitel')
gleich('Gegenprobe: Kurzname ohne Staffel, auch wenn nur Staffel 1 erschienen ist', ergebnis(zeile('Kurzname (Komplettbox)')), 'ohneTitel')
gleich('Gegenprobe: Kurzname mit Staffel 1 (der Bestand kennt die erste Serie womöglich nicht)', ergebnis(zeile('BOFURI – Staffel 1 (Gesamtausgabe mit Schuber)')), 'ohneTitel')
gleich('Gegenprobe: Staffel 4 gibt es nicht', ergebnis(zeile('The 100 Girlfriends – Staffel 4 – Vol. 1')), 'ohneTitel')
gleich('Gegenprobe: halbes Wort ist kein Kurzname („Bofu“)', ergebnis(zeile('Bofu – Staffel 2 (Komplettbox)')), 'ohneTitel')
gleich('Gegenprobe: drei Zeichen sind zu kurz („The“)', ergebnis(zeile('The – Staffel 2 (Komplettbox)'), bestand.filter((t) => ![161645, 176301].includes(t.id))), 'ohneTitel')
gleich('Gegenprobe: die Reihe beginnt vor dem Bestand', ergebnis(zeile('Fremdes Land – Staffel 2 (Komplettbox)')), 'ohneTitel')
gleich('Gegenprobe: ein anderer Titel heißt genau so', ergebnis(zeile('Sternwarte – Staffel 2 (Komplettbox)')), 'ohneTeil')
gleich('ohne diesen Titel trägt der Kurzname', ergebnis(zeile('Sternwarte – Staffel 2 (Komplettbox)'), bestand.filter((t) => t.id !== 900031)), '900033 Sternwarte: Akte Nord Staffel 2')
gleich('Gegenprobe: Staffel 2 erscheint erst nach der Disc', ergebnis(zeile('Kurzname – Staffel 2 (Komplettbox)')), 'ohneTitel')

console.log('\nStaffelwahl direkt')
const serien = discSerien([...bestand, titel(-7, 2020, 'Bofuri Zeichentrick')])
gleich('Filme, OVAs und Cartoons sind keine Serien', serien.filter((s) => s.t.id < 0 || s.t.format !== 'TV').length, 0)
const direkt = (kopf: string, staffel: number | undefined, tag: string): number | undefined => discTitel({ name: kopf, kopf, staffel }, tag, serien, [])?.id
gleich('im Startjahr der Staffel gilt sie, im Jahr davor nicht', [direkt('BOFURI', 2, '2023-01-05'), direkt('BOFURI', 2, '2022-12-31')], [116867, undefined])
gleich('auch Staffel 1 erst ab ihrem Startjahr', [direkt(BOFURI, 1, '2020-03-01'), direkt(BOFURI, 1, '2019-03-01')], [106479, undefined])
gleich('Season 2 Part 2 ist nicht Staffel 2', direkt(MUSHOKU, 2, '2027-02-05'), 146065)
gleich('„Seasons 1 & 2“ im englischen Namen macht keine Staffel 2', direkt('Urusei Yatsura', 2, '2027-02-05'), 155645)
gleich('Name ohne Treffer', direkt('Gibt es nicht', 2, '2027-02-05'), undefined)

console.log('\nNeuauflage: zwei Reihen beginnen gleich')
gleich('Spice and Wolf Staffel 2 bleibt offen (2009 oder Neuauflage)', ergebnis(zeile('Spice and Wolf – Staffel 2 (Komplettbox)')), 'ohneTeil')
gleich('ohne die Neuauflage ist es „Spice and Wolf II“', ergebnis(zeile('Spice and Wolf – Staffel 2 (Komplettbox)'), bestand.filter((t) => t.id !== 145728)), '5341 Spice and Wolf II')
gleich('die Neuauflage mit vollem Namen geht nie an die alte Serie', ergebnis(zeile('Spice and Wolf: Merchant Meets the Wise Wolf – Staffel 2 (Komplettbox)')), 'ohneTeil')

console.log('\nName des Termins')
gleich('die Staffel wird genannt, wenn der Titel sie nicht nennt', staffelZusatz(MUSHOKU, 2), ' – Staffel 2')
gleich('nicht doppelt, nicht bei Staffel 1, nicht ohne Angabe', [staffelZusatz('Spy × Family: Staffel 2', 2), staffelZusatz('Infinite Stratos 2', 2), staffelZusatz(MUSHOKU, 1), staffelZusatz(MUSHOKU, undefined)], ['', '', '', ''])

console.log('\nKein Doppel')
const hand = (slug: string, titleId: number, tag: string): Release => ({ slug, titleId, name: slug, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, year: 2027, sources: ['https://x/'] }) as Release
const mitHand = lauf([zeile('BOFURI – Staffel 2 (Gesamtausgabe mit Schuber)')], [hand('bofuri-s2-gesamtausgabe', 116867, '2027-02-05')])
gleich('steht der Tag schon von Hand, entsteht kein zweiter Termin und kein Verlust', [mitHand.releases.length, mitHand.verluste.length, mitHand.gezaehlt.schonBelegt], [0, 0, 1])
const zwei = lauf([zeile('The 100 Girlfriends', 'The 100 Girlfriends – Staffel 2 – Vol. 2'), { ...zeile('The 100 Girlfriends – Staffel 2 – Vol. 2', undefined, '2027-01-22'), artikelId: '1060000', veroeffentlicht: '2026-10-19' }])
gleich('derselbe Band in zwei Artikeln: nur der Tag des neueren', zwei.releases.map((r) => r.schedule.firstEpisodeDate), ['2027-02-05'])
const listenBand = lauf([lesung('Jujutsu Kaisen', LISTE, '2026-12-04'), { ...lesung('Jujutsu Kaisen', LISTE.replace('4. Dezember', '11. Dezember'), '2026-12-11'), veroeffentlicht: '2026-11-12' }])
gleich('der Band einer anderen Zeile der Liste zählt nicht: zwei Tage bleiben zwei Termine', listenBand.releases.map((r) => r.schedule.firstEpisodeDate), ['2026-12-04', '2026-12-11'])

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nDisc-Zeilen der Claude-Lesungen: alle Zusicherungen erfüllt')
