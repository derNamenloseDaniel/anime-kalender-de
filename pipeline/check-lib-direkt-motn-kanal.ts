/**
 * Direkte Tests für zwölf Funktionen aus `pipeline/lib/motn.ts` und `pipeline/lib/kanal-titel.ts`, die bisher nur mittelbar über ihre Aufrufer liefen
 * (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Stufe „modulGetestet“):
 * `addonId`, `folgenInReihenfolge`, `platzhalterStaffeln`, `nochGueltig`, `suchName`, `besterShow`,
 * `istKanalTitel`, `notizSeite`, `belegSeitenKern`, `kanalSeitenOhneBeleg`, `nachmessungsSchluessel`, `kanalJaUeberholtNein`.
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Lesen von `public/data`, kein Netz: nur Fixtures im Speicher; `besterShow` bekommt die Namensbewertung als Attrappe.
 */
import type { PlatformId } from '../shared/types.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { istKanalTitel, kanalJaUeberholtNein, kanalSeitenOhneBeleg, belegSeitenKern, nachmessungsSchluessel, notizSeite } from './lib/kanal-titel.ts'
import {
  addonId,
  besterShow,
  folgenInReihenfolge,
  nochGueltig,
  platzhalterStaffeln,
  suchName,
  type MotnEpisode,
  type MotnKandidat,
  type MotnOption,
  type MotnSeason,
  type MotnShow,
  type MotnVergleich,
} from './lib/motn.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

// addonId: Kanal als Zeichenkette oder als Objekt mit id; sonst nichts
gleich('addonId: Zeichenkette', addonId({ addon: 'crunchyrollde' }), 'crunchyrollde')
gleich('addonId: Objekt mit id', addonId({ addon: { id: 'animedigitalde' } }), 'animedigitalde')
gleich('addonId: Objekt ohne id', addonId({ addon: {} }), undefined)
gleich('addonId: kein addon', addonId({ service: { id: 'prime' } }), undefined)
gleich('addonId: service wird nicht gelesen', addonId({ service: 'netflix', addon: { id: 'aniversede' } }), 'aniversede')

// folgenInReihenfolge: eine durchlaufende Reihenfolge nach (Staffel, Folge), Staffelnummer der Folge vor der der Staffel
const ep = (episodeNumber: number | undefined, seasonNumber?: number, title?: string): MotnEpisode => ({ episodeNumber, seasonNumber, title })
const staffelnShow: MotnShow = {
  seasons: [
    { seasonNumber: 2, episodes: [ep(2, undefined, 'b2'), ep(1, undefined, 'b1')] },
    { seasonNumber: 1, episodes: [ep(2, undefined, 'a2'), ep(1, undefined, 'a1')] },
  ],
}
gleich('folgenInReihenfolge: Staffeln und Folgen sortiert, Staffelnummer aus der Staffel', folgenInReihenfolge(staffelnShow).map((e) => e.title), ['a1', 'a2', 'b1', 'b2'])
gleich('folgenInReihenfolge: Staffelnummer wird an die Folge geschrieben', folgenInReihenfolge(staffelnShow).map((e) => e.seasonNumber), [1, 1, 2, 2])
gleich(
  'folgenInReihenfolge: eigene Staffelnummer der Folge gewinnt',
  folgenInReihenfolge({ seasons: [{ seasonNumber: 1, episodes: [ep(1, 3, 'x'), ep(1, 2, 'y')] }] }).map((e) => e.title),
  ['y', 'x'],
)
gleich(
  'folgenInReihenfolge: ohne Staffeln zählt die Folgenliste der Serie, sortiert',
  folgenInReihenfolge({ episodes: [ep(3, 1, 'c'), ep(1, 1, 'a'), ep(2, 1, 'b')] }).map((e) => e.title),
  ['a', 'b', 'c'],
)
gleich(
  'folgenInReihenfolge: leere Staffelliste fällt auf die Folgenliste zurück',
  folgenInReihenfolge({ seasons: [], episodes: [ep(2, 1, 'b'), ep(1, 1, 'a')] }).map((e) => e.title),
  ['a', 'b'],
)
gleich('folgenInReihenfolge: fehlende Nummern zählen als 0 und stehen vorn', folgenInReihenfolge({ episodes: [ep(1, 1, 'eins'), ep(undefined, undefined, 'null')] }).map((e) => e.title), ['null', 'eins'])
gleich('folgenInReihenfolge: Folge ohne Nummer steht in ihrer Staffel vorn', folgenInReihenfolge({ episodes: [ep(2, 1, 'b'), ep(undefined, 1, 'x'), ep(1, 1, 'a')] }).map((e) => e.title), ['x', 'a', 'b'])
gleich('folgenInReihenfolge: Staffel ohne Folgen bleibt leer', folgenInReihenfolge({ seasons: [{ seasonNumber: 1 }, { seasonNumber: 2, episodes: [ep(1, undefined, 'z')] }] }).map((e) => e.title), ['z'])
gleich('folgenInReihenfolge: nichts da', folgenInReihenfolge({}), [])
const eingabe: MotnEpisode[] = [ep(2, 1, 'b'), ep(1, 1, 'a')]
folgenInReihenfolge({ episodes: eingabe })
gleich('folgenInReihenfolge: die Eingabe bleibt unsortiert', eingabe.map((e) => e.title), ['b', 'a'])

