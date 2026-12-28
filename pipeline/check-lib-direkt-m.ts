/**
 * Direkte Tests für zwölf Funktionen aus sechs `pipeline/lib/`-Dateien, die bisher nur mittelbar über ihre Aufrufer liefen
 * (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Stufe „modulGetestet“):
 * `bestesBild`, `plattformVon` (cartoons.ts), `ladeTmdbPlakate`, `ladeEigeneCover` (cover-quelle.ts),
 * `neinUeberholtMitLog`, `juengstePruefungJeKennung` (cr-nein-ueberholt.ts), `crPositionen`, `stelleVon` (cr-teilseiten.ts),
 * `ladeZeitBelege`, `merkeZeitKorrekturen` (cr-zeit-merkliste.ts), `istSendeende`, `beginntAm` (joyn-schaetzung-pruefung.ts).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein Lesen von `public/data`: Dateien liegen nur in einem Wegwerf-Ordner unter `os.tmpdir()` (`AK_ROOT`).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const kulisse = mkdtempSync(join(tmpdir(), 'lib-direkt-m-'))
process.env.AK_ROOT = kulisse
mkdirSync(join(kulisse, 'data'), { recursive: true })

const { anbieterSelbst, bestesBild, plattformVon } = await import('./lib/cartoons.ts')
const { ladeTmdbPlakate, ladeEigeneCover } = await import('./lib/cover-quelle.ts')
const { merkeGeteilteFilme } = await import('./lib/tmdb-eindeutig.ts')
const { neinUeberholtMitLog, juengstePruefungJeKennung } = await import('./lib/cr-nein-ueberholt.ts')
const { crPositionen, stelleVon } = await import('./lib/cr-teilseiten.ts')
const { ladeZeitBelege, merkeZeitKorrekturen } = await import('./lib/cr-zeit-merkliste.ts')
const { BELEGE_DATEI } = await import('./lib/woche-beleg.ts')
const { istSendeende, beginntAm } = await import('./lib/joyn-schaetzung-pruefung.ts')
type CrSerie = import('./lib/crunchyroll-dub.ts').CrSerie
type CrPosition = import('./lib/cr-teilseiten.ts').CrPosition
type RohArchiv = import('./lib/cr-teilseiten.ts').RohArchiv
type Bild = import('./lib/cartoons.ts').Bild

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })
const schreibe = (pfad: string, inhalt: unknown) => writeFileSync(join(kulisse, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
const sortiert = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))
const lies = (pfad: string) => readFileSync(join(kulisse, pfad), 'utf8')

/** Fängt `console.log` (die Bau-Meldungen von `log`) für die Dauer von `f` ab. */
function mitLog<T>(f: () => T): { wert: T; zeilen: string[] } {
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    return { wert: f(), zeilen }
  } finally {
    console.log = alt
  }
}

