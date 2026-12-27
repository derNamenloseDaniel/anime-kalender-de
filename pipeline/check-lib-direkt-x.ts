/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil X):
 * `trifftGesehenText` (aktionen-css), `ergaenzeBestand` (anime2you-bestand), `leseVorschlag` (anime2you-vorschlag),
 * `zieheMarkeNach` (anisearch-marke), `leseSeite` (anisearch-relationen), `katalogAus` (anisearch-sprecher-reihe),
 * `ausAnisearchHand` (anisearch-synchro-ids), `anbieterDerUeberschrift` (aussagen-anime2you), `aussagenAusTabellen` (aussagen-tabellen)
 * und `bildDerReihe` (banner-luecken).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder,
 * Grenzen von beiden Seiten. Kein Netz, kein `public/data`: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT` unter `os.tmpdir()`).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { Title } from '../shared/types.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import type { ArtikelKopf } from './lib/aussagen-tabellen.ts'
import type { TmdbBanner } from './lib/tmdb-banner.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-x-'))
mkdirSync(join(wurzel, 'data'), { recursive: true })
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { trifftGesehenText } = await import('./lib/aktionen-css.ts')
const { ergaenzeBestand } = await import('./lib/anime2you-bestand.ts')
const { leseVorschlag } = await import('./lib/anime2you-vorschlag.ts')
const { zieheMarkeNach } = await import('./lib/anisearch-marke.ts')
const { leseSeite } = await import('./lib/anisearch-relationen.ts')
const { katalogAus } = await import('./lib/anisearch-sprecher-reihe.ts')
const { ausAnisearchHand } = await import('./lib/anisearch-synchro-ids.ts')
const { anbieterDerUeberschrift } = await import('./lib/aussagen-anime2you.ts')
const { aussagenAusTabellen } = await import('./lib/aussagen-tabellen.ts')
const { bildDerReihe } = await import('./lib/banner-luecken.ts')

// ---------- aktionen-css: trifftGesehenText ----------
function pruefeTrifftGesehenText(): void {
  const klassen = ['gesehen-text']
  gleich('trifft: die Knopfreihe selbst', trifftGesehenText('.empf-aktionen', klassen), true)
  gleich('trifft: ein Nachfahr der Knopfreihe', trifftGesehenText('.empf-aktionen .empf-knopf', klassen), true)
  gleich('trifft: Knopfreihe als zweiter Teil der Liste', trifftGesehenText('.karte, .empf-aktionen', klassen), true)
  gleich('trifft: die Textklasse selbst', trifftGesehenText('.gesehen-text', klassen), true)
  gleich('trifft: die Textklasse als Teil eines längeren Selektors', trifftGesehenText('.leiste .gesehen-text:hover', klassen), true)
  gleich('trifft: zweite Textklasse der Liste', trifftGesehenText('.knopf-label', ['gesehen-text', 'knopf-label']), true)
  gleich('trifft nicht: fremde Klasse', trifftGesehenText('.karte', klassen), false)
  gleich('trifft nicht: leere Textklassen und fremder Selektor', trifftGesehenText('.karte', []), false)
  gleich('trifft nicht: Klasse ohne Punkt davor', trifftGesehenText('gesehen-text', klassen), false)
  gleich('trifft: Galerie mit span am Ende', trifftGesehenText('.empf-galerie span', klassen), true)
  gleich('trifft: Galerie mit i am Ende', trifftGesehenText('.empf-galerie i', klassen), true)
  gleich('trifft: Galerie mit button am Ende', trifftGesehenText('.empf-galerie > button', klassen), true)
  gleich('trifft: Galerie mit li am Ende', trifftGesehenText('.empf-galerie li', klassen), true)
  gleich('trifft: Galerie mit Stern am Ende', trifftGesehenText('.empf-galerie *', klassen), true)
  gleich('trifft: Leerraum um den Teil wird abgeschnitten', trifftGesehenText('  .empf-galerie span  ', klassen), true)
  gleich('trifft: Galerie-Teil in einer Liste', trifftGesehenText('.karte, .empf-galerie span', klassen), true)
  gleich('trifft nicht: Galerie allein', trifftGesehenText('.empf-galerie', klassen), false)
  gleich('trifft nicht: Galerie mit Klasse am Ende', trifftGesehenText('.empf-galerie .bild', klassen), false)
  gleich('trifft nicht: Galerie mit div am Ende', trifftGesehenText('.empf-galerie div', klassen), false)
  gleich('trifft nicht: span nur Wortanfang (spanne)', trifftGesehenText('.empf-galerie spanne', klassen), false)
  gleich('trifft nicht: i nur im Wort (list)', trifftGesehenText('.empf-galerie list', klassen), false)
  gleich('trifft nicht: i am Wortende (multi)', trifftGesehenText('.empf-galerie .multi', klassen), false)
  gleich('trifft nicht: span am Wortende (myspan)', trifftGesehenText('.empf-galerie .myspan', klassen), false)
  gleich('trifft nicht: button am Wortende (mybutton)', trifftGesehenText('.empf-galerie .mybutton', klassen), false)
  gleich('trifft nicht: li am Wortende (bali)', trifftGesehenText('.empf-galerie .bali', klassen), false)
  gleich('trifft nicht: span steht hinter dem Komma, Galerie davor', trifftGesehenText('.empf-galerie, span', klassen), false)
  gleich('trifft nicht: span am Ende ohne Galerie', trifftGesehenText('.karte span', klassen), false)
}

// ---------- anime2you-bestand: ergaenzeBestand ----------
const vorschlag = (extra: Partial<GespeicherterVorschlag>): GespeicherterVorschlag => ({
  titel: 'Frieren',
  art: 'start',
  plattform: 'netflix',
  anbieter: null,
  sender: null,
  datum: '2026-12-20',
  uhrzeit: null,
  wochentage: null,
  sprache: 'deutsch',
  folgen: null,
  zitat: 'Frieren startet am 20. Dezember bei Netflix mit deutscher Synchro.',
  unsicher: null,
  wochentag: 'Sonntag',
  warnungen: [],
  artikelId: '100',
  artikel: 'Frieren startet',
  quelle: 'https://example.test/100',
  veroeffentlicht: '2026-12-01',
  gelesenAm: '2026-12-02',
  ...extra,
})
const ids = (liste: GespeicherterVorschlag[]): string[] => liste.map((v) => `${v.artikelId}:${v.titel}:${v.art}:${v.datum}:${v.plattform ?? v.anbieter}`)

function pruefeErgaenzeBestand(): void {
  // heute 2026-12-08, Aufbewahrung 90 Tage: Grenze 2026-09-09 (8 + 30 + 31 + 21 = 90).
  const heute = '2026-12-08'
  const alt = {
    gelesen: { '100': { am: '2026-12-02', vorschlaege: 1 } },
    vorschlaege: [vorschlag({})],
  }
  const gleichNochmal = ergaenzeBestand(alt, [vorschlag({})], {}, heute)
  gleich('Bestand: derselbe Vorschlag kommt nicht doppelt hinein', ids(gleichNochmal.vorschlaege), ['100:Frieren:start:2026-12-20:netflix'])
  const neu = [
    vorschlag({ artikelId: '101' }),
    vorschlag({ titel: 'Spy x Family' }),
    vorschlag({ art: 'folgen' }),
    vorschlag({ datum: '2026-12-21' }),
    vorschlag({ datum: null }),
    vorschlag({ plattform: 'crunchyroll' }),
  ]
  gleich(
    'Bestand: jedes Feld des Schlüssels trennt (Artikel, Titel, Art, Tag, Weg), alt bleibt vorn',
    ids(ergaenzeBestand(alt, neu, {}, heute).vorschlaege),
    [
      '100:Frieren:start:2026-12-20:netflix',
      '101:Frieren:start:2026-12-20:netflix',
      '100:Spy x Family:start:2026-12-20:netflix',
      '100:Frieren:folgen:2026-12-20:netflix',
      '100:Frieren:start:2026-12-21:netflix',
      '100:Frieren:start:null:netflix',
      '100:Frieren:start:2026-12-20:crunchyroll',
    ],
  )
  const ohnePlattform = vorschlag({ plattform: null, anbieter: 'Joyn' })
  const mitAnbieter = ergaenzeBestand({ gelesen: {}, vorschlaege: [ohnePlattform] }, [vorschlag({ plattform: null, anbieter: 'Joyn' }), vorschlag({ plattform: null, anbieter: 'Apple TV+' })], {}, heute)
  gleich('Bestand: ohne Plattform trägt der Anbieter den Weg im Schlüssel', ids(mitAnbieter.vorschlaege), ['100:Frieren:start:2026-12-20:Joyn', '100:Frieren:start:2026-12-20:Apple TV+'])
  // Aufbewahrung: Grenze 2026-09-09 gilt noch, der Tag davor nicht.
  const alteVorschlaege = ergaenzeBestand(
    {
      gelesen: {},
      vorschlaege: [vorschlag({ artikelId: '1', datum: null, gelesenAm: '2026-09-08' }), vorschlag({ artikelId: '2', datum: null, gelesenAm: '2026-09-09' })],
    },
    [vorschlag({ artikelId: '3', datum: null, gelesenAm: '2026-09-08' }), vorschlag({ artikelId: '4', datum: null, gelesenAm: '2026-09-10' })],
    {},
    heute,
  )
  gleich('Bestand: Vorschläge ab Grenztag bleiben, davor fallen (alt wie neu)', alteVorschlaege.vorschlaege.map((v) => v.artikelId), ['2', '4'])
  const gelesen = ergaenzeBestand(
    {
      gelesen: { a: { am: '2026-09-08', vorschlaege: 0 }, b: { am: '2026-09-09', vorschlaege: 2 }, c: { am: '2026-11-01', vorschlaege: 1 } },
      vorschlaege: [],
    },
    [],
    { d: { am: '2026-09-08', vorschlaege: 0 }, e: { am: '2026-12-07', vorschlaege: 0, durch: 'regel' } },
    heute,
  )
  gleich('Bestand: gelesene Artikel ab Grenztag bleiben, davor fallen (alt wie neu)', Object.keys(gelesen.gelesen), ['b', 'c', 'e'])
  const ueberschrieben = ergaenzeBestand(
    { gelesen: { a: { am: '2026-11-01', vorschlaege: 0 } }, vorschlaege: [] },
    [],
    { a: { am: '2026-12-01', vorschlaege: 3 } },
    heute,
  )
  gleich('Bestand: die neue Lesung ersetzt die alte desselben Artikels', ueberschrieben.gelesen, { a: { am: '2026-12-01', vorschlaege: 3 } })
  gleich('Bestand: ein leerer Bestand bleibt leer', ergaenzeBestand({ gelesen: {}, vorschlaege: [] }, [], {}, heute), { gelesen: {}, vorschlaege: [] })
  gleich('Bestand: der alte Bestand wird nicht verändert', alt.vorschlaege.length, 1)
}

// ---------- anime2you-vorschlag: leseVorschlag ----------
const ZITAT = 'Frieren startet am 20. Dezember bei Netflix.'
const roh = (extra: Record<string, unknown>): Record<string, unknown> => ({
  titel: 'Frieren',
  zitat: ZITAT,
  art: 'start',
  sprache: 'deutsch',
  plattform: 'netflix',
  datum: '2026-12-20',
  uhrzeit: null,
  anbieter: null,
  sender: null,
  wochentage: null,
  folgen: null,
  unsicher: null,
  ...extra,
})

function pruefeLeseVorschlag(): void {
  gleich('Vorschlag: null ist kein Objekt', leseVorschlag(null), 'kein Objekt')
  gleich('Vorschlag: Text ist kein Objekt', leseVorschlag('Frieren'), 'kein Objekt')
  gleich('Vorschlag: leeres Objekt hat keinen Titel', leseVorschlag({}), 'titel fehlt oder ist unzulässig')
  gleich('Vorschlag: Titel mit Adresse ist unzulässig', leseVorschlag(roh({ titel: 'Frieren http://x.test' })), 'titel fehlt oder ist unzulässig')
  gleich('Vorschlag: Titel mit @ ist unzulässig', leseVorschlag(roh({ titel: 'frieren@x' })), 'titel fehlt oder ist unzulässig')
  gleich('Vorschlag: Titel mit 121 Zeichen ist zu lang', leseVorschlag(roh({ titel: 'T'.repeat(121) })), 'titel fehlt oder ist unzulässig')
  pruefe('Vorschlag: Titel mit 120 Zeichen geht', typeof leseVorschlag(roh({ titel: 'T'.repeat(120) })) === 'object')
  const zitatFehler = 'zitat fehlt, ist kürzer als 20 oder länger als 500 Zeichen oder enthält Adresse oder @'
  gleich('Vorschlag: Zitat mit 19 Zeichen ist zu kurz', leseVorschlag(roh({ zitat: 'z'.repeat(19) })), zitatFehler)
  pruefe('Vorschlag: Zitat mit 20 Zeichen geht', typeof leseVorschlag(roh({ zitat: 'z'.repeat(20) })) === 'object')
  pruefe('Vorschlag: Zitat mit 500 Zeichen geht', typeof leseVorschlag(roh({ zitat: 'z'.repeat(500) })) === 'object')
  gleich('Vorschlag: Zitat mit 501 Zeichen ist zu lang', leseVorschlag(roh({ zitat: 'z'.repeat(501) })), zitatFehler)
  gleich('Vorschlag: Zitat mit Adresse fällt', leseVorschlag(roh({ zitat: 'Frieren läuft auf https://example.test an' })), zitatFehler)
  gleich('Vorschlag: fehlendes Zitat fällt', leseVorschlag(roh({ zitat: undefined })), zitatFehler)
  gleich('Vorschlag: unbekannte Art', leseVorschlag(roh({ art: 'film' })), 'art „film“ unbekannt')
  gleich('Vorschlag: unbekannte Sprache', leseVorschlag(roh({ sprache: 'englisch' })), 'sprache „englisch“ unbekannt')
  gleich('Vorschlag: Plattform außerhalb des Datenmodells', leseVorschlag(roh({ plattform: 'steam' })), 'plattform „steam“ nicht im Datenmodell – null setzen')
  gleich('Vorschlag: „unbekannt“ ist keine Plattform des Vorschlags', leseVorschlag(roh({ plattform: 'unbekannt' })), 'plattform „unbekannt“ nicht im Datenmodell – null setzen')
  pruefe('Vorschlag: Plattform null geht', typeof leseVorschlag(roh({ plattform: null })) === 'object')
  pruefe('Vorschlag: Plattform „tv“ geht', typeof leseVorschlag(roh({ plattform: 'tv' })) === 'object')
  gleich('Vorschlag: Anbieter mit Adresse', leseVorschlag(roh({ anbieter: 'www.apple.test' })), 'anbieter zu lang oder mit Adresse')
  gleich('Vorschlag: Sender mit 61 Zeichen', leseVorschlag(roh({ sender: 'S'.repeat(61) })), 'sender zu lang oder mit Adresse')
  pruefe('Vorschlag: Sender mit 60 Zeichen geht', typeof leseVorschlag(roh({ sender: 'S'.repeat(60) })) === 'object')
  gleich('Vorschlag: Wochentage mit 61 Zeichen', leseVorschlag(roh({ wochentage: 'W'.repeat(61) })), 'wochentage zu lang oder mit Adresse')
  gleich('Vorschlag: Folgen mit 61 Zeichen', leseVorschlag(roh({ folgen: 'F'.repeat(61) })), 'folgen zu lang oder mit Adresse')
  gleich('Vorschlag: Unsicher mit 251 Zeichen', leseVorschlag(roh({ unsicher: 'U'.repeat(251) })), 'unsicher zu lang oder mit Adresse')
  pruefe('Vorschlag: Unsicher mit 250 Zeichen geht (Grenze anders als bei den anderen)', typeof leseVorschlag(roh({ unsicher: 'U'.repeat(250) })) === 'object')
  gleich('Vorschlag: bei zwei kaputten Feldern gewinnt das erste der Reihe', leseVorschlag(roh({ folgen: 'F'.repeat(61), anbieter: 'a@b' })), 'anbieter zu lang oder mit Adresse')
  gleich('Vorschlag: Datum als Zahl', leseVorschlag(roh({ datum: 20261220 })), 'datum weder Text noch null')
  gleich('Vorschlag: fehlendes Datum ist nicht null', leseVorschlag(roh({ datum: undefined })), 'datum weder Text noch null')
  gleich('Vorschlag: Uhrzeit als Zahl', leseVorschlag(roh({ uhrzeit: 2015 })), 'uhrzeit weder Text noch null')
  gleich('Vorschlag: fehlende Uhrzeit ist nicht null', leseVorschlag(roh({ uhrzeit: undefined })), 'uhrzeit weder Text noch null')
}

function pruefeLeseVorschlagGueltig(): void {
  gleich(
    'Vorschlag: gültige Antwort, Felder bereinigt und in fester Reihenfolge',
    leseVorschlag(roh({ titel: '  Frieren | Teil\t2 ', anbieter: ' Apple  TV+ ', sender: ' ProSieben  MAXX ', uhrzeit: '20:15', wochentage: 'Sonntag', folgen: '1-2', unsicher: 'Zeit offen', datum: 'kein-Datum' })),
    {
      titel: 'Frieren Teil 2',
      zitat: ZITAT,
      art: 'start',
      sprache: 'deutsch',
      plattform: 'netflix',
      datum: 'kein-Datum',
      uhrzeit: '20:15',
      anbieter: 'Apple TV+',
      sender: 'ProSieben MAXX',
      wochentage: 'Sonntag',
      folgen: '1-2',
      unsicher: 'Zeit offen',
    },
  )
  gleich('Vorschlag: fehlende freie Felder werden null', leseVorschlag({ titel: 'Frieren', zitat: ZITAT, art: 'start', sprache: 'omu', plattform: null, datum: null, uhrzeit: null }), {
    titel: 'Frieren',
    zitat: ZITAT,
    art: 'start',
    sprache: 'omu',
    plattform: null,
    datum: null,
    uhrzeit: null,
    anbieter: null,
    sender: null,
    wochentage: null,
    folgen: null,
    unsicher: null,
  })
  gleich('Vorschlag: Rhythmus ohne proWoche', leseVorschlag(roh({ art: 'rhythmus', bis: '2026-12-31' })), 'rhythmus: proWoche muss [von, bis] mit ganzen Zahlen von 1 bis 20 sein')
  gleich('Vorschlag: Rhythmus ohne Enddatum', leseVorschlag(roh({ art: 'rhythmus', proWoche: [2, 3] })), 'rhythmus: bis muss ein Tag (JJJJ-MM-TT) sein')
  gleich(
    'Vorschlag: Rhythmus gültig trägt proWoche und bis vorn im Ergebnis',
    leseVorschlag(roh({ art: 'rhythmus', proWoche: [2, 3], bis: '2026-12-31' })),
    {
      proWoche: [2, 3],
      bis: '2026-12-31',
      titel: 'Frieren',
      zitat: ZITAT,
      art: 'rhythmus',
      sprache: 'deutsch',
      plattform: 'netflix',
      datum: '2026-12-20',
      uhrzeit: null,
      anbieter: null,
      sender: null,
      wochentage: null,
      folgen: null,
      unsicher: null,
    },
  )
  pruefe('Vorschlag: ohne Rhythmus-Art kein proWoche im Ergebnis', !('proWoche' in (leseVorschlag(roh({ proWoche: [2, 3] })) as object)))
}

// ---------- anisearch-marke: zieheMarkeNach ----------
function pruefeZieheMarkeNach(): void {
  const eintraege: Record<string, { dub: string }> = {
    '1': { dub: '-' },
    '2': { dub: 'd' },
    '3': { dub: 'p' },
    '4': { dub: 'd' },
    '5': { dub: 'c' },
    '6': { dub: '-' },
  }
  const liste: Record<string, string> = { '1': 'p', '2': 'd', '4': 'c', '9': 'd' }
  const antwort: Record<string, unknown> = { '1': null, '2': null, '3': null, '5': null, '6': null, '9': null }
  const geaendert = zieheMarkeNach(eintraege, liste, antwort)
  gleich('Marke nachziehen: Zahl der geänderten Einträge (1, 3, 5)', geaendert, 3)
  gleich('Marke nachziehen: in der Liste und in der Antwort, andere Marke → übernommen', eintraege['1'], { dub: 'p' })
  gleich('Marke nachziehen: gleiche Marke bleibt', eintraege['2'], { dub: 'd' })
  gleich('Marke nachziehen: in der Antwort, aber nicht in der Liste → „-“ (Deutsch widerlegt)', eintraege['3'], { dub: '-' })
  gleich('Marke nachziehen: nicht in der Antwort → bleibt, auch wo die Liste etwas anderes führt', eintraege['4'], { dub: 'd' })
  gleich('Marke nachziehen: abgebrochen wird ohne Listeneintrag zu „-“', eintraege['5'], { dub: '-' })
  gleich('Marke nachziehen: „-“ ohne Listeneintrag ist keine Änderung', eintraege['6'], { dub: '-' })
  gleich('Marke nachziehen: Kennung nur in Liste und Antwort, ohne Eintrag, legt keinen an', Object.keys(eintraege), ['1', '2', '3', '4', '5', '6'])
  gleich('Marke nachziehen: zweiter Lauf ändert nichts mehr', zieheMarkeNach(eintraege, liste, antwort), 0)
  gleich('Marke nachziehen: leere Antwort ändert nichts', zieheMarkeNach({ '1': { dub: 'd' } }, {}, {}), 0)
}

// ---------- anisearch-relationen: leseSeite ----------
const SEITE = [
  '<html><body>',
  '<section id="information">',
  '<div class="title" lang="ja"><strong class="f16">Foo &amp; Bar</strong></div>',
  '<div class="title" lang="de"><strong class="f16"> Foo und Bar </strong></div>',
  '<div class="title" lang="ja"><strong class="f16">Zweiter Japanischer</strong></div>',
  '</section>',
  '<section id="relations"><ul>',
  '<li class="swiper-slide"><a href="anime/123,foo-2" class="anime-item"><div class="header">Sequel</div><span class="title">Foo 2 &quot;Neu&quot;</span></a></li>',
  '<li class="swiper-slide"><a href="manga/45" class="manga-item"><div class="header"> Nebengeschichte </div><span class="title">Foo Manga</span></a></li>',
  '<li class="swiper-slide">ohne Link</li>',
  '</ul></section>',
  '<section id="spaeter"><li class="swiper-slide"><a href="anime/999" class="anime-item"><div class="header">Prequel</div><span class="title">Außerhalb</span></a></li></section>',
  '</body></html>',
].join('\n')

function pruefeLeseSeite(): void {
  const dir = join(wurzel, 'anisearch-raw')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, '7.html.gz'), gzipSync(Buffer.from(SEITE, 'utf8')))
  writeFileSync(join(dir, '8.html.gz'), gzipSync(Buffer.from('<html><body>leer</body></html>', 'utf8')))
  gleich('Seite: Titel je Sprache (erster gewinnt, entschlüsselt) und Relationen in Reihenfolge', leseSeite(7, dir), {
    titel: ['Foo & Bar', 'Foo und Bar'],
    relationen: [
      { art: 'Sequel', medium: 'anime', id: 123, name: 'Foo 2 "Neu"' },
      { art: 'Nebengeschichte', medium: 'manga', id: 45, name: 'Foo Manga' },
    ],
  })
  gleich('Seite: ohne Abschnitte kommen leere Listen', leseSeite(8, dir), { titel: [], relationen: [] })
  gleich('Seite: fehlende Archivdatei gibt undefined', leseSeite(9, dir), undefined)
  gleich('Seite: Kennung 77 liest nicht die Datei 7', leseSeite(77, dir), undefined)
}

// ---------- anisearch-sprecher-reihe: katalogAus ----------
function pruefeKatalogAus(): void {
  const katalog = katalogAus({
    a: { anisearchId: 10, info: { languages: [{ language: 'Deutsch', dubbed: true }] } },
    b: { anisearchId: 11, info: { languages: [{ language: 'Deutsch', dubbed: false }] } },
    c: { anisearchId: 12, info: { languages: [{ language: 'Englisch', dubbed: true }] } },
    d: { anisearchId: 13 },
    e: {},
    f: { anisearchId: 0, info: { languages: [{ language: 'Deutsch', dubbed: true }] } },
    g: {
      anisearchId: 14,
      info: {
        languages: [
          { language: 'Englisch', dubbed: true },
          { language: 'Deutsch', dubbed: true },
        ],
      },
    },
    h: { anisearchId: 15, info: { languages: [{ language: 'Deutsch' }] } },
    i: { anisearchId: 16, info: {} },
    j: { anisearchId: 17, info: { languages: [] } },
  })
  gleich('Katalog: nur „Deutsch“ mit dubbed true zählt, Einträge ohne Kennung fehlen', [...katalog.entries()], [
    [10, true],
    [11, false],
    [12, false],
    [13, false],
    [14, true],
    [15, false],
    [16, false],
    [17, false],
  ])
  const geteilt = katalogAus({
    a: { anisearchId: 20, info: { languages: [{ language: 'Deutsch', dubbed: true }] } },
    b: { anisearchId: 20, info: { languages: [] } },
  })
  gleich('Katalog: teilen sich zwei Titel eine Kennung, steht sie einmal (letzter Eintrag gewinnt)', [...geteilt.entries()], [[20, false]])
  gleich('Katalog: leere Eingabe', katalogAus({}).size, 0)
}

// ---------- anisearch-synchro-ids: ausAnisearchHand ----------
function pruefeAusAnisearchHand(): void {
  writeFileSync(
    join(wurzel, 'data', 'anisearch-ids-hand.yaml'),
    [
      '# 106: 500 – Kommentarzeile zählt nicht',
      '101: 500',
      '102:600',
      '103: 700',
      '104: 500',
      '  107: 500',
      '105:   500',
      '108: 600 # Anmerkung',
      '',
    ].join('\n'),
  )
  writeFileSync(join(wurzel, 'data', 'anisearch-eintraege.json'), JSON.stringify({ '500': { dub: '-' }, '600': { dub: 'd' } }))
  gleich('Hand: Kennungen mit aniSearch-Eintrag, ohne die schon im Bestand, in Dateireihenfolge', ausAnisearchHand([{ id: 104 }, { id: 999 }]), [101, 102, 105, 108])
  gleich('Hand: leerer Bestand nimmt auch 104', ausAnisearchHand([]), [101, 102, 104, 105, 108])
  gleich('Hand: alle schon im Bestand ergibt leer', ausAnisearchHand([{ id: 101 }, { id: 102 }, { id: 104 }, { id: 105 }, { id: 108 }]), [])
  rmSync(join(wurzel, 'data', 'anisearch-eintraege.json'))
  gleich('Hand: ohne Eintragsdatei kein einziger Treffer', ausAnisearchHand([]), [])
}

// ---------- aussagen-anime2you: anbieterDerUeberschrift ----------
function pruefeAnbieterDerUeberschrift(): void {
  gleich('Anbieter: Prime Video', anbieterDerUeberschrift('Prime Video: Neue Anime im Dezember'), { anbieter: 'primevideo' })
  gleich('Anbieter: aniverse bringt den Kanal mit', anbieterDerUeberschrift('aniverse kündigt neue Titel an'), { anbieter: 'primevideo', kanal: 'aniverse' })
  gleich('Anbieter: Netflix', anbieterDerUeberschrift('Netflix: Alle Anime-Neuheiten'), { anbieter: 'netflix' })
  gleich('Anbieter: Crunchyroll', anbieterDerUeberschrift('Crunchyroll holt Frieren'), { anbieter: 'crunchyroll' })
  gleich('Anbieter: Disney+', anbieterDerUeberschrift('Disney+ startet im Januar'), { anbieter: 'disneyplus' })
  gleich('Anbieter: ADN', anbieterDerUeberschrift('ADN zeigt neue Folgen'), { anbieter: 'adn' })
  gleich('Anbieter: Joyn', anbieterDerUeberschrift('Joyn nimmt Titel auf'), { anbieter: 'joyn' })
  gleich('Anbieter: RTL+', anbieterDerUeberschrift('RTL+ mit neuem Anime'), { anbieter: 'rtlplus' })
  gleich('Anbieter: WOW', anbieterDerUeberschrift('WOW kündigt an'), { anbieter: 'wow' })
  gleich('Anbieter: Pluto TV', anbieterDerUeberschrift('Pluto TV erweitert den Anime-Kanal'), { anbieter: 'plutotv' })
  gleich('Anbieter: Groß- und Kleinschreibung egal', anbieterDerUeberschrift('NETFLIX STARTET'), { anbieter: 'netflix' })
  gleich('Anbieter: bei zwei Namen gewinnt der frühere der Liste (Netflix vor Crunchyroll)', anbieterDerUeberschrift('Crunchyroll und Netflix teilen sich den Titel'), { anbieter: 'netflix' })
  gleich('Anbieter: Prime Video steht vor aniverse, der Kanal fehlt dann', anbieterDerUeberschrift('aniverse bei Prime Video'), { anbieter: 'primevideo' })
  gleich('Anbieter: Sender ist kein Anbieter dieser Liste', anbieterDerUeberschrift('ProSieben zeigt Hell’s Paradise'), {})
  gleich('Anbieter: leere Überschrift', anbieterDerUeberschrift(''), {})
}

// ---------- aussagen-tabellen: aussagenAusTabellen ----------
const KOPF: ArtikelKopf = { url: 'https://example.test/tabelle', veroeffentlicht: '2026-11-02', ueberschrift: 'TV-Guide KW 44/2026' }
const quelle = { url: 'https://example.test/tabelle', veroeffentlicht: '2026-11-02', leser: 'anime2you-tabelle' }

function pruefeTabellenDisc(): void {
  const z: Record<string, number> = {}
  gleich(
    'Tabellen: Disc-Zeile mit Verlag, Zusatz, ergänztem Jahr (ganze Aussage)',
    aussagenAusTabellen(['LEONINE Anime:', 'Titel Termin Format', 'Neon Genesis Evangelion (Special Edition) 05.02. Blu-ray', 'Hinweis: Preise ohne Gewähr'], KOPF, z),
    [
      {
        quelle,
        titel: 'Neon Genesis Evangelion',
        zusatz: 'Special Edition',
        art: 'disc',
        plattformen: ['disc'],
        verlag: 'LEONINE Anime',
        datum: '2027-02-05',
        datumBedeutung: 'genannt',
        format: 'Blu-ray',
        deutsch: 'unklar',
        konfidenz: 0.5,
        gruende: ['Jahr aus dem Artikeltag ergänzt', 'Sprache nicht genannt'],
        zitat: 'Neon Genesis Evangelion (Special Edition) 05.02. Blu-ray',
      },
    ],
  )
  gleich('Tabellen: nichts verworfen, nichts gezählt', z, {})
  const mitJahr = aussagenAusTabellen(['Verlag X:', 'Titel Termin Format', 'Foo 05.02.2027 DVD'], KOPF)
  gleich('Tabellen: Tag mit Jahr trägt keinen Jahreshinweis', [mitJahr[0]?.datum, mitJahr[0]?.gruende], ['2027-02-05', ['Sprache nicht genannt']])
  gleich('Tabellen: Zusatz nach Gedankenstrich ohne Klammer', [mitJahr.length, aussagenAusTabellen(['Verlag V:', 'Titel Termin Format', 'Kaiju No.8 – Staffel 2 05.02.2027 DVD'], KOPF)[0]?.zusatz], [1, 'Staffel 2'])
  const sofortKopf = aussagenAusTabellen(['Titel Termin Format', 'Foo 05.02.2027 DVD'], KOPF, z)
  gleich('Tabellen: Tabelle ohne Verlagskopf zählt und trägt keinen Verlag', [sofortKopf.length, 'verlag' in (sofortKopf[0] ?? {}), z['tabelle-ohne-verlagskopf']], [1, false, 1])
  // Jahresprobe: 60 Tage vor dem 02.11. ist der 03.09.
  const probe: Record<string, number> = {}
  const unsicher = aussagenAusTabellen(['Verlag V:', 'Titel Termin Format', 'Foo 02.09. DVD'], KOPF, probe)
  gleich('Tabellen: Tag 61 Tage vor dem Artikel ohne Jahr bleibt ohne Tag und zählt', [unsicher[0]?.datum, unsicher[0]?.gruende, probe], [undefined, ['Sprache nicht genannt', 'kein Tag genannt'], { 'disc-jahr-unsicher': 1 }])
  const grenze = aussagenAusTabellen(['Verlag V:', 'Titel Termin Format', 'Foo 03.09. DVD'], KOPF)
  gleich('Tabellen: Tag genau 60 Tage vor dem Artikel gilt noch', grenze[0]?.datum, '2026-09-03')
  const nurJahr: Record<string, number> = {}
  const jahrAussage = aussagenAusTabellen(['Verlag V:', 'Titel Termin Format', 'Foo 2027 DVD'], KOPF, nurJahr)
  gleich('Tabellen: Disc-Zeile ohne Tag (nur Jahr) wird nicht gelesen', [jahrAussage.length, nurJahr], [0, { 'disc-zeile-unlesbar': 1 }])
  const unlesbar: Record<string, number> = {}
  gleich('Tabellen: unlesbare Disc-Zeile zählt', [aussagenAusTabellen(['Verlag V:', 'Titel Termin Format', 'Kaputte Zeile ohne Datum'], KOPF, unlesbar).length, unlesbar], [0, { 'disc-zeile-unlesbar': 1 }])
  const doppelt: Record<string, number> = {}
  const zweimal = aussagenAusTabellen(['Verlag V:', 'Titel Termin Format', 'Foo (Box) 05.02. DVD', 'Foo (Box) 05.02. DVD'], KOPF, doppelt)
  gleich('Tabellen: dieselbe Disc-Zeile zweimal wird eine Aussage, das Zitat trägt beide', [zweimal.length, zweimal[0]?.zitat, doppelt], [1, 'Foo (Box) 05.02. DVD\nFoo (Box) 05.02. DVD', { 'disc-doppelt-im-artikel': 1 }])
  const infoZeile = aussagenAusTabellen(['Verlag A:', 'Titel Termin Format', 'Foo 05.02. DVD', 'i Preise inkl. MwSt', 'Bar 06.02. DVD'], KOPF)
  gleich('Tabellen: Affiliate-Zeile „i …“ beendet die Tabelle', infoZeile.map((a) => a.titel), ['Foo'])
  const ungueltig: Record<string, number> = {}
  const kaputtTag = aussagenAusTabellen(['Verlag A:', 'Titel Termin Format', 'Foo 31.13. DVD'], KOPF, ungueltig)
  gleich('Tabellen: Tag mit Monat 13 bleibt ohne Datum und zählt', [kaputtTag.length, kaputtTag[0]?.datum, ungueltig], [1, undefined, { 'disc-datum-ungueltig': 1 }])
  const altMitJahr = aussagenAusTabellen(['Verlag A:', 'Titel Termin Format', 'Foo 01.08.2026 DVD'], KOPF)
  gleich('Tabellen: alter Tag mit Jahr im Text wird nicht als unsicher verworfen', [altMitJahr[0]?.datum, altMitJahr[0]?.gruende], ['2026-08-01', ['Sprache nicht genannt']])
  const verschiedeneArt = aussagenAusTabellen(['Verlag A:', 'Titel Termin Format', 'Foo 05.02. DVD', 'Verlag B:', 'Titel Alt Neu', 'Foo 06.11. 20.11.'], KOPF)
  gleich('Tabellen: gleicher Titel als Disc und als Verschiebung bleibt zwei Aussagen', verschiedeneArt.map((a) => a.art), ['disc', 'disc-verschoben'])
  const verschiedenerZusatz = aussagenAusTabellen(['Verlag A:', 'Titel Termin Format', 'Foo (Box) 05.02. DVD', 'Foo (Steelbook) 05.02. DVD'], KOPF)
  gleich('Tabellen: gleicher Titel mit anderem Zusatz bleibt zwei Aussagen', verschiedenerZusatz.map((a) => a.zusatz), ['Box', 'Steelbook'])
  const neuerKopf = aussagenAusTabellen(['Verlag A:', 'Titel Termin Format', 'Foo 05.02. DVD', 'Verlag B:', 'Bar 06.02. DVD'], KOPF)
  gleich('Tabellen: ein neuer Verlagskopf beendet die Tabelle', neuerKopf.map((a) => [a.titel, a.verlag]), [['Foo', 'Verlag A']])
  const ende = aussagenAusTabellen(['Verlag A:', 'Titel Termin Format', 'Foo 05.02. DVD', '© Anime2You', 'Bar 06.02. DVD'], KOPF)
  gleich('Tabellen: Urheberhinweis beendet die Tabelle', ende.map((a) => a.titel), ['Foo'])
  gleich('Tabellen: leere Zeilenliste', aussagenAusTabellen([], KOPF), [])
}

function pruefeTabellenVerschoben(): void {
  const z: Record<string, number> = {}
  gleich(
    'Tabellen: Verschiebung mit beiden Tagen (ganze Aussage)',
    aussagenAusTabellen(['Crunchyroll:', 'Titel Alt Neu', 'Sailor Moon – Staffel 2 (Limited Steelbook Edition) 06.11. 20.11.'], KOPF, z),
    [
      {
        quelle,
        titel: 'Sailor Moon',
        zusatz: 'Staffel 2 (Limited Steelbook Edition)',
        art: 'disc-verschoben',
        plattformen: ['disc'],
        verlag: 'Crunchyroll',
        datum: '2026-11-20',
        datumBedeutung: 'genannt',
        altDatum: '2026-11-06',
        deutsch: 'unklar',
        konfidenz: 0.5,
        gruende: ['Jahr aus dem Artikeltag ergänzt', 'Sprache nicht genannt'],
        zitat: 'Sailor Moon – Staffel 2 (Limited Steelbook Edition) 06.11. 20.11.',
      },
    ],
  )
  gleich('Tabellen: Verschiebung ohne Zählung', z, {})
  const wider: Record<string, number> = {}
  const widerspruch = aussagenAusTabellen(['Crunchyroll:', 'Titel Alt Neu', 'Foo 20.11. 06.11.'], KOPF, wider)
  gleich('Tabellen: neuer Termin vor dem alten, beide Jahre ergänzt: keiner wird übernommen', [widerspruch[0]?.datum, widerspruch[0]?.altDatum, widerspruch[0]?.gruende, wider], [
    undefined,
    undefined,
    [
      'Jahre widersprechen sich (alt 2026-11-20, neu 2026-11-06): Tage nicht übernommen',
      'alter Termin ohne belegten Tag',
      'Sprache nicht genannt',
      'kein Tag genannt',
    ],
    { 'disc-verschoben-jahre-widersprechen-sich': 1 },
  ])
  const altJahr = aussagenAusTabellen(['Crunchyroll:', 'Titel Alt Neu', 'Foo 20.11.2026 06.11.'], KOPF)
  gleich('Tabellen: nur der neue Tag ergänzt, neuer vor altem: kein Widerspruch', [altJahr[0]?.datum, altJahr[0]?.altDatum], ['2026-11-06', '2026-11-20'])
  const neuJahr = aussagenAusTabellen(['Crunchyroll:', 'Titel Alt Neu', 'Foo 20.11. 06.11.2026'], KOPF)
  gleich('Tabellen: nur der alte Tag ergänzt, neuer vor altem: kein Widerspruch', [neuJahr[0]?.datum, neuJahr[0]?.altDatum], ['2026-11-06', '2026-11-20'])
  gleich('Tabellen: ohne Tag auch keine Datumsbedeutung', 'datumBedeutung' in (widerspruch[0] ?? {}), false)
  const gleichTag = aussagenAusTabellen(['Crunchyroll:', 'Titel Alt Neu', 'Foo 06.11. 06.11.'], KOPF)
  gleich('Tabellen: gleicher alter und neuer Tag ist kein Widerspruch', [gleichTag[0]?.datum, gleichTag[0]?.altDatum], ['2026-11-06', '2026-11-06'])
  const mitJahr = aussagenAusTabellen(['Crunchyroll:', 'Titel Alt Neu', 'Foo 20.11.2026 06.11.2026'], KOPF)
  gleich('Tabellen: Tage mit Jahr werden nie als widersprüchlich verworfen', [mitJahr[0]?.datum, mitJahr[0]?.altDatum], ['2026-11-06', '2026-11-20'])
  const jahre: Record<string, number> = {}
  const nurJahre = aussagenAusTabellen(['Crunchyroll:', 'Titel Alt Neu', 'Foo 2026 2027'], KOPF, jahre)
  gleich('Tabellen: nur Jahre ergeben eine Aussage ohne Tage, beide gezählt', [nurJahre[0]?.datum, nurJahre[0]?.altDatum, nurJahre[0]?.gruende, jahre], [
    undefined,
    undefined,
    ['alter Termin ohne belegten Tag', 'Sprache nicht genannt', 'kein Tag genannt'],
    { 'disc-verschoben-nur-jahr': 1, 'disc-verschoben-alt-nur-jahr': 1 },
  ])
  const unlesbar: Record<string, number> = {}
  gleich('Tabellen: unlesbare Verschiebungszeile zählt unter eigenem Namen', [aussagenAusTabellen(['Crunchyroll:', 'Titel Alt Neu', 'Foo ohne Tage'], KOPF, unlesbar).length, unlesbar], [0, { 'disc-verschoben-zeile-unlesbar': 1 }])
}

function pruefeTabellenZellen(): void {
  const zellenZ: Record<string, number> = {}
  const zellen = aussagenAusTabellen(['Crunchyroll:', 'Titel', 'Termin', 'Format', 'Foo', '05.02.', 'Blu-ray', 'Bar', '06.02.', 'DVD'], KOPF, zellenZ)
  gleich('Tabellen: Zellen ohne unlesbare Zeilen', zellenZ, {})
  gleich('Tabellen: Zellen auf eigenen Zeilen werden je drei zu einer Reihe', zellen.map((a) => [a.titel, a.datum, a.format, a.verlag, a.zitat]), [
    ['Foo', '2027-02-05', 'Blu-ray', 'Crunchyroll', 'Foo 05.02. Blu-ray'],
    ['Bar', '2027-02-06', 'DVD', 'Crunchyroll', 'Bar 06.02. DVD'],
  ])
  const zellenAltZ: Record<string, number> = {}
  const zellenAlt = aussagenAusTabellen(['Crunchyroll:', 'Titel', 'Alt', 'Neu', 'Foo', '06.11.', '20.11.'], KOPF, zellenAltZ)
  gleich('Tabellen: Verschiebungszellen ohne unlesbare Zeilen', zellenAltZ, {})
  gleich('Tabellen: Verschiebung in Zellen auf eigenen Zeilen', zellenAlt.map((a) => [a.titel, a.art, a.altDatum, a.datum, a.verlag]), [['Foo', 'disc-verschoben', '2026-11-06', '2026-11-20', 'Crunchyroll']])
  const nurTitel = aussagenAusTabellen(['Titel', 'Foo', 'Bar'], KOPF)
  gleich('Tabellen: „Titel“ ohne Kopf aus drei Zellen ist keine Tabelle', nurTitel, [])
}

function pruefeTabellenTv(): void {
  const z: Record<string, number> = {}
  gleich(
    'Tabellen: TV-Zeile mit Folge, Tag aus Kalenderwoche (ganze Aussage)',
    aussagenAusTabellen(['Hell’s Paradise', 'ProSieben FUN · Folge 7-8 · Montag um 20:55 Uhr'], KOPF, z),
    [
      {
        quelle,
        titel: 'Hell’s Paradise',
        art: 'tv',
        plattformen: ['tv'],
        sender: 'ProSieben FUN',
        folge: 'Folge 7-8',
        datum: '2026-10-26',
        datumBedeutung: 'abgeleitet-kw',
        deutsch: 'unklar',
        zeit: '20:55',
        konfidenz: 0.5,
        gruende: ['Tag abgeleitet: KW 44/2026 und Montag', 'deutscher Sender, aber keine Fassung genannt', 'Sprache nicht genannt'],
        zitat: 'Hell’s Paradise\nProSieben FUN · Folge 7-8 · Montag um 20:55 Uhr',
      },
    ],
  )
  gleich('Tabellen: TV-Zeile ohne Zählung', z, {})
  const ab = aussagenAusTabellen(['Frieren', 'ProSieben MAXX · Sonntag ab 9:05 Uhr'], KOPF)
  gleich('Tabellen: „ab“ trägt Hinweis, Uhrzeit wird zweistellig, Sonntag ist der 1.11.', [ab[0]?.zeit, ab[0]?.datum, ab[0]?.gruende, 'folge' in (ab[0] ?? {})], [
    '09:05',
    '2026-11-01',
    ['Tag abgeleitet: KW 44/2026 und Sonntag', 'deutscher Sender, aber keine Fassung genannt', 'Uhrzeit steht mit „ab“', 'Sprache nicht genannt'],
    false,
  ])
  const omu = aussagenAusTabellen(['Frieren (OmU)', 'NITRO · Letzte Folge (12) am Dienstag um 22:00 Uhr'], KOPF)
  gleich('Tabellen: „(OmU)“ im Titel: Titel ohne Zusatz, Sprache nein, Konfidenz 0,8', [omu[0]?.titel, omu[0]?.deutsch, omu[0]?.konfidenz, omu[0]?.folge, omu[0]?.datum, omu[0]?.gruende], [
    'Frieren',
    'nein',
    0.8,
    'Letzte Folge (12)',
    '2026-10-27',
    ['Tag abgeleitet: KW 44/2026 und Dienstag', 'Titel trägt „(OmU)“'],
  ])
  const ohneKw = { ...KOPF, ueberschrift: 'TV-Guide der Woche' }
  const kwZ: Record<string, number> = {}
  const ohne = aussagenAusTabellen(['Frieren', 'NITRO · Montag um 20:15 Uhr'], ohneKw, kwZ)
  gleich('Tabellen: ohne Kalenderwoche kein Tag, gezählt', [ohne[0]?.datum, 'datumBedeutung' in (ohne[0] ?? {}), ohne[0]?.konfidenz, ohne[0]?.gruende, kwZ], [
    undefined,
    false,
    0.5,
    ['Tag nicht ableitbar: keine Kalenderwoche in der Überschrift', 'deutscher Sender, aber keine Fassung genannt', 'Sprache nicht genannt', 'kein Tag genannt'],
    { 'tv-ohne-kalenderwoche': 1 },
  ])
  const unlesbar: Record<string, number> = {}
  gleich('Tabellen: TV-Zeile ohne lesbaren Tag zählt', [aussagenAusTabellen(['Frieren', 'NITRO · Folge 3 · Montagabend 20:15 Uhr'], KOPF, unlesbar).length, unlesbar], [0, { 'tv-zeile-unlesbar': 1 }])
  const stummZ: Record<string, number> = {}
  const stumm = aussagenAusTabellen(['Frieren', 'NITRO · Folge 3 · Montag um 20:15'], KOPF, stummZ)
  gleich('Tabellen: Zeile mit „·“ ohne „Uhr“ wird still übergangen, nicht gezählt', [stumm, stummZ], [[], {}])
  const nurUhr: Record<string, number> = {}
  gleich('Tabellen: Zeile mit „Uhr“ ohne „·“ wird übergangen, nicht gezählt', [aussagenAusTabellen(['Frieren', 'Heute um 20:15 Uhr bei NITRO'], KOPF, nurUhr), nurUhr], [[], {}])
  const klein = aussagenAusTabellen(['Frieren (omu)', 'NITRO · Montag um 20:15 Uhr'], KOPF)
  gleich('Tabellen: „(omu)“ klein geschrieben zählt wie „(OmU)“', [klein[0]?.titel, klein[0]?.deutsch], ['Frieren', 'nein'])
}

function pruefeTabellenTvOhneTitel(): void {
  const zeile = 'NITRO · Montag um 20:15 Uhr'
  const faelle: [string, (string | undefined)[]][] = [
    ['Zeile davor trägt selbst „·“', ['A · B', zeile]],
    ['Zeile davor ist eine Kategorie', ['Pay-TV-Premiere', zeile]],
    ['Zeile davor ist eine Kategorie in anderer Schreibung', ['free-tv', zeile]],
    ['Zeile davor ist 121 Zeichen lang', ['A'.repeat(121), zeile]],
    ['keine Zeile davor', [zeile]],
  ]
  for (const [name, zeilen] of faelle) {
    const z: Record<string, number> = {}
    gleich(`Tabellen: ${name}: keine Aussage, „ohne-titel“ gezählt`, [aussagenAusTabellen(zeilen as string[], KOPF, z).length, z], [0, { 'tv-zeile-ohne-titel': 1 }])
  }
  const lang = aussagenAusTabellen(['A'.repeat(120), zeile], KOPF)
  gleich('Tabellen: Titelzeile mit genau 120 Zeichen gilt noch', lang.map((a) => a.titel.length), [120])
  const nitro = aussagenAusTabellen(['Frieren', 'NITRO · Montag um 20:15 Uhr'], KOPF)
  gleich('Tabellen: TV-Zeile ohne Folgenzeile hat keine Folge', [nitro[0]?.sender, 'folge' in (nitro[0] ?? {})], ['NITRO', false])
}

// ---------- banner-luecken: bildDerReihe ----------
const titel = (id: number, franchiseId?: number): Title => ({ id, ...(franchiseId === undefined ? {} : { franchiseId }) }) as Title
const bild = (p: string): TmdbBanner[string] => ({ p, w: 1280, h: 720 })

function pruefeBildDerReihe(): void {
  const reihe = [titel(1, 10), titel(2, 10), titel(3, 10), titel(4, 20), titel(5)]
  const bestand: TmdbBanner = { '1': bild('/eigenes.jpg'), '2': null, '3': bild('/schwester.jpg'), '4': bild('/fremd.jpg'), '5': bild('/solo.jpg') }
  gleich('Reihe: das Bild einer Schwester derselben Franchise', bildDerReihe(reihe[0]!, reihe, bestand), '[Bild der Reihe](https://image.tmdb.org/t/p/w1280/schwester.jpg)')
  gleich('Reihe: das eigene Bild zählt nicht, die Schwester ohne Bild wird übersprungen', bildDerReihe(reihe[1]!, reihe, bestand), '[Bild der Reihe](https://image.tmdb.org/t/p/w1280/eigenes.jpg)')
  gleich('Reihe: das erste Bild in Listenreihenfolge gewinnt', bildDerReihe(reihe[2]!, reihe, bestand), '[Bild der Reihe](https://image.tmdb.org/t/p/w1280/eigenes.jpg)')
  gleich('Reihe: Titel einer anderen Franchise liefern kein Bild', bildDerReihe(reihe[3]!, reihe, bestand), '–')
  gleich('Reihe: ohne Franchise gilt die eigene Kennung, ohne Schwester kein Bild', bildDerReihe(reihe[4]!, reihe, bestand), '–')
  const leerErster: TmdbBanner = { '2': bild(''), '3': bild('/schwester.jpg') }
  gleich('Reihe: ein leerer Pfad vorn wird übersprungen', bildDerReihe(reihe[0]!, reihe, leerErster), '[Bild der Reihe](https://image.tmdb.org/t/p/w1280/schwester.jpg)')
  const ohneBild: TmdbBanner = { '1': bild('/eigenes.jpg'), '2': null, '3': bild('') }
  gleich('Reihe: Schwestern ohne Bild (null, leerer Pfad, kein Eintrag) ergeben „–“', bildDerReihe(reihe[0]!, reihe, ohneBild), '–')
  const kette = [titel(5), titel(6, 5)]
  gleich('Reihe: die Franchise-Kennung eines Titels kann die Kennung eines anderen sein', bildDerReihe(kette[0]!, kette, { '6': bild('/b.jpg') }), '[Bild der Reihe](https://image.tmdb.org/t/p/w1280/b.jpg)')
  gleich('Reihe: die Schwester ohne Franchise gilt mit ihrer Kennung als Franchise-Kopf', bildDerReihe(titel(6, 5), [titel(5), titel(6, 5)], { '5': bild('/a.jpg') }), '[Bild der Reihe](https://image.tmdb.org/t/p/w1280/a.jpg)')
  gleich('Reihe: leere Titelliste', bildDerReihe(titel(1, 10), [], bestand), '–')
}

try {
  pruefeTrifftGesehenText()
  pruefeErgaenzeBestand()
  pruefeLeseVorschlag()
  pruefeLeseVorschlagGueltig()
  pruefeZieheMarkeNach()
  pruefeLeseSeite()
  pruefeKatalogAus()
  pruefeAusAnisearchHand()
  pruefeAnbieterDerUeberschrift()
  pruefeTabellenDisc()
  pruefeTabellenVerschoben()
  pruefeTabellenZellen()
  pruefeTabellenTv()
  pruefeTabellenTvOhneTitel()
  pruefeBildDerReihe()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-x: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-x: alle Prüfungen bestanden')
