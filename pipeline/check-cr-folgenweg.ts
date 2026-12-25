/**
 * Zusicherung: **Ein `/watch/`-Weg bei Crunchyroll an einem Titel mit mehreren Folgen bleibt nicht ungeprüft stehen** (24.12.2026).
 * Steins;Gate 0 zeigte auf eine einzelne Folge, Takagi-san Staffel 2 auf Folge 1 der ersten Staffel, Grimgar auf ein gelöschtes Video.
 *
 * Geprüft: die Regel (`lib/cr-folgenweg.ts`), ihr Lesen aus `data/` (Kulisse) und der Aufruf in Schritt 13.
 * Aufruf: `npx tsx pipeline/check-cr-folgenweg.ts`, läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { Title } from '../shared/types.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import type { EntfernterVerweis } from './bau/grundlagen.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'cr-folgenweg-'))
process.env.AK_ROOT = kulisse
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const CR = (kennung: string) => `https://www.crunchyroll.com/watch/${kennung}`
const REIHE = 'https://www.crunchyroll.com/de/series/GATE/steinsgate'
const serie = (url: string, seriesId: string, geprueftAm: string, block: string, guid: string, mehr: object = {}) =>
  ({ url, seriesId, katalog: 'de', geprueftAm, staffeln: [{ name: block, deutscheFolgen: [{ guid }] }], ...mehr }) as unknown as CrSerie
const serien = [
  serie('https://www.crunchyroll.com/de/steinsgate', 'GATE', '2026-08-22', 'Steins;Gate 0', 'NULL1'),
  serie(CR('NULL1'), 'GATE', '2026-11-30', 'OVA', 'OVA1'),
  /* Ein passender Block allein genügt nicht: der Befund zu OHNE1 nennt keine Serienkennung. */
  serie(CR('OHNE2'), 'OHNE', '2026-11-30', 'Steins;Gate 0', 'OHNE1'),
  serie('https://www.crunchyroll.com/de/takagi', 'TAKA', '2026-12-14', 'Takagi-san Season 1', 'EINS1'),
  /* Die Reihe zuletzt nicht verfügbar; der ältere gute Abruf davor zählt nicht, der jüngere aus dem US-Katalog auch nicht. */
  serie('https://www.crunchyroll.com/de/weg', 'WEG', '2026-10-01', 'Weg', 'WEG1'),
  serie(CR('WEG1'), 'WEG', '2026-11-01', 'Weg', 'WEG1', { nichtVerfuegbar: true }),
  serie(CR('WEG2'), 'WEG', '2026-12-01', 'Weg', 'WEG2', { katalog: 'us' }),
  /* Umgekehrt: der jüngste deutsche Abruf ist gut. */
  serie(CR('DA1'), 'DA', '2026-10-01', 'Da', 'DA1', { nichtVerfuegbar: true }),
  serie(CR('DA2'), 'DA', '2026-11-01', 'Da', 'DA1'),
  /* Der jüngste Abruf steht in der Mitte und meldet die Seite als fehlend. */
  serie(CR('MITTE1'), 'MITTE', '2026-10-01', 'Mitte', 'MITTE1'),
  serie(CR('MITTE2'), 'MITTE', '2026-12-01', 'Mitte', 'MITTE1', { nichtVerfuegbar: true }),
  serie(CR('MITTE3'), 'MITTE', '2026-11-01', 'Mitte', 'MITTE1'),
  serie('https://www.crunchyroll.com/de/exile', 'EXILE', '2026-11-01', 'Exile', 'X1'),
]
const befund = (seriesId: string, herkunft = 'video') => ({ herkunft, dub: true, seriesId, geprueftAm: '2026-12-14' })
const offene = {
  [CR('NULL1')]: befund('GATE'),
  'https://www.crunchyroll.com/de/watch/NULL1/link-slug': befund('GATE'),
  [CR('TOT1')]: { herkunft: 'tot', geprueftAm: '2026-11-30', grund: 'Videokennung TOT1 gibt es nicht mehr' },
  [CR('TOT2')]: { herkunft: 'tot', seriesId: 'GRIM' },
  [CR('EINS1')]: befund('TAKA'),
  [CR('WEG1')]: befund('WEG'),
  [CR('DA1')]: befund('DA'),
  [CR('MITTE1')]: befund('MITTE'),
  [CR('OHNE1')]: { herkunft: 'video', dub: true },
  [CR('FREMD1')]: befund('GATE'),
  'https://www.crunchyroll.com/de/reihe-850036': { herkunft: 'tot' },
}