// ---- cartoons.ts: bestesBild — höchste Wertung, bei Gleichstand de vor en vor ohne, ohne Pfad zählt nicht, sonst Rückfall
const bild = (pfad: string | undefined, wertung: number | undefined, sprache?: string | null): Bild => ({
  file_path: pfad,
  vote_average: wertung,
  iso_639_1: sprache,
})
gleich('bestesBild: nichts, kein Rückfall', bestesBild(undefined), undefined)
gleich('bestesBild: nichts, Rückfall gilt', bestesBild(undefined, '/rueck.jpg'), '/rueck.jpg')
gleich('bestesBild: leere Liste, Rückfall gilt', bestesBild([], '/rueck.jpg'), '/rueck.jpg')
gleich('bestesBild: Rückfall null zählt als keiner', bestesBild([], null), undefined)
gleich('bestesBild: höhere Wertung gewinnt gegen Deutsch', bestesBild([bild('/de.jpg', 5, 'de'), bild('/en.jpg', 8, 'en')]), '/en.jpg')
gleich('bestesBild: höhere Wertung gewinnt, Reihenfolge umgekehrt', bestesBild([bild('/en.jpg', 8, 'en'), bild('/de.jpg', 5, 'de')]), '/en.jpg')
gleich('bestesBild: Gleichstand, Deutsch vor Englisch und ohne', bestesBild([bild('/n.jpg', 7, null), bild('/en.jpg', 7, 'en'), bild('/de.jpg', 7, 'de')]), '/de.jpg')
gleich('bestesBild: Gleichstand, Englisch vor ohne Sprache', bestesBild([bild('/n.jpg', 7, null), bild('/en.jpg', 7, 'en')]), '/en.jpg')
gleich('bestesBild: Gleichstand, Englisch vor fremder Sprache', bestesBild([bild('/fr.jpg', 7, 'fr'), bild('/en.jpg', 7, 'en')]), '/en.jpg')
gleich('bestesBild: Bild ohne Pfad zählt nicht, auch mit Bestwertung', bestesBild([bild(undefined, 9, 'de'), bild('/x.jpg', 1, 'en')]), '/x.jpg')
gleich('bestesBild: nur Bilder ohne Pfad, Rückfall gilt', bestesBild([bild(undefined, 9, 'de')], '/rueck.jpg'), '/rueck.jpg')
gleich('bestesBild: ein Bild schlägt den Rückfall', bestesBild([bild('/x.jpg', 0, null)], '/rueck.jpg'), '/x.jpg')
gleich('bestesBild: fehlende Wertung zählt 0', bestesBild([bild('/ohne.jpg', undefined, 'de'), bild('/klein.jpg', 0.1, null)]), '/klein.jpg')
gleich('bestesBild: zwei ohne Wertung, Deutsch vor ohne Sprache', bestesBild([bild('/n.jpg', undefined, null), bild('/de.jpg', undefined, 'de')]), '/de.jpg')
const eingabeBilder = [bild('/a.jpg', 1, null), bild('/b.jpg', 9, 'de')]
bestesBild(eingabeBilder)
gleich('bestesBild: Eingabe bleibt unsortiert', eingabeBilder.map((b) => b.file_path), ['/a.jpg', '/b.jpg'])

// ---- cartoons.ts: plattformVon — Anfang des Namens, Groß-/Kleinschreibung zählt, Unbekanntes bleibt leer
const anbieter: [string, string | undefined][] = [
  ['Netflix', 'netflix'],
  ['Netflix Standard with Ads', 'netflix'],
  ['Amazon Prime Video', 'primevideo'],
  ['Amazon Prime Video with Ads', 'primevideo'],
  ['Disney Plus', 'disneyplus'],
  ['Crunchyroll', 'crunchyroll'],
  ['WOW', 'wow'],
  ['Joyn', 'joyn'],
  ['Joyn Plus', 'joyn'],
  ['RTL+', 'rtlplus'],
  ['YouTube', 'youtube'],
  ['Hulu', undefined],
  ['', undefined],
  ['netflix', undefined],
  ['Mein Netflix', undefined],
  ['Amazon Prime', undefined],
  ['RTL', undefined],
]
for (const [name, soll] of anbieter) gleich(`plattformVon: ${JSON.stringify(name)}`, plattformVon(name), soll)
/* Der Kanal bei Amazon ist nie der Anbieter selbst, der Name ohne Kanal wohl. */
for (const [name, soll] of [['RTL+', 'rtlplus'], ['RTL+ Max Amazon Channel', undefined], ['Crunchyroll Amazon Channel', undefined], ['Amazon Prime Video', 'primevideo'], ['Hulu', undefined]] as const) gleich(`anbieterSelbst: ${name}`, anbieterSelbst(name), soll)

