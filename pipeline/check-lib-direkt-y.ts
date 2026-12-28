/**
 * Direkte Tests für neun Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil Y):
 * `ansichtKopf` und `ansichtSeiteMaengel` (ansicht-seiten), `mitNachtraeglichemZuAk` (bestand-pendel), `ladeByIdMitEingefrorenen`
 * (by-id-eingefroren), `ladePlakatVon` (cover-von-hand), `eingearbeiteteAdressen` (eingearbeitet), `baueProfil` (empfehlung-simulation),
 * `ergaenzeUmEntfernte` (entfernte-verweise), `fremdeAdressen` (fremde-adressen) und `anfaenge` (nein-datum-erneuern).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder,
 * Grenzen von beiden Seiten. Kein Netz, kein Bestand: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT` unter `os.tmpdir()`).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { AniListMedia } from './lib/anilist.ts'
import type { Ereignis } from './lib/bestand-pendel.ts'
import type { HistorieZeile } from './lib/historie-zeilen.ts'
import type { Kontext } from '../shared/empfehlung-vektor.ts'
import type { EmpfehlungsDatei } from '../shared/empfehlung-pool.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-y-'))
const zweite = mkdtempSync(join(tmpdir(), 'lib-direkt-y2-'))
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { ansichtKopf, ansichtSeiteMaengel } = await import('./lib/ansicht-seiten.ts')
const { ansichtKarte, ansichtKennung } = await import('./lib/og-ansicht.ts')
const { mitNachtraeglichemZuAk } = await import('./lib/bestand-pendel.ts')
const { ladeByIdMitEingefrorenen } = await import('./lib/by-id-eingefroren.ts')
const { ladePlakatVon } = await import('./lib/cover-von-hand.ts')
const { eingearbeiteteAdressen } = await import('./lib/eingearbeitet.ts')
const { baueProfil } = await import('./lib/empfehlung-simulation.ts')
const { ergaenzeUmEntfernte } = await import('./lib/entfernte-verweise.ts')
const { fremdeAdressen } = await import('./lib/fremde-adressen.ts')
const { anfaenge } = await import('./lib/nein-datum-erneuern.ts')

const DATEN = 'data'
const schreibe = (pfad: string, text: string): void => {
  mkdirSync(dirname(pfad), { recursive: true })
  writeFileSync(pfad, text, 'utf8')
}
const datei = (...teile: string[]): string => join(wurzel, DATEN, ...teile)
const leereDaten = (): void => {
  rmSync(join(wurzel, DATEN), { recursive: true, force: true })
  rmSync(join(wurzel, 'public'), { recursive: true, force: true })
  mkdirSync(join(wurzel, DATEN), { recursive: true })
}

// ---------- ansicht-seiten: ansichtKopf ----------
const HEUTE = '2026-12-16'
const KENNUNG = ansichtKennung(ansichtKarte('verpasst', HEUTE))
function pruefeAnsichtKopf(): void {
  const kopf = ansichtKopf('verpasst', 'https://x.test/', HEUTE)
  const soll = [
    '    <title>Verpasst? – Anime-Kalender DE</title>',
    '    <meta name="description" content="Neue Folgen deiner Favoriten, die du noch nicht gesehen hast." />',
    '    <meta name="robots" content="noindex" />',
    '    <link rel="canonical" href="https://x.test/verpasst/" />',
    '    <meta property="og:type" content="website" />',
    '    <meta property="og:site_name" content="Anime-Kalender DE" />',
    '    <meta property="og:locale" content="de_DE" />',
    '    <meta property="og:url" content="https://x.test/verpasst/" />',
    '    <meta property="og:title" content="Verpasst? – Anime-Kalender DE" />',
    '    <meta property="og:description" content="Neue Folgen deiner Favoriten, die du noch nicht gesehen hast." />',
    '    <meta property="og:image" content="https://x.test/og/ansicht-verpasst.jpg?v=' + KENNUNG + '" />',
    '    <meta property="og:image:type" content="image/jpeg" />',
    '    <meta property="og:image:width" content="1200" />',
    '    <meta property="og:image:height" content="630" />',
    '    <meta property="og:image:alt" content="anime·kalender – Verpasst?: Neue Folgen deiner Favoriten, die du noch nicht gesehen hast." />',
    '    <meta name="twitter:card" content="summary_large_image" />',
    '    <meta name="twitter:title" content="Verpasst? – Anime-Kalender DE" />',
    '    <meta name="twitter:description" content="Neue Folgen deiner Favoriten, die du noch nicht gesehen hast." />',
    '    <meta name="twitter:image" content="https://x.test/og/ansicht-verpasst.jpg?v=' + KENNUNG + '" />',
  ].join('\n')
  gleich('ansichtKopf: der ganze Kopf Zeile für Zeile', kopf, soll)
  // Die Bildadresse trägt die Kennung des Reiters, die Seite folgt der Site.
  const anders = ansichtKopf('verpasst', 'https://y.test/sub/', HEUTE)
  pruefe('ansichtKopf: Bildadresse folgt der Site und trägt die Kennung', anders.includes('content="https://y.test/sub/og/ansicht-verpasst.jpg?v=' + KENNUNG + '"'), anders)
  pruefe('ansichtKopf: kanonische Adresse folgt der Site', anders.includes('<link rel="canonical" href="https://y.test/sub/verpasst/" />'), anders)
}

// ---------- ansicht-seiten: ansichtSeiteMaengel ----------
const SITE = 'https://x.test/'
const GUTE_SEITE = [
  '<html><head>',
  '<link rel="canonical" href="https://x.test/verpasst/" />',
  '<meta property="og:url" content="https://x.test/verpasst/" />',
  '<meta property="og:title" content="Verpasst?" />',
  '<meta property="og:description" content="Neue Folgen" />',
  '<meta property="og:image" content="https://x.test/og/ansicht-verpasst.jpg?v=k7" />',
  '<meta property="og:image:width" content="1200" />',
  '<meta property="og:image:height" content="630" />',
  '<meta name="twitter:card" content="summary_large_image" />',
  '</head></html>',
].join('\n')

function pruefeSeiteMaengel(): void {
  const dist = join(zweite, 'dist')
  const seite = join(dist, 'verpasst', 'index.html')
  schreibe(join(dist, 'og', 'ansicht-verpasst.jpg'), 'bild')
  schreibe(join(dist, 'og', 'tag-2026-12-08.jpg'), 'tagesbild')
  const mit = (alt: string, neu: string): string[] => {
    pruefe(`Fixture trägt "${alt}"`, GUTE_SEITE.includes(alt), alt)
    schreibe(seite, GUTE_SEITE.replace(alt, neu))
    return ansichtSeiteMaengel(dist, SITE, 'verpasst')
  }
  gleich('Maengel: ohne Seite eine Zeile „fehlt“', ansichtSeiteMaengel(dist, SITE, 'verpasst'), ['/verpasst/index.html fehlt'])
  schreibe(seite, GUTE_SEITE)
  gleich('Maengel: vollständige Seite ohne Mangel', ansichtSeiteMaengel(dist, SITE, 'verpasst'), [])
  gleich(
    'Maengel: og:url einer anderen Seite',
    mit('<meta property="og:url" content="https://x.test/verpasst/" />', '<meta property="og:url" content="https://x.test/" />'),
    ['/verpasst/ ohne og:url'],
  )
  gleich(
    'Maengel: canonical fehlt',
    mit('<link rel="canonical" href="https://x.test/verpasst/" />', ''),
    ['/verpasst/ ohne canonical'],
  )
  gleich(
    'Maengel: og:title leer',
    mit('<meta property="og:title" content="Verpasst?" />', '<meta property="og:title" content="" />'),
    ['/verpasst/ ohne og:title'],
  )
  gleich(
    'Maengel: og:description leer',
    mit('<meta property="og:description" content="Neue Folgen" />', '<meta property="og:description" content="" />'),
    ['/verpasst/ ohne og:description'],
  )
  gleich(
    'Maengel: twitter:card nicht summary_large_image',
    mit('content="summary_large_image"', 'content="summary"'),
    ['/verpasst/ ohne twitter:card'],
  )
  gleich(
    'Maengel: Bilddatei fehlt im dist',
    mit('og/ansicht-verpasst.jpg?v=k7', 'og/fehlt.jpg?v=k7'),
    ['/verpasst/ ohne og:image-Datei (https://x.test/og/fehlt.jpg?v=k7), eigenes og:image (og/ansicht-<Reiter>.jpg)'],
  )
  gleich(
    'Maengel: Bild auf fremdem Host zählt nicht als Datei im dist',
    mit('https://x.test/og/ansicht-verpasst.jpg?v=k7', 'https://y.test/og/ansicht-verpasst.jpg?v=k7'),
    ['/verpasst/ ohne og:image-Datei (https://y.test/og/ansicht-verpasst.jpg?v=k7)'],
  )
  gleich(
    'Maengel: Tagesbild als Vorschau (Datei vorhanden, trotzdem Mangel)',
    mit('og/ansicht-verpasst.jpg?v=k7', 'og/tag-2026-12-08.jpg?v=k7'),
    ['/verpasst/ ohne og:image ist das Tagesbild, eigenes og:image (og/ansicht-<Reiter>.jpg)'],
  )
  gleich(
    'Maengel: Breite falsch, Höhe richtig',
    mit('og:image:width" content="1200"', 'og:image:width" content="600"'),
    ['/verpasst/ ohne Bildmaße 1200×630'],
  )
  gleich(
    'Maengel: Höhe falsch, Breite richtig',
    mit('og:image:height" content="630"', 'og:image:height" content="315"'),
    ['/verpasst/ ohne Bildmaße 1200×630'],
  )
  gleich(
    'Maengel: ein Hash-Skript doppelt den Reiter in die Adresse',
    mit('</head></html>', '<script>if (!location.hash) location.hash = "#/verpasst";</script></head></html>'),
    ['/verpasst/ setzt einen Hash (der Pfad nennt den Reiter schon)'],
  )
  gleich(
    'Maengel: auch andere Schreibweise des Hash-Skripts (Leerzeichen, window.)',
    mit('</head></html>', '<script>window.location.hash  = "#/woche"</script></head></html>'),
    ['/verpasst/ setzt einen Hash (der Pfad nennt den Reiter schon)'],
  )
  schreibe(seite, GUTE_SEITE.replace('<link rel="canonical" href="https://x.test/verpasst/" />', '').replace('content="summary_large_image"', 'content="summary"'))
  gleich('Maengel: mehrere Mängel in einer Zeile, in der Reihenfolge der Prüfung', ansichtSeiteMaengel(dist, SITE, 'verpasst'), ['/verpasst/ ohne canonical, twitter:card'])
}

// ---------- bestand-pendel: mitNachtraeglichemZuAk ----------
const zeile = (auffaellig: string[], erklaert: string[], titelWeg: unknown): Ereignis => ({
  art: 'zeile',
  zeile: { zeitpunkt: '2026-12-01T00:00:00Z', titelWeg } as HistorieZeile,
  auffaellig,
  erklaert,
  netto: false,
})
/** Kennungszeilen `[ak, AniList, aniSearch, zuAk?]`: 101 und 102 sind auf vorhandene AK 1 umgeleitet, 103 auf AK 99 (gibt es nicht), 104 nicht. */
const KENNUNGEN: number[][] = [
  [1, 500, 900],
  [2, 101, 901, 1],
  [3, 102, 902, 1],
  [4, 103, 903, 99],
  [5, 104, 904],
]
const MIT_ZUAK = 'Titel zusammengelegt (zuAk nachträglich eingetragen)'

