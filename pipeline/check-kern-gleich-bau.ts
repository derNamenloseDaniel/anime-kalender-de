/**
 * Kern gleich Bestand am echten Bauschritt (25.12.2026): Phase 13 (`schreibeDatensatz`) läuft je Fall als eigener Prozess gegen eine Kulisse unter
 * `os.tmpdir()` (`AK_ROOT`), nie gegen das Repo; Kennungen ab 900000.
 *
 *  - Ursache: Titel ohne Weg bekommen ihn erst in `13-3-listen.ts` (TMDB-Anbieter plus MOTN-Adresse), der Kern steht da schon. Er muss ihn trotzdem tragen.
 *  - Die Handlung der Cartoons wandert aus `cartoons.json` und damit aus dem Kern nach `synopses/c<n>.json` (26.12.2026).
 *  - Wächter: Ein Schritt, der nach dem Angleichen noch an `titles.json` oder `cartoons.json` schreibt, bricht den Bau ab, bevor `woche.json` aus dem Kern
 *    geschnitten wird. Den späten Schritt spielt `tools/kennungen-erzeugen.mjs` der Kulisse: Phase 13-6 startet ihn als letzten Fremdprozess.
 *
 * Aufruf: `npx tsx pipeline/check-kern-gleich-bau.ts`. Läuft in `check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { festeUhr } from '../tools/feste-uhr.ts'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { DataMeta, Release, Title } from '../shared/types.ts'

const REPO = join(import.meta.dirname, '..')
/** Leere Dateien in data/, die die Phasen beim Laden ohne Rückfall lesen. */
const STUBS = ['offizielle-meldungen.yaml', 'ankuendigungen.yaml', 'ohne-synchro-von-hand.yaml', 'anisearch-ids-hand.yaml', 'folgen-hinweise.yaml', 'fanservice-urteil.yaml', 'synchron-forum-treffer.yaml', 'kino-ankuendigungen.yaml']
const CARTOON = -900405
/** Ein Cartoon, der als Anime 900402 geführt wird: Er verlässt `cartoons.json`, also bekommt er auch keine Gruppendatei (`c22.json`). */
const ZWILLING = -900406
/** Zwei Titel mit spätem Weg, zwei mit Weg von Anfang an, je einer davon vorn und hinten. */
const SPAETER_WEG = [900401, 900404]

const titel = (id: number): Title =>
  ({ id, slug: `titel-${id}`, format: 'TV', titleDe: `T${id}`, jpYear: 2026, episodes: 12, streams: SPAETER_WEG.includes(id) ? [] : [{ platform: 'netflix', url: `https://www.netflix.com/title/${id}`, dub: true }] }) as unknown as Title
