/**
 * `findeTitel` bei mehreren Titeln mit gleichem Namen (13.12.2026): vorher gewann still der erste der Liste („Berserk“ 1997 oder 2016, „Lord of
 * Mysteries“, „Gintama“); jetzt entscheidet ein Merkmal der Meldung (Jahr in Klammern, Film oder Serie, Staffel einer Reihe) oder die Meldung ist
 * mehrdeutig und bleibt offen. Fixtures sind selbst gebaut; die Namen sind die der echten Gruppen (`public/data/titles.json`, Stand 13.12.2026).
 * Je Rolle zwei Glieder: eindeutig, mehrdeutig lösbar, mehrdeutig offen — und je Aufrufer (`releasesAus`, `meldungenAus`) die Wirkung.
 */
import type { Title } from '../shared/types.ts'
import { findeTitel, leereVerluste, meldungenAus, releasesAus, type Vorschlag } from './lib/meldungen.ts'
import { mehrdeutigeMeldungenZeile, reihenZuordnungZeile } from './lib/meldungen-ohne-release-zeilen.ts'
import { namensgleichLoesen, REIHEN_HINWEIS } from './lib/titel-namensgleich.ts'
import { formatPasst, meldungsArt } from './lib/meldung-praefix.ts'
import { filmGenreZusatz } from './lib/film-genre-zusatz.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, name: string, franchiseId: number, jpYear: number, format = 'TV'): Title =>
  ({ id, franchiseId, titleEn: name, format, jpYear, episodes: 12 }) as Title

const meldung = (articleTitle: string, extra: Partial<Vorschlag> = {}): Vorschlag => ({
  articleTitle,
  articleUrl: `https://www.anime2you.de/news/${articleTitle.length}/`,
  publishedAt: '2026-12-01',
  category: 'disc',
  platforms: ['disc'],
  dates: [{ iso: '2027-02-25', context: 'erscheint voraussichtlich am' }],
  dub: 'ja',
  alreadyCurated: false,
  ...extra,
})
const ohneTag = (articleTitle: string, extra: Partial<Vorschlag> = {}): Vorschlag => meldung(articleTitle, { dates: [{ month: '2027-02', context: 'im Februar 2027' }], ...extra })

const ids = (b: ReturnType<typeof findeTitel>): string => (!b ? '-' : 'mehrdeutig' in b ? `mehrdeutig:${b.mehrdeutig.map((t) => t.id).join(',')}` : `${b.titel.id}${b.genau ? '' : '?'}`)
const releaseIds = (v: Vorschlag, bestand: Title[], cartoons: Title[] = []) => {
  const verluste = leereVerluste()
  const neu = releasesAus([v], bestand, [], '2026-12-13', [], [], cartoons, verluste)
  return { neu: neu.map((r) => r.titleId), mehrdeutig: verluste.mehrdeutig.length, ohneTitel: verluste.ohneTitel.length, ohneTeil: verluste.ohneTeil.length }
}
const meldungIds = (v: Vorschlag, bestand: Title[]) => {
  const offen: Vorschlag[] = []
  return { ids: meldungenAus([v], bestand, '2026-12-13', offen).map((m) => m.titleId), offen: offen.length }
}

/* Eindeutig: keine Namensgleichheit — das Verhalten bleibt wie bisher (zwei Titel, je ein eigener Name). */
const ALPHA = titel(1, 'Alpha Hunter', 1, 2010)
const BETA = titel(2, 'Beta Hunter', 2, 2012)
pruefe('eindeutig 1: »Alpha Hunter« → 1', ids(findeTitel('Neues zu »Alpha Hunter«', [ALPHA, BETA])) === '1', ids(findeTitel('Neues zu »Alpha Hunter«', [ALPHA, BETA])))
pruefe('eindeutig 2: »Beta Hunter« → 2 (Reihenfolge der Liste egal)', ids(findeTitel('Neues zu »Beta Hunter«', [BETA, ALPHA])) === '2')
pruefe('eindeutig: ein Titel mit gleichem Deutsch- und Englischnamen ist keine Namensgleichheit', ids(findeTitel('»Gamma«', [{ ...titel(3, 'Gamma', 3, 2000), titleDe: 'Gamma' }])) === '3')
pruefe('eindeutig: beide Namensfelder zweier Titel fallen nicht zusammen', ids(findeTitel('»Delta«', [{ ...titel(4, 'Delta', 4, 2000), titleDe: 'Delta Eins' }, titel(5, 'Delta Zwei', 5, 2001)])) === '4')