const weg = (url: string, platform = 'crunchyroll') => ({ platform, url, zugang: 'abo', dub: true, dubBeleg: 'katalog@2026-11-30' })
const titel = (id: number, name: string, wege: object[], mehr: object = {}) =>
  ({ id, titleDe: name, format: 'TV', episodes: 12, streams: wege, ...mehr }) as unknown as Title

/* `grundlagen.ts` liest diese Datei beim Laden. */
mkdirSync(join(kulisse, 'data'), { recursive: true })
writeFileSync(join(kulisse, 'data', 'kino-ankuendigungen.yaml'), '')

try {
  const { crFolgenwege, bereinigeCrFolgenwege } = await import('./lib/cr-folgenweg.ts')
  const { NUR_DIESER_TITEL } = await import('./bau/grundlagen.ts')
  const lauf = (t: Title) => crFolgenwege([t], offene, serien, '2026-12-24')
  const urls = (t: Title) => t.streams.map((s) => s.url)

  const gate = titel(900001, 'Steins;Gate 0', [weg(CR('NULL1'))])
  const ersetzt = lauf(gate)
  erwarte('Folge mit passendem Block: Reihe, Urteil, Beleg und Zugang bleiben', gate.streams, [weg(REIHE)])
  erwarte('der Austausch ist gezählt', ersetzt, { ersetzt: [{ titleId: 900001, von: CR('NULL1'), nach: REIHE }], entfernt: [] })

  const slug = titel(900002, 'Steins;Gate 0', [weg('https://www.crunchyroll.com/de/watch/NULL1/link-slug')])
  lauf(slug)
  erwarte('Adresse mit /de/ und Slug-Anhang wird erkannt', urls(slug), [REIHE])

  const tot = titel(900003, 'Grimgar', [weg(CR('TOT1')), weg(CR('TOT1'), 'primevideo')])
  const totE = lauf(tot)
  erwarte('tot: nur der Crunchyroll-Weg fällt', tot.streams.map((s) => s.platform), ['primevideo'])
  erwarte('tot: Eintrag mit Grund des Sammlers', totE.entfernt, [
    { titleId: 900003, titel: 'Grimgar', plattform: 'crunchyroll', url: CR('TOT1'), seriesId: null, grund: 'Videokennung TOT1 gibt es nicht mehr', geprueftAm: '2026-11-30', entferntAm: '2026-12-24', letzterWeg: false },
  ])
  const allein = titel(900004, 'Grimgar', [weg(CR('TOT2'))])
  const alleinE = lauf(allein).entfernt[0]
  erwarte('tot ohne Grund: letzter Weg, Ersatzwortlaut, kein Prüftag', [alleinE?.letzterWeg, alleinE?.grund, alleinE?.geprueftAm, alleinE?.seriesId], [true, 'Adresse führt ins Leere (fetch-crunchyroll-offene)', null, 'GRIM'])
  const namenlos = { id: 900006, format: 'TV', episodes: 12, streams: [weg(CR('TOT1'))] } as unknown as Title
  erwarte('ohne jeden Namen nennt der Eintrag die Kennung', lauf(namenlos).entfernt[0]?.titel, '900006')

  const staffel = titel(900005, 'Takagi-san: Staffel 2', [weg(CR('EINS1'))])
  const staffelE = lauf(staffel)
  erwarte('Folge aus Staffel 1 an Staffel 2: entfernt', urls(staffel), [])
  erwarte('Grund gilt nur diesem Titel, Staffel 1 behält die Adresse', [NUR_DIESER_TITEL.test(staffelE.entfernt[0]?.grund ?? ''), staffelE.entfernt[0]?.seriesId], [true, 'TAKA'])

  const bleibt: [string, Title][] = [
    ['Film', titel(900010, 'Grimgar', [weg(CR('TOT1'))], { format: 'MOVIE' })],
    ['eine Folge', titel(900011, 'Grimgar', [weg(CR('TOT1'))], { format: 'SPECIAL', episodes: 1 })],
    ['Folgenzahl unbekannt', titel(900012, 'Grimgar', [weg(CR('TOT1'))], { episodes: undefined })],
    ['andere Plattform', titel(900013, 'Grimgar', [weg(CR('TOT1'), 'primevideo')])],
    ['alte Adresse ohne /watch/', titel(900014, 'Grimgar', [weg('https://www.crunchyroll.com/de/reihe-850036')])],
    ['unbekannte Folge', titel(900015, 'Steins;Gate 0', [weg(CR('NIX1'))])],
    ['ohne Serienkennung', titel(900016, 'Steins;Gate 0', [weg(CR('OHNE1'))])],
    ['Reihe zuletzt nicht verfügbar', titel(900017, 'Weg', [weg(CR('WEG1'))])],
    ['jüngster Abruf in der Mitte nicht verfügbar', titel(900023, 'Mitte', [weg(CR('MITTE1'))])],
    ['kein Block der Folge passt zum Titel', titel(900018, 'Steins;Gate 0', [weg(CR('FREMD1'))])],
    ['Film-Titel zur Folge passt zu keinem Block', titel(900019, 'Anderes Werk', [weg(CR('NULL1'))])],
  ]
  for (const [name, t] of bleibt) {
    const vorher = JSON.stringify(t.streams)
    const e = lauf(t)
    erwarte(`bleibt: ${name}`, [JSON.stringify(t.streams), e.ersetzt.length + e.entfernt.length], [vorher, 0])
  }

  const da = titel(900020, 'Da', [weg(CR('DA1'))])
  lauf(da)
  erwarte('jüngster Abruf gut, Reihe ohne bekannten Kurznamen', urls(da), ['https://www.crunchyroll.com/de/series/DA'])

  const doppelt = titel(900021, 'Steins;Gate 0', [weg('https://www.crunchyroll.com/de/series/GATE'), weg(CR('NULL1')), weg(REIHE, 'adn')])
  const doppeltE = lauf(doppelt)
  erwarte('Reihenweg schon da: nur der Folgenweg fällt', [urls(doppelt), doppeltE.ersetzt.length], [['https://www.crunchyroll.com/de/series/GATE', REIHE], 1])
  const fremdeReihe = titel(900022, 'Steins;Gate 0', [weg('https://www.crunchyroll.com/de/series/ANDERS'), weg(REIHE, 'adn'), weg(CR('NULL1'))])
  lauf(fremdeReihe)
  erwarte('andere Reihe oder andere Plattform zählt nicht als schon da', urls(fremdeReihe), ['https://www.crunchyroll.com/de/series/ANDERS', REIHE, REIHE])

  /* Ohne die Dateien läuft Schritt 13 weiter und ändert nichts. */
  const leer = [titel(900033, 'Grimgar', [weg(CR('TOT1'))])]
  const still = console.log
  console.log = () => {}
  bereinigeCrFolgenwege(leer, [])
  console.log = still
  erwarte('ohne data/-Dateien bleibt der Weg', urls(leer[0]!), [CR('TOT1')])

  /* Schritt 13 liest beide Dateien und merkt die Entfernung. */
  writeFileSync(join(kulisse, 'data', 'crunchyroll-offene.json'), JSON.stringify(offene))
  writeFileSync(join(kulisse, 'data', 'crunchyroll-dub.json'), JSON.stringify({ serien }))
  const bau = [titel(900030, 'Steins;Gate 0', [weg(CR('NULL1'))]), titel(900031, 'Grimgar', [weg(CR('TOT1'))]), titel(900032, 'Takagi-san: Staffel 2', [weg(CR('EINS1'))])]
  const gemerkt = [{ titleId: 1 } as EntfernterVerweis]
  const zeilen: string[] = []
  const altLog = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  bereinigeCrFolgenwege(bau, gemerkt)
  console.log = altLog
  erwarte('Bau: ersetzt und entfernt', bau.map(urls), [[REIHE], [], []])
  erwarte('Bau: Entfernungen im Gedächtnis, Vorhandenes bleibt', gemerkt.map((g) => g.titleId), [1, 900031, 900032])
  erwarte('Bau: Entfernt-Tag ist ein Datum (die Sperrfrist hängt daran)', /^\d{4}-\d{2}-\d{2}$/.test(String(gemerkt[1]?.entferntAm)), true)
  erwarte('Bau: Zahlen und jeder Fall im Protokoll', [zeilen.some((z) => z.includes('1 durch die Reihe ersetzt, 2 entfernt')), [900030, 900031, 900032].every((id) => zeilen.some((z) => z.includes(`${id}: `)))], [true, true])

  /* Bezugswege (watchLinks): die Reihe zur Folge nennt die Rohantwort, die Staffelnamen beide Dateien. */
  const roh = join(kulisse, 'data', 'crunchyroll-raw')
  mkdirSync(roh)
  const lege = (datei: string, inhalt: unknown) => writeFileSync(join(roh, datei), gzipSync(JSON.stringify(inhalt)))
  lege('EXILE.de.json.gz', { seriesId: 'EXILE', seasons: { items: [{ title: 'Exile -Fam-' }] }, episodes: { s2: { items: [{ id: 'FAMJA', versions: [{ guid: 'FAMJA' }, { guid: 'FAMEN' }] }] } } })
  lege('EXILE.json.gz', { seriesId: 'EXILE', seasons: { data: [{ title: 'Exile' }] }, episodes: {} })
  lege('OSEI.json.gz', { seriesId: 'OSEI', seasons: { data: [{ title: 'Osei' }] }, episodes: { s1: { data: [{ id: 'OSEI1' }] } } })
  lege('FILM.de.json.gz', { seriesId: 'FREMDE', seasons: { items: [{ title: 'Ganz anders' }] }, episodes: { s1: { items: [{ id: 'ANDERS1' }] } } })
  writeFileSync(join(roh, 'KAPUTT.json.gz'), 'kein gzip')
  const bezug = (url: string) => ({ name: 'Crunchyroll', url, kind: 'stream', zugang: 'abo' })
  const amazon = bezug('https://www.amazon.de/dp/B000000000')
  const mit = (id: number, name: string, links: object[], mehr: object = {}) => titel(id, name, [], { watchLinks: links, ...mehr })
  const jw = [
    mit(900040, 'Exile', [bezug(CR('FAMEN')), amazon]),
    mit(900041, 'Osei', [bezug(CR('OSEI1'))]),
    mit(900042, 'Osei', [bezug(CR('OSEI1'))], { streams: [weg('https://www.crunchyroll.com/de/series/OSEI')] }),
    mit(900043, 'Anderes Werk', [bezug(CR('ANDERS1'))]),
    mit(900044, 'Orange', [bezug(CR('UNBEKANNT1'))]),
    mit(900045, 'Grimgar', [bezug(CR('TOT1'))]),
    mit(900046, 'Osei', [bezug(CR('OSEI1'))], { format: 'MOVIE' }),
    mit(900047, 'Osei', [bezug(CR('OSEI1'))], { episodes: 1 }),
    mit(900048, 'Grimgar', [bezug(CR('TOT1')), amazon], { streams: [weg(REIHE, 'adn')] }),
    titel(900049, 'Grimgar', []),
    mit(900050, 'Osei', []),
    mit(900051, 'Grimgar', [bezug(CR('TOT1'))], { streams: [weg(REIHE, 'adn')] }),
  ]
  const vorherFilm = JSON.stringify([jw[6]!.watchLinks, jw[7]!.watchLinks])
  const jwGemerkt: EntfernterVerweis[] = []
  const jwZeilen: string[] = []
  const altWarn = console.warn
  console.warn = (...a: unknown[]) => void jwZeilen.push(a.join(' '))
  console.log = (...a: unknown[]) => void jwZeilen.push(a.join(' '))
  bereinigeCrFolgenwege(jw, jwGemerkt)
  console.log = altLog
  console.warn = altWarn
  const links = (t: Title) => t.watchLinks?.map((w) => w.url)
  const EXILE = 'https://www.crunchyroll.com/de/series/EXILE/exile'
  const OSEI = 'https://www.crunchyroll.com/de/series/OSEI'
  erwarte('Bezugsweg: englische Folge der zweiten Staffel wird die Reihe (Staffelname aus der zweiten Datei), Amazon bleibt', jw[0]!.watchLinks, [bezug(EXILE), amazon])
  erwarte('Bezugsweg: zweiter Titel, Rohantwort mit data[]', links(jw[1]!), [OSEI])
  erwarte('Bezugsweg: Reihe schon als Stream da, der Folgenlink fällt samt leerer Liste', ['watchLinks' in jw[2]!, urls(jw[2]!)], [false, [OSEI]])
  erwarte('Bezugsweg: keine Staffel der Reihe passt, der Link bleibt', links(jw[3]!), [CR('ANDERS1')])
  erwarte('Bezugsweg: ohne Rohantwort bleibt der Link', links(jw[4]!), [CR('UNBEKANNT1')])
  erwarte('Bezugsweg: tot wird entfernt', ['watchLinks' in jw[5]!, links(jw[8]!)], [false, [amazon.url]])
  erwarte('Bezugsweg: eine schon leere Liste bleibt stehen', jw[10]!.watchLinks, [])
  erwarte('Bezugsweg: Film und Einzelfolge bleiben', JSON.stringify([jw[6]!.watchLinks, jw[7]!.watchLinks]), vorherFilm)
  erwarte('Bezugsweg: Entfernungen im Gedächtnis, letzter Weg nur ohne Rest', jwGemerkt.map((g) => [g.titleId, g.letzterWeg]), [[900045, true], [900048, false], [900051, false]])
  const tot900045 = jwGemerkt[0]!
  erwarte('Bezugsweg: der Eintrag zum toten Link ist vollständig', { ...tot900045, entferntAm: /^\d{4}-\d{2}-\d{2}$/.test(tot900045.entferntAm!) }, { titleId: 900045, titel: 'Grimgar', plattform: 'crunchyroll', url: CR('TOT1'), seriesId: null, grund: 'Videokennung TOT1 gibt es nicht mehr', geprueftAm: '2026-11-30', entferntAm: true, letzterWeg: true })
  erwarte('Bezugsweg: das Protokoll nennt alte und neue Adresse', jwZeilen.some((z) => z.includes(`900041: ${CR('OSEI1')} → ${OSEI}`)), true)
  const { rohReihenDerFolgen, crFolgenwegeBezug, bezugsFolgen } = await import('./lib/cr-folgenweg-bezug.ts')
  console.warn = () => {}
  const gefunden = rohReihenDerFolgen(new Set(['OSEI1', 'FAMEN']), roh)
  console.warn = altWarn
  erwarte('Rohantworten: nur die gefragten Kennungen', [...gefunden.keys()].sort(), ['FAMEN', 'OSEI1'])
  erwarte('Rohantworten: fehlender Ordner ergibt nichts', rohReihenDerFolgen(new Set(['OSEI1']), join(kulisse, 'gibt-es-nicht')).size, 0)
  erwarte('bezugsFolgen: nur /watch/-Kennungen von Serien, je einmal', [...bezugsFolgen([mit(1, 'A', [bezug(CR('K1')), amazon]), mit(2, 'B', [bezug(CR('K1')), bezug(CR('K2'))]), mit(3, 'C', [bezug(CR('K3'))], { format: 'MOVIE' })])], ['K1', 'K2'])
  const nurTot = [mit(900052, 'Grimgar', [bezug(CR('TOT2'))])]
  const totBezug = crFolgenwegeBezug(nurTot, new Map(), offene, serien, '2026-12-24').entfernt[0]!
  erwarte('Bezugsweg tot ohne Grund: Serienkennung, Ersatzwortlaut, kein Prüftag, Tag des Laufs', [totBezug.seriesId, totBezug.grund, totBezug.geprueftAm, totBezug.entferntAm], ['GRIM', 'Adresse führt ins Leere (fetch-crunchyroll-offene)', null, '2026-12-24'])
  const namenlosJw = [{ id: 900053, format: 'TV', episodes: 12, streams: [], watchLinks: [bezug(CR('TOT1'))] } as unknown as Title]
  erwarte('Bezugsweg ohne jeden Namen nennt die Kennung', crFolgenwegeBezug(namenlosJw, new Map(), offene, serien, '2026-12-24').entfernt[0]?.titel, '900053')
  erwarte('Bezugsweg: unlesbare Rohdatei bricht nicht ab', jwZeilen.some((z) => z.includes('KAPUTT.json.gz')), true)
  erwarte('Bezugsweg: die Fälle stehen im Protokoll', [900040, 900041, 900042, 900045].every((id) => jwZeilen.some((z) => z.includes(`${id}: `))), true)

  /* Die Helfer, die Stream- und Bezugsweg-Regel teilen. */
  const { folgenKennung, mehrereFolgen, namenVon, reihenAdresse } = await import('./lib/cr-folgenweg.ts')
  erwarte('folgenKennung: nur /watch/-Adressen, auch mit /de/', [folgenKennung(CR('ABC1')), folgenKennung('https://www.crunchyroll.com/de/watch/ABC2/slug'), folgenKennung(REIHE)], ['ABC1', 'ABC2', undefined])
  erwarte('mehrereFolgen: Serie ja, Film und Einzelfolge nein', [mehrereFolgen(titel(1, 'A', [])), mehrereFolgen(titel(2, 'A', [], { format: 'MOVIE' })), mehrereFolgen(titel(3, 'A', [], { episodes: 1 }))], [true, false, false])
  erwarte('namenVon: deutsch, englisch, Romaji, ohne Lücken', namenVon(titel(4, 'A', [], { titleEn: 'B', titleRomaji: 'C' })), ['A', 'B', 'C'])
  erwarte('reihenAdresse: passender Block gibt die Reihe, fremder keine', [reihenAdresse(titel(5, 'Da', []), 'DA', new Set(['Da']), []), reihenAdresse(titel(6, 'Da', []), 'DA', new Set(['Nein']), [])], ['https://www.crunchyroll.com/de/series/DA', undefined])

  /* Verdrahtung: unbedingt, nach der Belegart (dub und dubBeleg stehen) und vor der Auslieferung. */
  const aufrufe = unbedingteAufrufe(readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8'), 'schreibeDatensatz')
  const stelle = (name: string) => aufrufe.find((a) => a.name === name)?.stelle ?? -1
  erwarte('13-schreiben ruft die Regel mit allen Titeln und dem Gedächtnis', aufrufe.find((a) => a.name === 'bereinigeCrFolgenwege')?.args.join('|'), 'allTitles|verweiseEntfernt')
  erwarte(
    '13-schreiben: nach der Belegart, vor der Auslieferung',
    stelle('kennzeichneBelegeAusDateien') >= 0 && stelle('bereinigeCrFolgenwege') > stelle('kennzeichneBelegeAusDateien') && stelle('bereinigeCrFolgenwege') < stelle('baueAuslieferung'),
    true,
  )
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-cr-folgenweg: ${fehler.length} von ${pruefungen} Prüfungen rot`)
  for (const f of fehler) console.error(`  ${f}`)
  process.exit(1)
}
console.log(`check-cr-folgenweg: ${pruefungen} Prüfungen grün`)
