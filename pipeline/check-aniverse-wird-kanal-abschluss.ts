/**
 * Verdrahtung von `bau/aniverse-wird-kanal.ts`: Der echte Abschluss (11-wege-abschluss) hängt den Aniverse-Weg ohne Adresse
 * an die Prime-Seite (Gunslinger Girl Il Teatrino, 20.12.2026) und gibt dem Kalendertermin dieselbe Plattform (`bau/termine-wie-release.ts`, 27.12.2026). Wegwerf-Ordner (`AK_ROOT`), Kulisse; ohne den Aufruf im Abschluss wird dieser Test rot.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'aniverse-kanal-'))
process.env.AK_ROOT = wurzel
const { suchadressenInTemp } = await import('./lib/suchadressen-temp.ts')
const { setzeMarkenFuerPruefung } = await import('./lib/anisearch-marke.ts')
suchadressenInTemp()

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const PRIME = 'https://www.amazon.de/gp/video/detail/B0C8WS43WW'
const ADN = 'https://animationdigitalnetwork.com/de/video/190-gunslinger-girl?s=2'
const titel = (id: number, streams: object[]) => ({ id, streams, keywords: [], genres: [], watchLinks: [] })

try {
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml']) writeFileSync(join(wurzel, 'data', leer), '[]\n')
  writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
  const { schliesseWegeUndTermineAb } = await import('./bau/11-wege-abschluss.ts')
  const t = [
    titel(900701, [
      { platform: 'primevideo', url: PRIME, dub: true, dubBeleg: 'hand@2026-08-25', zugang: 'abo' },
      { platform: 'adn', url: ADN, dub: true, zugang: 'abo' },
      { platform: 'aniverse', url: '', herkunft: 'termin', zugang: 'abo' },
    ]),
  ]
  const releases = [{ slug: 'g-aniverse', titleId: 900701, name: 'Gunslinger Girl', platform: 'aniverse', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-17' }, sources: ['https://example.org/q'] }] as never[]
  /* Die Termine entstehen vor dem Abschluss und tragen noch die alte Plattform; der zweite gehört zu keinem Release. */
  const events = [
    { id: 'g-aniverse@2026-12-17', releaseSlug: 'g-aniverse', titleId: 900701, platform: 'aniverse', date: '2026-12-17' },
    { id: 'fremd@2026-12-17', releaseSlug: 'fremd', titleId: 900702, platform: 'adn', date: '2026-12-17' },
  ]
  setzeMarkenFuerPruefung({})
  schliesseWegeUndTermineAb({
    titles: new Map(t.map((x) => [x.id, x as never])),
    anisearch: {},
    releases,
    events: events as never[],
    zugangJeAdresse: new Map(),
    tmdbMehrdeutig: new Set(),
    toteAdressen: new Set(),
    linkBefunde: {},
    verweiseEntfernt: [],
    crAdresseZu: () => undefined,
    beantworteteSuchen: new Set(),
    suchOffen: [],
    alleChecks: [{ anilistId: 900701, platform: 'primevideo', url: PRIME, dub: true, available: true, checkedAt: '2026-08-25', note: 'Kulisse' } as never],
    lautPruefungTot: () => false,
    checksJePlattform: new Map(),
    belegFuer: () => undefined,
  })
  const s = t[0]!.streams as { platform: string; kanaele?: string[]; url: string }[]
  console.log('\nAbschluss (schliesseWegeAb):')
  pruefe('Kein Aniverse-Weg mehr', !s.some((x) => x.platform === 'aniverse'), s)
  pruefe('Prime trägt Aniverse als Kanal', s.find((x) => x.platform === 'primevideo')?.kanaele?.join() === 'Aniverse', s)
  pruefe('Der Termin ist ein Prime-Termin mit Kanal und Adresse der Prime-Seite', (releases[0] as { platform: string; kanal?: string; platformUrl?: string }).platform === 'primevideo' && (releases[0] as { kanal?: string }).kanal === 'Aniverse' && (releases[0] as { platformUrl?: string }).platformUrl === PRIME, releases[0])
  pruefe('… und sein Kalendertermin nennt dieselbe Plattform, mit unveränderter Kennung', events[0]!.platform === 'primevideo' && events[0]!.id === 'g-aniverse@2026-12-17', events[0])
  pruefe('Ein Termin ohne Release bleibt, wie er ist', events[1]!.platform === 'adn', events[1])
  pruefe('ADN bleibt mit eigener Adresse', s.find((x) => x.platform === 'adn')?.url === ADN, s)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) process.exit(1)
console.log('\nalle Zusicherungen halten')
