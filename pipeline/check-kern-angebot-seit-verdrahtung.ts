/**
 * Zusicherung (11.12.2026): Die Verdrahtung. `schreibeDatensatz` (Phase 13) ruft `gleicheKernAngebotSeitAn(slim)` auf, nachdem `schreibeListen`
 * „Im Angebot seit“ an `slim` gesetzt hat; fiele der Aufruf weg (oder bekäme er eine andere Liste), bliebe `titles-core.json` ohne die Angabe
 * (02.12.2026: 13 von 739 Kerntiteln), und `auslieferungsInvarianten` brächte den Bau erst am Ende zu Fall. `check-kern-angebot-seit.ts` prüft die
 * Funktion selbst, `check-kern-angebot-seit-lauf.ts` den Aufrufer der Invariante; hier läuft die echte Phase 13 gegen eine Kulisse unter
 * `os.tmpdir()` (`AK_ROOT`), nie gegen das Repo; Kennungen ab 900000. Zwei Titel mit Übernahme (MOTN-Angebot vor 2026: nur am Titel, kein Termin),
 * zwei ohne (kein TMDB-Verweis); alle vier haben nur einen Disc-Termin, damit sie im Kern stehen.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-kern-angebot-seit-verdrahtung.ts`
 */
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DataMeta, Release, Title } from '../shared/types.ts'

const REPO = join(import.meta.dirname, '..')
/** Leere Dateien in data/, die die Phasen beim Laden ohne Rückfall lesen. */
const STUBS = ['offizielle-meldungen.yaml', 'ankuendigungen.yaml', 'ohne-synchro-von-hand.yaml', 'anisearch-ids-hand.yaml', 'folgen-hinweise.yaml', 'fanservice-urteil.yaml', 'synchron-forum-treffer.yaml', 'kino-ankuendigungen.yaml']

const start = process.cwd()
const wurzel = mkdtempSync(join(tmpdir(), 'kern-angebot-seit-verdrahtung-'))
process.env.AK_ROOT = wurzel

const titel = (id: number) =>
  ({ id, slug: `titel-${id}`, franchiseId: 900097, format: 'TV', titleDe: `T${id}`, jpYear: 2026, episodes: 12, streams: [{ platform: 'netflix', url: `https://www.netflix.com/title/${id}`, dub: true }] }) as unknown as Title

/** Eine Disc-Box bringt den Titel in den Kern, ersetzt „Im Angebot seit“ aber nicht (`titelMitTermin`): genau der Zustand, in dem der Kern die Angabe erst nachträglich braucht. */
const disc = (t: Title) =>
  ({ slug: `auto-${t.id}-disc`, titleId: t.id, name: `T${t.id}`, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2027-01-29' }, year: 2027, automatisch: true, sources: ['https://x.example/'] }) as unknown as Release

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
  const alle = [900101, 900102, 900103, 900104].map(titel)
  /* Übernahme nur für die ersten beiden: je ein eigener Anbietertag (kein Erfassungsstichtag), vor 2026 (kein Termin, nur am Titel). */
  const seit: Record<number, string> = { 900101: '2025-05-05', 900102: '2025-06-06' }
  const shows = Object.fromEntries(Object.entries(seit).map(([id, tag]) => [`tt${id}`, { imdbId: `tt${id}`, dienste: { netflix: { seit: tag } } }]))
  const tmdb = Object.fromEntries(Object.keys(seit).map((id) => [`tv/${id}`, { imdbId: `tt${id}` }]))
  writeFileSync(join(wurzel, 'data', 'motn.json'), JSON.stringify({ shows, tmdb }))
  writeFileSync(join(wurzel, 'data', 'tmdb-titles.json'), JSON.stringify(Object.fromEntries(Object.keys(seit).map((id) => [id, { tmdbId: id, kind: 'tv' }]))))

  const { schreibeDatensatz } = await import('./bau/13-schreiben.ts')
  let abbruch = ''
  try {
    schreibeDatensatz({
      allTitles: alle,
      releases: alle.map(disc),
      kanalJeAdresse: new Map(),
      motnTon: new Set(),
      anisearch: {},
      tmdbTitles: {},
      mitStimmen: new Set(),
      verschoben: [],
      verweiseEntfernt: [],
      titles: new Map(alle.map((t) => [t.id, t])),
      jpStartAnzeige: new Map(),
      events: [],
      istTot: () => false,
      suchOffen: [],
      meta: { generatedAt: '2026-12-11T00:00:00Z', titleCount: 4, belegtCount: 4, releaseCount: 0, eventCount: 0, genres: [], keywords: [], platforms: [], providers: [], years: [], attribution: [] } as unknown as DataMeta,
    })
  } catch (e) {
    abbruch = e instanceof Error ? e.message : String(e) // die Invariante am Ergebnis (`kernAngebotSeitFehler`) bricht den Bau ab, wenn der Aufruf fehlt
  }
  pruefe('Phase 13 läuft bis zum Ende durch (die Invarianten am Ergebnis brechen nicht ab)', abbruch === '', abbruch)

  const lies = (datei: string) => JSON.parse(readFileSync(join(wurzel, 'public', 'data', datei), 'utf8')) as Pick<Title, 'id' | 'angebotSeit'>[]
  const von = (liste: Pick<Title, 'id' | 'angebotSeit'>[], id: number) => liste.find((t) => t.id === id)
  const voll = lies('titles.json')
  const kern = lies('titles-core.json')
  /* Vorbedingung: die Kulisse erreicht die Übernahme wirklich (sonst belegte der Rest nichts) und der Kern führt alle vier Titel. */
  pruefe('Kulisse: titles.json trägt die Übernahme für 900101 und 900102', von(voll, 900101)?.angebotSeit?.date === '2025-05-05' && von(voll, 900102)?.angebotSeit?.date === '2025-06-06', voll.map((t) => [t.id, t.angebotSeit]))
  pruefe('Kulisse: der Kern führt alle vier Titel', [900101, 900102, 900103, 900104].every((id) => von(kern, id)), kern.map((t) => t.id))
  pruefe('Phase 13 gleicht den Kern an: 900101 trägt „Im Angebot seit“ aus der Auslieferung', JSON.stringify(von(kern, 900101)?.angebotSeit) === JSON.stringify({ platform: 'netflix', date: '2025-05-05' }), von(kern, 900101)?.angebotSeit)
  pruefe('Phase 13 gleicht den Kern an: 900102 trägt es ebenfalls (nicht nur die erste Zeile)', JSON.stringify(von(kern, 900102)?.angebotSeit) === JSON.stringify({ platform: 'netflix', date: '2025-06-06' }), von(kern, 900102)?.angebotSeit)
  pruefe('ohne Übernahme bleibt der Kern ohne Angabe (900103, 900104)', !von(kern, 900103)?.angebotSeit && !von(kern, 900104)?.angebotSeit, [von(kern, 900103), von(kern, 900104)])
} finally {
  process.chdir(start)
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt > 0) process.exit(1)
console.log('Verdrahtung Kern-Angebot-seit: Phase 13 ruft gleicheKernAngebotSeitAn mit der Auslieferung auf.')