function pruefeNachtraeglichesZuAk(): void {
  const teil = zeile(['3 Titel weniger'], [], [101, 102, 103])
  const r = mitNachtraeglichemZuAk(teil, KENNUNGEN) as Extract<Ereignis, { art: 'zeile' }>
  gleich('zuAk: zwei von drei fehlenden Titeln umgeleitet, ein Titel bleibt weniger', r.auffaellig, ['1 Titel weniger'])
  gleich('zuAk: Erklärung nennt Anzahl und Kennungen', r.erklaert, [`2 ${MIT_ZUAK}: 101, 102`])
  pruefe('zuAk: Zeile und netto bleiben', r.art === 'zeile' && r.netto === false && r.zeile === (teil as { zeile: HistorieZeile }).zeile, r)

  const voll = mitNachtraeglichemZuAk(zeile(['2 Titel weniger', 'andere Meldung'], ['alt'], [101, 102]), KENNUNGEN) as Extract<Ereignis, { art: 'zeile' }>
  gleich('zuAk: alle erklärt, Meldung fällt weg, andere bleibt', voll.auffaellig, ['andere Meldung'])
  gleich('zuAk: alle erklärt, alte Erklärung vorn, neue dahinter', voll.erklaert, ['alt', `2 ${MIT_ZUAK}: 101, 102`])

  const mitte = mitNachtraeglichemZuAk(zeile(['5 Termine weniger', '3 Titel weniger', 'x'], [], [101]), KENNUNGEN) as Extract<Ereignis, { art: 'zeile' }>
  gleich('zuAk: Rest an derselben Stelle der Liste (nicht vorn, nicht hinten)', mitte.auffaellig, ['5 Termine weniger', '2 Titel weniger', 'x'])
  gleich('zuAk: Erklärung mit einer Kennung', mitte.erklaert, [`1 ${MIT_ZUAK}: 101`])

  // Schon als zusammengelegt abgezogene Titel stehen in titelWeg und zählen nicht doppelt.
  const schon = mitNachtraeglichemZuAk(zeile(['2 Titel weniger'], ['1 Titel zusammengelegt (zuAk)'], [101, 102]), KENNUNGEN) as Extract<Ereignis, { art: 'zeile' }>
  gleich('zuAk: eine schon erklärte Zusammenlegung zählt mit, nur ein weiterer Titel kommt dazu', schon.auffaellig, ['1 Titel weniger'])
  gleich('zuAk: Erklärung der schon erklärten bleibt, neue für einen Titel', schon.erklaert, ['1 Titel zusammengelegt (zuAk)', `1 ${MIT_ZUAK}: 101`])
  const nachtrag = mitNachtraeglichemZuAk(zeile(['2 Titel weniger'], [`5 ${MIT_ZUAK}: 1, 2, 3, 4, 5`], [101, 102]), KENNUNGEN) as Extract<Ereignis, { art: 'zeile' }>
  gleich('zuAk: ein früherer Nachtragstext (ohne „(zuAk)“ direkt hinter „zusammengelegt“) zählt nicht als schon erklärt', nachtrag.auffaellig, [])

  const alles = zeile(['2 Titel weniger'], ['2 Titel zusammengelegt (zuAk)'], [101, 102])
  pruefe('zuAk: nichts mehr zu erklären gibt dasselbe Ereignis zurück', mitNachtraeglichemZuAk(alles, KENNUNGEN) === alles)
  const keine = zeile(['2 Titel weniger'], [], [104, 103, 7])
  pruefe('zuAk: keine umgeleitete Kennung (104 ohne zuAk, 103 mit Ziel 99 ohne AK) gibt dasselbe Ereignis zurück', mitNachtraeglichemZuAk(keine, KENNUNGEN) === keine)
  const ohneKennungen = zeile(['2 Titel weniger'], [], [101])
  pruefe('zuAk: ohne Kennungszeilen dasselbe Ereignis', mitNachtraeglichemZuAk(ohneKennungen, []) === ohneKennungen)

  const pendel: Ereignis = { art: 'pendel', pendel: { von: 1, bis: 3, wechsel: 2, davor: 0 }, text: 't', laufend: false, zeitpunkt: 'z' }
  pruefe('zuAk: ein Pendel bleibt unberührt', mitNachtraeglichemZuAk(pendel, KENNUNGEN) === pendel)
  const keinFeld = zeile(['1 Titel weniger'], [], undefined)
  pruefe('zuAk: ohne titelWeg dasselbe Ereignis', mitNachtraeglichemZuAk(keinFeld, KENNUNGEN) === keinFeld)
  const keinFeldListe = zeile(['1 Titel weniger'], [], '101')
  pruefe('zuAk: titelWeg als Text statt Liste dasselbe Ereignis', mitNachtraeglichemZuAk(keinFeldListe, KENNUNGEN) === keinFeldListe)
  const andereMeldung = zeile(['1 Titel weniger gesamt', ' 1 Titel weniger', '1 Termine weniger'], [], [101])
  pruefe('zuAk: nur die ganze Meldung „N Titel weniger“ zählt (Anker vorn und hinten)', mitNachtraeglichemZuAk(andereMeldung, KENNUNGEN) === andereMeldung)
}