// ---- cover-quelle.ts: ladeTmdbPlakate / ladeEigeneCover lesen ihre Datei im Ordner AK_ROOT; ohne Datei leer
gleich('ladeTmdbPlakate: ohne Datei leer', ladeTmdbPlakate(), {})
gleich('ladeEigeneCover: ohne Datei leer', ladeEigeneCover(), {})
schreibe('data/tmdb-poster.json', {
  '101': { p: '/a.jpg' },
  '102': null,
  '103': { p: '/c.jpg' },
})
gleich('ladeTmdbPlakate: Datei unverändert, auch null-Eintrag', ladeTmdbPlakate(), { '101': { p: '/a.jpg' }, '102': null, '103': { p: '/c.jpg' } })
merkeGeteilteFilme(new Set(['103', '102', '999']))
const geteilt = mitLog(() => ladeTmdbPlakate())
gleich('ladeTmdbPlakate: geteilter Film fällt weg, null-Eintrag und Rest bleiben', geteilt.wert, { '101': { p: '/a.jpg' }, '102': null })
gleich('ladeTmdbPlakate: meldet genau den verworfenen Titel', geteilt.zeilen, ['[pipeline] 1 TMDB-Plakate (Cover) verworfen: derselbe Film steht bei mehreren Titeln (103)'])
merkeGeteilteFilme(new Set(['101', '103']))
gleich('ladeTmdbPlakate: zwei geteilte Filme fallen weg', mitLog(() => ladeTmdbPlakate()).wert, { '102': null })
merkeGeteilteFilme(new Set())
gleich('ladeTmdbPlakate: nach Zurücksetzen wieder alles', Object.keys(ladeTmdbPlakate()), ['101', '102', '103'])
schreibe('data/cover-eigen.json', {
  '14': { datei: 'a/14.webp' },
  '15': {},
  '16': { datei: 'a/16.webp' },
})
gleich('ladeEigeneCover: Datei unverändert, Eintrag ohne Bild bleibt', ladeEigeneCover(), { '14': { datei: 'a/14.webp' }, '15': {}, '16': { datei: 'a/16.webp' } })

// ---- cr-nein-ueberholt.ts: neinUeberholtMitLog — meldet nur gekippte Fälle, Name: Deutsch, Englisch, Romaji, Kennung
const crSerie = (geprueftAm: string | undefined, staffeln: { name: string; deutsch: number }[]): CrSerie =>
  ({
    url: 'https://www.crunchyroll.com/de/series/GTEST/x',
    seriesId: 'GTEST',
    geprueftAm,
    staffeln: staffeln.map((s) => ({ name: s.name, folgen: 12, kacheln: 12, deutsch: s.deutsch, fremd: 0 })),
  }) as CrSerie
const serienMap = (...liste: CrSerie[]) => new Map<string, CrSerie[]>([['GTEST', liste]])
const nein = (titel: string, geprueftAm: string, dub: boolean | undefined = false) => ({
  herkunft: 'crunchyroll-offene',
  dub,
  seriesId: 'GTEST',
  titel,
  geprueftAm,
})
const titel = (felder: Record<string, unknown>) => ({ id: 77, ...felder }) as never
const neuerDub = serienMap(crSerie('2026-10-20', [{ name: 'Staffel 2', deutsch: 3 }]))

const mitDe = mitLog(() => neinUeberholtMitLog(nein('Staffel 2', '2026-10-01'), neuerDub, titel({ titleDe: 'Deutscher Name', titleEn: 'English', titleRomaji: 'Romaji' })))
gleich('neinUeberholtMitLog: überholt, true', mitDe.wert, true)
gleich('neinUeberholtMitLog: Protokollzeile mit deutschem Namen', mitDe.zeilen, ['[pipeline]   Deutscher Name: Crunchyroll-Nein vom 2026-10-01 (Staffel 2) vom Dub-Bestand überholt'])
const mitEn = mitLog(() => neinUeberholtMitLog(nein('Staffel 2', '2026-10-05'), neuerDub, titel({ titleEn: 'English', titleRomaji: 'Romaji' })))
gleich('neinUeberholtMitLog: ohne deutschen Namen zählt der englische', mitEn.zeilen, ['[pipeline]   English: Crunchyroll-Nein vom 2026-10-05 (Staffel 2) vom Dub-Bestand überholt'])
const mitRomaji = mitLog(() => neinUeberholtMitLog(nein('Staffel 2', '2026-10-05'), neuerDub, titel({ titleRomaji: 'Romaji' })))
gleich('neinUeberholtMitLog: ohne deutschen und englischen Namen zählt Romaji', mitRomaji.zeilen, ['[pipeline]   Romaji: Crunchyroll-Nein vom 2026-10-05 (Staffel 2) vom Dub-Bestand überholt'])
const mitId = mitLog(() => neinUeberholtMitLog(nein('Staffel 2', '2026-10-05'), neuerDub, titel({})))
gleich('neinUeberholtMitLog: ganz ohne Namen zählt die Kennung', mitId.zeilen, ['[pipeline]   77: Crunchyroll-Nein vom 2026-10-05 (Staffel 2) vom Dub-Bestand überholt'])