// platzhalterStaffeln: nur hinter der letzten Staffel mit Angebot, nur „Episode n“, Jahr fehlt oder >= laufendes Jahr
const HEUTE = '2026-12-06'
const angebot: Record<string, MotnOption[]> = { de: [{ service: 'netflix' }] }
const mitAngebot = (nr: number, jahr?: number): MotnSeason => ({ seasonNumber: nr, firstAirYear: jahr, streamingOptions: angebot, episodes: [{ title: 'Echter Titel' }] })
const platzhalter = (nr: number, jahr?: number, titel: (string | undefined)[] = ['Episode 1']): MotnSeason => ({
  seasonNumber: nr,
  firstAirYear: jahr,
  episodes: titel.map((title) => ({ title })),
})
const nummern = (show: MotnShow, heute = HEUTE) => platzhalterStaffeln(show, heute).map((s) => s.seasonNumber)
gleich('platzhalterStaffeln: Ankündigung für nächstes Jahr hinter einer Staffel mit Angebot', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027)] }), [2])
gleich('platzhalterStaffeln: zwei Platzhalter hinter der letzten mit Angebot, beide', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027), platzhalter(3, 2028)] }), [2, 3])
gleich('platzhalterStaffeln: Jahr gleich dem laufenden zählt (Grenze)', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2026)] }), [2])
gleich('platzhalterStaffeln: Jahr ein Jahr davor zählt nicht (Grenze)', nummern({ seasons: [mitAngebot(1, 2024), platzhalter(2, 2025)] }), [])
gleich('platzhalterStaffeln: Jahr fehlt zählt', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, undefined)] }), [2])
gleich('platzhalterStaffeln: das Jahr kommt aus dem übergebenen Tag', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2026)] }, '2027-01-02'), [])
gleich('platzhalterStaffeln: Titel „Folge n“ in beliebiger Schreibung zählt', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027, ['folge 12', 'EPISODE 3'])] }), [2])
gleich('platzhalterStaffeln: fehlender Titel zählt als allgemein', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027, [undefined, 'Episode 2'])] }), [2])
gleich('platzhalterStaffeln: ein echter Titel unter den Folgen verhindert es', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027, ['Episode 1', 'Der Ausflug'])] }), [])
gleich('platzhalterStaffeln: „Episode 1: Name“ ist kein Platzhalter', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027, ['Episode 1: Aufbruch'])] }), [])
gleich('platzhalterStaffeln: „Episode 1“ mitten im Satz ist kein Platzhalter', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027, ['Die Episode 1'])] }), [])
gleich('platzhalterStaffeln: die letzte Staffel mit Angebot wird selbst nie gestrichen, auch mit „Episode 1“ und Zukunftsjahr', nummern({ seasons: [{ seasonNumber: 1, firstAirYear: 2027, streamingOptions: angebot, episodes: [{ title: 'Episode 1' }] }] }), [])
gleich('platzhalterStaffeln: „Episode“ ohne Zahl ist kein Platzhalter', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027, ['Episode'])] }), [])
gleich('platzhalterStaffeln: Staffel ohne Folgen wird nicht geführt', nummern({ seasons: [mitAngebot(1, 2025), { seasonNumber: 2, firstAirYear: 2027, episodes: [] }, { seasonNumber: 3, firstAirYear: 2027 }] }), [])
gleich('platzhalterStaffeln: nirgends ein Angebot, nichts gestrichen', nummern({ seasons: [platzhalter(1, 2027), platzhalter(2, 2027)] }), [])
gleich('platzhalterStaffeln: leere Anbieterliste ist kein Angebot', nummern({ seasons: [{ seasonNumber: 1, streamingOptions: { de: [] }, episodes: [{ title: 'Episode 1' }] }, platzhalter(2, 2027)] }), [])
gleich(
  'platzhalterStaffeln: ein Angebot nur an einer Folge zählt als Angebot der Staffel',
  nummern({ seasons: [{ seasonNumber: 1, firstAirYear: 2025, episodes: [{ title: 'Episode 1', streamingOptions: angebot }] }, platzhalter(2, 2027)] }),
  [2],
)
gleich('platzhalterStaffeln: Platzhalter vor der letzten Staffel mit Angebot bleiben (Nummern danach verschöbe das Streichen)', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027), mitAngebot(3, 2027)] }), [])
gleich('platzhalterStaffeln: nur der Teil hinter der letzten Staffel mit Angebot', nummern({ seasons: [mitAngebot(1, 2025), platzhalter(2, 2027), mitAngebot(3, 2027), platzhalter(4, 2028)] }), [4])
gleich('platzhalterStaffeln: Serie ohne Staffeln', nummern({}), [])