// ---------- by-id-eingefroren: ladeByIdMitEingefrorenen ----------
function pruefeByIdMitEingefrorenen(): void {
  const medium = (id: number, quelle: string): AniListMedia => ({ id, quelle }) as unknown as AniListMedia
  const cache = { '7': medium(7, 'cache'), '9': medium(9, 'cache') }
  const pfad = datei('stammdaten', 'anilist-by-id-eingefroren.json')
  leereDaten()
  gleich('ladeById: ohne Datei nur der Cache', ladeByIdMitEingefrorenen(cache), cache)
  schreibe(pfad, JSON.stringify({ eingefrorenAm: '2026-11-29', quelle: 'Probe' }))
  gleich('ladeById: Datei ohne eintraege nur der Cache', ladeByIdMitEingefrorenen(cache), cache)
  schreibe(
    pfad,
    JSON.stringify({
      eingefrorenAm: '2026-11-29',
      quelle: 'Probe',
      eintraege: { '2265': medium(2265, 'eingefroren'), '7': medium(7, 'eingefroren') },
    }),
  )
  const r = ladeByIdMitEingefrorenen(cache)
  gleich('ladeById: Schlüssel aus Cache und Eingefrorenem', Object.keys(r).sort(), ['2265', '7', '9'])
  gleich('ladeById: der Cache gewinnt bei gleicher Kennung', (r['7'] as unknown as { quelle: string }).quelle, 'cache')
  gleich('ladeById: das Eingefrorene füllt, was im Cache fehlt', (r['2265'] as unknown as { quelle: string }).quelle, 'eingefroren')
  gleich('ladeById: der Cache bleibt unverändert (neue Karte, kein Eintragen)', Object.keys(cache).sort(), ['7', '9'])
  gleich('ladeById: leerer Cache gibt das Eingefrorene', Object.keys(ladeByIdMitEingefrorenen({})).sort(), ['2265', '7'])
}

