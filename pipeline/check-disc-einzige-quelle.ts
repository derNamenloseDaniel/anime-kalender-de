/**
 * Zusicherungen zu „Ein Tag ohne tragende Quelle gilt nicht weiter als belegt“ (N261, 02.01.2027): `lib/disc-einzige-quelle.ts`, `lib/disc-auslandsausgabe.ts`,
 * `lib/termin-nur-ueberholt.ts`, `ausgabeFolgtTitelseite` und `shared/quelle-tag.ts`. Tage, EANs und Verlage stammen aus den sechs echten Fällen (Memories, I Parry Everything!,
 * Vampire Princess Miyu, My Hero Academia Season 7, Gods’ Games We Play) und ihren Gegenfällen; Kennungen erfunden. Läuft in `check:logic`, die Verdrahtung im Bau prüft
 * `check-termin-nur-ueberholt-bau.ts`.
 */
import type { Quelle, Release } from '../shared/types.ts'
import { tagAussage } from '../shared/quelle-tag.ts'
import { aniSearchDatumAnwenden } from './lib/disc-anisearch-datum.ts'
import { auslandsausgabenEntfernen, istAuslandsausgabe, verlageMitDeutsch } from './lib/disc-auslandsausgabe.ts'
import { echterTag } from './lib/disc-anisearch-weiter.ts'
import { einzigerArtikel, tagDerEinzigenQuelle, tagJeArtikel } from './lib/disc-einzige-quelle.ts'
import type { DiscAusgabeRoh, DiscIndex } from './lib/disc-ean.ts'
import { ausgabeFolgtTitelseite } from './lib/quelle-ueberholt.ts'
import { nurUeberholt, nurUeberholteKennzeichnen } from './lib/termin-nur-ueberholt.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const HEUTE = '2027-01-02'
const SEITE = 'https://www.anisearch.de/article/916207,memoiren-blu-ray'
const MELDUNG = 'https://www.anime2you.de/news/9044592/neuheiten/'
const disc = (tag: string, sources = [SEITE], mehr: Partial<Release> = {}): Release =>
  ({ slug: 'memoiren', titleId: 900001, name: 'Memoiren', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, year: 2026, sources, ...mehr }) as Release

console.log('Die aniSearch-Seite ist die einzige Quelle')
gleich('die Artikelnummer, mit und ohne www', [einzigerArtikel(disc('x')), einzigerArtikel(disc('x', ['https://anisearch.de/article/916207']))], ['916207', '916207'])
gleich('keine: zweite Quelle, andere Seite, Titelseite, fremder Wirt, gar keine', [[SEITE, MELDUNG], [MELDUNG], ['https://www.anisearch.de/anime/2294,memories'], ['https://x.example/?u=https://www.anisearch.de/article/916207'], []].map((s) => einzigerArtikel(disc('x', s)) ?? null), [null, null, null, null, null])

const zeile = (nr: number | undefined, datum: string): DiscAusgabeRoh => ({ datum, format: 'Blu-ray', kurz: 'Memoiren', ...(nr ? { url: `https://www.anisearch.de/article/${nr},x` } : {}) })
const AUSGABEN = { 900002: [zeile(916205, '2026-11-20')], 900001: [zeile(157546, '2024-05-16'), zeile(916207, '2026-11-19'), zeile(undefined, '2004-05-11')], 900003: [] }
const tage = tagJeArtikel({ ausgaben: AUSGABEN })
gleich('Tag je Artikel über alle Titel, Zeilen ohne Adresse zählen nicht', [...tage], [['157546', '2024-05-16'], ['916207', '2026-11-19'], ['916205', '2026-11-20']])
const neu = (tag: string, seite: string, sources = [SEITE]): string | undefined => tagDerEinzigenQuelle(disc(tag, sources), new Map([['916207', seite]]))?.datum
gleich('Memories: 18.11. gezeigt, die Seite nennt den 19.11.', tagDerEinzigenQuelle(disc('2026-11-18'), tage), { datum: '2026-11-19', url: SEITE })
gleich('auch ein früherer Tag gilt: niemand sonst trägt unseren', neu('2027-03-05', '2026-12-11'), '2026-12-11')
gleich('derselbe Tag, Platzhalter (31.12., Monat ohne Tag), unbekannte Seite: keine Aussage', [neu('2026-11-19', '2026-11-19') ?? null, neu('2026-12-01', '2027-12-31') ?? null, neu('2026-12-01', '2027-03-00') ?? null, tagDerEinzigenQuelle(disc('2026-11-18'), new Map()) ?? null], [null, null, null, null])
gleich('mit einer zweiten Quelle entscheidet der Vergleich in `disc-anisearch-datum.ts`', neu('2026-11-18', '2026-11-19', [SEITE, MELDUNG]), undefined)

gleich('Platzhalter: 31.12. und Monat ohne Tag, nicht der 30.12. oder der 31. eines anderen Monats', ['2027-12-31', '2027-03-00', '2026-12-30', '2026-10-31'].map(echterTag), [false, false, true, true])