const nichtGekippt: [string, ReturnType<typeof nein>, Map<string, CrSerie[]>][] = [
  ['Dub-Stand ist älter als das Nein', nein('Staffel 2', '2026-10-25'), neuerDub],
  ['Dub-Stand am selben Tag wie das Nein', nein('Staffel 2', '2026-10-20'), neuerDub],
  ['Dub-Block ohne deutsche Folge', nein('Staffel 2', '2026-10-01'), serienMap(crSerie('2026-10-20', [{ name: 'Staffel 2', deutsch: 0 }]))],
  ['deutscher Block ist eine andere Staffel', nein('Staffel 1', '2026-10-01'), neuerDub],
  ['Befund war kein Nein', nein('Staffel 2', '2026-10-01', true), neuerDub],
  ['Serie nicht im Dub-Bestand', nein('Staffel 2', '2026-10-01'), new Map()],
]
for (const [name, befund, serien] of nichtGekippt) {
  const r = mitLog(() => neinUeberholtMitLog(befund, serien, titel({ titleDe: 'Prüfling' })))
  gleich(`neinUeberholtMitLog: ${name} → false`, r.wert, false)
  gleich(`neinUeberholtMitLog: ${name} → keine Protokollzeile`, r.zeilen, [])
}
const zweiEintraege = serienMap(
  crSerie('2026-10-20', [{ name: 'Staffel 2', deutsch: 3 }]),
  crSerie('2026-09-01', [{ name: 'Staffel 2', deutsch: 0 }]),
)
gleich('neinUeberholtMitLog: älterer Doppeleintrag verdeckt das Urteil nicht', mitLog(() => neinUeberholtMitLog(nein('Staffel 2', '2026-10-01'), zweiEintraege, titel({ titleDe: 'X' }))).wert, true)

// ---- cr-nein-ueberholt.ts: juengstePruefungJeKennung — jüngstes Datum je Kennung, ohne Datum gilt der Rückfall
const jeKennung = new Map<string, CrSerie[]>([
  ['A', [crSerie('2026-10-20', []), crSerie('2026-10-05', [])]],
  ['B', [crSerie('2026-10-05', []), crSerie('2026-10-20', [])]],
  ['C', [crSerie(undefined, []), crSerie('2026-01-01', [])]],
  ['D', [crSerie(undefined, [])]],
  ['E', [crSerie('2026-12-01', []), crSerie(undefined, [])]],
  ['F', [crSerie('2026-03-03', [])]],
])
gleich(
  'juengstePruefungJeKennung: je Kennung das jüngste Datum, Rückfall nur für fehlende',
  Object.fromEntries(juengstePruefungJeKennung(jeKennung, '2026-06-01')),
  { A: '2026-10-20', B: '2026-10-20', C: '2026-06-01', D: '2026-06-01', E: '2026-12-01', F: '2026-03-03' },
)
gleich('juengstePruefungJeKennung: leere Map', [...juengstePruefungJeKennung(new Map(), '2026-06-01')], [])