// ---------- cover-von-hand: ladePlakatVon ----------
function pruefePlakatVon(): void {
  const pfad = join(zweite, DATEN, 'cover-von-hand.yaml')
  gleich('ladePlakatVon: ohne Datei leer', ladePlakatVon(zweite), {})
  schreibe(pfad, '')
  gleich('ladePlakatVon: leere Datei leer', ladePlakatVon(zweite), {})
  schreibe(pfad, ['- id: 11', '  plakatVon: 22', '  grund: Neufassung', '- id: 33', '  plakatVon: 44', '  grund: Neufassung'].join('\n'))
  gleich('ladePlakatVon: Kennung als Text → Kennung des Plakat-Titels', ladePlakatVon(zweite), { '11': 22, '33': 44 })
  schreibe(join(wurzel, DATEN, 'cover-von-hand.yaml'), ['- id: 5', '  plakatVon: 6', '  grund: Probe'].join('\n'))
  gleich('ladePlakatVon: ohne Argument gilt die Wurzel (AK_ROOT)', ladePlakatVon(), { '5': 6 })
}

// ---------- eingearbeitet: eingearbeiteteAdressen ----------
function pruefeEingearbeitet(): void {
  leereDaten()
  mkdirSync(datei('curated'), { recursive: true })
  gleich('eingearbeitet: leerer curated-Ordner, keine Handdateien: leer', [...eingearbeiteteAdressen()], [])
  schreibe(datei('curated', 'a.yaml'), ['- sources:', '    - "https://a.test/x/"', '    - https://b.test/y,', '  note: (https://p.test/b) und https://t.test/c.'].join('\n'))
  schreibe(datei('curated', 'b.yml'), '- url: https://t.test/d/.\n- url: https://u.test/e?x=1')
  schreibe(datei('curated', 'c.txt'), 'https://ignoriert.test/txt')
  schreibe(datei('ankuendigungen.yaml'), "- quelle: 'https://hand.test/ank'")
  schreibe(datei('dub-confirmed.yaml'), '- url: http://hand.test/dub;')
  const r = [...eingearbeiteteAdressen()].sort()
  gleich('eingearbeitet: curated (yaml und yml) plus Handdateien, Satzzeichen und Schrägstrich am Ende weg', r, [
    'http://hand.test/dub',
    'https://a.test/x',
    'https://b.test/y',
    'https://hand.test/ank',
    'https://p.test/b',
    'https://t.test/c',
    'https://t.test/d',
    'https://u.test/e?x=1',
  ])
  pruefe('eingearbeitet: Textdatei in curated zählt nicht', !r.includes('https://ignoriert.test/txt'), r)
}

