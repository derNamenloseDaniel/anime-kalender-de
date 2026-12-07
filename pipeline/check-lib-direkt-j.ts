/**
 * Direkte Tests für Funktionen aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, Teil J):
 * `katalogStaffel`, `katalogTag` (verpasst-katalog), `jahrRang`, `geteilteAdressen` (teilseiten), `mitErstenFolgen`, `fuegeErsteFolgenAn`
 * (sammel-erste-folgen), `baueSuchZuTitel`, `offenOhneTitel` (rohfolgen-titelwahl), `istHochformat`, `passtFilm` (tmdb-plakat),
 * `zugangDerSerie`, `staffelAdressen` (toggo-seiten). Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling),
 * je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten. Kein Netz, keine Datei, keine Uhr.
 */
import type { StreamLink, Title } from '../shared/types.ts'
import type { NeueFolge } from './lib/cr-neu-wache.ts'
import { katalogStaffel, katalogTag } from './lib/verpasst-katalog.ts'
import { geteilteAdressen, jahrRang } from './lib/teilseiten.ts'
import { fuegeErsteFolgenAn, mitErstenFolgen } from './lib/sammel-erste-folgen.ts'
import type { SammelEintrag } from './lib/sammelartikel.ts'
import { baueSuchZuTitel, offenOhneTitel } from './lib/rohfolgen-titelwahl.ts'
import type { Rohfolge } from './lib/rohfolgen-zeile.ts'
import { istHochformat, passtFilm } from './lib/tmdb-plakat.ts'
import { staffelAdressen, zugangDerSerie, type KatalogSerie } from './lib/toggo-seiten.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })
const titel = (t: Partial<Title>) => t as Title

function katalogStaffelFaelle(): void {
  const staffel = (id: number, jpYear: number, jpStart: string, franchiseId?: number): Title =>
    titel({ id, franchiseId, format: 'TV', episodes: 12, jpYear, jpStart, titleRomaji: `Reihe ${id}`, streams: [] })
  const alle = [staffel(1, 2020, '2020-01-10', 7), staffel(2, 2022, '2022-01-10', 7), staffel(3, 2021, '2021-04-01'), staffel(4, 2024, '2024-04-01', 8), staffel(6, 2023, '2023-04-01')]
  gleich('katalogStaffel: ohne Titel', katalogStaffel(undefined, alle), undefined)
  gleich('katalogStaffel: Titel ohne Reihe ist Staffel 1', katalogStaffel(alle[2], alle), 1)
  gleich('katalogStaffel: einziger Titel seiner Reihe ist Staffel 1', katalogStaffel(alle[3], alle), 1)
  const einzelfilm = titel({ id: 8, franchiseId: 9, format: 'MOVIE', episodes: 1, jpYear: 2023, jpStart: '2023-06-01', titleRomaji: 'Einzelfilm', streams: [] })
  gleich('katalogStaffel: allein in der Reihe auch ein Film ist Staffel 1', katalogStaffel(einzelfilm, [...alle, einzelfilm]), 1)
  gleich('katalogStaffel: zwei Titel ohne Reihe sind keine Schwestern', katalogStaffel(alle[4], alle), 1)
  gleich('katalogStaffel: erster Titel einer Reihe mit Schwester', katalogStaffel(alle[0], alle), 1)
  gleich('katalogStaffel: zweiter Titel einer Reihe mit Schwester', katalogStaffel(alle[1], alle), 2)
  // Film in einer Reihe mit Schwestern: keine Hauptstaffel, also keine eindeutige Katalogstaffel
  const film = titel({ id: 5, franchiseId: 7, format: 'MOVIE', episodes: 1, jpYear: 2023, jpStart: '2023-06-01', titleRomaji: 'Reihe Film', streams: [] })
  gleich('katalogStaffel: Film neben Staffeln ist nicht eindeutig', katalogStaffel(film, [...alle, film]), undefined)
}

