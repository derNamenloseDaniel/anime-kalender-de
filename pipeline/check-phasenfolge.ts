/**
 * Zusicherung: **Die Phasenfolge `bauePhasenfolge` (bau/phasenfolge.ts) meldet eine Bilanz und bricht ab, wenn eine Phase
 * ihre Eingabe leer zurückgibt** (Bauer 2016, 25.10.2026: der Weg von `baueReleases` bis zum Schreibschritt war nur typgeprüft).
 * 1. Tabelle der Regel `bilanzFehler` (Werte hier fest eingetragen, auch Grenzfall 1 und fehlende Termine vor der Terminphase).
 * 2. Prozess: die echte Folge gegen einen Wegwerf-Ordner (`AK_ROOT`) mit einem Titel und einem kuratierten Termin liefert
 *    Titel, Releases und Termine und druckt die Bilanzzeilen; zeigt der kuratierte Eintrag auf einen unbekannten Titel,
 *    endet der Prozess mit der Meldung der Phase 05.
 *
 * Aufruf: npx tsx pipeline/check-phasenfolge.ts
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { bilanzFehler, bilanzZeile, type Bilanz } from './bau/phasen-bilanz.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info?: unknown): void {
  if (!ok) {
    fehler++
    console.error(`✖ ${name}: ${JSON.stringify(info)}`)
  }
}

const b = (titel: number, releases: number, events: number | undefined, kuratiert: number): Bilanz => ({ phase: 'x', titel, releases, events, kuratiert })
const TABELLE: [string, Bilanz, string | null][] = [
  ['alles gefüllt', b(3, 5, 7, 2), null],
  ['genau 1 überall', b(1, 1, 1, 1), null],
  ['keine Titel', b(0, 5, 7, 2), 'keine Titel'],
  ['kuratiert, aber keine Releases', b(3, 0, undefined, 2), '2 kuratierte Einträge, aber keine Releases'],
  ['nichts kuratiert, keine Releases', b(3, 0, undefined, 0), null],
  ['Releases ohne Termine', b(3, 5, 0, 2), '5 Releases, aber keine Termine'],
  ['genau 1 Release ohne Termine', b(3, 1, 0, 1), '1 Releases, aber keine Termine'],
  ['Termine vor der Terminphase noch offen', b(3, 5, undefined, 2), null],
]
for (const [name, bilanz, soll] of TABELLE) pruefe(`bilanzFehler: ${name}`, bilanzFehler(bilanz) === soll, bilanzFehler(bilanz))
pruefe('bilanzZeile: Termine offen als Strich', bilanzZeile(b(3, 5, undefined, 2)) === 'Bilanz x: 3 Titel, 5 Releases, - Termine (2 kuratiert)', bilanzZeile(b(3, 5, undefined, 2)))

const medium = {
  id: 900001,
  idMal: 900101,
  title: { romaji: 'Phasenfolge Probe', english: null, native: null },
  format: 'TV',
  status: 'RELEASING',
  episodes: 12,
  duration: 24,
  season: 'FALL',
  seasonYear: 2026,
  startDate: { year: 2026, month: 10, day: 3 },
  genres: ['Action'],
  tags: [],
  externalLinks: [],
  studios: { nodes: [] },
  coverImage: { large: null, extraLarge: null },
  bannerImage: null,
  averageScore: null,
  countryOfOrigin: 'JP',
  isAdult: false,
  description: null,
}
const KURATIERT =
  `- slug: phasenfolge-probe
  anilistId: 900001
  search: "Phasenfolge Probe"
  platform: crunchyroll
  releaseType: weekly
  schedule:
    firstEpisodeDate: "2026-10-03"
    estimated: true
  sources:
    - https://www.crunchyroll.com/de/news/seasonal-lineup/2026/9/15/crunchyroll-anime-lineup-herbst-2026
`
const TOT_PRUEFUNG = 'https://www.netflix.com/title/90000710'
const TOT_HAND = 'https://www.netflix.com/title/90000711'
const LEBT = 'https://www.netflix.com/title/90000712'
/** Ohne `schedule` überspringt `baueReleases` den Eintrag: Eingabe nicht leer, Ausgabe leer. */
const OHNE_TERMIN = KURATIERT.replace('  schedule:', '  zeitplan:').replace('    firstEpisodeDate:', '    erster:')

const PRIME_WEG = `- anilistId: 900001
  platform: primevideo
  url: https://www.amazon.de/gp/video/detail/B0PHASEN01
  dub: true
  available: true
  checkedAt: '2026-11-01'
`