// ---------- empfehlung-simulation: baueProfil ----------
/** Vier Einstiege; Ähnlichkeit von Hand: 0 und 1 gleich (1), 2 halb ähnlich (0,5), 3 entgegengesetzt (-0,5). */
function kontext(einstiege: EmpfehlungsDatei['einstiege'], aehnlichkeit: number[]): Kontext {
  const datei: EmpfehlungsDatei = {
    pool: einstiege.length,
    genres: ['Isekai', 'Comedy', 'Drama', 'Action'],
    keywords: ['Comedy', 'Gore'],
    einstiege,
    reihe: {},
  }
  return {
    datei,
    index: new Map(einstiege.map((e, i) => [e.id, i])),
    vektoren: einstiege.map(() => new Float64Array(0)),
    aehnlichkeit: Float64Array.from(aehnlichkeit),
  }
}

function pruefeBaueProfil(): void {
  const einstiege: EmpfehlungsDatei['einstiege'] = [
    { id: 1, n: 'A', g: [0, 1], k: [], p: [] },
    { id: 2, n: 'B', g: [0], k: [0], p: [] },
    { id: 3, n: 'C', g: [2], k: [], p: [] },
    { id: 4, n: 'D', g: [0], k: [], p: [] },
  ]
  const k = kontext(einstiege, [1, 1, 0.5, -0.5, 1, 1, 0.5, -0.5, 0.5, 0.5, 1, 0, -0.5, -0.5, 0, 1])
  const p = baueProfil(k, 'Isekai-Komödie')
  gleich('baueProfil: Name wird übernommen', p.name, 'Isekai-Komödie')
  gleich('baueProfil: Kern = Genre Isekai und Comedy (Genre oder Schlagwort), D hat nur Isekai', p.kern, [true, true, false, false])
  // betrag = sqrt(1+1+1+1) = 2; nutzen = 3*kern + 2*max(0, Summe der Ähnlichkeit zur Mitte / 2).
  gleich('baueProfil: Nutzen 5, 5, 1 und auf 0 begrenzt', p.nutzen, [5, 5, 1, 0])

  const einzeln = baueProfil(kontext(einstiege.slice(0, 2).concat([{ id: 5, n: 'E', g: [1], k: [], p: [] }]), [1, 0.25, 0.5, 0.25, 1, 0.5, 0.5, 0.5, 1]), 'Isekai-Komödie')
  // Kern nur der erste und zweite Titel; Mitte {0,1}: betrag = sqrt(1+0.25+0.25+1) = sqrt(2.5).
  gleich('baueProfil: zweiter Fall, Kern', einzeln.kern, [true, true, false])
  const betrag = Math.sqrt(2.5)
  pruefe('baueProfil: Nutzen des Außenseiters aus der Ähnlichkeit zur Mitte', Math.abs(einzeln.nutzen[2] - 2 * (1 / betrag)) < 1e-12, einzeln.nutzen)
  pruefe('baueProfil: Nutzen eines Kerntitels 3 plus Anteil der Mitte', Math.abs(einzeln.nutzen[0] - (3 + 2 * (1.25 / betrag))) < 1e-12, einzeln.nutzen)

  // Ohne Kern: Betrag 0 wird zu 1, der Nutzen bleibt 0 (kein NaN).
  const leer = baueProfil(kontext(einstiege, [1, 0.5, 0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 0.5, 1]), 'dunkle Action')
  gleich('baueProfil: ohne Kerntitel kein Kern', leer.kern, [false, false, false, false])
  gleich('baueProfil: ohne Kerntitel Nutzen 0 statt NaN', leer.nutzen, [0, 0, 0, 0])

  // Familienfilm nutzt Format und FSK des Einstiegs.
  const film: EmpfehlungsDatei['einstiege'] = [
    { id: 1, n: 'F1', f: 'MOVIE', fsk: 6, g: [3], k: [], p: [] },
    { id: 2, n: 'F2', f: 'TV', fsk: 6, g: [3], k: [], p: [] },
    { id: 3, n: 'F3', f: 'MOVIE', fsk: 16, g: [3], k: [], p: [] },
  ]
  const e = kontext(film, [1, 0, 0, 0, 1, 0, 0, 0, 1])
  e.datei.genres = ['Adventure', 'Comedy', 'Drama', 'Adventure']
  gleich('baueProfil: Familienfilm = Film, FSK 0/6/12 und Adventure/Fantasy', baueProfil(e, 'Familienfilm').kern, [true, false, false])
  gleich('baueProfil: Nutzen mit einem Kerntitel (betrag 1)', baueProfil(e, 'Familienfilm').nutzen, [5, 0, 0])
}