function katalogTagFaelle(): void {
  const f = (teil: Partial<NeueFolge>): NeueFolge => ({ serieId: 'GA', ...teil })
  gleich('katalogTag: Winterzeit, 23:30 UTC ist schon der nächste Berliner Tag', katalogTag(f({ verfuegbarAb: '2026-11-26T23:30:00.000Z' })), '2026-11-27')
  gleich('katalogTag: Sommerzeit, 22:30 UTC ist schon der nächste Berliner Tag', katalogTag(f({ verfuegbarAb: '2026-07-01T22:30:00.000Z' })), '2026-07-02')
  gleich('katalogTag: Winterzeit, 22:30 UTC ist noch derselbe Tag', katalogTag(f({ verfuegbarAb: '2026-11-26T22:30:00.000Z' })), '2026-11-26')
  gleich('katalogTag: verfuegbarAb geht vor gesehenAm', katalogTag(f({ verfuegbarAb: '2026-11-20T10:00:00.000Z', gesehenAm: '2026-11-30' })), '2026-11-20')
  gleich('katalogTag: unlesbares verfuegbarAb fällt auf gesehenAm zurück', katalogTag(f({ verfuegbarAb: 'bald', gesehenAm: '2026-11-30' })), '2026-11-30')
  gleich('katalogTag: ohne verfuegbarAb gilt gesehenAm', katalogTag(f({ gesehenAm: '2026-12-01' })), '2026-12-01')
  gleich('katalogTag: gesehenAm mit Text davor zählt nicht', katalogTag(f({ gesehenAm: 'am 2026-12-01' })), undefined)
  gleich('katalogTag: gesehenAm in anderer Schreibweise zählt nicht', katalogTag(f({ gesehenAm: '01.12.2026' })), undefined)
  gleich('katalogTag: gesehenAm mit Uhrzeit zählt nicht', katalogTag(f({ gesehenAm: '2026-12-01T10:00:00Z' })), undefined)
  gleich('katalogTag: unlesbar und ohne gesehenAm', katalogTag(f({ verfuegbarAb: 'bald' })), undefined)
  gleich('katalogTag: ohne beides', katalogTag(f({})), undefined)
}

function teilseitenFaelle(): void {
  gleich('jahrRang: Winter', jahrRang(titel({ jpYear: 2026, jpSeason: 'WINTER' })), 202601)
  gleich('jahrRang: Frühling', jahrRang(titel({ jpYear: 2026, jpSeason: 'SPRING' })), 202602)
  gleich('jahrRang: Sommer', jahrRang(titel({ jpYear: 2026, jpSeason: 'SUMMER' })), 202603)
  gleich('jahrRang: Herbst', jahrRang(titel({ jpYear: 2026, jpSeason: 'FALL' })), 202604)
  gleich('jahrRang: Jahr ohne Saison', jahrRang(titel({ jpYear: 2026 })), 202600)
  gleich('jahrRang: unbekannte Saison zählt 0', jahrRang(titel({ jpYear: 2026, jpSeason: 'MONSUN' as never })), 202600)
  gleich('jahrRang: Saison ohne Jahr', jahrRang(titel({ jpSeason: 'SPRING' })), 2)
  gleich('jahrRang: weder noch', jahrRang(titel({})), 0)

  const weg = (platform: StreamLink['platform'], url: string, sharedWith?: number): StreamLink => ({ platform, url, sharedWith }) as StreamLink
  const t = (id: number, jpYear: number | undefined, jpSeason: Title['jpSeason'], streams: StreamLink[]): Title => titel({ id, jpYear, jpSeason, streams })
  const U1 = 'https://www.netflix.com/title/1'
  const U2 = 'https://www.netflix.com/title/2'
  const titles = new Map<number, Title>([
    [5, t(5, 2026, 'FALL', [weg('netflix', U1, 3)])],
    [3, t(3, 2026, 'FALL', [weg('netflix', U1, 3)])],
    [9, t(9, 2025, 'SPRING', [weg('netflix', U1, 3), weg('netflix', U2, 2)])],
    [1, t(1, 2020, 'WINTER', [weg('crunchyroll', U1, 3)])],
    [2, t(2, 2019, 'WINTER', [weg('netflix', U1)])],
    [4, t(4, undefined, undefined, [weg('netflix', U2, 2)])],
    [6, t(6, 2026, 'SUMMER', [weg('disneyplus', 'https://www.disneyplus.com/x', 2)])],
  ])
  const aus = geteilteAdressen(titles, 'netflix')
  gleich('geteilteAdressen: nur diese zwei Adressen', [...aus.keys()], [U1, U2])
  gleich('geteilteAdressen: U1 nach Jahr/Saison, bei Gleichstand nach Kennung; fremder Anbieter und Weg ohne sharedWith fehlen', aus.get(U1)?.map((x) => x.title.id), [9, 3, 5])
  gleich('geteilteAdressen: U2 ohne Jahr steht vor dem datierten', aus.get(U2)?.map((x) => x.title.id), [4, 9])
  gleich('geteilteAdressen: der Weg gehört zum Eintrag', aus.get(U2)?.map((x) => x.stream.url), [U2, U2])
  gleich('geteilteAdressen: anderer Anbieter, anderes Ergebnis', [...geteilteAdressen(titles, 'disneyplus').keys()], ['https://www.disneyplus.com/x'])
  gleich('geteilteAdressen: Anbieter ohne Treffer', geteilteAdressen(titles, 'primevideo').size, 0)
  gleich('geteilteAdressen: leere Titelmenge', geteilteAdressen(new Map(), 'netflix').size, 0)
}

