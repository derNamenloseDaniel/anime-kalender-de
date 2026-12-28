/**
 * Zusicherungen zu `lib/disc-aus-uebersicht.ts` (N186, 28.12.2026): Eine Ausgabe, die nur in Monatsübersicht oder Verschiebungstabelle steht, wird ein
 * Disc-Termin, wenn alles eindeutig ist; sonst steht sie mit Grund in `offen`. Zu jeder Bedingung gehört ein Fall, in dem nur sie entscheidet. Namen und Tage
 * folgen den echten Zeilen (Anime2You 1086157, 1087082, 1068595), die Kennungen sind erfunden.
 */
import type { Release, Title } from '../shared/types.ts'
import { ausgabeText, discsAusUebersicht, uebersichtZeile, type ZeilenArtikel } from './lib/disc-aus-uebersicht.ts'
import { ausgabeAus, vergleicheAusgabe, werkName } from './lib/disc-ausgabe-vergleich.ts'
import { ersteProduktseite } from './lib/anime2you-disc-kauf.ts'
import { discZeile } from './lib/anime2you-disc-zeile.ts'
import { verlagAusMarke } from './lib/anime2you-disc-verlag.ts'
import { nameIndex, titelUndTeil } from './lib/anime2you-uebernahme.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { mitTabelle, mitZusatz } from './lib/disc-zeilen-zusatz.ts'
import { leseDiscUebersicht, type DiscZeile } from './lib/disc-uebersicht.ts'
import type { Verschiebung } from './lib/disc-verschiebungen.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const HEUTE = '2026-12-28'
const SHOP = 'https://animoon-publishing.de/products/'
const titel = (id: number, titleDe: string, extra: Partial<Title> = {}): Title => ({ id, titleDe, format: 'TV', jpYear: 2025, franchiseId: id, ...extra }) as Title
const TITEL: Title[] = [
  titel(900001, 'Nukiwelt'),
  titel(900002, 'Zieh dich an, Takane!'),
  titel(900003, 'Fliegende Hexen', { jpYear: 2008 }),
  titel(900004, 'Fliegende Hexen 2', { jpYear: 2010, franchiseId: 900003 }),
  titel(900005, 'Fliegende Hexen: Weg nach Berlin', { jpYear: 2020, franchiseId: 900003 }),
  titel(900006, 'Der letzte Angriff', { format: 'MOVIE' }),
  titel(900007, 'Zwillinge'),
  titel(900008, 'Zwillinge'),
  titel(900009, 'Weite Reise', { titleEn: 'Weite Reise', jpYear: 2021 }),
  titel(900010, 'Weite Reise', { titleEn: 'Weite Reise Season 2', jpYear: 2023, franchiseId: 900009 }),
]
const zeile = (t: string, extra: Partial<DiscZeile> = {}): DiscZeile => ({ datum: '2027-01-29', titel: t, label: 'animoon-publishing', format: 'serie', medium: 'dvd blu-ray', edition: 'limited-edition', kauf: `${SHOP}ware`, ...extra })
const UEBERSICHT = 'https://www.anime2you.de/news/9186157/disc-neuheiten-januar-2027/'
const TABELLE = 'https://www.anime2you.de/news/9187082/22-termine-verschoben/'
const uebersicht = (...discZeilen: DiscZeile[]): ZeilenArtikel => ({ articleUrl: UEBERSICHT, publishedAt: '2026-12-25', discZeilen })
const tabelle = (publishedAt: string, ...verschiebungen: Verschiebung[]): ZeilenArtikel => ({ articleUrl: `${TABELLE}${publishedAt}/`, publishedAt, verschiebungen })
const schub = (t: string, alt: string, neu: string, extra: Partial<Verschiebung> = {}): Verschiebung => ({ titel: t, alt, neu, verlag: 'AniMoon Publishing', kauf: `${SHOP}ware`, ...extra })
const disc = (titleId: number, name: string, tag: string, edition?: string): Release => ({ slug: `hand-${titleId}-${tag}`, titleId, name, edition, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, sources: [] }) as unknown as Release
const FREMD = disc(900099, 'Ganz etwas anderes – Vol. 2', '2027-01-29', 'Blu-ray')

