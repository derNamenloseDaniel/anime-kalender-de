/**
 * Die Erwartung „Vorstaffel bei <Anbieter> auf Deutsch“ (`ankuendigung.erwartet`) steht auch im Kern. Der Kern geht im Browser vor
 * (`loadAllTitles`); fehlte sie dort, fehlte im Titelpanel der Link (24.12.2026, 220622). Hier läuft die echte Phase 13 gegen eine Kulisse
 * unter `os.tmpdir()` (`AK_ROOT`), nie gegen das Repo; Kennungen ab 900000, je Rolle zwei Glieder. Läuft in `check:logic`.
 *
 * Aufruf: `npx tsx pipeline/check-kern-erwartet.ts`
 */
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DataMeta, Release, Title } from '../shared/types.ts'

const REPO = join(import.meta.dirname, '..')
/** Leere Dateien in data/, die die Phasen beim Laden ohne Rückfall lesen. */
const STUBS = ['offizielle-meldungen.yaml', 'ohne-synchro-von-hand.yaml', 'anisearch-ids-hand.yaml', 'folgen-hinweise.yaml', 'fanservice-urteil.yaml', 'synchron-forum-treffer.yaml', 'kino-ankuendigungen.yaml']

const start = process.cwd()
const wurzel = mkdtempSync(join(tmpdir(), 'kern-erwartet-'))
process.env.AK_ROOT = wurzel

const titel = (id: number, franchiseId: number, jpYear: number, streams: object[] = []) =>
  ({ id, slug: `titel-${id}`, franchiseId, format: 'TV', titleDe: `T${id}`, jpYear, episodes: 12, streams }) as unknown as Title
const weg = (id: number, platform: string) => ({ platform, url: `https://www.example.org/${id}`, dub: true })
/** Eine Disc-Box bringt den Titel in den Kern, ohne selbst etwas über die Synchro beim Anbieter zu sagen. */
const disc = (t: Title) =>
  ({ slug: `auto-${t.id}-disc`, titleId: t.id, name: `T${t.id}`, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2027-01-29' }, year: 2027, automatisch: true, sources: ['https://x.example/'] }) as unknown as Release
const ankuendigung = (id: number, platform: string) =>
  `  - { anilistId: ${id}, titel: "T${id}", platform: ${platform}, omuAb: "2027-06-25", synchro: offen, stand: "2026-12-04", quellen: ["https://x.example/${id}"] }`

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

try {
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'tools'))
  copyFileSync(join(REPO, 'tools', 'kennungen-erzeugen.mjs'), join(wurzel, 'tools', 'kennungen-erzeugen.mjs'))
  process.chdir(wurzel) // Phase 13-6 startet tools/kennungen-erzeugen.mjs mit relativen Pfaden
  for (const d of STUBS) writeFileSync(join(wurzel, 'data', d), '')
  /* Zwei Reihen mit Vorstaffel auf Deutsch beim selben Anbieter, eine ohne Vorstaffel. */
  writeFileSync(join(wurzel, 'data', 'ankuendigungen.yaml'), ['eintraege:', ankuendigung(900202, 'netflix'), ankuendigung(900204, 'crunchyroll'), ankuendigung(900205, 'netflix'), ''].join('\n'))
  const alle = [
    titel(900201, 900301, 2025, [weg(900201, 'netflix')]),
    titel(900202, 900301, 2027),
    titel(900203, 900302, 2025, [weg(900203, 'crunchyroll')]),
    titel(900204, 900302, 2027),
    titel(900205, 900303, 2027),
  ]

  const { schreibeDatensatz } = await import('./bau/13-schreiben.ts')
  schreibeDatensatz({
    allTitles: alle,
    releases: alle.map(disc),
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
    meta: { generatedAt: '2026-12-11T00:00:00Z', titleCount: 5, belegtCount: 5, releaseCount: 0, eventCount: 0, genres: [], keywords: [], platforms: [], providers: [], years: [], attribution: [] } as unknown as DataMeta,
  })

  const lies = (datei: string) => JSON.parse(readFileSync(join(wurzel, 'public', 'data', datei), 'utf8')) as Title[]
  const von = (liste: Title[], id: number) => liste.find((t) => t.id === id)
  const voll = lies('titles.json')
  const kern = lies('titles-core.json')
  const vorstaffel = (liste: Title[], id: number) => von(liste, id)?.ankuendigung?.erwartet?.vorstaffelId
  pruefe('Kulisse: titles.json trägt die Erwartung für 900202 und 900204', vorstaffel(voll, 900202) === 900201 && vorstaffel(voll, 900204) === 900203, voll.map((t) => [t.id, t.ankuendigung]))
  pruefe('Kern: 900202 trägt die Erwartung aus der Auslieferung', vorstaffel(kern, 900202) === 900201, von(kern, 900202)?.ankuendigung)
  pruefe('Kern: 900204 ebenfalls (nicht nur die erste Zeile)', vorstaffel(kern, 900204) === 900203, von(kern, 900204)?.ankuendigung)
  pruefe('Kern: ohne Vorstaffel bleibt die Ankündigung ohne Erwartung', von(kern, 900205)?.ankuendigung?.omuAb === '2027-06-25' && vorstaffel(kern, 900205) === undefined, von(kern, 900205)?.ankuendigung)
  pruefe('Kern: Titel ohne Ankündigung bekommen keine, alle fünf Zeilen bleiben', !von(kern, 900201)?.ankuendigung && kern.length === 5, kern.map((t) => [t.id, t.ankuendigung]))
} finally {
  process.chdir(start)
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt > 0) process.exit(1)
console.log('Kern und Auslieferung nennen dieselbe Erwartung.')