function erstenFolgenFaelle(): void {
  const eintrag = (t: Partial<SammelEintrag>): SammelEintrag => ({ titel: 'Snowball Earth', deutsch: true, stream: ['disney+'], ...t })
  const sechs = { anzahl: 6, abSofort: true }
  const MELDUNG = '2026-09-24T08:15:00.000Z'
  const e0 = eintrag({})
  const nichtDeutsch = { ...e0, deutsch: false }
  pruefe('mitErstenFolgen: ohne Deutsch bleibt der Eintrag (dasselbe Objekt)', mitErstenFolgen(nichtDeutsch, sechs, MELDUNG) === nichtDeutsch)
  const komplett = eintrag({ folgen: 13 })
  pruefe('mitErstenFolgen: „N (komplett)“ bleibt (dasselbe Objekt)', mitErstenFolgen(komplett, sechs, MELDUNG) === komplett)
  gleich('mitErstenFolgen: ab sofort ohne Tag setzt den Meldetag, geschätzt', mitErstenFolgen(e0, sechs, MELDUNG), { titel: 'Snowball Earth', deutsch: true, stream: ['disney+'], datum: '2026-09-24', datumGeschaetzt: true, erste: 6, woechentlich: false })
  gleich('mitErstenFolgen: nicht ab sofort setzt keinen Tag', mitErstenFolgen(e0, { anzahl: 4, abSofort: false }, MELDUNG), { titel: 'Snowball Earth', deutsch: true, stream: ['disney+'], erste: 4, woechentlich: false })
  gleich('mitErstenFolgen: belegter Starttag bleibt', mitErstenFolgen(eintrag({ datum: '2026-09-20' }), sechs, MELDUNG).datum, '2026-09-20')
  gleich('mitErstenFolgen: belegter Starttag bleibt ohne Schätzmarke', mitErstenFolgen(eintrag({ datum: '2026-09-20' }), sechs, MELDUNG).datumGeschaetzt, undefined)
  const geschaetzt = mitErstenFolgen(eintrag({ datum: '2026-09-17', datumGeschaetzt: true }), sechs, MELDUNG)
  gleich('mitErstenFolgen: geschätzter Tag wird durch den Meldetag ersetzt', [geschaetzt.datum, geschaetzt.datumGeschaetzt], ['2026-09-24', true])
  gleich('mitErstenFolgen: Folgenbereich als Zusatz ist keine Staffel', mitErstenFolgen(eintrag({ zusatz: 'Episode 1 bis 6' }), sechs, MELDUNG).zusatz, undefined)
  gleich('mitErstenFolgen: Folgenbereich mit Strich ist keine Staffel', mitErstenFolgen(eintrag({ zusatz: 'Folgen 1-6' }), sechs, MELDUNG).zusatz, undefined)
  gleich('mitErstenFolgen: echte Staffel bleibt', mitErstenFolgen(eintrag({ zusatz: 'Staffel 2' }), sechs, MELDUNG).zusatz, 'Staffel 2')
  gleich('mitErstenFolgen: Part bleibt', mitErstenFolgen(eintrag({ zusatz: 'Part 1' }), sechs, MELDUNG).zusatz, 'Part 1')
  gleich('mitErstenFolgen: Wochentakt wird aufgehoben', mitErstenFolgen(eintrag({ woechentlich: true }), sechs, MELDUNG).woechentlich, false)

  fuegeAnFaelle(eintrag, MELDUNG)
}