const lauf = (artikel: ZeilenArtikel[], vorhanden: Release[] = []) => discsAusUebersicht({ artikel, titel: TITEL, vorhanden: [FREMD, ...vorhanden, disc(900098, 'Noch etwas – Vol. 2', '2027-01-29')], heute: HEUTE })
const kurz = (artikel: ZeilenArtikel[], vorhanden: Release[] = []): string => {
  const e = lauf(artikel, vorhanden)
  if (e.offen.some((o) => /undefined/.test(o.grund!))) return 'Grund ohne Text'
  return [...e.releases.map((r) => `${r.name} ${r.schedule.firstEpisodeDate}`), ...e.offen.map((o) => o.grund!.split(':')[0])].join(' | ')
}
const NUKI2 = zeile('Nukiwelt – Vol. 2')
const NEU2 = 'Nukiwelt – Vol. 2 2027-01-29'

console.log('Ein Termin entsteht')
const { releases: [r] } = lauf([uebersicht(zeile('Unbekanntes Werk'), NUKI2)], [disc(900001, 'Nukiwelt – Vol. 1', '2026-12-10')])
gleich('Übersicht: Band 2 neben vorhandenem Band 1, alle Felder', r, {
  slug: 'auto-uebersicht-900001-vol2',
  titleId: 900001,
  name: 'Nukiwelt – Vol. 2',
  platform: 'disc',
  releaseType: 'disc',
  publisher: 'AniMoon Publishing',
  edition: 'Limited Edition, DVD, Blu-ray',
  buyUrl: `${SHOP}ware`,
  schedule: { firstEpisodeDate: '2027-01-29' },
  year: 2027,
  herkunft: 'Automatisch übernommen aus der Disc-Liste von Anime2You.',
  automatisch: true,
  sources: [UEBERSICHT],
  quellen: [{ url: UEBERSICHT, name: 'anime2you.de', gesehenAm: HEUTE, sagt: '2027-01-29', stand: 'aktuell', ausgabeHinweis: 'Vol 2' }],
})
gleich('Tabelle: neuer Tag, nicht der alte', kurz([tabelle('2026-12-19', schub('Zieh dich an, Takane! – Vol. 3 (Limited Edition)', '2027-02-19', '2027-03-19'))]), 'Zieh dich an, Takane! – Vol. 3 2027-03-19')
gleich('„(Staffel 2)“ trifft die Serie mit der Zahl im Namen, obwohl weitere so beginnen', lauf([tabelle('2026-11-06', schub('Fliegende Hexen (Staffel 2) – Vol. 3 (Limited Edition)', '2027-01-15', '2027-02-26'))]).releases.map((x) => [x.titleId, x.slug, x.name]), [[900004, 'auto-uebersicht-900004-vol3', 'Fliegende Hexen (Staffel 2) – Vol. 3']])
gleich('zwei Staffeln mit demselben deutschen Namen: die Staffel steht im Namen des Termins', lauf([uebersicht(zeile('Weite Reise (Staffel 2) – Vol. 1'))]).releases.map((x) => [x.titleId, x.name]), [[900010, 'Weite Reise – Staffel 2 – Vol. 1']])
gleich('Gesamtausgabe neben Vol. 1 am anderen Tag ist eine eigene Ausgabe', kurz([uebersicht(zeile('Nukiwelt', { edition: 'gesamtausgabe' }))], [disc(900001, 'Nukiwelt – Vol. 1', '2026-12-10')]), 'Nukiwelt 2027-01-29')
gleich('Band 2 neben der Gesamtausgabe am anderen Tag auch', kurz([uebersicht(NUKI2)], [disc(900001, 'Nukiwelt', '2026-12-10', 'Gesamtausgabe')]), NEU2)
gleich('Kein Link in der Zeile: Produktseite über EAN und ASIN der Ausgabe', discsAusUebersicht({ artikel: [uebersicht({ ...NUKI2, kauf: undefined })], titel: TITEL, vorhanden: [], heute: HEUTE, discIndex: { ausgaben: { 900001: [{ datum: '2027-01-29', kurz: 'Vol. 2/3', format: 'Blu-ray', url: 'https://x/article/77,a' }] }, artikel: { 77: { ean: '4000000000077', publisher: 'A', umfang: 'V' } }, asin: { 4000000000077: 'B000000077' } } }).releases.map((x) => x.buyUrl), ['https://www.amazon.de/dp/B000000077'])