/** Handdateien, die der Bau voraussetzt (ohne sie bricht er mit ENOENT ab). */
const HAND = ['kino-ankuendigungen.yaml', 'ohne-synchro-von-hand.yaml', 'ankuendigungen.yaml', 'anisearch-ids-hand.yaml', 'fanservice-urteil.yaml', 'shop-wege-falsches-ziel.yaml']
const wurzel = mkdtempSync(join(tmpdir(), 'phasenfolge-'))
function fahre(name: string, kuratiertYaml: string, umgebung: Record<string, string> = {}, belege = '', zusatz: Record<string, unknown> = {}) {
  const ordner = join(wurzel, name)
  mkdirSync(join(ordner, 'data', 'cache'), { recursive: true })
  mkdirSync(join(ordner, 'data', 'curated'), { recursive: true })
  for (const datei of HAND) copyFileSync(join(import.meta.dirname, '..', 'data', datei), join(ordner, 'data', datei))
  writeFileSync(join(ordner, 'data', 'cache', 'anilist-media.json'), JSON.stringify({ '900101': medium }))
  writeFileSync(join(ordner, 'data', 'curated', 'probe.yaml'), kuratiertYaml)
  /* Zwei Quellen von „tot“: die Linkprüfung kennt TOT_PRUEFUNG, ein Handbeleg „nicht verfügbar“ kennt TOT_HAND. */
  writeFileSync(join(ordner, 'data', 'link-check.json'), JSON.stringify({ [TOT_PRUEFUNG]: { status: 404, geprueftAm: '2026-11-01' } }))
  writeFileSync(join(ordner, 'data', 'dub-confirmed.yaml'), `- anilistId: 900001\n  platform: netflix\n  url: ${TOT_HAND}\n  available: false\n  checkedAt: '2026-11-01'\n${belege}`)
  /* Die Markierung eigener Werke läuft in der Folge mit: der Probetitel steht in der Handliste der Spin-offs. */
  writeFileSync(join(ordner, 'data', 'spinoff-von-hand.yaml'), '- ids: [900001]\n  grund: Probe\n  quelle: https://example.org/\n')
  mkdirSync(join(ordner, 'data', 'proposals'), { recursive: true })
  for (const [datei, inhalt] of Object.entries(zusatz)) writeFileSync(join(ordner, 'data', datei), JSON.stringify(inhalt))
  const bau = pathToFileURL(join(import.meta.dirname, 'bau')).href
  const skript = join(ordner, 'lauf.mts')
  writeFileSync(
    skript,
    `import { ladeQuellen } from '${bau}/01-quellen.ts'
import { bauePhasenfolge } from '${bau}/phasenfolge.ts'
import { festeUhr } from '${pathToFileURL(join(import.meta.dirname, '..', 'tools', 'feste-uhr.ts')).href}'
festeUhr('2026-12-28T10:00:00Z')
const e = bauePhasenfolge(ladeQuellen())
console.log('ERGEBNIS ' + JSON.stringify({ titel: e.titles.size, releases: e.releases.length, events: e.events.length, totPruefung: e.istTot('${TOT_PRUEFUNG}'), totHand: e.istTot('${TOT_HAND}'), lebt: e.istTot('${LEBT}'), eigenesWerk: e.titles.get(900001)?.eigenesWerk === true, plattformen: [e.releases[0]?.platform, ...e.events.map((x) => x.platform)], wochenstart: e.events.filter((x) => x.titleId === 900002).map((x) => x.date + ' ' + x.episode + '/' + x.episodeCount) }))
`,
  )
  return spawnSync(process.execPath, ['--import', 'tsx', skript], {
    env: { ...process.env, AK_ROOT: ordner, AK_PHASE_ZUSTAND: '', AK_PHASE_TITEL: '', ...umgebung },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
  })
}