/* Mehrdeutig, lösbar: Jahr in Klammern. */
const BERSERK = [titel(21560, 'Berserk', 33, 2016), titel(33, 'Berserk', 33, 1997)]
pruefe('Jahr 1: „Berserk (1997)“ → 33', ids(findeTitel('»Berserk« (1997) erscheint als Box', BERSERK)) === '33', ids(findeTitel('»Berserk« (1997) erscheint als Box', BERSERK)))
const BERSERK_2REIHEN = [titel(21560, 'Berserk', 21560, 2016), titel(33, 'Berserk', 33, 1997)] // zwei Reihen: ohne Jahr in Klammern offen (die echten Berserk-Titel sind eine Reihe, siehe Regel 4 unten)
pruefe('Jahr 2: „Berserk (2016)“ → 21560', ids(findeTitel('»Berserk« (2016) erscheint als Box', BERSERK)) === '21560')
pruefe('Jahr: eine Jahreszahl ohne Klammern ist ein Erscheinungsjahr, kein Merkmal des Titels → mehrdeutig', ids(findeTitel('»Berserk« erscheint 2016 als Box', BERSERK_2REIHEN)).startsWith('mehrdeutig'))
pruefe('Jahr: ein Jahr, das keiner trägt → mehrdeutig, nicht der erste', ids(findeTitel('»Berserk« (2001) erscheint als Box', BERSERK_2REIHEN)) === 'mehrdeutig:21560,33')

/* Mehrdeutig, lösbar: Film oder Serie. */
const XENON = [titel(11, 'Xenon', 11, 2005), titel(12, 'Xenon', 12, 2010, 'MOVIE')]
pruefe('Format 1: Film-Meldung (Kino) → der Film 12', ids(findeTitel('»Xenon« startet im Kino', XENON, 'kino')) === '12', ids(findeTitel('»Xenon« startet im Kino', XENON, 'kino')))
pruefe('Format 2: Serien-Meldung (Staffel) → die Serie 11', ids(findeTitel('Zweite »Xenon«-Staffel startet', [XENON[1]!, XENON[0]!])) === '11')
pruefe('Format: keine Art erkennbar → mehrdeutig', ids(findeTitel('»Xenon« erscheint als Blu-ray-Box', XENON, 'disc')).startsWith('mehrdeutig'))

/* Mehrdeutig, lösbar: Staffel einer Reihe (alle Titel einer Franchise). */
const CAFE = [titel(166477, 'Cafe Terrace', 154412, 2024), titel(154412, 'Cafe Terrace', 154412, 2023)]
pruefe('Teil 1: Reihe + „zweite Staffel“ → der älteste als Basis (genau)', ids(findeTitel('Blu-ray-Termin der zweiten »Cafe Terrace«-Staffel', CAFE)) === '154412', ids(findeTitel('Blu-ray-Termin der zweiten »Cafe Terrace«-Staffel', CAFE)))
const RENT = [titel(154745, 'Rent Girl', 113813, 2023), titel(113813, 'Rent Girl', 113813, 2020), titel(160000, 'Rent Girl', 113813, 2022)]
pruefe('Teil 2: drei Titel einer Reihe + „vierte Staffel“ → der älteste als Basis', ids(findeTitel('Box der vierten »Rent Girl«-Staffel', RENT)) === '113813')
pruefe('Teil: dieselbe Reihe ohne Staffelangabe → der älteste (Ausgangsserie), nicht mehr mehrdeutig', ids(findeTitel('»Cafe Terrace« erscheint als Box', CAFE)) === '154412', ids(findeTitel('»Cafe Terrace« erscheint als Box', CAFE)))
pruefe('Teil: verschiedene Reihen auch mit Staffelangabe → mehrdeutig', ids(findeTitel('Zweite »Gintama«-Staffel', [titel(918, 'Gintama', 918, 2006), titel(9969, 'Gintama', 9969, 2011)])).startsWith('mehrdeutig'))