// ---- cr-teilseiten.ts: crPositionen — Folgen aller Staffeln als eine Liste
const folge = (nr: number | null, titelText: string | undefined, staffel: number, staffelTitel: string | undefined, sprachen: string[], seq?: number) => ({
  title: titelText,
  season_number: staffel,
  season_title: staffelTitel,
  episode_number: nr,
  sequence_number: seq,
  versions: sprachen.map((s) => ({ audio_locale: s })),
})
const archiv: RohArchiv = {
  episodes: {
    spaeter: {
      items: [
        folge(1, 'Eins', 2, 'Staffel 2', ['de-DE']),
        folge(2, 'Zwei', 2, 'Staffel 2', ['ja-JP']),
      ],
    },
    leer: { items: [] },
    frueher: {
      items: [
        folge(3, 'Drei', 1, 'Staffel 1', ['ja-JP'], 30),
        folge(1, 'Start JP', 1, 'Staffel 1', ['ja-JP'], 10),
        folge(1, 'Start DE', 1, 'Staffel 1', ['ja-JP', 'de-DE'], 10),
        folge(2, '  Gesprächig  ', 1, 'Staffel 1', ['de-DE'], 20),
      ],
    },
  },
}
const positionen = crPositionen(archiv)
gleich(
  'crPositionen: Staffeln nach Nummer, Folgen nach Sequenz, deutsche Fassung vor fremder, Leerstaffel fällt weg',
  positionen,
  [
    { titel: 'Start DE', deutsch: true, regulaer: true, staffel: 1, staffelName: 'Staffel 1', nummer: '1' },
    { titel: 'Gesprächig', deutsch: true, regulaer: true, staffel: 1, staffelName: 'Staffel 1', nummer: '2' },
    { titel: 'Drei', deutsch: false, regulaer: true, staffel: 1, staffelName: 'Staffel 1', nummer: '3' },
    { titel: 'Eins', deutsch: true, regulaer: true, staffel: 2, staffelName: 'Staffel 2', nummer: '1' },
    { titel: 'Zwei', deutsch: false, regulaer: true, staffel: 2, staffelName: 'Staffel 2', nummer: '2' },
  ],
)
const deFirst = crPositionen({ episodes: { a: { items: [folge(1, 'Zuerst DE', 1, 'S', ['de-DE']), folge(1, 'Danach JP', 1, 'S', ['ja-JP'])] } } })
gleich('crPositionen: deutsche Fassung zuerst bleibt, die fremde ersetzt sie nicht', deFirst.map((p) => [p.titel, p.deutsch]), [['Zuerst DE', true]])
const platzhalter = crPositionen({
  episodes: {
    a: {
      items: [
        folge(1, 'Folge 2', 1, 'S', []),
        folge(2, 'Episode 13', 1, 'S', []),
        folge(3, 'Ep. 4', 1, 'S', []),
        folge(4, 'EP5', 1, 'S', []),
        folge(5, 'Folge 2: Die Rückkehr', 1, 'S', []),
        folge(6, undefined, 1, 'S', []),
        folge(7, '   ', 1, 'S', []),
        folge(8, 'Episodenführer', 1, 'S', []),
        folge(9, 'Die Folge 2', 1, 'S', []),
      ],
    },
  },
})
gleich(
  'crPositionen: Platzhaltertitel und leere Titel werden null, echte Titel mit Nummer bleiben',
  platzhalter.map((p) => p.titel),
  [null, null, null, null, 'Folge 2: Die Rückkehr', null, null, 'Episodenführer', 'Die Folge 2'],
)
pruefe('crPositionen: fehlender und leerer Titel sind genau null (nicht undefined)', platzhalter[5]!.titel === null && platzhalter[6]!.titel === null, [platzhalter[5], platzhalter[6]])
const bloecke = crPositionen({
  episodes: {
    a: { items: [folge(1, 'A', 1, 'Staffel 1', [])] },
    b: { items: [folge(1, 'B', 2, 'oad-sammlung', [])] },
    c: { items: [folge(1, 'C', 3, 'Die OVA', [])] },
    d: { items: [folge(1, 'D', 4, 'Special Folgen', [])] },
    e: { items: [folge(1, 'E', 5, 'Recap', [])] },
    f: { items: [folge(1, 'F', 6, 'The Movie', [])] },
    g: { items: [folge(1, 'G', 7, 'Filmreihe', [])] },
    h: { items: [folge(1, 'H', 8, undefined, [])] },
  },
})
gleich(
  'crPositionen: OAD, OVA, Special, Recap, Movie und Film (auch klein geschrieben) sind nicht regulär, Staffel und fehlender Titel schon',
  bloecke.map((p) => p.regulaer),
  [true, false, false, false, false, false, false, true],
)
gleich('crPositionen: fehlender Staffeltitel heißt „?“', bloecke[7]!.staffelName, '?')
const ohneNummern = crPositionen({
  episodes: {
    a: {
      items: [
        { title: 'Ohne eins', versions: [] },
        { title: 'Ohne zwei', versions: [] },
      ],
    },
  },
})
gleich('crPositionen: Folgen ohne Nummer bleiben beide, Nummer „?“, Staffel 0', ohneNummern.map((p) => [p.titel, p.nummer, p.staffel]), [['Ohne eins', '?', 0], ['Ohne zwei', '?', 0]])
const dubletten = crPositionen({
  episodes: {
    a: {
      items: [
        folge(1, 'Doppel A', 1, 'S', ['de-DE']),
        folge(1, 'Doppel B', 1, 'S', ['de-DE']),
        folge(2, 'Fremd A', 1, 'S', ['ja-JP']),
        folge(2, 'Fremd B', 1, 'S', ['ja-JP']),
      ],
    },
  },
})
gleich('crPositionen: bei zwei deutschen oder zwei fremden Fassungen derselben Nummer bleibt die erste', dubletten.map((p) => p.titel), ['Doppel A', 'Fremd A'])
const reihenfolge = crPositionen({
  episodes: {
    a: { items: [folge(5, 'Alpha', 1, 'S', [], 1), folge(1, 'Beta', 1, 'S', [], 2)] },
  },
})
gleich('crPositionen: die Sequenznummer ordnet vor der Folgennummer', reihenfolge.map((p) => p.titel), ['Alpha', 'Beta'])
const ohneSequenz = crPositionen({
  episodes: {
    a: { items: [folge(2, 'Zwei', 1, 'S', []), folge(1, 'Eins', 1, 'S', []), folge(3, 'Drei', 1, 'S', [])] },
  },
})
gleich('crPositionen: ohne Sequenznummer ordnet die Folgennummer aufsteigend', ohneSequenz.map((p) => p.titel), ['Eins', 'Zwei', 'Drei'])
const staffelOhneNummer = crPositionen({
  episodes: {
    zuerst: { items: [folge(1, 'Mit Eins', 1, 'S1', [])] },
    danach: { items: [{ title: 'Ohne Staffelnummer', episode_number: 1, versions: [] }] },
  },
})
gleich('crPositionen: Staffel ohne Nummer zählt 0 und steht vor Staffel 1', staffelOhneNummer.map((p) => p.titel), ['Ohne Staffelnummer', 'Mit Eins'])
gleich('crPositionen: kein Archiv-Inhalt', crPositionen({}), [])