try {
  const gut = fahre('gut', KURATIERT)
  const zeile = gut.stdout.split('\n').find((z) => z.startsWith('ERGEBNIS '))
  const ergebnis = zeile ? JSON.parse(zeile.slice(9)) : undefined
  pruefe('Folge mit Titel und Termin: Exit 0', gut.status === 0, { status: gut.status, stderr: gut.stderr.slice(-400) })
  pruefe('Folge liefert Titel, Releases und Termine', ergebnis?.titel === 1 && ergebnis.releases === 1 && ergebnis.events > 0, ergebnis)
  pruefe('Ergebnis trägt das Prädikat: nur laut Linkprüfung tote Adresse', ergebnis?.totPruefung === true, ergebnis)
  pruefe('Ergebnis trägt das Prädikat: nur laut Handbeleg tote Adresse', ergebnis?.totHand === true, ergebnis)
  pruefe('Ergebnis trägt das Prädikat: lebende Adresse ist nicht tot', ergebnis?.lebt === false, ergebnis)
  pruefe('Die Folge markiert eigene Werke aus der Handliste (Staffelzählung) und meldet es im Log', ergebnis?.eigenesWerk === true && gut.stdout.includes('1 eigene Werke markiert'), { ergebnis, log: gut.stdout.slice(-300) })
  pruefe('Bilanzzeile 05 gedruckt', gut.stdout.includes('Bilanz 05-releases: 1 Titel, 1 Releases, - Termine (1 kuratiert)'), gut.stdout.slice(-600))
  pruefe('Bilanzzeile 10 gedruckt', /Bilanz 10-komplettabwurf: 1 Titel, 1 Releases, [1-9]\d* Termine \(1 kuratiert\)/.test(gut.stdout), gut.stdout.slice(-600))
  const rueckweg = fahre('rueckweg', KURATIERT, { REIHEN_QUELLE: 'anilist' })
  const rueckZeile = rueckweg.stdout.split('\n').find((z) => z.startsWith('ERGEBNIS '))
  pruefe('Rückweg REIHEN_QUELLE=anilist markiert eigene Werke ebenfalls', rueckweg.status === 0 && !!rueckZeile && JSON.parse(rueckZeile.slice(9)).eigenesWerk === true, { status: rueckweg.status, log: rueckweg.stdout.slice(-300) })

  /* Der Abschluss macht aus Aniverse den Prime-Kanal; die Termine sind da schon ausgerollt und ziehen nach (27.12.2026). */
  const kanal = fahre('kanal', KURATIERT.replace('platform: crunchyroll', 'platform: aniverse').replace('    estimated: true\n', ''), {}, PRIME_WEG)
  const kanalZeile = kanal.stdout.split('\n').find((z) => z.startsWith('ERGEBNIS '))
  const plattformen: string[] = kanalZeile ? JSON.parse(kanalZeile.slice(9)).plattformen : []
  pruefe('Aniverse mit Prime-Seite: Release und alle Termine nennen Prime', plattformen.length > 2 && plattformen.every((x) => x === 'primevideo'), { plattformen, stderr: kanal.stderr.slice(-300) })

  /* Ein gemeldeter Wochenstart ohne AniList-Zahl bekommt in der Folge aniSearchs vorläufige (28.12.2026, Bride of the Barrier Master); die Handreihe bleibt. */
  const zweites = { ...medium, id: 900002, idMal: 900102, title: { romaji: 'Wochenstart Probe', english: null, native: null }, episodes: null, seasonYear: 2027, season: 'WINTER', startDate: { year: 2027, month: 1, day: 6 }, status: 'NOT_YET_RELEASED' }
  const guide = { articleTitle: 'Netflix: Alle Anime-Neuzugänge im Januar 2027', articleUrl: 'https://www.anime2you.de/news/900002/probe/', publishedAt: '2026-12-21', category: 'streaming', platforms: ['netflix'], dates: [], dub: 'unklar', sammel: [{ titel: 'Wochenstart Probe', datum: '2027-01-06', deutsch: true, woechentlich: true, stream: ['Netflix'] }] }
  const start = fahre('wochenstart', KURATIERT, {}, '', {
    'cache/anilist-media.json': { '900101': medium, '900102': zweites },
    'proposals/anime2you.json': { proposals: [guide] },
    'anisearch.json': { 900002: { anisearchId: 801, info: { episodes: 3, episodesEstimated: true } } },
  })
  const startZeile = start.stdout.split('\n').find((z) => z.startsWith('ERGEBNIS '))
  const termine: string[] = startZeile ? JSON.parse(startZeile.slice(9)).wochenstart : []
  pruefe('Wochenstart aus der Meldung läuft mit aniSearchs Zahl weiter', termine.join() === '2027-01-06 1/3,2027-01-13 2/3,2027-01-20 3/3', { termine, stderr: start.stderr.slice(-400) })

  const leer = fahre('leer', OHNE_TERMIN)
  pruefe('Kuratierter Eintrag ohne Titel: Prozess endet mit Fehler', leer.status !== 0 && !leer.stdout.includes('ERGEBNIS'), { status: leer.status })
  pruefe('… mit der Meldung der Phase 05', leer.stderr.includes('Phase 05-releases lieferte leer: 1 kuratierte Einträge, aber keine Releases'), leer.stderr.slice(-500))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) process.exit(1)
console.log('✔ Phasenfolge: 8 Tabellenfälle, Strichzeile, Lauf mit Titel/Termin (Bilanz 05 und 10), Lauf mit leerer Phase 05 bricht ab')