// ---------- entfernte-verweise: ergaenzeUmEntfernte ----------
const SCHLUESSEL_X = 'disneyplus.com/browse/entity-x'
const SCHLUESSEL_Y = 'netflix.com/title/222'
function pruefeErgaenze(): void {
  const pfad = join(zweite, DATEN, 'verweise-entfernt-probe.json')
  const verweise = [
    { titleId: 4, url: 'https://www.disneyplus.com/browse/entity-X', grund: 'belegtes Nein: kein deutscher Ton' },
    { titleId: 2, url: 'https://www.disneyplus.com/browse/entity-X', grund: 'belegtes Nein: kein deutscher Ton' },
    { titleId: 5, url: 'https://www.disneyplus.com/browse/entity-X', grund: 'tote Seite' },
    { titleId: 8, url: 'https://www.disneyplus.com/browse/entity-X', grund: 'kein belegtes Nein' },
    { titleId: 0, url: 'https://www.disneyplus.com/browse/entity-X', grund: 'belegtes Nein: ohne Kennung' },
    { titleId: 9, url: '', grund: 'belegtes Nein: ohne Adresse' },
    { titleId: 6, url: 'https://www.netflix.com/title/999', grund: 'belegtes Nein: Adresse unbekannt' },
    { titleId: 3, url: 'https://www.netflix.com/title/222', grund: 'belegtes Nein: bekannt' },
  ]
  const nachUrl = () =>
    new Map<string, number[]>([
      [SCHLUESSEL_X, [1, 2]],
      [SCHLUESSEL_Y, [3]],
      ['', [1]],
    ])
  schreibe(pfad, JSON.stringify({ verweise }))
  const karte = nachUrl()
  const hinzu = ergaenzeUmEntfernte(karte, pfad)
  gleich('ergaenze: nur belegtes Nein an bekannter Adresse kommt dazu, neue Kennung hinten, leere Adresse bleibt', [...karte], [
    [SCHLUESSEL_X, [1, 2, 4]],
    [SCHLUESSEL_Y, [3]],
    ['', [1]],
  ])
  gleich('ergaenze: Rückgabe nennt je Adresse die neu angehängten Titel (auch leer)', [...hinzu], [
    [SCHLUESSEL_X, [4]],
    [SCHLUESSEL_Y, []],
  ])
  pruefe('ergaenze: unbekannte Adresse bleibt unbekannt', !karte.has('netflix.com/title/999') && !hinzu.has('netflix.com/title/999'), [...karte])

  const unveraendert = nachUrl()
  gleich('ergaenze: ohne Datei nichts hinzu', [...ergaenzeUmEntfernte(unveraendert, join(zweite, DATEN, 'gibt-es-nicht.json'))], [])
  gleich('ergaenze: ohne Datei bleibt die Karte', [...unveraendert], [...nachUrl()])
  schreibe(pfad, '{kaputt')
  gleich('ergaenze: kaputtes JSON nichts hinzu', [...ergaenzeUmEntfernte(unveraendert, pfad)], [])
  schreibe(pfad, JSON.stringify({ verweise: {} }))
  gleich('ergaenze: verweise kein Feld → nichts hinzu', [...ergaenzeUmEntfernte(unveraendert, pfad)], [])
  gleich('ergaenze: Karte nach den Fehlfällen unverändert', [...unveraendert], [...nachUrl()])
}