console.log('Schon im Kalender: gedeckt oder anderer Tag, nie doppelt')
gleich('gleicher Titel, gleicher Band, gleicher Tag', kurz([uebersicht(NUKI2)], [disc(900001, 'Ganz anders benannt – Vol. 2', '2027-01-29')]), '')
gleich('gleicher Titel, gleicher Tag, ohne Band (Handeintrag)', kurz([uebersicht(NUKI2)], [disc(900001, 'Nukiwelt', '2027-01-29')]), '')
gleich('Steelbook neben Standard am selben Tag', kurz([uebersicht(zeile('Nukiwelt', { edition: 'steelbook' }))], [disc(900001, 'Nukiwelt', '2027-01-29', 'Blu-ray')]), '')
gleich('Steelbook und Standard in derselben Übersicht: ein Termin', kurz([uebersicht(NUKI2, zeile('Nukiwelt – Vol. 2 (Steelbook)', { edition: 'steelbook' }))]), NEU2)
gleich('gleicher Band an einem anderen Tag', kurz([uebersicht(NUKI2)], [disc(900001, 'Nukiwelt – Vol. 2', '2027-02-05')]), 'andererTag')
gleich('Band 1 gegen eine Disc ohne Nummer an einem anderen Tag', kurz([uebersicht(zeile('Nukiwelt – Vol. 1'))], [disc(900001, 'Nukiwelt', '2027-02-05')]), 'ausgabeUnklar')
gleich('Zeile ohne unbekannten Titel, gleicher Name an einem anderen Titel, gleicher Tag', kurz([uebersicht(zeile('Unbekanntes Werk – Vol. 2'))], [disc(900050, 'Unbekanntes Werk – Vol. 2', '2027-01-29')]), '')
gleich('gleiche Reihe, gleicher Tag, an die andere Staffel gehängt', kurz([uebersicht(zeile('Fliegende Hexen (Staffel 2) – Vol. 3'))], [disc(900003, 'Anders benannt – Vol. 3', '2027-01-29')]), 'ausgabeUnklar')
gleich('… eine andere Nummer am selben Tag nicht', kurz([uebersicht(zeile('Fliegende Hexen (Staffel 2) – Vol. 3'))], [disc(900003, 'Anders benannt – Vol. 4', '2027-01-29')]), 'Fliegende Hexen (Staffel 2) – Vol. 3 2027-01-29')
gleich('… an einem anderen Tag nicht', kurz([uebersicht(zeile('Fliegende Hexen (Staffel 2) – Vol. 3'))], [disc(900003, 'Anders benannt – Vol. 3', '2027-01-30')]), 'Fliegende Hexen (Staffel 2) – Vol. 3 2027-01-29')
gleich('ein Stream desselben Titels deckt keine Disc', kurz([uebersicht(NUKI2)], [{ ...disc(900001, 'Nukiwelt – Vol. 2', '2027-01-29'), platform: 'netflix', releaseType: 'batch' } as Release]), NEU2)