// nochGueltig: ohne Ablauf immer, sonst nur strikt nach heute
gleich('nochGueltig: ohne Ablauf (fehlt)', nochGueltig(undefined, HEUTE), true)
gleich('nochGueltig: leerer Ablauf zählt als fehlend', nochGueltig('', HEUTE), true)
gleich('nochGueltig: Ablauf morgen', nochGueltig('2026-12-07', HEUTE), true)
gleich('nochGueltig: Ablauf heute gilt nicht mehr (Grenze)', nochGueltig('2026-12-06', HEUTE), false)
gleich('nochGueltig: Ablauf gestern', nochGueltig('2026-12-05', HEUTE), false)

// suchName: Name ohne Staffelzusatz; Englisch vor Romaji vor Deutsch
const name = (titleEn: string, titleRomaji = '', titleDe = '') => suchName({ titleEn, titleRomaji, titleDe })
gleich('suchName: Season 2 am Ende', name('JUJUTSU KAISEN Season 2'), 'JUJUTSU KAISEN')
gleich('suchName: Doppelpunkt vor dem Zusatz fällt mit weg', name('Aggretsuko: Season 4'), 'Aggretsuko')
gleich('suchName: part mit römischer Zahl, Groß- und Kleinschreibung egal', name('HERO MASK part II'), 'HERO MASK')
gleich('suchName: Zusatz mitten im Namen, doppeltes Leerzeichen wird eins', name('Konosuba Staffel 3 Legend'), 'Konosuba Legend')
gleich('suchName: Zusatz ohne Leerzeichen vor der Zahl', name('Hell Mode Season2'), 'Hell Mode')
gleich('suchName: mehrere Zusätze, alle fallen weg', name('Foo Season 2 Part 2'), 'Foo')
gleich('suchName: Zahl mit Buchstaben dahinter ist kein Zusatz', name('Show Season 2nd'), 'Show Season 2nd')
gleich('suchName: Zusatz am Anfang, Leerzeichen wird abgeschnitten', name('Season 2 Foo'), 'Foo')
gleich('suchName: Englisch vor Romaji vor Deutsch, wenn alle da sind', name('Alpha Season 2', 'Beta', 'Gamma'), 'Alpha')
gleich('suchName: Romaji vor Deutsch, wenn Englisch fehlt', name('', 'Beta', 'Gamma'), 'Beta')
gleich('suchName: römische Zahl mit X', name('Foo Part XII'), 'Foo')
gleich('suchName: Cour und Teil', name('Foo Cour 2'), 'Foo')
gleich('suchName: Teil IV', name('Bar TEIL IV'), 'Bar')
gleich('suchName: Gedankenstrich am Ende fällt weg', name('Re:Zero - Season 2'), 'Re:Zero')
gleich('suchName: Halbgeviertstrich am Ende fällt weg', name('Dr. Stone – Season 3'), 'Dr. Stone')
gleich('suchName: Geviertstrich am Ende fällt weg', name('Baz — Part 2'), 'Baz')
gleich('suchName: Namensteil „Part“ ohne Wortgrenze bleibt', name('Partner 2'), 'Partner 2')
gleich('suchName: Wort davor ohne Grenze bleibt', name('Apart 2'), 'Apart 2')
gleich('suchName: Zahl ohne Schlüsselwort bleibt', name('Mob Psycho 100 II'), 'Mob Psycho 100 II')
gleich('suchName: Namen ohne Zusatz bleiben unverändert', name('Sword Art Online: Alicization'), 'Sword Art Online: Alicization')
gleich('suchName: Romaji, wenn Englisch leer', name('', 'Shingeki no Kyojin Season 3', 'Angriff'), 'Shingeki no Kyojin')
gleich('suchName: Deutsch, wenn Englisch und Romaji leer', name('', '', 'Meine Heldenakademie Staffel 2'), 'Meine Heldenakademie')
gleich('suchName: alles leer', name(''), '')
gleich('suchName: alle Namen fehlen (undefined statt leer)', suchName({} as Parameters<typeof suchName>[0]), '')
gleich('suchName: nur der Zusatz ergibt leeren Namen', name('Season 2'), '')