/* Mehrdeutig, lösbar: ein Cartoon weicht einem Anime gleichen Namens (Regel von releasesAus). */
const EDEN_ANIME = titel(7, 'Eden', 7, 2026)
const EDEN_CARTOON = titel(-7, 'Eden', -7, 2026)
pruefe('Cartoon 1: Anime und Cartoon gleichen Namens → der Anime', ids(findeTitel('»Eden« startet', [EDEN_CARTOON, EDEN_ANIME])) === '7')
pruefe('Cartoon 2: zwei Cartoons gleichen Namens und kein Anime → mehrdeutig', ids(findeTitel('»Eden« startet', [EDEN_CARTOON, titel(-8, 'Eden', -8, 2026)])) === 'mehrdeutig:-7,-8')

/* Mehrdeutig, offen: kein Merkmal, verschiedene Reihen — zwei Beispiele aus dem Bestand. */
const LORD = [titel(137667, 'Lord of Mysteries', 137667, 2025, 'ONA'), titel(199448, 'Lord of Mysteries', 199448, 2026, 'ONA')]
pruefe('offen 1: „Lord of Mysteries“ (zwei ONA) → beide Kandidaten, der erste der Liste gewinnt nicht', ids(findeTitel('Fantasy-Donghua »Lord of Mysteries« erscheint auf Blu-ray', LORD)) === 'mehrdeutig:137667,199448', ids(findeTitel('Fantasy-Donghua »Lord of Mysteries« erscheint auf Blu-ray', LORD)))
pruefe('offen 2: dieselbe Meldung mit umgekehrter Liste → dieselbe Menge, wieder mehrdeutig', ids(findeTitel('Fantasy-Donghua »Lord of Mysteries« erscheint auf Blu-ray', [...LORD].reverse())) === 'mehrdeutig:199448,137667')
pruefe('offen: Film-Meldung, aber kein Film unter den Titeln → mehrdeutig (nicht der erste TV-Titel)', ids(findeTitel('Neuer »Gintama«-Film erscheint auf Netflix', [titel(918, 'Gintama', 918, 2006), titel(9969, 'Gintama', 9969, 2011)], 'streaming')) === 'mehrdeutig:918,9969')
pruefe('Präfix-Weg bleibt wie bisher: kein Namensgleichheits-Urteil, der älteste Kandidat (ungenau)', ids(findeTitel('Neues zu »Berserk Gol«', [titel(40, 'Berserk Golden Age', 40, 2012), titel(41, 'Berserk Golden Age 2', 41, 2013)])) === '40?')

/* Die reine Regel direkt: Reihenfolge, doppelte Kennung, Rückgabe. */
pruefe('namensgleichLoesen: dieselbe Kennung zweimal ist ein Titel', 'titel' in namensgleichLoesen([XENON[0]!, XENON[0]!], '»Xenon«', undefined, false))
pruefe('namensgleichLoesen: leere Liste → mehrdeutig ohne Kandidaten, kein Wurf', 'mehrdeutig' in namensgleichLoesen([], '»Xenon«', undefined, false))