// ---- cr-teilseiten.ts: stelleVon — Anfang und Ende eines Fensters, wie die Seite sie nennt
const seite: CrPosition[] = [
  { titel: 'a', deutsch: true, regulaer: true, staffel: 1, staffelName: 'Staffel 1', nummer: '1' },
  { titel: 'b', deutsch: true, regulaer: true, staffel: 1, staffelName: 'Staffel 1', nummer: '2' },
  { titel: 'c', deutsch: true, regulaer: true, staffel: 1, staffelName: 'Staffel 1', nummer: '3' },
  { titel: 'd', deutsch: false, regulaer: true, staffel: 2, staffelName: 'Staffel 2', nummer: '1' },
]
gleich('stelleVon: innerhalb einer Staffel nur die Endnummer', stelleVon({ positionen: [0, 1, 2], quelle: 'zahl' }, seite), 'Staffel 1 Folge 1 bis 3')
gleich('stelleVon: über die Staffelgrenze mit Staffelname am Ende', stelleVon({ positionen: [1, 2, 3], quelle: 'titel' }, seite), 'Staffel 1 Folge 2 bis Staffel 2 Folge 1')
gleich('stelleVon: eine einzige Position', stelleVon({ positionen: [3], quelle: 'zahl' }, seite), 'Staffel 2 Folge 1 bis 1')
gleich('stelleVon: Ende hinter der Seite', stelleVon({ positionen: [2, 3, 4], quelle: 'zahl' }, seite), 'hinter dem Ende der Seite')
gleich('stelleVon: Anfang hinter der Seite', stelleVon({ positionen: [4, 5], quelle: 'zahl' }, seite), 'hinter dem Ende der Seite')
gleich('stelleVon: Anfang hinter der Seite, Ende auf der Seite', stelleVon({ positionen: [4, 3], quelle: 'zahl' }, seite), 'hinter dem Ende der Seite')
gleich('stelleVon: leeres Fenster', stelleVon({ positionen: [], quelle: 'zahl' }, seite), 'hinter dem Ende der Seite')
gleich('stelleVon: leere Seite', stelleVon({ positionen: [0], quelle: 'zahl' }, []), 'hinter dem Ende der Seite')