// besterShow: Attrappe der Namensbewertung; Tür (passtZuSerie), Punkte, Volltreffer; Jahr +-1
const aufrufe: string[] = []
const PUNKTE: Record<string, number> = { Alpha: 5, Beta: 9, Gamma: 7, Delta: 9, Null: 0, Fremd: 99 }
const VOLL = new Set(['Alpha', 'Gamma'])
const vergleiche: MotnVergleich = {
  passtZuSerie: (a, b) => {
    aufrufe.push(a.title)
    return b.title.english !== 'Fremd'
  },
  bewerteTreffer: (_a, b) => PUNKTE[b.title.english ?? ''] ?? 0,
  volltreffer: (_a, b) => VOLL.has(b.title.english ?? ''),
}
const kand = (imdbId: string, titel: string, jahr?: number, originalTitel?: string): MotnKandidat => ({ imdbId, titel, jahr, originalTitel })
const alle = [kand('tt1', 'Alpha', 2020), kand('tt2', 'Beta', 2022), kand('tt3', 'Gamma', 2024)]
const bester = (n: string, jahr: number | undefined, k: MotnKandidat[]) => besterShow(n, jahr, k, vergleiche)
gleich('besterShow: der beste Treffer gewinnt, nicht der erste (Mitte), ohne Punktzahl in der Antwort', bester('x', 2022, alle), { kandidat: alle[1], voll: false, jahrPasst: true })
gleich('besterShow: Volltreffer wird gemeldet', bester('x', 2024, [alle[2]]), { kandidat: alle[2], voll: true, jahrPasst: true })
gleich('besterShow: Jahr eins daneben passt (Grenze)', bester('x', 2021, [alle[1]])?.jahrPasst, true)
gleich('besterShow: Jahr eins daneben in die andere Richtung passt', bester('x', 2023, [alle[1]])?.jahrPasst, true)
gleich('besterShow: Jahr zwei daneben passt nicht (Grenze)', bester('x', 2020, [alle[1]])?.jahrPasst, false)
gleich('besterShow: Jahr zwei daneben nach oben passt nicht', bester('x', 2024, [alle[1]])?.jahrPasst, false)
gleich('besterShow: ohne gesuchtes Jahr passt nichts', bester('x', undefined, [alle[1]])?.jahrPasst, false)
gleich('besterShow: Jahr 0 gilt als fehlend (Kandidat 1)', bester('x', 0, [kand('tt9', 'Beta', 1)])?.jahrPasst, false)
gleich('besterShow: Jahr 0 beim Kandidaten gilt als fehlend (gesucht 1)', bester('x', 1, [kand('tt9', 'Beta', 0)])?.jahrPasst, false)
gleich('besterShow: ohne Jahr beim Kandidaten passt nichts', bester('x', 2022, [kand('tt9', 'Beta')])?.jahrPasst, false)
gleich('besterShow: bei Punktgleichheit bleibt der erste', bester('x', 2022, [kand('tt4', 'Delta', 2022), alle[1]])?.kandidat.imdbId, 'tt4')
gleich('besterShow: bei Punktgleichheit bleibt der erste (umgekehrt)', bester('x', 2022, [alle[1], kand('tt4', 'Delta', 2022)])?.kandidat.imdbId, 'tt2')
gleich('besterShow: wer die Tür nicht passiert, zählt nicht, auch mit der höchsten Punktzahl', bester('x', 2020, [kand('tt5', 'Fremd', 2020), alle[0]])?.kandidat.imdbId, 'tt1')
gleich('besterShow: Kandidat ohne imdbId wird übersprungen', bester('x', 2022, [kand('', 'Beta', 2022), alle[0]])?.kandidat.imdbId, 'tt1')
gleich('besterShow: nur Fremde ergibt nichts', bester('x', 2020, [kand('tt5', 'Fremd', 2020), kand('tt6', 'Fremd', 2021)]), undefined)
gleich('besterShow: keine Kandidaten', bester('x', 2020, []), undefined)
gleich('besterShow: ein einziger Treffer mit null Punkten wird trotzdem geliefert', bester('x', 2020, [kand('tt7', 'Null', 2020)])?.kandidat.imdbId, 'tt7')
gleich('besterShow: ein Treffer mit null Punkten schlägt keinen mit Punkten', bester('x', 2020, [alle[0], kand('tt7', 'Null', 2020)])?.kandidat.imdbId, 'tt1')
aufrufe.length = 0
bester('Gesucht', 2020, [alle[0]])
gleich('besterShow: der gesuchte Name geht unverändert an die Türprüfung', aufrufe, ['Gesucht'])
// die Kandidatenseite der Attrappe: Originaltitel als Romaji, Titel als Englisch
let gesehen: unknown
besterShow('x', 2020, [kand('tt8', 'Titel', 2020, 'Original')], { ...vergleiche, passtZuSerie: (_a, b) => ((gesehen = b.title), true) })
gleich('besterShow: Kandidat wird als Treffertitel (Englisch = Titel, Romaji = Originaltitel) gereicht', gesehen, { romaji: 'Original', english: 'Titel', native: null })