/* Bausteine, die `namensgleichLoesen` aus der Präfix-Regel und dem Staffelweg übernimmt — je zwei Fälle. */
pruefe('meldungsArt: Kategorie kino → film', meldungsArt({ articleTitle: 'Xenon ab Februar', category: 'kino' }) === 'film')
pruefe('meldungsArt: Staffel-Wort → serie', meldungsArt({ articleTitle: 'Zweite Staffel von Xenon', category: 'disc' }) === 'serie')
pruefe('meldungsArt: Disc-Box ohne Hinweis → offen', meldungsArt({ articleTitle: 'Xenon als Box', category: 'disc' }) === undefined)
pruefe('formatPasst: Film passt zu Art film, nicht zu serie', formatPasst(titel(1, 'X', 1, 2000, 'MOVIE'), 'film') && !formatPasst(titel(1, 'X', 1, 2000, 'MOVIE'), 'serie'))
pruefe('formatPasst: TV passt zu Art serie, nicht zu film; OVA nicht zu serie; ohne Art alles', formatPasst(titel(2, 'X', 2, 2000), 'serie') && !formatPasst(titel(2, 'X', 2, 2000), 'film') && !formatPasst(titel(3, 'X', 3, 2000, 'OVA'), 'serie') && formatPasst(titel(3, 'X', 3, 2000, 'OVA'), undefined))
const FILMTITEL = { ...titel(70, 'Clannad', 70, 2007, 'MOVIE') }
pruefe('filmGenreZusatz: „Drama-Film »Clannad«“ meint den Titel selbst (MOVIE ohne Film-Wort im Namen)', filmGenreZusatz(FILMTITEL, 'Anime-Drama-Film »Clannad« erscheint') === true)
pruefe('filmGenreZusatz: „Neuer Film zu »Clannad«“ bleibt verworfen; trägt der Name das Wort, ebenso', filmGenreZusatz(FILMTITEL, 'Neuer Film zu »Clannad«') === false && filmGenreZusatz(titel(71, 'Clannad: Der Film', 71, 2007, 'MOVIE'), 'Drama-Film »Clannad: Der Film«') === false)
pruefe('filmGenreZusatz: Schreibweise und Satzzeichen des Namens zählen nicht (»clannad!«)', filmGenreZusatz(FILMTITEL, 'Anime-Drama-Film »clannad!«') === true)
pruefe('filmGenreZusatz: TV-Titel nie', filmGenreZusatz(titel(72, 'Clannad', 72, 2007), 'Drama-Film »Clannad«') === false)

/* Gegenfälle gegen zu breite Fixes (K46): je Bedingung ein Fall, in dem nur sie entscheidet. */
const GAMMA = [{ ...titel(3, 'Gamma', 3, 2000), titleDe: 'Gamma' }, titel(6, 'Gamma Zwei', 6, 2001)]
pruefe('ein einziger Namenstreffer bleibt bei „Kino“-Meldung und TV-Format (kein Formatfilter ohne Namensgleichheit)', ids(findeTitel('»Gamma« startet im Kino', GAMMA, 'kino')) === '3', ids(findeTitel('»Gamma« startet im Kino', GAMMA, 'kino')))
pruefe('ein einziger Namenstreffer bleibt bei Serien-Meldung und Film-Format', ids(findeTitel('Neue »Xenon Film«-Staffel', [titel(13, 'Xenon Film', 13, 2012, 'MOVIE'), titel(14, 'Anderes', 14, 2012)])) === '13')
const ZWEI97 = [titel(51, 'Dorn', 50, 1997), titel(52, 'Dorn', 52, 1997), titel(53, 'Dorn', 53, 2016)]
pruefe('Jahr: zwei Titel im selben Jahr → mehrdeutig mit genau diesen zwei, nicht dem dritten', ids(findeTitel('»Dorn« (1997) erscheint als Box', ZWEI97)) === 'mehrdeutig:51,52', ids(findeTitel('»Dorn« (1997) erscheint als Box', ZWEI97)))
const MIX = [titel(63, 'Mix', 60, 2001, 'MOVIE'), titel(61, 'Mix', 60, 2005), titel(62, 'Mix', 60, 2008)]
pruefe('Format vor Reihe: „zweite Staffel“ wählt unter den Serien den ältesten (61), nicht den älteren Film (63)', ids(findeTitel('Zweite »Mix«-Staffel startet', MIX)) === '61', ids(findeTitel('Zweite »Mix«-Staffel startet', MIX)))
pruefe('Kategorie allein (kein Film-Wort im Titel) wählt den Film', ids(findeTitel('»Xenon« ab 1. Dezember', XENON, 'kino')) === '12', ids(findeTitel('»Xenon« ab 1. Dezember', XENON, 'kino')))
pruefe('ohne Kategorie bleibt dieselbe Überschrift mehrdeutig', ids(findeTitel('»Xenon« ab 1. Dezember', XENON)).startsWith('mehrdeutig'))

