/**
 * Bestandswache (26.12.2026, zehn Ghibli-Kacheln mit englischem Namen): Kein Film-Termin in `releases.json` heißt englisch oder romaji,
 * wenn sein Titel ein anderes `titleDe` führt. Die Einheitenprüfungen stehen in `check-film-name.ts`.
 *
 * Aufruf: npx tsx pipeline/check-film-name-bestand.ts [wurzel]
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import { filmeMitFremdemNamen } from './lib/release-name.ts'
import { meldeTitel } from './lib/quarantaene.ts'

const wurzel = process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url))
const lies = <T>(datei: string): T[] => {
  const pfad = join(wurzel, 'public', 'data', datei)
  return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as T[]) : []
}

const releases = lies<Release>('releases.json')
const funde = filmeMitFremdemNamen(releases, ['titles.json', 'ohne-synchro.json', 'cartoons.json'].flatMap((d) => lies<Title>(d)))
meldeTitel(funde.map((r) => r.titleId), 'film-name', 'Film-Termin heißt englisch oder romaji trotz deutschem Titel')
const filme = releases.filter((r) => r.releaseType === 'movie').length
if (funde.length) console.error(`  ✖ ${funde.length} von ${filme} Film-Terminen heißen fremd: ${funde.slice(0, 5).map((r) => `${r.slug} „${r.name}"`).join(', ')}`)
else console.log(`  ✓ ${filme} Film-Termine: keiner heißt englisch oder romaji trotz deutschem Titel`)
console.log(`VERSTÖSSE: ${funde.length ? 1 : 0}`)
process.exit(funde.length || !filme ? 1 : 0)