// istKanalTitel: Warnung der Erweiterung in der Notiz, Groß- und Kleinschreibung zählt
gleich('istKanalTitel: Notiz beginnt mit der Warnung', istKanalTitel({ note: 'Kanal-Titel: Prime zeigt ADN' }), true)
gleich('istKanalTitel: Warnung mitten im Text', istKanalTitel({ note: 'Amazon-Seite B0B8MTPWRN, Kanal-Titel (ADN)' }), true)
gleich('istKanalTitel: andere Notiz', istKanalTitel({ note: 'Amazon-Seite B0B8MTPWRN: 12 Folgen' }), false)
gleich('istKanalTitel: keine Notiz', istKanalTitel({}), false)
gleich('istKanalTitel: leere Notiz', istKanalTitel({ note: '' }), false)
gleich('istKanalTitel: kleingeschrieben zählt nicht', istKanalTitel({ note: 'kanal-titel' }), false)
gleich('istKanalTitel: ohne Bindestrich zählt nicht', istKanalTitel({ note: 'Kanal Titel' }), false)

// notizSeite: die Kennung hinter „Amazon-Seite “ (ein Leerzeichen), Buchstaben und Ziffern
gleich('notizSeite: Kennung am Anfang', notizSeite({ note: 'Amazon-Seite B0B8MTPWRN: 12 Folgen' }), 'B0B8MTPWRN')
gleich('notizSeite: Kennung mitten im Text', notizSeite({ note: 'Gelesen. Amazon-Seite B00ERN03GM, Kanal-Titel' }), 'B00ERN03GM')
gleich('notizSeite: bei zwei Nennungen die erste', notizSeite({ note: 'Amazon-Seite AAA111, Amazon-Seite BBB222' }), 'AAA111')
gleich('notizSeite: Kleinbuchstaben in der Kennung zählen mit', notizSeite({ note: 'Amazon-Seite abc123' }), 'abc123')
gleich('notizSeite: zwei Leerzeichen sind keine Nennung', notizSeite({ note: 'Amazon-Seite  B0B8MTPWRN' }), undefined)
gleich('notizSeite: kleingeschriebenes Stichwort zählt nicht', notizSeite({ note: 'amazon-seite B0B8MTPWRN' }), undefined)
gleich('notizSeite: Stichwort ohne Kennung', notizSeite({ note: 'Amazon-Seite : unbekannt' }), undefined)
gleich('notizSeite: keine Notiz', notizSeite({}), undefined)