const index: DiscIndex = { ausgaben: AUSGABEN, artikel: {} }
const rs = [disc('2026-11-20', [MELDUNG]), disc('2026-11-18'), disc('2026-11-18', [SEITE], { releaseType: 'batch', platform: 'netflix' })]
const wechsel = aniSearchDatumAnwenden(rs, index, new Map(), HEUTE)
gleich('der Bauschritt setzt den Tag auch ohne Nummer, ohne Gedächtnis und in der Vergangenheit, nur bei Discs', rs.map((r) => r.schedule.firstEpisodeDate), ['2026-11-20', '2026-11-19', '2026-11-18'])
gleich('er meldet alten und neuen Tag, die Quelle nennt den neuen', [wechsel, rs[1]!.sources, rs[1]!.quellen?.map((q) => [q.url, q.sagt, q.stand])], [[{ name: 'Memoiren', von: '2026-11-18', nach: '2026-11-19' }], [SEITE], [[SEITE, '2026-11-19', 'aktuell']]])

console.log('Ausländische Ausgaben')
const artikel: DiscIndex['artikel'] = {
  1: { ean: '5061085520475', publisher: 'MVM Entertainment Ltd.' },
  2: { ean: '0737187018206', publisher: 'AnimEigo, Inc.' },
  3: { ean: '704400112089', publisher: 'Crunchyroll' },
  4: { ean: '7630017539342', publisher: 'Crunchyroll', audio: ['Japanisch', 'Deutsch'] },
  5: { ean: '0194397000001', publisher: 'peppermint anime GmbH' },
  6: { ean: '0190758000001', publisher: 'peppermint anime GmbH', audio: ['Deutsch (Dolby Digital 5.1)'] },
  7: { ean: '4020628530839', publisher: 'KSM Anime' },
  8: { ean: '5051890000001', publisher: 'Warner Bros. Entertainment GmbH', audio: ['Englisch', 'Deutsch'] },
  9: { ean: '5051890000002', publisher: 'Warner Bros. Entertainment GmbH' },
  10: { publisher: 'MVM Entertainment Ltd.' },
  11: { ean: '5061085520475' },
  12: { ean: '4534530000001', publisher: 'Aniplex of America Inc.', audio: ['Englisch'] },
  13: { ean: '9322225000001', publisher: 'Madman' },
  14: { ean: '4988003000001', publisher: 'Avex Pictures Inc.' },
  15: { ean: '1300000000001', publisher: 'Discotek Media' },
  16: { ean: '1400000000001', publisher: 'Discotek Media' },
  18: { ean: '5051890000003', publisher: 'Warner Home Video - DVD' },
  17: { ean: '50610855204', publisher: 'MVM Entertainment Ltd.' },
} as unknown as DiscIndex['artikel']
const deutsche = verlageMitDeutsch(artikel)
gleich('Firmen und Verlage mit deutschem Ton unter ausländischer EAN; Crunchyrolls deutsche Discs haben eine Schweizer', [...deutsche], ['0190758', 'peppermint anime GmbH', '5051890', 'Warner Bros. Entertainment GmbH'])
gleich('weder derselbe Verlag unter anderer Firma (peppermint) noch dieselbe Firma unter anderem Verlagsnamen (Warner Home Video) gilt als ausländisch', [5, 9, 18].map((n) => istAuslandsausgabe(artikel[n], deutsche)), [false, false, false])
gleich('ausländisch: MVM, AnimEigo, Crunchyroll USA (UPC), Aniplex USA, Australien, Japan, USA bis 13', Object.keys(artikel).filter((n) => istAuslandsausgabe(artikel[n], deutsche)).map(Number), [1, 2, 3, 12, 13, 14, 15])
gleich('unbekannter Artikel: keine Aussage', istAuslandsausgabe(undefined, deutsche), false)
const aus = (nr: number): string => `https://www.anisearch.de/article/${nr},x`
const liste = [disc('2026-10-22', [aus(7)], { name: 'Deutsch' }), disc('2026-09-28', [aus(1)], { name: 'Parade' }), disc('2026-09-08', [aus(1), MELDUNG], { name: 'Zwei Quellen' }), disc('2026-09-08', [aus(2)], { name: 'Miu' }), disc('2026-09-08', [aus(1)], { name: 'Stream', releaseType: 'batch' }), disc('2026-11-06', [MELDUNG], { name: 'Meldung' })]
gleich('der Bau nennt, was entfällt', auslandsausgabenEntfernen(liste, { ausgaben: {}, artikel }), ['Parade (2026-09-28)', 'Miu (2026-09-08)'])
gleich('deutsche Disc, zweite Quelle, Stream und Meldung bleiben in ihrer Reihenfolge', liste.map((r) => r.name), ['Deutsch', 'Zwei Quellen', 'Stream', 'Meldung'])