// ---- cr-zeit-merkliste.ts: ladeZeitBelege — frische Belege plus gemerkte Tage, die kein frischer Beleg mehr deckt
const BELEGE = BELEGE_DATEI
const MERKLISTE = 'data/cr-zeit-korrekturen.json'
const belegEintrag = (seriesId: string, datum: string, zeit: string | null) => ({ seriesId, datum, zeit, artikel: 'https://example.test/frisch' })
const merkEintrag = (seriesId: string, datum: string, zeit: string) => ({ seriesId, datum, zeit, artikel: 'https://example.test/gemerkt' })
gleich('ladeZeitBelege: ohne beide Dateien leer', ladeZeitBelege(), {})
schreibe(MERKLISTE, {
  'S1|2026-11-02': merkEintrag('S1', '2026-11-02', '16:30'),
  'S2|2026-11-03': merkEintrag('S2', '2026-11-03', '17:00'),
})
gleich(
  'ladeZeitBelege: nur Merkliste, jeder Eintrag unter „gemerkt|…“',
  sortiert(ladeZeitBelege()),
  {
    'gemerkt|S1|2026-11-02': merkEintrag('S1', '2026-11-02', '16:30'),
    'gemerkt|S2|2026-11-03': merkEintrag('S2', '2026-11-03', '17:00'),
  },
)
schreibe(BELEGE, { k0: belegEintrag('S1', '2026-11-02', '15:30') })
gleich(
  'ladeZeitBelege: frischer Beleg desselben Tages verdrängt den gemerkten, anderer Tag bleibt',
  sortiert(ladeZeitBelege()),
  {
    'gemerkt|S2|2026-11-03': merkEintrag('S2', '2026-11-03', '17:00'),
    k0: belegEintrag('S1', '2026-11-02', '15:30'),
  },
)
rmSync(join(kulisse, MERKLISTE))
gleich('ladeZeitBelege: nur Beleg-Datei, unverändert', ladeZeitBelege(), { k0: belegEintrag('S1', '2026-11-02', '15:30') })
rmSync(join(kulisse, BELEGE))

