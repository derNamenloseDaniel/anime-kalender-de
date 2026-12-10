/**
 * Zusicherung (N-48, Analyse N-47; Titel 162314 stand trotz Handbeleg hinter dem Toggle): Ein Titel mit Handbeleg in
 * `data/synchro-von-hand.yaml` (zwei Quellen) wandert nie hinter „Anime ohne deutsche Synchro“ — außer ein Hand-Nein
 * (`data/ohne-synchro-von-hand.yaml`) steht dagegen. Jede Verschiebung, die einen Handbeleg überstimmt, nennt die Kennung.
 * Läuft gegen eine Kulisse (`AK_ROOT`) mit eigenen Handdateien, nie gegen das Repo. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'handbeleg-hinter-toggle-'))
mkdirSync(join(kulisse, 'data'), { recursive: true })
const beleg = (id: number) => `- anilistId: ${id}\n  title: Fixture ${id}\n  belegtAm: '2026-12-01'\n  sources:\n    - https://de.wikipedia.org/wiki/Fixture${id}\n    - https://www.anisearch.de/anime/${id}\n`
const nein = (id: number) => `- anilistId: ${id}\n  title: Fixture ${id}\n  sources:\n    - https://www.anisearch.de/anime/${id}\n`
/* 900103 trägt nur eine Quelle: kein Handbeleg (der Lader verlangt zwei). */
const einQuelle = '- anilistId: 900103\n  title: Fixture 900103\n  belegtAm: \'2026-12-01\'\n  sources:\n    - https://de.wikipedia.org/wiki/Fixture900103\n'
writeFileSync(join(kulisse, 'data', 'synchro-von-hand.yaml'), [900101, 900102, 900201, 900202].map(beleg).join('') + einQuelle)
writeFileSync(join(kulisse, 'data', 'ohne-synchro-von-hand.yaml'), [900201, 900202].map(nein).join(''))
mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
writeFileSync(join(kulisse, 'data', 'kino-ankuendigungen.yaml'), '[]\n') // Bauschritt-Importe lesen sie beim Laden
process.env.AK_ROOT = kulisse
const { verschiebeHinterToggle, ueberstimmteHandbelege } = await import('./bau/hinter-toggle.ts')
const { setzeMarkenFuerPruefung } = await import('./lib/anisearch-marke.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

setzeMarkenFuerPruefung({})
/* Wie 162314: Sonderfolge 2023, ein Weg ohne belegte Synchro, keine Erstausgabe, keine aniSearch-Marke — `ausgestrahltOhneBeleg` trifft zu. */
const titel = (id: number, extra: Partial<Title> = {}): Title => ({ id, jpYear: 2023, format: 'SPECIAL', streams: [{ platform: 'netflix' }], ...extra }) as unknown as Title
const omuRelease = (titleId: number): Release => ({ slug: `r${titleId}`, titleId, name: 'x', platform: 'netflix', releaseType: 'weekly', sprache: 'omu', schedule: { firstEpisodeDate: '2099-01-02', episodeCount: 2 } }) as unknown as Release

const ids = [900101, 900102, 900103, 900201, 900202, 900301, 900302, 900401]
const titles = new Map<number, Title>(ids.map((id) => [id, titel(id)]))
/* 900102 ist zusätzlich ein reiner OmU-Termin-Satz (der zweite verschiebende Zweig), 900401 ein Titel, den keine Regel trifft. */
titles.set(900401, titel(900401, { streams: [{ platform: 'netflix', dub: true }] as Title['streams'] }))
const releases = [omuRelease(900102)]
const zeilen: string[] = []
const echtLog = console.log
console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
const verschoben = verschiebeHinterToggle({ titles, releases, jpStart: new Map(), mitStimmen: new Set(), heuteIso: '2026-12-10' })
console.log = echtLog
const weg = new Set(verschoben.map((t) => t.id))
const bleibt = (id: number) => titles.has(id) && !weg.has(id)

pruefe('Handbeleg ohne Nein (Ausstrahlung ohne Beleg) bleibt im Hauptbestand', bleibt(900101), [...weg])
pruefe('Handbeleg ohne Nein (nur OmU-Termine) bleibt im Hauptbestand', bleibt(900102), [...weg])
pruefe('Handbeleg ohne Nein: sein Termin bleibt', releases.length === 1)
pruefe('Eine einzelne Quelle ist kein Handbeleg: der Titel wandert wie bisher', weg.has(900103))
pruefe('Handbeleg mit Hand-Nein wandert (beide Titel)', weg.has(900201) && weg.has(900202), [...weg])
pruefe('Titel ohne Handbeleg wandert wie bisher (beide Titel)', weg.has(900301) && weg.has(900302), [...weg])
pruefe('Ein Titel mit belegter Synchro am Weg bleibt', bleibt(900401))
pruefe('Genau die erwarteten Titel wandern', [...weg].sort().join() === '900103,900201,900202,900301,900302', [...weg])
pruefe('Überstimmte Handbelege: genau die mit Hand-Nein, mit Kennung', ueberstimmteHandbelege(verschoben, new Set([900101, 900102, 900201, 900202])).join() === '900201,900202', ueberstimmteHandbelege(verschoben, new Set([900101, 900201, 900202])))
pruefe('Der Bau meldet die überstimmten Handbelege mit Zahl und Kennungen', zeilen.some((z) => z.includes('2 Handbeleg(e) von einem Hand-Nein überstimmt') && z.includes('900201, 900202')), zeilen)
pruefe('Der Bau nennt keine Kennung ohne Hand-Nein als überstimmt', !zeilen.some((z) => z.includes('überstimmt') && /9001|9003|9004/.test(z)), zeilen)
pruefe('Überstimmte Handbelege: ohne Handbeleg keine Meldung', ueberstimmteHandbelege(verschoben, new Set()).length === 0)

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