function fuegeAnFaelle(eintrag: (t: Partial<SammelEintrag>) => SammelEintrag, MELDUNG: string): void {
  const alle = ['disney+', 'adn']
  const fremd = eintrag({ titel: 'Anderer Titel', stream: ['netflix'] })
  const liste = [fremd, eintrag({})]
  const inline = 'Die ersten sechs Folgen von »snowball earth« sind ab sofort auf Deutsch abrufbar.'
  const a = fuegeErsteFolgenAn(liste, [inline], [undefined], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: Fließtext trifft den Eintrag ohne Rücksicht auf Groß-/Kleinschreibung, der andere bleibt', a, [fremd, { titel: 'Snowball Earth', deutsch: true, stream: ['disney+'], datum: '2026-09-24', datumGeschaetzt: true, erste: 6, woechentlich: false }])
  gleich('fuegeErsteFolgenAn: die Eingabeliste bleibt unverändert', liste[1], eintrag({}))

  const zwei = [eintrag({ zusatz: 'Staffel 1' }), eintrag({ zusatz: 'Staffel 2' })]
  const b = fuegeErsteFolgenAn(zwei, ['Die ersten 5 Folgen von »Snowball Earth« Staffel 2 auf Deutsch'], [undefined], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: Staffel im Satz wählt die passende Staffel', b.map((e) => e.erste), [undefined, 5])

  const block = fuegeErsteFolgenAn([eintrag({ titel: 'Blockserie' })], ['Blockserie', 'Episoden: Folge 1 bis 4 deutsch'], [{ titel: 'Blockserie' }, undefined], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: Feldzeile gehört zum Titelblock davor', block.map((e) => [e.titel, e.erste, e.datum]), [['Blockserie', 4, undefined]])

  const kopfStatt = fuegeErsteFolgenAn([eintrag({ titel: 'Blockserie' }), eintrag({ titel: 'Anderer' })], ['Die ersten vier Folgen von »Anderer« deutsch'], [{ titel: 'Blockserie' }], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: eine Kopfzeile wird nie als Aussage gelesen', kopfStatt.map((e) => e.erste), [undefined, undefined])

  const ohneBlock = fuegeErsteFolgenAn([eintrag({})], ['Episoden: Folge 1 bis 4 deutsch'], [undefined], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: Feldzeile ohne Titelblock tut nichts', ohneBlock, [eintrag({})])
  const fliess = fuegeErsteFolgenAn([eintrag({})], ['Snowball Earth', 'Die ersten vier Folgen sind auf Deutsch da.'], [{ titel: 'Snowball Earth' }, undefined], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: Fließtext ohne »Titel« tut nichts (auch nicht mit Kopf davor)', fliess, [eintrag({})])
  const zweiTitel = fuegeErsteFolgenAn([eintrag({})], ['Die ersten vier Folgen von »Snowball Earth« und »Zweiter« sind auf Deutsch da.'], [undefined], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: zwei verschiedene »Titel« in einer Zeile tun nichts', zweiTitel, [eintrag({})])
  const kein = fuegeErsteFolgenAn([eintrag({})], ['Die ersten vier Folgen von »Snowball Earth« folgen später auf Deutsch.', 'Die ersten vier Folgen von »Snowball Earth« sind auf Japanisch da.'], [undefined, undefined], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: verneinte und nicht deutsche Zeile tun nichts', kein, [eintrag({})])

  const neu = fuegeErsteFolgenAn([fremd], ['Madn: Die ersten drei Folgen von »Neuer Titel« Staffel 3 gibt es ab sofort auf Deutsch bei Disney+.'], [undefined], MELDUNG, alle)
  gleich('fuegeErsteFolgenAn: unbekannter Titel wird neuer Eintrag mit Anbieter als eigenem Wort („adn“ in „Madn“ nicht)', neu[1], { titel: 'Neuer Titel', deutsch: true, stream: ['disney+'], zusatz: 'Staffel 3', datum: '2026-09-24', datumGeschaetzt: true, erste: 3, woechentlich: false })
  gleich('fuegeErsteFolgenAn: neuer Eintrag steht hinter dem vorhandenen', neu.map((e) => e.titel), ['Anderer Titel', 'Neuer Titel'])
  gleich('fuegeErsteFolgenAn: leere Eingaben', fuegeErsteFolgenAn([], [], [], MELDUNG, alle), [])
}

function suchZuTitelFaelle(): void {
  const u = (name: string) => `https://www.amazon.de/s?k=${name}&i=instant-video`
  const aus = baueSuchZuTitel([
    titel({ id: 1, titleDe: 'Tom & Jerry', titleEn: 'Tom & Jerry', titleRomaji: 'Tomu to Jerii' }),
    titel({ id: 2, titleDe: 'Tom & Jerry', titleEn: undefined, titleRomaji: '' }),
    titel({ id: 3 }),
    titel({ id: 4, titleEn: 'Solo' }),
  ])
  gleich('baueSuchZuTitel: Schlüssel in Einfügereihenfolge, Name URL-kodiert', [...aus.keys()], [u('Tom%20%26%20Jerry'), u('Tomu%20to%20Jerii'), u('Solo')])
  gleich('baueSuchZuTitel: gleicher Name bei zwei Titeln gibt zwei Kennungen, derselbe Titel nur einmal', [...(aus.get(u('Tom%20%26%20Jerry')) ?? [])], [1, 2])
  gleich('baueSuchZuTitel: Name nur bei einem Titel', [...(aus.get(u('Tomu%20to%20Jerii')) ?? [])], [1])
  gleich('baueSuchZuTitel: nur englischer Name zählt', [...(aus.get(u('Solo')) ?? [])], [4])
  gleich('baueSuchZuTitel: Titel ohne Namen und leere Namen erzeugen nichts', aus.size, 3)
  gleich('baueSuchZuTitel: leere Liste', baueSuchZuTitel([]).size, 0)

  const roh = (r: Partial<Rohfolge>): Rohfolge => ({ url: 'https://www.amazon.de/dp/B0AAA', titel: null, titel_id: null, ...r }) as Rohfolge
  const zwei = [roh({ titel: 'Pilot', serientitel: 'Meine Serie' } as Partial<Rohfolge>), roh({ url: 'https://www.amazon.de/dp/B0BBB', titel_id: 0 })]
  gleich('offenOhneTitel: kein Treffer, Serientitel, Kennung 0 zählt als Kennung', offenOhneTitel(zwei, []), { url: 'https://www.amazon.de/dp/B0AAA', titel: 'Meine Serie', grund: 'kein Titel zu dieser Adresse', folgen: 2, mitKennung: true })
  const eine = [roh({ titel: 'Pilot' })]
  gleich('offenOhneTitel: ein Treffer, nur Folgentitel, keine Kennung', offenOhneTitel(eine, [titel({ id: 1 })]), { url: 'https://www.amazon.de/dp/B0AAA', titel: 'Folge: Pilot', grund: '1 Titel teilen diese Adresse', folgen: 1, mitKennung: false })
  gleich('offenOhneTitel: zwei Treffer', offenOhneTitel(eine, [titel({ id: 1 }), titel({ id: 2 })]).grund, '2 Titel teilen diese Adresse')
  gleich('offenOhneTitel: ohne Titel und Serientitel bleibt der Titel leer', offenOhneTitel([roh({})], []).titel, null)
  gleich('offenOhneTitel: eine Kennung unter mehreren genügt', offenOhneTitel([roh({}), roh({}), roh({ titel_id: 17 })], []).mitKennung, true)
}

function tmdbFaelle(): void {
  const bild = (width: number, height: number) => istHochformat({ file_path: '/x.jpg', width, height, iso_639_1: null })
  pruefe('istHochformat: untere Grenze 0,64 genau gilt', bild(64, 100))
  pruefe('istHochformat: knapp darunter (0,639) gilt nicht', !bild(639, 1000))
  pruefe('istHochformat: 0,63 gilt nicht', !bild(63, 100))
  pruefe('istHochformat: obere Grenze 0,76 genau gilt', bild(76, 100))
  pruefe('istHochformat: knapp darüber (0,761) gilt nicht', !bild(761, 1000))
  pruefe('istHochformat: 0,77 gilt nicht', !bild(77, 100))
  pruefe('istHochformat: 2:3 gilt', bild(2000, 3000))
  pruefe('istHochformat: AniList-Cover 460 × 644 gilt', bild(460, 644))
  pruefe('istHochformat: Quadrat gilt nicht', !bild(500, 500))
  pruefe('istHochformat: Querformat 16:9 gilt nicht', !bild(1920, 1080))
  pruefe('istHochformat: Höhe 0 gilt nicht', !bild(500, 0))
  pruefe('istHochformat: Breite 0 gilt nicht', !bild(0, 500))

  const namen = ['Ghost in the Shell', undefined, '']
  pruefe('passtFilm: gleicher Name, gleiches Jahr', passtFilm(namen, 1995, { title: 'Ghost in the Shell', release_date: '1995-11-18' }))
  pruefe('passtFilm: Schreibweise und Zeichen egal', passtFilm(namen, 1995, { title: 'GHOST-in-the-Shell!', release_date: '1995-11-18' }))
  pruefe('passtFilm: Originaltitel genügt', passtFilm(namen, 1995, { title: 'Anderer', original_title: 'Ghost in the Shell', release_date: '1995-11-18' }))
  pruefe('passtFilm: ein Jahr später gilt', passtFilm(namen, 1995, { title: 'Ghost in the Shell', release_date: '1996-01-01' }))
  pruefe('passtFilm: ein Jahr früher gilt', passtFilm(namen, 1995, { title: 'Ghost in the Shell', release_date: '1994-12-31' }))
  pruefe('passtFilm: zwei Jahre später gilt nicht', !passtFilm(namen, 1995, { title: 'Ghost in the Shell', release_date: '1997-01-01' }))
  pruefe('passtFilm: zwei Jahre früher gilt nicht', !passtFilm(namen, 1995, { title: 'Ghost in the Shell', release_date: '1993-12-31' }))
  pruefe('passtFilm: anderer Name, gleiches Jahr gilt nicht', !passtFilm(namen, 1995, { title: 'Akira', original_title: 'Akira', release_date: '1995-11-18' }))
  pruefe('passtFilm: ohne eigenes Jahr zählt der Name allein', passtFilm(namen, undefined, { title: 'Ghost in the Shell', release_date: '2017-03-31' }))
  pruefe('passtFilm: ohne Erscheinungstag zählt der Name allein', passtFilm(namen, 1995, { title: 'Ghost in the Shell' }))
  pruefe('passtFilm: leerer Erscheinungstag zählt der Name allein', passtFilm(namen, 1995, { title: 'Ghost in the Shell', release_date: '' }))
  pruefe('passtFilm: Treffer ohne Namen gilt nicht', !passtFilm(namen, 1995, { release_date: '1995-11-18' }))
  pruefe('passtFilm: leerer Name auf beiden Seiten ist kein Treffer', !passtFilm(['', undefined], 1995, { title: '', original_title: '', release_date: '1995-11-18' }))
  pruefe('passtFilm: ohne eigene Namen gilt nicht', !passtFilm([], 1995, { title: 'Ghost in the Shell', release_date: '1995-11-18' }))
}

function toggoFaelle(): void {
  const serie = (uname: string, figuren: string[], frei: boolean): KatalogSerie => ({ id: uname, uname, titel: uname, figuren, frei })
  gleich('zugangDerSerie: freies Fenster ist kostenlos', zugangDerSerie(serie('a', [], true)), 'kostenlos')
  gleich('zugangDerSerie: ohne freies Fenster nur Abo', zugangDerSerie(serie('a', [], false)), 'abo')

  const seiten = [
    { staffel: 3, serie: serie('pokemon-s3', ['pokemon-pty1', 'pokemon-pty2'], true) },
    { staffel: 1, serie: serie('pokemon-s1', ['pokemon-pty2'], false) },
    { staffel: 2, serie: serie('ohne-figur', [], true) },
  ]
  gleich('staffelAdressen: Reihenfolge der Eingabe, erste Figur der Serie, ohne Figur nur /serien/', staffelAdressen(seiten), [
    [3, 'https://www.toggo.de/pokemon-pty1/serien/pokemon-s3'],
    [1, 'https://www.toggo.de/pokemon-pty2/serien/pokemon-s1'],
    [2, 'https://www.toggo.de/serien/ohne-figur'],
  ])
  gleich('staffelAdressen: keine Seiten', staffelAdressen([]), [])
}

katalogStaffelFaelle()
katalogTagFaelle()
teilseitenFaelle()
erstenFolgenFaelle()
suchZuTitelFaelle()
tmdbFaelle()
toggoFaelle()

if (fehler.length) {
  console.error(`check-lib-direkt-j: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-direkt-j: katalogStaffel, katalogTag, jahrRang, geteilteAdressen, mitErstenFolgen, fuegeErsteFolgenAn, baueSuchZuTitel, offenOhneTitel, istHochformat, passtFilm, zugangDerSerie, staffelAdressen.')