// ---- cr-zeit-merkliste.ts: merkeZeitKorrekturen — schreibt nur bei Änderung, gibt die Zahl NEUER Schlüssel zurück
const termin = (zeit: string | undefined, quelle: string | undefined, schluessel: string | undefined) => ({ time: zeit, zeitQuelle: quelle, zeitSchluessel: schluessel })
gleich('merkeZeitKorrekturen: nichts zu merken → 0', merkeZeitKorrekturen([termin(undefined, undefined, undefined)]), 0)
gleich('merkeZeitKorrekturen: ohne Änderung entsteht keine Datei', (() => { try { lies(MERKLISTE); return 'da' } catch { return 'fehlt' } })(), 'fehlt')
const unvollstaendig = [termin('16:30', undefined, 'S1|2026-11-02'), termin('16:30', 'https://example.test/a', undefined), termin(undefined, 'https://example.test/a', 'S1|2026-11-02')]
gleich('merkeZeitKorrekturen: Termin ohne Zeit, Quelle oder Schlüssel wird nicht gemerkt', merkeZeitKorrekturen(unvollstaendig), 0)
gleich('merkeZeitKorrekturen: dann ebenfalls keine Datei', (() => { try { lies(MERKLISTE); return 'da' } catch { return 'fehlt' } })(), 'fehlt')
gleich('merkeZeitKorrekturen: zwei neue Schlüssel → 2', merkeZeitKorrekturen([termin('16:30', 'https://example.test/a', 'S1|2026-11-02'), termin('17:00', 'https://example.test/b', 'S2|2026-11-03')]), 2)
const erwartet1 = {
  'S1|2026-11-02': merkEintrag('S1', '2026-11-02', '16:30'),
  'S2|2026-11-03': merkEintrag('S2', '2026-11-03', '17:00'),
}
erwartet1['S1|2026-11-02'].artikel = 'https://example.test/a'
erwartet1['S2|2026-11-03'].artikel = 'https://example.test/b'
gleich('merkeZeitKorrekturen: Datei hat Schlüssel, Serie, Tag, Zeit und Artikel', JSON.parse(lies(MERKLISTE)), erwartet1)
pruefe('merkeZeitKorrekturen: Datei ist eingerückt geschrieben', lies(MERKLISTE) === JSON.stringify(erwartet1, null, 2), lies(MERKLISTE))
// Gleicher Inhalt in anderer Schreibweise: ohne Änderung bleibt die Datei, wie sie ist (kein Wechsel des Dateistands bei jedem Bau)
schreibe(MERKLISTE, JSON.stringify(erwartet1))
gleich('merkeZeitKorrekturen: dieselben Termine nochmal → 0', merkeZeitKorrekturen([termin('16:30', 'https://example.test/a', 'S1|2026-11-02')]), 0)
pruefe('merkeZeitKorrekturen: unveränderte Merkliste wird nicht neu geschrieben', lies(MERKLISTE) === JSON.stringify(erwartet1), lies(MERKLISTE))
// Zeit eines bekannten Schlüssels ändert sich: 0 neue Schlüssel, aber die Datei wird neu geschrieben
gleich('merkeZeitKorrekturen: geänderte Zeit eines bekannten Schlüssels → 0 neue', merkeZeitKorrekturen([termin('18:00', 'https://example.test/a', 'S1|2026-11-02')]), 0)
gleich('merkeZeitKorrekturen: geänderte Zeit steht in der Datei, der andere Schlüssel bleibt', JSON.parse(lies(MERKLISTE))['S1|2026-11-02'].zeit + '/' + JSON.parse(lies(MERKLISTE))['S2|2026-11-03'].zeit, '18:00/17:00')
gleich('merkeZeitKorrekturen: ein neuer Schlüssel zu zwei bekannten → 1', merkeZeitKorrekturen([termin('09:00', 'https://example.test/c', 'S3|2026-11-04')]), 1)
gleich('merkeZeitKorrekturen: alle drei Schlüssel in der Datei', Object.keys(JSON.parse(lies(MERKLISTE))).sort(), ['S1|2026-11-02', 'S2|2026-11-03', 'S3|2026-11-04'])

// ---- joyn-schaetzung-pruefung.ts: istSendeende — ab 05:00 ein belegtes Sendeende, davor „vor der ersten sicheren Sichtung“
const stunden: [string, boolean][] = [
  ['2026-11-02T00:00', false],
  ['2026-11-02T04:59', false],
  ['2026-11-02T05:00', true],
  ['2026-11-02T05:01', true],
  ['2026-11-02T12:30', true],
  ['2026-11-02T23:59', true],
]
for (const [ab, soll] of stunden) gleich(`istSendeende: ${ab}`, istSendeende(ab), soll)

// ---- joyn-schaetzung-pruefung.ts: beginntAm — Tag UND Uhrzeit müssen passen, je eine Teilbedingung allein entscheidend
gleich('beginntAm: Tag und Uhrzeit gleich', beginntAm('2026-11-02T18:30', '2026-11-02', '18:30'), true)
gleich('beginntAm: nur die Uhrzeit weicht ab (eine Minute)', beginntAm('2026-11-02T18:31', '2026-11-02', '18:30'), false)
gleich('beginntAm: nur der Tag weicht ab', beginntAm('2026-11-03T18:30', '2026-11-02', '18:30'), false)
gleich('beginntAm: Uhrzeit fehlt am Plan', beginntAm('2026-11-02T18:30', '2026-11-02', undefined), false)
gleich('beginntAm: Uhrzeit mit Sekunden ist eine andere Zeichenkette', beginntAm('2026-11-02T18:30:00', '2026-11-02', '18:30'), false)
gleich('beginntAm: anderer Tag und andere Uhrzeit', beginntAm('2026-11-03T19:00', '2026-11-02', '18:30'), false)

rmSync(kulisse, { recursive: true, force: true })
if (fehler.length) {
  console.error(`check-lib-direkt-m: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-direkt-m: bestesBild, plattformVon, ladeTmdbPlakate, ladeEigeneCover, neinUeberholtMitLog, juengstePruefungJeKennung, crPositionen, stelleVon, ladeZeitBelege, merkeZeitKorrekturen, istSendeende, beginntAm.')