console.log('Nur überholte Quellen')
const q = (url: string, mehr: Partial<Quelle>): Quelle => ({ url, name: 'x', gesehenAm: '2026-10-02', stand: 'aktuell', ...mehr })
const GODS = disc('2026-12-01', [SEITE], { quellen: [q('alt', { sagt: '2026-12-01', stand: 'vermutlich-ueberholt' }), q(SEITE, { ausgabeAm: '2027-12-31' })] })
gleich('Gods’ Games: die einzige Quelle nennt den 31.12.2027; was nicht mehr in `sources` steht, trägt nicht', nurUeberholt(GODS), true)
const mit = (quellen: Quelle[], mehr: Partial<Release> = {}): boolean => nurUeberholt({ ...GODS, sources: quellen.map((x) => x.url), quellen, ...mehr } as Release)
const anders = q('a', { sagt: '2026-12-04' })
gleich('zwei Quellen, beide nennen einen anderen Tag', mit([anders, q('b', { ausgabeAm: '2026-12-11' })]), true)
gleich('eine trägt den Tag, an erster oder letzter Stelle', [mit([anders, q('b', { sagt: '2026-12-01' })]), mit([q('b', { sagt: '2026-12-01' }), anders])], [false, false])
gleich('eine nennt keinen Tag, oder wir kennen sie nicht: offen', [mit([anders, q('b', {})]), mit([anders], { sources: ['a', 'c'] })], [false, false])
gleich('ohne Quelle, ohne Quellenangaben, ohne Tag: keine Aussage', [mit([]), mit([anders], { quellen: undefined }), mit([anders], { schedule: { firstEpisodeDate: '' } } as Partial<Release>)], [false, false, false])
gleich('Folge 1 am Termin ist ein eigener Beleg, an einem anderen Tag nicht', [mit([anders], { platform: 'crunchyroll', schedule: { firstEpisodeDate: '2026-12-01', observed: { 1: '2026-12-01' } } } as Partial<Release>), mit([anders], { platform: 'crunchyroll', schedule: { firstEpisodeDate: '2026-12-01', observed: { 1: '2026-12-04' } } } as Partial<Release>)], [false, true])
gleich('alle Arten, nur Fernsehen nicht (`sagt` ist dort der Sichtungstag)', [mit([anders], { platform: 'kino' }), mit([anders], { platform: 'netflix' }), mit([anders], { platform: 'tv' })], [true, true, false])
const drei = [disc('2026-12-04', ['a'], { name: 'belegt', quellen: [anders] }), disc('2026-12-01', ['a'], { name: 'neu', quellen: [anders] }), { ...GODS, name: 'schon ≈', schedule: { ...GODS.schedule, estimated: true } }] as Release[]
const vorher = drei[1]!.schedule
gleich('„≈“ nur dort, wo es fehlt; genannt wird nur der neue Fall', [nurUeberholteKennzeichnen(drei), drei.map((r) => r.schedule.estimated ?? false)], [['neu (2026-12-01)'], [false, true, true]])
gleich('der Zeitplan wird ersetzt, nicht verändert', vorher, { firstEpisodeDate: '2026-12-01' })

console.log('Titelseite gegen ältere Lesung der Artikelseite')
const gelesen = [q(SEITE, { sagt: '2027-02-08', ausgabeAm: '2026-12-14' }), q(MELDUNG, { sagt: '2026-09-28', ausgabeAm: '2026-12-14' })]
gleich('I Parry: die Titelseite nennt den 08.02.2027, die Lesung vom Oktober zieht mit, andere Quellen nicht', ausgabeFolgtTitelseite([q(SEITE, { sagt: '2027-02-08' }), q(MELDUNG, { sagt: '2027-02-08' })], gelesen).map((x) => [x.url, x.sagt, x.ausgabeAm]), [[SEITE, '2027-02-08', '2027-02-08'], [MELDUNG, '2026-09-28', '2026-12-14']])
gleich('ohne frische Aussage bleibt die Lesung; ohne Lesung entsteht keine', [ausgabeFolgtTitelseite([q(SEITE, {})], gelesen)[0]!.ausgabeAm, ausgabeFolgtTitelseite([q(SEITE, { sagt: '2027-02-08' })], [q(SEITE, { sagt: '2027-02-08' })])[0]!.ausgabeAm], ['2026-12-14', undefined])

console.log('Was eine Quelle heute zum Tag sagt')
const T = '2026-11-19'
gleich('`bestaetigt` vor `ausgabeAm` vor `sagt`', [tagAussage('adn', { bestaetigt: T, ausgabeAm: '2026-11-18', sagt: '2026-11-18' }, T), tagAussage('disc', { ausgabeAm: T, sagt: '2026-11-18' }, T), tagAussage('disc', { ausgabeAm: '2026-11-18', sagt: T }, T), tagAussage('disc', { sagt: T }, T)], ['nennt', 'nennt', 'anderer', 'nennt'])
gleich('Monat und Freitext sind kein Tag', [tagAussage('disc', { ausgabeAm: '2026-11', sagt: T }, T), tagAussage('disc', { sagt: 'ab 2026-11-18' }, T), tagAussage('disc', { sagt: '2026-11-18 20:15' }, T)], ['nennt', 'offen', 'offen'])
gleich('Fernsehen: kein Gegenbeweis, aber ein Beleg', [tagAussage('tv', { sagt: '2026-11-18' }, T), tagAussage('tv', { sagt: T }, T)], ['offen', 'nennt'])

console.log(`Disc mit einziger Quelle: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