// belegSeitenKern: genannte Seite vor der Adresse; sonst Kern der Adresse
gleich('belegSeitenKern: genannte Seite gewinnt gegen die Adresse', belegSeitenKern({ note: 'Amazon-Seite B0B8MTPWRN: x', url: 'https://www.amazon.de/dp/B0ZZZZZZZZ' }), 'amazon:b0b8mtpwrn')
gleich('belegSeitenKern: genannte Seite ohne Adresse', belegSeitenKern({ note: 'Amazon-Seite B00ERN03GM' }), 'amazon:b00ern03gm')
gleich('belegSeitenKern: ohne Nennung der Kern der Amazon-Adresse, Parameter und Pfadteil fallen weg', belegSeitenKern({ url: 'https://www.amazon.de/gp/video/detail/B0B8MTPWRN/ref=x?a=1' }), 'amazon:b0b8mtpwrn')
gleich('belegSeitenKern: andere Adresse als Kern ohne Protokoll, www und Schrägstrich', belegSeitenKern({ note: 'ohne Nennung', url: 'https://www.Netflix.com/title/123/?x=1' }), 'netflix.com/title/123')
gleich('belegSeitenKern: zu kurze Kennung ist keine Amazon-Kennung, bleibt Adresskern', belegSeitenKern({ note: 'Amazon-Seite B0B8' }), 'amazon.de/dp/b0b8')
gleich('belegSeitenKern: weder Nennung noch Adresse', belegSeitenKern({}), '')

// kanalSeitenOhneBeleg: Schlüssel „Titel|gelesene Seite“ nur für Kanal-Zeilen ohne Ja und mit Adresse
const zeile = (anilistId: number, rest: Partial<DubCheck>): DubCheck => ({ anilistId, platform: 'primevideo' as PlatformId, checkedAt: '2026-12-01', ...rest })
const SEITE_A = 'https://www.amazon.de/dp/B0AAAAAAAA'
const SEITE_B = 'https://www.amazon.de/dp/B0BBBBBBBB'
const menge = (checks: DubCheck[]) => [...kanalSeitenOhneBeleg(checks)].sort()
gleich('kanalSeitenOhneBeleg: zwei Kanal-Zeilen verschiedener Titel', menge([zeile(1, { kanalOhneBeleg: true, url: SEITE_A }), zeile(2, { kanalOhneBeleg: true, url: SEITE_B })]), ['1|amazon:b0aaaaaaaa', '2|amazon:b0bbbbbbbb'])
gleich('kanalSeitenOhneBeleg: dub false bleibt drin (nur dub true nimmt es heraus)', menge([zeile(1, { kanalOhneBeleg: true, dub: false, url: SEITE_A }), zeile(2, { kanalOhneBeleg: true, dub: undefined, url: SEITE_B })]), ['1|amazon:b0aaaaaaaa', '2|amazon:b0bbbbbbbb'])
gleich('kanalSeitenOhneBeleg: dub true fällt heraus', menge([zeile(1, { kanalOhneBeleg: true, dub: true, url: SEITE_A }), zeile(2, { kanalOhneBeleg: true, url: SEITE_B })]), ['2|amazon:b0bbbbbbbb'])
gleich('kanalSeitenOhneBeleg: ohne Kanal-Kennzeichen fällt heraus', menge([zeile(1, { url: SEITE_A }), zeile(2, { kanalOhneBeleg: false, url: SEITE_B }), zeile(3, { kanalOhneBeleg: true, url: SEITE_B })]), ['3|amazon:b0bbbbbbbb'])
gleich('kanalSeitenOhneBeleg: ohne Adresse fällt heraus', menge([zeile(1, { kanalOhneBeleg: true }), zeile(2, { kanalOhneBeleg: true, url: '' }), zeile(3, { kanalOhneBeleg: true, url: SEITE_A })]), ['3|amazon:b0aaaaaaaa'])
gleich(
  'kanalSeitenOhneBeleg: die in der Notiz genannte Seite ersetzt die Adresse im Schlüssel',
  menge([zeile(4, { kanalOhneBeleg: true, url: SEITE_A, note: 'Amazon-Seite B0CCCCCCCC: Kanal-Titel' }), zeile(5, { kanalOhneBeleg: true, url: SEITE_B, note: 'Amazon-Seite B0DDDDDDDD' })]),
  ['4|amazon:b0cccccccc', '5|amazon:b0dddddddd'],
)
gleich('kanalSeitenOhneBeleg: derselbe Titel mit zwei Seiten hat zwei Schlüssel, dieselbe Seite zählt einmal', menge([zeile(6, { kanalOhneBeleg: true, url: SEITE_A }), zeile(6, { kanalOhneBeleg: true, url: SEITE_B }), zeile(6, { kanalOhneBeleg: true, url: `${SEITE_A}?tag=x` })]), ['6|amazon:b0aaaaaaaa', '6|amazon:b0bbbbbbbb'])
gleich('kanalSeitenOhneBeleg: keine Einträge', menge([]), [])