console.log('Nicht eindeutig: Grund statt Termin')
gleich('nur der Schuber („DAN DA DAN (Staffel 2) – Sammelschuber (Exklusiv)“); „(… mit Sammelschuber)“ ist eine Disc', [kurz([uebersicht(zeile('Nukiwelt – Sammelschuber (Exklusiv)'))]), kurz([uebersicht(zeile('Nukiwelt – Vol. 2 (Limited Edition – Sammelschuber)'))])], ['keineDisc', NEU2])
gleich('unbekannter Titel', kurz([uebersicht(zeile('Unbekanntes Werk'))]), 'ohneTitel')
gleich('zwei Titel gleichen Namens', kurz([uebersicht(zeile('Zwillinge – Vol. 1'))]), 'mehrdeutig')
gleich('Staffel, die der Titel nicht trägt', kurz([uebersicht(zeile('Nukiwelt (Staffel 3) – Vol. 1'))]), 'ohneTeil')
gleich('Film in der Übersicht, Serie im Bestand', kurz([uebersicht(zeile('Nukiwelt', { format: 'film' }))]), 'format')
gleich('Serie in der Übersicht, Film im Bestand', kurz([uebersicht(zeile('Der letzte Angriff'))]), 'format')
gleich('Film in Übersicht und Bestand', kurz([uebersicht(zeile('Der letzte Angriff', { format: 'film' }))]), 'Der letzte Angriff 2027-01-29')
gleich('nur Originalton mit Untertiteln', kurz([uebersicht(zeile('Nukiwelt – Vol. 2', { edition: 'OmU' }))]), 'originalton')
gleich('unbekannter Verlag', kurz([uebersicht(zeile('Nukiwelt – Vol. 2', { label: 'pidax' }))]), 'ohneVerlag')
gleich('Tabelle ohne Verlag (vor dem Nachlesen)', kurz([tabelle('2026-12-19', schub('Nukiwelt – Vol. 2', '2027-01-15', '2027-01-29', { verlag: undefined }))]), 'ohneVerlag')
gleich('ohne Verlag, aber schon im Kalender: der Grund ist der Tag, nicht der Verlag', kurz([tabelle('2026-12-19', schub('Nukiwelt – Vol. 2', '2027-01-15', '2027-01-29', { verlag: undefined }))], [disc(900001, 'Nukiwelt – Vol. 2', '2027-02-05')]), 'andererTag')
gleich('keine Produktseite', kurz([uebersicht({ ...NUKI2, kauf: undefined })]), 'ohneKaufweg')
gleich('Tabelle: 183 Tage später gilt, 184 nicht', [kurz([tabelle('2026-12-19', schub('Nukiwelt – Vol. 2', '2027-01-15', '2027-07-17'))]), kurz([tabelle('2026-12-19', schub('Nukiwelt – Vol. 2', '2027-01-15', '2027-07-18'))])], ['Nukiwelt – Vol. 2 2027-07-17', 'jahrUnsicher'])
gleich('derselbe Artikel nennt zwei Tage', kurz([uebersicht(NUKI2, { ...NUKI2, titel: 'Nukiwelt – Vol. 2 (Steelbook)', datum: '2027-02-05' })]), 'mehrereTage')
gleich('der Grund nennt den vorhandenen Termin', lauf([uebersicht(NUKI2)], [disc(900001, 'Nukiwelt – Vol. 2', '2027-02-05')]).offen, [{ titel: 'Nukiwelt – Vol. 2', artikel: UEBERSICHT, tag: '2027-01-29', anbieter: ['disc'], quelle: 'Disc-Liste', grund: 'andererTag: Dieselbe Ausgabe steht mit einem anderen Tag im Kalender (Nukiwelt – Vol. 2, 2027-02-05)' }])