/** Eine Disc-Box bringt den Titel in den Kern, ohne selbst einen Weg zu geben. */
const disc = (id: number): Release =>
  ({ slug: `auto-${id}-disc`, titleId: id, name: `T${id}`, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2027-01-29' }, year: 2027, automatisch: true, sources: ['https://x.example/'] }) as unknown as Release

/** Im Kindprozess: die echte Phase 13 in der Kulisse (cwd und `AK_ROOT`). */
async function baue(): Promise<void> {
  festeUhr('2026-12-25T10:00:00Z')
  const alle = [900401, 900402, 900403, 900404].map(titel)
  const { schreibeDatensatz } = await import('./bau/13-schreiben.ts')
  schreibeDatensatz({
    allTitles: alle,
    releases: [...alle.map((t) => t.id), CARTOON].map(disc),
    kanalJeAdresse: new Map(),
    motnTon: new Set(),
    anisearch: {},
    tmdbTitles: {},
    mitStimmen: new Set(),
    verschoben: [],
    ohneAngebot: [],
    verweiseEntfernt: [],
    titles: new Map(alle.map((t) => [t.id, t])),
    jpStartAnzeige: new Map(),
    events: [],
    istTot: () => false,
    suchOffen: [],
    meta: { generatedAt: '2026-12-11T00:00:00Z', titleCount: 4, belegtCount: 2, releaseCount: 0, eventCount: 0, genres: [], keywords: [], platforms: [], providers: [], years: [], attribution: [] } as unknown as DataMeta,
  })
  console.log('Phase 13 fertig')
}

type Zeilen = (Title & { tr?: number })[]
interface Lauf {
  status: number | null
  aus: string
  /** Die ausgelieferten Dateien, soweit geschrieben. */
  lies: (datei: string) => Zeilen
  dateien: (ordner: string) => string[]
  woche: boolean
}

/** Baut in einer frischen Kulisse; `spaet` ist der Quelltext des späten Schritts, der `titles.json`/`cartoons.json` noch ändert, `spaeteWege` die Titel mit Adresse im MOTN-Archiv. */
function lauf(wurzel: string, spaet = '', spaeteWege = SPAETER_WEG): Lauf {
  const aus = join(wurzel, 'public', 'data')
  for (const ordner of [join(wurzel, 'data', 'curated'), aus, join(wurzel, 'tools')]) mkdirSync(ordner, { recursive: true })
  for (const d of STUBS) writeFileSync(join(wurzel, 'data', d), '')
  writeFileSync(join(aus, 'cartoons.json'), JSON.stringify([{ id: CARTOON, slug: 'cartoon', titleDe: 'Cartoon', format: 'TV', jpYear: 2026, genres: [], keywords: [], streams: [], westlich: true, dubConfidence: 'low', synopsis: 'Text des Cartoons.', tmdbId: -CARTOON }, { id: ZWILLING, slug: 'zwilling', titleDe: 'T900402', format: 'TV', jpYear: 2026, episodes: 12, genres: [], keywords: [], streams: [], westlich: true, synopsis: 'Text des Zwillings.', tmdbId: -ZWILLING }]))
  writeFileSync(join(wurzel, 'data', 'cartoon-umzug.json'), JSON.stringify([[ZWILLING, 900402]]))
  mkdirSync(join(aus, 'synopses'))
  for (const datei of ['c30.json', '30.json']) writeFileSync(join(aus, 'synopses', datei), '{"x":{"de":"alter Stand"}}')
  const shows = Object.fromEntries(SPAETER_WEG.map((id) => [`tv/${id}`, { imdbId: `tt${id}` }]))
  writeFileSync(join(wurzel, 'data', 'motn.json'), JSON.stringify({ shows: {}, tmdb: shows }))
  writeFileSync(join(wurzel, 'data', 'motn-links.json'), JSON.stringify({ links: Object.fromEntries(spaeteWege.map((id) => [`tt${id}`, { netflix: `https://www.netflix.com/title/${id}` }])) }))
  writeFileSync(join(wurzel, 'data', 'tmdb-titles.json'), JSON.stringify(Object.fromEntries(SPAETER_WEG.map((id) => [id, { tmdbId: id, kind: 'tv', providers: ['netflix'] }]))).replace('{', '{"900402":{"tmdbId":900406,"kind":"tv"},'))
  writeFileSync(join(wurzel, 'tools', 'kennungen-erzeugen.mjs'), spaet && `import { readFileSync, writeFileSync } from 'node:fs'
const aendere = (datei, id, wie) => { const alle = JSON.parse(readFileSync('public/data/' + datei, 'utf8')); wie(alle.find((t) => t.id === id)); writeFileSync('public/data/' + datei, JSON.stringify(alle)) }
${spaet}
`)
  const r = spawnSync(process.execPath, ['--import', join(REPO, 'node_modules', 'tsx', 'dist', 'loader.mjs'), fileURLToPath(import.meta.url), 'baue'], { cwd: wurzel, encoding: 'utf8', timeout: 60_000, env: { ...process.env, AK_ROOT: wurzel, BAU_VERGLEICH: '' } })
  return { status: r.status, aus: `${r.stdout}\n${r.stderr}`, lies: (datei) => JSON.parse(readFileSync(join(aus, datei), 'utf8')) as Zeilen, dateien: (ordner) => readdirSync(join(aus, ordner)).sort(), woche: existsSync(join(aus, 'woche.json')) }
}

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${typeof gefunden === 'string' ? gefunden : JSON.stringify(gefunden)}`)
}

function pruefeAlles(neueWurzel: () => string): void {
  const netz = (zeilen: Zeilen, id: number) => zeilen.find((t) => t.id === id)?.streams?.map((s) => s.url).join()

  console.log('\nUrsache: später Weg')
  const gut = lauf(neueWurzel())
  pruefe('Phase 13 läuft durch', gut.status === 0 && gut.aus.includes('Phase 13 fertig') && gut.woche, gut.aus.slice(-1500))
  if (gut.status === 0) {
    const [voll, kern] = [gut.lies('titles.json'), gut.lies('titles-core.json')]
    pruefe('Kulisse: titles.json trägt den späten Weg an 900401 und 900404', SPAETER_WEG.every((id) => netz(voll, id) === `https://www.netflix.com/title/${id}`), voll)
    pruefe('der Kern trägt ihn ebenfalls, an beiden Titeln', SPAETER_WEG.every((id) => netz(kern, id) === `https://www.netflix.com/title/${id}`), kern.map((t) => [t.id, t.streams]))
    pruefe('alle fünf Zeilen stehen im Kern, der Cartoon bleibt', kern.map((t) => t.id).join() === `900401,900402,900403,900404,${CARTOON}`, kern.map((t) => t.id))
    pruefe('gewollte Abweichung: der Rang steht im Bestand, nicht im Kern, und bricht nichts ab', voll.every((t) => t.tr !== undefined) && kern.every((t) => t.tr === undefined), [voll[0], kern[0]])
    pruefe('das Protokoll nennt die angeglichenen und die geprüften Zeilen', gut.aus.includes('3 Kernzeile(n) auf den Stand der Auslieferung gebracht') && gut.aus.includes('Kern gleich Bestand: 5 Zeilen geprüft'), gut.aus.slice(-600))
  }
  /* 900405 % 32 = 21 */
  const handlung = gut.lies('synopses/c21.json') as unknown
  pruefe('Handlung des Cartoons: in synopses/c21.json mit Quelle, nicht in cartoons.json und nicht im Kern', JSON.stringify(handlung) === JSON.stringify({ [CARTOON]: { de: 'Text des Cartoons.', deSource: { name: 'themoviedb.org', url: `https://www.themoviedb.org/tv/${-CARTOON}` } } }) && [...gut.lies('cartoons.json'), ...gut.lies('titles-core.json')].every((t) => !('synopsis' in t)), handlung)
  pruefe('alte Gruppendateien beider Sorten sind weg, der umgezogene Cartoon hat keine', gut.dateien('synopses').join() === 'c21.json', gut.dateien('synopses'))
  const still = lauf(neueWurzel(), '', [])
  pruefe('ohne späte Änderung: nur der Cartoon angeglichen (seine Handlung wandert), der Bau läuft durch', still.status === 0 && still.aus.includes('1 Kernzeile(n) auf den Stand') && still.aus.includes('Kern gleich Bestand: 5 Zeilen geprüft'), still.aus.slice(-800))

  console.log('\nWächter: ein später Schritt schreibt noch an den Bestand')
  const spaet = lauf(neueWurzel(), `aendere('titles.json', 900402, (t) => { t.neuesFeld = 'spaet' })
aendere('titles.json', 900403, (t) => { t.episodes = 24 })
aendere('cartoons.json', ${CARTOON}, (t) => { t.score = 80 })`)
  pruefe('der Bau bricht mit Exit 1 ab, vor woche.json', spaet.status === 1 && !spaet.aus.includes('Phase 13 fertig') && !spaet.woche, [spaet.status, spaet.woche, spaet.aus.slice(-800)])
  pruefe('neues Feld: Kennung, Feld und beide Werte', spaet.aus.includes('✖ Titel 900402: Feld „neuesFeld“ in titles-core.json weicht vom Bestand ab: fehlt statt "spaet"'), spaet.aus.slice(-800))
  pruefe('veralteter Wert: Kennung, Feld und beide Werte', spaet.aus.includes('✖ Titel 900403: Feld „episodes“ in titles-core.json weicht vom Bestand ab: 12 statt 24'), spaet.aus.slice(-800))
  pruefe('auch der Cartoon mit Termin', spaet.aus.includes(`✖ Titel ${CARTOON}: Feld „score“ in titles-core.json weicht vom Bestand ab: fehlt statt 80`), spaet.aus.slice(-800))
  pruefe('genau drei Abweichungen', spaet.aus.includes('\n3 Abweichung(en) zwischen Kern und Bestand — Bau abgebrochen.'), spaet.aus.slice(-800))
  const marken = liesMarken(spaet.aus).map((m: { titleId: number }) => m.titleId)
  pruefe('Marken zum Zurückhalten für beide Anime', marken.join() === '900402,900403', marken)
}

if (process.argv[2] === 'baue') await baue()
else {
  const wurzeln: string[] = []
  try {
    pruefeAlles(() => {
      const w = mkdtempSync(join(tmpdir(), 'kern-gleich-'))
      wurzeln.push(w)
      return w
    })
  } finally {
    for (const w of wurzeln) rmSync(w, { recursive: true, force: true })
  }
  if (verletzt > 0) process.exit(1)
  console.log('\nKern gleich Bestand: Phase 13 gleicht an und bricht bei späten Änderungen ab.')
}