/*
 * Regel 4 (14.12.2026): gleiche Reihe ohne Staffelangabe → der älteste Titel, als unsicher gekennzeichnet (`reihe: true`); nur Namensgleichheit über
 * verschiedene Reihen bleibt mehrdeutig. Zwei Reihen mit je zwei Titeln (Namen und Kennungen nach dem Bestand: Gantz 384/395, Fairy Tail 6702/20626,
 * Gintama 918/9969); Fixtures haben je Rolle mindestens zwei Glieder.
 */
const GANTZ = [titel(395, 'Gantz', 384, 2004), titel(384, 'Gantz', 384, 2004)]
const FAIRY = [titel(20626, 'Fairy Tail', 6702, 2014), titel(6702, 'Fairy Tail', 6702, 2009)]
const GINTAMA = [titel(9969, 'Gintama', 9969, 2011), titel(918, 'Gintama', 918, 2006), titel(21, 'Gintama', 918, 2007), titel(22, 'Gintama', 9969, 2012)]
const reihe = (b: ReturnType<typeof findeTitel>): boolean => !!b && 'reihe' in b && b.reihe === true
const gantz = findeTitel('Neue Box zu »Gantz« erscheint', GANTZ)
pruefe('Regel 4, Reihe 1: Gantz (zwei Titel, eine Reihe, keine Staffel) → 384, unsicher', ids(gantz) === '384' && reihe(gantz), gantz)
const fairy = findeTitel('Zubehör zu »Fairy Tail« erscheint', FAIRY)
pruefe('Regel 4, Reihe 2: Fairy Tail (zwei Titel, andere Reihe, andere Reihenfolge) → 6702, unsicher', ids(fairy) === '6702' && reihe(fairy), fairy)
const fairyStaffel = findeTitel('Dritte »Fairy Tail«-Staffel erscheint', FAIRY)
pruefe('Regel 4: mit Staffelangabe ist der älteste die Basis des Teils, nicht unsicher', ids(fairyStaffel) === '6702' && !reihe(fairyStaffel), fairyStaffel)
const gintama = findeTitel('Neue Box zu »Gintama« erscheint', GINTAMA)
pruefe('Regel 4: zwei Reihen mit je zwei Titeln → mehrdeutig mit allen vier, nichts geraten', ids(gintama) === 'mehrdeutig:9969,918,21,22', gintama)
const gintamaStaffel = findeTitel('Zweite »Gintama«-Staffel erscheint', GINTAMA)
pruefe('Regel 4: zwei Reihen bleiben auch mit Staffelangabe mehrdeutig', ids(gintamaStaffel) === 'mehrdeutig:9969,918,21,22', gintamaStaffel)
const gintamaJahr = findeTitel('»Gintama« (2007) erscheint als Box', GINTAMA)
pruefe('Regel 4: ein Jahr in Klammern wählt den Titel eindeutig, ohne Unsicherheit', ids(gintamaJahr) === '21' && !reihe(gintamaJahr), gintamaJahr)
const gintamaFilm = findeTitel('»Gintama« startet im Kino', [...GINTAMA, titel(30, 'Gintama', 918, 2013, 'MOVIE'), titel(31, 'Gintama', 918, 2014, 'MOVIE')], 'kino')
pruefe('Regel 4: das Format engt auf zwei Filme einer Reihe ein → der ältere, unsicher', ids(gintamaFilm) === '30' && reihe(gintamaFilm), gintamaFilm)
const aGantz = releasesAus([meldung('»Gantz« erscheint als Box', { dates: [{ iso: '2026-11-20', context: 'am' }] })], GANTZ, [], '2026-12-13')
pruefe('releasesAus: Gantz ohne Staffel → Termin an 384 mit Unsicherheitssatz in der Herkunft', aGantz.map((r) => r.titleId).join() === '384' && aGantz[0]!.herkunft?.includes(REIHEN_HINWEIS) === true, aGantz.map((r) => [r.titleId, r.herkunft]))
const aFairy = releasesAus([meldung('Blu-ray der zweiten »Fairy Tail«-Staffel erscheint')], [...FAIRY, titel(20627, 'Fairy Tail Staffel 2', 6702, 2014)], [], '2026-12-13')
pruefe('releasesAus: Fairy Tail mit Staffelangabe → Termin ohne Unsicherheitssatz', aFairy.length === 1 && aFairy[0]!.herkunft?.includes(REIHEN_HINWEIS) !== true, aFairy.map((r) => [r.titleId, r.herkunft]))
const aGintama = releaseIds(meldung('»Gintama« erscheint als Box'), GINTAMA)
pruefe('releasesAus: Gintama (zwei Reihen) → kein Termin, 1 mehrdeutig', aGintama.neu.length === 0 && aGintama.mehrdeutig === 1, aGintama)
const reiheListe: Vorschlag[] = []
const mFairy = meldungenAus([ohneTag('Zubehör zu »Fairy Tail« erscheint im Februar'), ohneTag('Dritte »Fairy Tail«-Staffel erscheint im Februar')], [...FAIRY, titel(20627, 'Fairy Tail Staffel 3', 6702, 2016)], '2026-12-13', [], reiheListe)
pruefe('meldungenAus: ohne Staffel wird die Meldung dem ältesten Titel zugeordnet und in die Liste der unsicheren gelegt, mit Staffel nicht', mFairy.length >= 1 && mFairy.some((m) => m.titleId === 6702) && reiheListe.length === 1 && reiheListe[0]!.articleTitle.startsWith('Zubehör'), { mFairy: mFairy.map((m) => m.titleId), reiheListe: reiheListe.length })
const mGantz = meldungIds(ohneTag('Neue Box zu »Gantz« erscheint im Februar'), GANTZ)
pruefe('meldungenAus: Gantz ohne Staffel → Meldung an 384, nicht mehr offen', mGantz.ids.join() === '384' && mGantz.offen === 0, mGantz)
pruefe('Logzeile unsicher: nennt Zahl und Überschrift', reihenZuordnungZeile([ohneTag('A »X«'), ohneTag('B »Y«')])?.startsWith('2 Meldungen nennen einen Namen') === true && reihenZuordnungZeile([ohneTag('A »X«'), ohneTag('B »Y«')])?.endsWith('A »X« | B »Y«') === true)
pruefe('Logzeile unsicher: ohne Fall keine Zeile', reihenZuordnungZeile([]) === undefined)

