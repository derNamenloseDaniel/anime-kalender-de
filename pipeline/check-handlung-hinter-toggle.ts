/**
 * Ein Titel mit eigenem deutschen Text im Repo (`data/handlung-eigen.yaml`) zeigt ihn, auch hinter dem Schalter „ohne deutsche Synchro“ (25.12.2026:
 * neun Januar-Starts zeigten nichts oder die Handlung des Vorgängers). Geprüft über den echten Aufrufer im Bau (`schreibeZusatzdateien`), an den
 * geschriebenen Gruppendateien und an dem, was das Panel daraus macht (`plotVon`). Kulisse über `AK_ROOT`, ohne Netz.
 *
 * Aufruf: npx tsx pipeline/check-handlung-hinter-toggle.ts
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Je Rolle zwei: sichtbar ohne Quelltext, sichtbar mit Quelltext, hinter dem Schalter; der erste hinter dem Schalter ohne aniSearch-Kennung. */
const SICHTBAR = [900_001, 900_002]
const MIT_QUELLE = [900_003, 900_004]
const HINTER = [900_005, 900_006]
const OHNE_EIGENEN = 900_007
const UNBEKANNT = 900_008
const eintrag = (id: number) => ({
  id,
  text: `Eigener Text ${id}`,
  umfang: 'titel',
  lizenz: 'CC BY-SA 4.0',
  quellen: [
    { name: 'Wikipedia (DE)', url: `https://de.wikipedia.org/wiki/${id}` },
    { name: 'aniSearch', url: `https://www.anisearch.de/anime/${id}` },
  ],
})