// ---------- fremde-adressen: fremdeAdressen ----------
function pruefeFremdeAdressen(): void {
  leereDaten()
  const oeffentlich = (name: string) => join(wurzel, 'public', DATEN, name)
  schreibe(
    oeffentlich('cartoons.json'),
    JSON.stringify([
      {
        id: -5,
        streams: [{ url: 'https://www.disneyplus.com/de-de/browse/entity-AAA' }, { seite: 'https://www.netflix.com/title/111' }],
      },
    ]),
  )
  schreibe(
    oeffentlich('ohne-synchro.json'),
    JSON.stringify([{ id: -6, streams: [{ url: 'https://www.crunchyroll.com/series/XYZ' }] }, { id: -7 }]),
  )
  schreibe(
    datei('prime-zugeordnet.json'),
    JSON.stringify({
      'amazon.de/dp/B0AAA': { titleId: 999 },
      'amazon.de/dp/B0BBB': { titleId: 10 },
      'amazon.de/dp/B0CCC': { titleId: 0 },
    }),
  )
  schreibe(
    datei('dub-confirmed.yaml'),
    [
      '- anilistId: 10',
      '  url: https://www.disneyplus.com/browse/entity-AAA',
      '- anilistId: 78',
      '- anilistId: 77',
      '  url: https://hidive.test/serie/fremd',
      '- anilistId: 10',
      '  url: https://eigen.test/serie/nur-eigen',
      '- url: https://ohne-kennung.test/x',
    ].join('\n'),
  )
  const fremd = fremdeAdressen(wurzel, new Set([10]))
  pruefe('fremd: Cartoon-Stream (seite) ist fremd, auch in anderer Sprachfassung', fremd('https://www.netflix.com/title/111') && fremd('https://www.netflix.com/de/title/111'))
  pruefe('fremd: Stream ohne Synchro ist fremd', fremd('https://www.crunchyroll.com/series/XYZ'))
  pruefe('fremd: Cartoon-Adresse, die ein Handbeleg für einen eigenen Titel belegt, bleibt offen (de-de und ohne)', !fremd('https://www.disneyplus.com/de-de/browse/entity-AAA') && !fremd('https://www.disneyplus.com/browse/entity-AAA'))
  pruefe('fremd: Prime-Zuordnung eines Titels außerhalb des Bestands ist fremd', fremd('https://www.amazon.de/dp/B0AAA'))
  pruefe('fremd: Prime-Zuordnung eines Titels im Bestand ist nicht fremd', !fremd('https://www.amazon.de/dp/B0BBB'))
  pruefe('fremd: Prime-Zuordnung ohne Kennung ist nicht fremd', !fremd('https://www.amazon.de/dp/B0CCC'))
  pruefe('fremd: Handbeleg einer fremden Kennung macht die Adresse fremd', fremd('https://hidive.test/serie/fremd'))
  pruefe('fremd: Handbeleg einer eigenen Kennung allein macht nichts fremd', !fremd('https://eigen.test/serie/nur-eigen'))
  pruefe('fremd: Handbeleg ohne Kennung macht nichts fremd', !fremd('https://ohne-kennung.test/x'))
  pruefe('fremd: unbekannte Adresse ist nicht fremd', !fremd('https://unbekannt.test/y'))
  /* Belegte gti (28.12.2026): die Seite, auf die Amazon den Auftrag eines Films weiterleitet. */
  const gti = (n: number): string => `amzn1.dv.gti.00000000-0000-4000-8000-00000000000${n}`
  const seite = (kennung: string): string => `https://www.amazon.de/dp/${kennung}`
  schreibe(oeffentlich('ohne-synchro.json'), JSON.stringify([{ id: -6, streams: [1, 2].map((n) => ({ url: `https://watch.amazon.de/detail?gti=${gti(n)}` })) }]))
  schreibe(datei('amazon-gti-belegt.json'), JSON.stringify({ 'amazon:0filmseite': gti(1), 'amazon:0beideseite': gti(2), 'amazon:0eigenseite': gti(2), 'amazon:0freieseite': gti(3) }))
  schreibe(datei('dub-confirmed.yaml'), `- anilistId: 10\n  url: ${seite('0EIGENSEITE')}\n`)
  const ueberGti = fremdeAdressen(wurzel, new Set([10]))
  pruefe('fremd: Seite mit der gti eines fremden Streams', ueberGti(seite('0FILMSEITE')))
  pruefe('fremd: dieselbe gti an einem eigenen Handbeleg hebt die Sperre auf', !ueberGti(seite('0BEIDESEITE')))
  pruefe('fremd: gti ohne fremden Stream und Seite ohne gti sperren nicht', !ueberGti(seite('0FREIESEITE')) && !ueberGti(seite('0UNBEKANNT')))
  schreibe(datei('dub-confirmed.yaml'), `- anilistId: 10\n  url: ${seite('0FILMSEITE')}\n`)
  pruefe('fremd: ein eigener Handbeleg genau dieser Seite geht vor', !fremdeAdressen(wurzel, new Set([10]))(seite('0FILMSEITE')))
  schreibe(datei('dub-confirmed.yaml'), '- anilistId: 77\n  url: https://hidive.test/serie/fremd\n- anilistId: 10\n  url: https://www.disneyplus.com/browse/entity-AAA\n')
  const andere = fremdeAdressen(wurzel, new Set([77]))
  pruefe('fremd: anderer Bestand, andere Antwort (Prime B0BBB jetzt fremd, hidive eigen)', andere('https://www.amazon.de/dp/B0BBB') && !andere('https://hidive.test/serie/fremd'))
  pruefe('fremd: bei anderem Bestand ist die Disney-Adresse fremd (Beleg gehört Kennung 10)', andere('https://www.disneyplus.com/browse/entity-AAA'))
  schreibe(datei('dub-confirmed.yaml'), '')
  pruefe('fremd: leere Handbeleg-Datei bricht nicht, Streams bleiben fremd', fremdeAdressen(wurzel, new Set([10]))('https://www.netflix.com/title/111'))
}

// ---------- nein-datum-erneuern: anfaenge ----------
function pruefeAnfaenge(): void {
  gleich('anfaenge: Blockanfänge am Zeilenanfang', anfaenge(['- a: 1', '  b: 2', '- c: 3', 'x', '-d', ' - e', '- ']), [0, 2, 6])
  gleich('anfaenge: leere Liste', anfaenge([]), [])
  gleich('anfaenge: keine Anfänge', anfaenge(['  - eingerückt', 'text', '-ohne Leerzeichen']), [])
}

try {
  pruefeAnsichtKopf()
  pruefeSeiteMaengel()
  pruefeNachtraeglichesZuAk()
  pruefeByIdMitEingefrorenen()
  pruefePlakatVon()
  pruefeEingearbeitet()
  pruefeBaueProfil()
  pruefeErgaenze()
  pruefeFremdeAdressen()
  pruefeAnfaenge()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
  rmSync(zweite, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-y: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-y: alle Prüfungen bestanden')