const ani = (datum: string, historie?: Record<string, []>, name = 'Nukiwelt – Vol. 2', id = 900001, edition = 'Nukiwelt - Vol. 2/3'): string => {
  const ausgabe = { edition, datum, kurz: 'Vol. 2/3', format: 'Blu-ray', url: 'https://www.anisearch.de/article/77,a' }
  const e = discsAusUebersicht({ artikel: [uebersicht(zeile(name))], titel: TITEL, vorhanden: [], heute: HEUTE, historie, discIndex: { ausgaben: { [id]: [ausgabe] }, artikel: { 77: { publisher: 'A', umfang: 'V', fetchedAt: '2026-12-27T05:00:00Z' } } } })
  return [...e.releases.map((x) => x.schedule.firstEpisodeDate), ...e.offen.map((o) => o.grund!.replace(/: aniSearch nennt .*\(/, ' ('))].join()
}
gleich('aniSearch nennt einen anderen Tag: kein neuer Termin, der Grund nennt ihn', ani('2027-05-14'), 'aniSearchTag (2027-05-14)')
gleich('… derselbe Tag oder der Platzhalter 31.12.: Termin', [ani('2027-01-29'), ani('2027-12-31')], ['2027-01-29', '2027-01-29'])
gleich('… den Termin gab es schon in einem früheren Bau: er bleibt', ani('2027-05-14', { 'auto-uebersicht-900001-vol2': [] }), '2027-01-29')
gleich('… ein anderer Termin zählt dafür nicht', ani('2027-05-14', { 'auto-uebersicht-900001-vol1': [] }), 'aniSearchTag (2027-05-14)')
gleich('… auch bei „Staffel 2“ im Namen der Ausgabe', ani('2027-05-14', undefined, 'Fliegende Hexen (Staffel 2) – Vol. 2', 900004, 'Fliegende Hexen: Staffel 2 - Vol. 2/3'), 'aniSearchTag (2027-05-14)')

console.log('Mehrere Artikel und Zeitfenster')
const ALT = tabelle('2026-11-06', schub('Nukiwelt – Vol. 2 (Limited Edition)', '2026-12-11', '2027-01-15'))
const JUNG = tabelle('2026-12-26', schub('Nukiwelt – Vol. 2 (Limited Edition)', '2027-01-29', '2027-02-26'))
gleich('der jüngste Artikel gilt, gleich in welcher Reihenfolge', [kurz([ALT, uebersicht(NUKI2), JUNG]), kurz([JUNG, ALT, uebersicht(NUKI2)])], ['Nukiwelt – Vol. 2 2027-02-26', 'Nukiwelt – Vol. 2 2027-02-26'])
gleich('gedeckt durch den jüngsten: die älteren melden nichts', kurz([ALT, uebersicht(NUKI2)], [disc(900001, 'Nukiwelt – Vol. 2', '2027-01-29')]), '')
gleich('„&“ und „and“ sind dieselbe Ausgabe: der ältere Artikel zählt nicht', kurz([tabelle('2026-10-02', schub('Nuki & Welt – Vol. 2', '2026-12-11', '2027-01-15')), uebersicht(zeile('Nuki and Welt – Vol. 2'))], [disc(900098, 'Nuki and Welt – Vol. 2', '2027-01-29')]), '')
gleich('„(Exklusiv)“ gehört nicht zum Namen', kurz([uebersicht(zeile('Nukiwelt – Vol. 2 (Exklusiv)'))]), NEU2)
gleich('zwei Schreibweisen desselben Titels ergeben einen Termin', kurz([uebersicht(zeile('Fliegende Hexen 2 – Vol. 3'), zeile('Fliegende Hexen (Staffel 2) – Vol. 3'))]), 'Fliegende Hexen 2 – Vol. 3 2027-01-29')
gleich('Vol. 3 der ersten und der zweiten Staffel sind zwei Ausgaben', kurz([uebersicht(zeile('Fliegende Hexen – Vol. 3'), zeile('Fliegende Hexen (Staffel 2) – Vol. 3'))]), 'Fliegende Hexen – Vol. 3 2027-01-29 | Fliegende Hexen (Staffel 2) – Vol. 3 2027-01-29')
gleich('„Staffel 1“ und keine Angabe sind dieselbe Ausgabe: der ältere Artikel zählt nicht', lauf([tabelle('2026-10-02', schub('Nukiwelt – Vol. 2', '2026-12-11', '2027-01-15', { verlag: undefined })), uebersicht(zeile('Nukiwelt (Staffel 1) – Vol. 2'))], [disc(900001, 'Nukiwelt – Vol. 2', '2027-01-29')]).gezaehlt, { gelesen: 2, aeltererArtikel: 1, gedeckt: 1, neu: 0 })
gleich('die zweite Schreibweise ist gezählt', lauf([uebersicht(zeile('Fliegende Hexen 2 – Vol. 3'), zeile('Fliegende Hexen (Staffel 2) – Vol. 3'))]).gezaehlt, { gelesen: 2, aeltererArtikel: 1, neu: 1 })
gleich('gedeckt über den Titel, nicht den Namen: gezählt', lauf([uebersicht(NUKI2)], [disc(900001, 'Ganz anders benannt – Vol. 2', '2027-01-29')]).gezaehlt, { gelesen: 1, aeltererArtikel: 0, gedeckt: 1, neu: 0 })
gleich('Grund im Wortlaut', lauf([uebersicht(zeile('Unbekanntes Werk'))]).offen[0]?.grund, 'ohneTitel: Kein Titel im Bestand mit genau diesem Namen')
gleich('… an zwei Tagen desselben Artikels: keiner', kurz([uebersicht(zeile('Fliegende Hexen 2 – Vol. 3'), zeile('Fliegende Hexen (Staffel 2) – Vol. 3', { datum: '2027-02-05' }))]), 'mehrereTage | mehrereTage')
gleich('… an zwei Tagen zweier Artikel: der jüngere', kurz([uebersicht(zeile('Fliegende Hexen (Staffel 2) – Vol. 3')), tabelle('2026-12-19', schub('Fliegende Hexen 2 – Vol. 3', '2027-01-15', '2027-02-05'))]), 'Fliegende Hexen (Staffel 2) – Vol. 3 2027-01-29')
gleich('90 Tage nach dem Tag noch da, am 91. nicht mehr', [kurz([uebersicht({ ...NUKI2, datum: '2026-09-29' })]), kurz([uebersicht({ ...NUKI2, datum: '2026-09-28' })])], ['Nukiwelt – Vol. 2 2026-09-29', ''])
gleich('Zeilen eines anderen Artikels zählen nicht als Übersicht', kurz([{ articleUrl: 'https://www.anime2you.de/news/9000001/shop-neuheiten/', publishedAt: '2026-12-25', discZeilen: [NUKI2] }]), '')
const viele = lauf([ALT, uebersicht(NUKI2, zeile('Unbekanntes Werk'), { ...zeile('Zwillinge – Vol. 1'), datum: '2026-01-02' }, zeile('Zieh dich an, Takane!'))], [disc(900002, 'Zieh dich an, Takane!', '2027-01-29')])
gleich('jede Zeile ist gezählt', viele.gezaehlt, { gelesen: 5, aeltererArtikel: 1, ohneTitel: 1, abgelaufen: 1, gedeckt: 1, neu: 1 })
gleich('Protokollzeile nennt Termine und Zahlen', uebersichtZeile(viele), '1 Disc-Termine aus Übersichten und Verschiebungstabellen: Nukiwelt – Vol. 2 (2027-01-29) — gelesen 5, aeltererArtikel 1, ohneTitel 1, abgelaufen 1, gedeckt 1, neu 1')
gleich('Protokollzeile auch bei null', uebersichtZeile(lauf([])), '0 Disc-Termine aus Übersichten und Verschiebungstabellen — gelesen 0, aeltererArtikel 0, neu 0')

console.log('Bausteine')
gleich('Werkname ohne Staffel, Band, Klammer und Zeichen', ['Sailor Mond SuperS – Staffel 4', 'Sailor Mond Super S', 'Hexen (Staffel 2) – Vol. 3', 'Kiste – Box 2 Komplettbox'].map(werkName), ['sailormondsupers', 'sailormondsupers', 'hexen', 'kiste'])
gleich('Ausgabe aus dem Namen', [ausgabeAus('X – Staffel 2 – Vol. 03'), ausgabeAus('X Season 4 Volume 1'), ausgabeAus('Box 05/10'), ausgabeAus('X (Komplettbox)'), ausgabeAus('X gesamtausgabe')], [{ staffel: 2, vol: 3, komplett: false }, { staffel: 4, vol: 1, komplett: false }, { box: 5, komplett: false }, { komplett: true }, { komplett: true }])
const v = (name: string, a: string, b: Release): string => vergleicheAusgabe({ name, tag: '2027-01-29', a: ausgabeAus(a) }, [FREMD, b]).art
gleich('Vergleich nach Namen: andere Staffel, andere Box, leerer Name, Name in der Ausgabe', [v('X Welt', 'Staffel 2', disc(1, 'X Welt – Staffel 1', '2027-01-29')), v('X Welt', 'Box 2', disc(1, 'X Welt – Box 3', '2027-01-29')), v('Staffel 1', 'Staffel 1', disc(1, 'Vol. 1', '2027-01-29')), v('Drachen Movies – Vol. 2', 'Vol. 2', disc(1, 'Drachen: Rache', '2027-01-29', 'Filmbox Movies – Vol. 2'))], ['frei', 'frei', 'frei', 'gedeckt'])
gleich('Vergleich: der längere Name auf jeder Seite, ein einzelnes Wort genügt', [v('Welt der Wunder Teil Eins', 'Vol. 2', disc(1, 'Welt der Wunder – Vol. 2', '2027-01-29')), v('Welt der Wunder', 'Vol. 2', disc(1, 'Welt der Wunder Teil Eins – Vol. 2', '2027-01-29')), v('Arte', 'Vol. 2', disc(1, 'Arte Florenz – Vol. 2', '2027-01-29'))], ['gedeckt', 'gedeckt', 'gedeckt'])
gleich('Vergleich: Nummer und Gesamtausgabe zugleich ist kein Widerspruch', [v('X Welt', 'Vol. 2', disc(1, 'X Welt – Vol. 2', '2027-01-29', 'Gesamtausgabe')), v('X Welt', 'Vol. 2 Gesamtausgabe', disc(1, 'X Welt – Vol. 2', '2027-01-29')), v('X Welt', '', disc(1, 'X Welt', '2027-01-29', 'Gesamtausgabe')), v('X Welt', 'Gesamtausgabe', disc(1, 'X Welt', '2027-01-29'))], ['gedeckt', 'gedeckt', 'gedeckt', 'gedeckt'])
gleich('Vergleich: Staffel 1 und keine Angabe sind dieselbe', v('X Welt', 'Staffel 1 Vol. 2', disc(1, 'X Welt – Vol. 2', '2027-03-01')), 'andererTag')
gleich('Vergleich: Box gegen Vol. an einem anderen Tag bleibt offen', v('X Welt', 'Vol. 4', disc(1, 'X Welt – Box 4', '2027-03-01')), 'ausgabeUnklar')
gleich('Ausgabentext: Marken, Klammer der Tabelle, nichts', [ausgabeText({ titel: 'X', edition: 'gesamtausgabe fremd', medium: '4k-blu-ray' }), ausgabeText({ titel: 'X – Vol. 1 (Limited Edition mit Sammelschuber)' }), ausgabeText({ titel: 'X' }), ausgabeText({ titel: 'X', edition: 'limited-edition steelbook sammelschuber' })], ['Gesamtausgabe, 4K-Blu-ray', 'Limited Edition mit Sammelschuber', undefined, 'Limited Edition, Steelbook, Sammelschuber'])
gleich('Verlag zur Marke der Übersicht', ['ksm-anime', 'animoon-publishing', 'crunchyroll', 'pidax', ''].map(verlagAusMarke), ['KSM Anime', 'AniMoon Publishing', 'Crunchyroll', undefined, undefined])
gleich('erste Produktseite: Umleitung übersprungen, der erste Shop gewinnt, ohne Link keine', [`<a href="https://partner.jpc.de/x"></a><a href="${SHOP}a?ref=1"></a><a href="${SHOP}b"></a>`, '<p>nichts</p>'].map(ersteProduktseite), [`${SHOP}a`, undefined])
const suche = (name: string) => {
  const lesung = { titel: name, zitat: name, plattform: 'disc', folgen: null } as GespeicherterVorschlag
  const { t, passt } = titelUndTeil(lesung, discZeile(lesung), '2027-01-29', nameIndex(TITEL, new Map([[900001, ['Nuki-Synonym']]])))
  return [typeof t === 'string' ? t : t.id, passt]
}
gleich('Titelabgleich: Name samt Band, Synonym, falsche Staffel, mehrdeutig, unbekannt', ['Nukiwelt – Vol. 2', 'Nuki-Synonym', 'Nukiwelt – Staffel 3', 'Zwillinge', 'Fremd'].map(suche), [[900001, true], [900001, true], [900001, false], ['mehrdeutig', false], ['ohneTitel', false]])

console.log('Lesen: Produktseite und Verlag')
const knopf = (href: string): string => `<a class="disc-shop-button" href="${href}">Shop</a>`
const li = (t: string, knoepfe: string): string => `<li class="disc-title-row" data-disc-title-card data-disc-title="x" data-disc-label="ksm-anime" data-disc-format="serie" data-disc-medium="dvd" data-disc-edition=""> <span class="disc-title-row__title">${t}</span>${knoepfe}</li>`
const seite = `<article class="disc-day-card"><h3 class="disc-day-card__title">29. Januar 2027</h3>${li('A', knopf('https://partner.jpc.de/go.cgi?x=1'))}${li('B', knopf('https://partner.jpc.de/go.cgi?x=2') + knopf(`${SHOP}b-vol-2?ref=a2y`) + knopf('https://www.amazon.de/dp/B0GP5ZQFDJ?tag=x-21'))}</article>`
gleich('Übersicht: alle Felder der Zeile', leseDiscUebersicht(seite.replace('data-disc-edition=""', 'data-disc-edition="steelbook"'))[0], { datum: '2027-01-29', titel: 'A', label: 'ksm-anime', format: 'serie', medium: 'dvd', edition: 'steelbook' })
gleich('Übersicht: Produktseite der eigenen Zeile, ohne Partner-Kennung; Umleitungen zählen nicht', leseDiscUebersicht(seite).map((z) => [z.titel, z.kauf]), [['A', undefined], ['B', `${SHOP}b-vol-2`]])
const tr = (t: string, href: string): string => `<tr><td><a href="${href}">${t}</a> <small>(Limited Edition)</small></td><td>15.01.</td><td>29.01.</td></tr>`
const artikel = `<article><h3>AniMoon Publishing:</h3><table>${tr('A – Vol. 1', `${SHOP}a?ref=a2y`)}${tr('B – Vol. 1', `${SHOP}b?ref=a2y`)}${tr('C – Vol. 1', `${SHOP}c1`)}${tr('C – Vol. 1', `${SHOP}c2`)}</table><h3>KSM Anime:</h3><table>${tr('D – Vol. 1', 'https://partner.jpc.de/go.cgi')}</table></article>`
const roh = ['A', 'B', 'C', 'D', 'E'].map((n) => ({ titel: `${n} – Vol. 1 (Limited Edition)`, alt: '2027-01-15', neu: '2027-01-29' }))
gleich('Tabelle: jede Zeile mit eigener Seite und Verlag ihrer Überschrift; zwei Seiten zu einem Namen ergeben keine', mitZusatz(roh, artikel).map((z) => [z.titel[0], z.kauf, z.verlag]), [['A', `${SHOP}a`, 'AniMoon Publishing'], ['B', `${SHOP}b`, 'AniMoon Publishing'], ['C', undefined, 'AniMoon Publishing'], ['D', undefined, 'KSM Anime'], ['E', undefined, undefined]])
gleich('Tabelle: Schreibweise mit anderem Strich und anderer Größe trifft dieselbe Zeile', mitZusatz([{ ...roh[0]!, titel: 'a - vol. 1 (Limited edition)' }], artikel).map((z) => [z.kauf, z.verlag]), [[`${SHOP}a`, 'AniMoon Publishing']])
gleich('Tabelle ohne Überschrift: der eine Verlag des Vorspanns', mitZusatz(roh.slice(0, 1), `<article><p>Der Publisher KSM Anime verschiebt zwei Termine.</p><table>${tr('A – Vol. 1', `${SHOP}a`)}</table></article>`).map((z) => z.verlag), ['KSM Anime'])

type Stand = Parameters<typeof mitTabelle>[0]
const stand: Stand = { articleTitle: 'Zwei Termine verschoben', publishedAt: '2026-12-19' }
const LEER = '<article><p>Folgt.</p></article>'
const meldungen: string[] = []
function geholt(vorher: Partial<Stand>, seite: string): Stand {
  const [l, warnung] = [console.log, console.warn]
  console.log = console.warn = (...a: unknown[]) => void meldungen.push(a.join(' '))
  try {
    return mitTabelle<Stand>({ ...stand, ...vorher }, seite, HEUTE)
  } finally {
    console.log = l
    console.warn = warnung
  }
}
const voll = geholt({}, `<p>x</p>${artikel}<table>${tr('F – Vol. 1', `${SHOP}f`)}</table>`)
gleich('geholte Tabelle: Zeilen mit Seite und Verlag', voll.verschiebungen, mitZusatz(roh.flatMap((z) => (z.titel[0] === 'E' ? [] : z.titel[0] === 'C' ? [z, z] : [z])), artikel))
gleich('… die erste Zeile im Wortlaut', voll.verschiebungen?.[0], { ...roh[0], kauf: `${SHOP}a`, verlag: 'AniMoon Publishing' })
gleich('… als nachgelesen vermerkt, kein Versuch gezählt, der Artikel bleibt', [voll.verschiebungenMitZusatz, voll.verschiebungenVersuche, voll.articleTitle], [true, undefined, stand.articleTitle])
const versuche = [geholt({}, LEER), geholt({ verschiebungen: [], verschiebungenVersuche: 2 }, LEER)]
gleich('Seite ohne Tabelle: der Versuch zählt', versuche.map((x) => [x.verschiebungen, x.verschiebungenVersuche, x.verschiebungenGelesen, x.articleTitle]), [[[], 1, HEUTE, stand.articleTitle], [[], 3, HEUTE, stand.articleTitle]])
gleich('Nachlesen ohne Tabelle: die gespeicherten Zeilen bleiben', geholt({ verschiebungen: roh.slice(0, 1) }, LEER), { ...stand, verschiebungen: roh.slice(0, 1), verschiebungenMitZusatz: true })
const nur = (muster: string): number => meldungen.filter((m) => m.includes(muster)).length
gleich('Protokoll: jede geholte Seite mit Zahl, die verlorene Tabelle als Warnung', [nur('Zwei Termine verschoben": 5 Zeilen'), nur('Zwei Termine verschoben": 0 Zeilen'), nur('die gespeicherten 1 bleiben')], [1, 3, 1])

console.log(`Disc-Termine aus Übersicht und Tabelle: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