const wurzel = mkdtempSync(join(tmpdir(), 'handlung-toggle-'))
process.env.AK_ROOT = wurzel
try {
  for (const ordner of ['data/cache', 'data/curated', 'public/data']) mkdirSync(join(wurzel, ordner), { recursive: true })
  writeFileSync(join(wurzel, 'data/kino-ankuendigungen.yaml'), '[]\n') // liest `grundlagen.ts` beim Import
  writeFileSync(join(wurzel, 'data/folgen-hinweise.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data', 'handlung-eigen.yaml'), JSON.stringify([...SICHTBAR, ...MIT_QUELLE, ...HINTER, UNBEKANNT].map(eintrag))) // JSON ist gültiges YAML
  const hinter = [{ id: HINTER[0], titleRomaji: 'A' }, { id: HINTER[1], titleRomaji: 'B', anisearchId: 4711 }, { id: OHNE_EIGENEN, titleRomaji: 'C' }]
  writeFileSync(join(wurzel, 'public/data/ohne-synchro.json'), JSON.stringify(hinter))

  const { schreibeZusatzdateien } = await import('./bau/13-4-zusatzdateien.ts')
  const { gruppeVon } = await import('../shared/synopsis-gruppe.ts')
  const { plotVon } = await import('../web/src/components/detail/plot.ts')
  const slim = [...SICHTBAR, ...MIT_QUELLE].map((id) => ({ id, titleRomaji: `T ${id}`, streams: [] }) as unknown as Title)
  const synopses = Object.fromEntries(MIT_QUELLE.map((id) => [id, { de: `Quelltext ${id}`, deSource: { name: 'themoviedb.org', url: `https://www.themoviedb.org/tv/${id}` } }]))
  /* Was vor dem Schritt schon am Eintrag steht (Ein-Satz-Handlung, deutsche Folgenzahl, Englisch, Plakat, aniSearch-Seite): bleibt. */
  const vorhanden = { en: 'English', satz: 'Ein Satz.', satzReihe: true, deFolgen: { n: 3, quelle: { name: 'Q', url: 'https://example.invalid/' }, zitat: 'Z' }, cg: ['/p.jpg', 700, 1000], asUrl: 'https://www.anisearch.de/anime/1' }
  const MIT_VORHANDENEM = [SICHTBAR[0]!, HINTER[1]!]
  for (const id of MIT_VORHANDENEM) Object.assign(synopses, { [id]: structuredClone(vorhanden) })
  const warnungen: string[] = []
  const warnAlt = console.warn
  console.warn = (...a: unknown[]) => void warnungen.push(a.join(' '))
  schreibeZusatzdateien({ titles: new Map(slim.map((t) => [t.id, t])), anisearch: {}, slim: slim as never, verschoben: [], releases: [], synopses, jpStartAnzeige: new Map() })
  console.warn = warnAlt
  const ungenutzt = warnungen.flatMap((w) => /Eigene Handlung (\d+) ungenutzt/.exec(w)?.[1] ?? []).map(Number)
  pruefe('Warnung „ungenutzt“ nur für Quelltext-Titel und unbekannte Kennung, nie für hinter dem Schalter', ungenutzt.join() === [...MIT_QUELLE, UNBEKANNT].join(), ungenutzt)

  type S = { de?: string; asUrl?: string; eigen?: unknown; deSource?: { url: string } }
  const lies = (id: number): S | undefined => {
    const pfad = join(wurzel, `public/data/synopses/${gruppeVon(id)}.json`)
    return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as Record<number, S>)[id] : undefined
  }
  for (const id of SICHTBAR) pruefe(`sichtbar ohne Quelltext ${id}: eigener Text`, lies(id)?.de === `Eigener Text ${id}`, lies(id))
  for (const id of MIT_QUELLE) pruefe(`sichtbar mit Quelltext ${id}: die Quelle gewinnt`, lies(id)?.de === `Quelltext ${id}` && lies(id)?.eigen === undefined, lies(id))
  for (const id of HINTER) pruefe(`hinter dem Schalter ${id}: eigener Text samt Quellen`, lies(id)?.de === `Eigener Text ${id}` && lies(id)?.eigen !== undefined && lies(id)?.deSource?.url === `https://de.wikipedia.org/wiki/${id}`, lies(id))
  pruefe('aniSearch-Seite nur mit Kennung', lies(HINTER[0]!)?.asUrl === undefined && /anisearch\.de\/anime\/4711\b/.test(lies(HINTER[1]!)?.asUrl ?? ''), [lies(HINTER[0]!)?.asUrl, lies(HINTER[1]!)?.asUrl])
  for (const id of MIT_VORHANDENEM) {
    const e = (lies(id) ?? {}) as Record<string, unknown>
    const verloren = (['en', 'satz', 'satzReihe', 'deFolgen', 'cg'] as const).filter((f) => JSON.stringify(e[f]) !== JSON.stringify(vorhanden[f]))
    pruefe(`${id}: Vorhandenes bleibt neben dem eigenen Text`, verloren.length === 0 && e.de === `Eigener Text ${id}` && e.eigen !== undefined, { verloren, e })
  }
  pruefe('ohne aniSearch-Kennung bleibt die vorhandene aniSearch-Seite', lies(SICHTBAR[0]!)?.asUrl === vorhanden.asUrl, lies(SICHTBAR[0]!)?.asUrl)
  pruefe('hinter dem Schalter ohne eigenen Text: kein Eintrag', lies(OHNE_EIGENEN) === undefined, lies(OHNE_EIGENEN))
  pruefe('Titel in keiner Liste: kein Eintrag', lies(UNBEKANNT) === undefined, lies(UNBEKANNT))

  /* Was das Panel daraus macht: der eigene Text, nicht die Handlung des Vorgängers. */
  const vorgaenger = { plot: { de: 'Text des Vorgängers' }, von: { id: 1, name: 'Staffel 1' } as never }
  const panel = plotVon({ synopsis: lies(HINTER[1]!) as never, anilistId: undefined, ersatz: vorgaenger }).plot
  pruefe('Panel: eigener Text statt Vorgänger', panel?.text === `Eigener Text ${HINTER[1]}` && panel.vonTeil === undefined, panel)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nOK — eigene Handlung gilt auch hinter dem Schalter')