/* Aufrufer 1: releasesAus (Meldung mit Termin) — mehrdeutig zählt in Verluste.mehrdeutig, es entsteht kein Termin. */
const aLord = releaseIds(meldung('Fantasy-Donghua »Lord of Mysteries« erscheint auf Blu-ray'), LORD)
pruefe('releasesAus offen 1: Lord of Mysteries → kein Termin, 1 mehrdeutig', aLord.neu.length === 0 && aLord.mehrdeutig === 1 && aLord.ohneTitel === 0, aLord)
const aBerserkOffen = releaseIds(meldung('»Berserk« erscheint in einer neuen Blu-ray-Komplettbox'), BERSERK_2REIHEN)
pruefe('releasesAus offen 2: Berserk ohne Jahr → kein Termin, 1 mehrdeutig', aBerserkOffen.neu.length === 0 && aBerserkOffen.mehrdeutig === 1, aBerserkOffen)
const aBerserkReihe = releaseIds(meldung('»Berserk« erscheint in einer neuen Blu-ray-Komplettbox'), BERSERK)
pruefe('releasesAus Reihe: Berserk 1997 und 2016 (eine Reihe) ohne Jahr → Termin an 33, kein Verlust', aBerserkReihe.neu.join() === '33' && aBerserkReihe.mehrdeutig === 0, aBerserkReihe)
const aKennung = releaseIds(meldung('»Berserk« erscheint in einer neuen Blu-ray-Komplettbox', { titleId: 21560 }), BERSERK)
pruefe('releasesAus: eine gesetzte Kennung (21560, nicht der älteste Titel der Reihe) gilt, auch bei zwei Reihen gleichen Namens', aKennung.neu.join() === '21560' && releaseIds(meldung('»Berserk« erscheint in einer neuen Blu-ray-Komplettbox', { titleId: 21560 }), BERSERK_2REIHEN).neu.join() === '21560' && aKennung.mehrdeutig === 0, aKennung)
const aBerserk97 = releaseIds(meldung('»Berserk« (1997) erscheint in einer neuen Blu-ray-Komplettbox'), BERSERK)
pruefe('releasesAus lösbar 1: Berserk (1997) → Termin an 33', aBerserk97.neu.join() === '33' && aBerserk97.mehrdeutig === 0, aBerserk97)
const aBerserk16 = releaseIds(meldung('»Berserk« (2016) erscheint in einer neuen Blu-ray-Komplettbox'), BERSERK)
pruefe('releasesAus lösbar 2: Berserk (2016) → Termin an 21560', aBerserk16.neu.join() === '21560' && aBerserk16.mehrdeutig === 0, aBerserk16)
const aCafe = releaseIds(meldung('Blu-ray-Termin der zweiten »Cafe Terrace«-Staffel'), CAFE)
pruefe('releasesAus lösbar 3: zweite Staffel einer Reihe → Termin an die zweite Staffel 166477', aCafe.neu.join() === '166477', aCafe)
const aRent = releaseIds(meldung('Design der Box der zweiten »Rent Girl«-Staffel'), RENT)
pruefe('releasesAus lösbar 4: zweite Staffel (nach Jahr sortiert) → 160000', aRent.neu.join() === '160000', aRent)
const aXenon = releaseIds(meldung('»Xenon« startet am 25. Februar', { category: 'kino', platforms: ['kino'] }), XENON)
pruefe('releasesAus lösbar 5: Kategorie kino (kein Film-Wort im Titel) → Termin an den Film 12', aXenon.neu.join() === '12', aXenon)
const aEdenAnime = releaseIds(meldung('»Eden« erscheint als Box', { dates: [{ iso: '2026-12-20', context: 'am' }] }), [EDEN_ANIME], [EDEN_CARTOON])
pruefe('releasesAus: Cartoon gleichen Namens verdrängt den Anime nicht und macht ihn nicht mehrdeutig', aEdenAnime.neu.join() === '7' && aEdenAnime.mehrdeutig === 0, aEdenAnime)
const aGleich = releaseIds(meldung('»Alpha Hunter« erscheint als Box'), [ALPHA, BETA])
pruefe('releasesAus eindeutig: »Alpha Hunter« → Termin an 1, kein Verlust', aGleich.neu.join() === '1' && aGleich.mehrdeutig === 0, aGleich)