// nachmessungsSchluessel: „Titel|Anbieter“ in dieser Reihenfolge
gleich('nachmessungsSchluessel: Titel zuerst', nachmessungsSchluessel(7, 'primevideo'), '7|primevideo')
gleich('nachmessungsSchluessel: anderer Titel und Anbieter', nachmessungsSchluessel(12345, 'netflix'), '12345|netflix')
gleich('nachmessungsSchluessel: fehlender Anbieter wird zur Zeichenkette „undefined“ (wie die Aufrufer ihn bilden)', nachmessungsSchluessel(7, undefined), '7|undefined')

// kanalJaUeberholtNein: vier Bedingungen am neuen, zwei am alten Eintrag; je eine allein entscheidend
const alt = (rest: Partial<DubCheck> = {}): DubCheck => zeile(1, { available: false, checkedAt: '2026-11-01', ...rest })
const neu = (rest: Partial<DubCheck> = {}): DubCheck => zeile(1, { kanalOhneBeleg: true, kanalMessung: 'ja', checkedAt: '2026-12-01', ...rest })
gleich('kanalJaUeberholtNein: jüngeres Kanal-Ja löst älteres „nicht verfügbar“ ab', kanalJaUeberholtNein(alt(), neu()), true)
gleich('kanalJaUeberholtNein: neues available true ist unschädlich', kanalJaUeberholtNein(alt(), neu({ available: true })), true)
gleich('kanalJaUeberholtNein: neu ohne Kanal-Kennzeichen', kanalJaUeberholtNein(alt(), neu({ kanalOhneBeleg: false })), false)
gleich('kanalJaUeberholtNein: neu ohne Kanal-Kennzeichen (fehlt)', kanalJaUeberholtNein(alt(), neu({ kanalOhneBeleg: undefined })), false)
gleich('kanalJaUeberholtNein: neue Messung ist ein Nein', kanalJaUeberholtNein(alt(), neu({ kanalMessung: 'nein' })), false)
gleich('kanalJaUeberholtNein: neue Messung ohne Art', kanalJaUeberholtNein(alt(), neu({ kanalMessung: undefined })), false)
gleich('kanalJaUeberholtNein: neu selbst „nicht verfügbar“', kanalJaUeberholtNein(alt(), neu({ available: false })), false)
gleich('kanalJaUeberholtNein: alt war verfügbar', kanalJaUeberholtNein(alt({ available: true }), neu()), false)
gleich('kanalJaUeberholtNein: alt ohne Verfügbarkeitsangabe', kanalJaUeberholtNein(alt({ available: undefined }), neu()), false)
gleich('kanalJaUeberholtNein: gleicher Tag überholt nicht (Grenze)', kanalJaUeberholtNein(alt({ checkedAt: '2026-12-01' }), neu()), false)
gleich('kanalJaUeberholtNein: einen Tag vorher überholt (Grenze)', kanalJaUeberholtNein(alt({ checkedAt: '2026-11-30' }), neu()), true)
gleich('kanalJaUeberholtNein: älterer Eintrag ist der jüngere', kanalJaUeberholtNein(alt({ checkedAt: '2026-12-02' }), neu()), false)
gleich('kanalJaUeberholtNein: alt ohne Zeitstempel zählt als ältester', kanalJaUeberholtNein(alt({ checkedAt: undefined as unknown as string }), neu()), true)
gleich('kanalJaUeberholtNein: neu ohne Zeitstempel überholt nichts', kanalJaUeberholtNein(alt(), neu({ checkedAt: undefined as unknown as string })), false)

if (fehler.length) {
  console.error(`check-lib-direkt-motn-kanal: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-direkt-motn-kanal: addonId, folgenInReihenfolge, platzhalterStaffeln, nochGueltig, suchName, besterShow, istKanalTitel, notizSeite, belegSeitenKern, kanalSeitenOhneBeleg, nachmessungsSchluessel, kanalJaUeberholtNein.')