/* Aufrufer 2: meldungenAus (Meldung ohne Tag) — mehrdeutig wird gezählt und gelistet, es entsteht keine Meldung. */
const mLord = meldungIds(ohneTag('Zehn neue Minifiguren zu »Lord of Mysteries« vorgestellt'), LORD)
pruefe('meldungenAus offen 1: Lord of Mysteries → keine Meldung, 1 in der Liste', mLord.ids.length === 0 && mLord.offen === 1, mLord)
const mBerserk = meldungIds(ohneTag('»Berserk« erscheint in einer neuen Blu-ray-Komplettbox'), BERSERK_2REIHEN)
pruefe('meldungenAus offen 2: Berserk ohne Jahr → keine Meldung, 1 in der Liste', mBerserk.ids.length === 0 && mBerserk.offen === 1, mBerserk)
const mBerserkReihe = meldungIds(ohneTag('»Berserk« erscheint in einer neuen Blu-ray-Komplettbox'), BERSERK)
pruefe('meldungenAus Reihe: Berserk (eine Reihe) ohne Jahr → Meldung an 33, nicht offen', mBerserkReihe.ids.join() === '33' && mBerserkReihe.offen === 0, mBerserkReihe)
const mBerserk16 = meldungIds(ohneTag('»Berserk« (2016) erscheint in einer neuen Blu-ray-Komplettbox'), BERSERK)
pruefe('meldungenAus lösbar 1: Berserk (2016) → Meldung an 21560', mBerserk16.ids.join() === '21560' && mBerserk16.offen === 0, mBerserk16)
const mXenon = meldungIds(ohneTag('»Xenon« startet im Februar', { category: 'kino' }), XENON)
pruefe('meldungenAus lösbar 2: Kategorie kino (kein Film-Wort im Titel) → Meldung an den Film 12', mXenon.ids.join() === '12' && mXenon.offen === 0, mXenon)
const mAlpha = meldungIds(ohneTag('»Alpha Hunter« erscheint im Februar'), [ALPHA, BETA])
pruefe('meldungenAus eindeutig: »Alpha Hunter« → Meldung an 1', mAlpha.ids.join() === '1' && mAlpha.offen === 0, mAlpha)
const mKennung = meldungIds(ohneTag('»Berserk« erscheint in einer neuen Blu-ray-Komplettbox', { titleId: 21560 }), BERSERK_2REIHEN)
pruefe('meldungenAus: eine gesetzte Kennung braucht keinen Namen → Meldung an 21560 bei zwei Reihen gleichen Namens, nicht mehrdeutig', mKennung.ids.join() === '21560' && mKennung.offen === 0, mKennung)
const reiheMitKennung: Vorschlag[] = []
const mKennungReihe = meldungenAus([ohneTag('»Berserk« erscheint in einer neuen Blu-ray-Komplettbox', { titleId: 21560 })], BERSERK, '2026-12-13', [], reiheMitKennung)
pruefe('meldungenAus: eine gesetzte Kennung (21560, nicht der älteste Titel der Reihe) gilt, ohne Eintrag in der Liste der unsicheren', mKennungReihe.map((m) => m.titleId).join() === '21560' && reiheMitKennung.length === 0, { ids: mKennungReihe.map((m) => m.titleId), liste: reiheMitKennung.length })

/* Die Logzeile des Baus nennt die Überschriften — eine Zahl allein ließe sich nicht nachprüfen. */
pruefe('Logzeile: nennt Zahl und Überschrift', mehrdeutigeMeldungenZeile([ohneTag('A »X«'), ohneTag('B »Y«')])?.startsWith('2 Meldungen nennen einen Namen') === true && mehrdeutigeMeldungenZeile([ohneTag('A »X«'), ohneTag('B »Y«')])?.endsWith('A »X« | B »Y«') === true)
pruefe('Logzeile: ohne mehrdeutige Meldung keine Zeile', mehrdeutigeMeldungenZeile([]) === undefined)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-findetitel-mehrdeutig: alles grün')
