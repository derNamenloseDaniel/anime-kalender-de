/**
 * Westliche Animationsfilme im Kern: Filme mit Termin stehen in `titles-core.json` (Kalender und Woche lesen nur ihn), kommen in die Neuigkeiten,
 * folgen dem Bestand beim Kern-Abgleich, tragen den Rang der Titelsortierung, und eine Meldung über einen alten Film wird zum Termin.
 * Läuft ganz in einer Wegwerf-Wurzel (`AK_ROOT`), Eingaben sind erfunden.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { Release, Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'animationsfilm-kern-'))
process.env.AK_ROOT = wurzel
const pfad = (name: string): string => join(wurzel, ...name.split('/'))
const schreibe = (name: string, inhalt: unknown): void => writeFileSync(pfad(name), JSON.stringify(inhalt))
const ausgabe = (name: string): string => `${join('public', 'data')}/${name}.json`
const ids = (liste: { id: number }[]): number[] => liste.map((t) => t.id)
const kern = (): Title[] => JSON.parse(readFileSync(pfad(ausgabe('titles-core')), 'utf8')) as Title[]

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/** Ohne die Protokollzeilen der Bauschritte. */
function still(fn: () => void): void {
  const alt = console.log
  console.log = () => undefined
  try {
    fn()
  } finally {
    console.log = alt
  }
}

const westlich = (id: number, titleDe: string, format: string, streams: unknown[] = []): Record<string, unknown> => ({ id, slug: `t-${Math.abs(id)}`, titleDe, format, westlich: true, genres: [], jpYear: 1982, streams })
const SERIEN = [westlich(-900501, 'Serie Eins', 'TV'), westlich(-900502, 'Serie Zwei', 'TV')]
const FILME = [westlich(-100900501, 'Der Altfilm', 'MOVIE'), westlich(-100900502, 'Der Zweitfilm', 'MOVIE')]
const legeBestand = (serien: unknown, filme: unknown): void => {
  for (const [name, inhalt] of [['cartoons', serien], ['animationsfilme', filme]] as const) {
    if (inhalt) schreibe(ausgabe(name), inhalt)
    else rmSync(pfad(ausgabe(name)), { force: true })
  }
}

try {
  for (const teil of [['data', 'curated'], ['data', 'proposals'], ['public', 'data']]) mkdirSync(join(wurzel, ...teil), { recursive: true })
  // grundlagen.ts liest diese Handdateien schon beim Import.
  for (const name of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml']) writeFileSync(join(wurzel, 'data', name), '[]\n')
  const { liesWestliche } = await import('./bau/westliche.ts')
  const { cartoonsAusReleases, schreibeKern } = await import('./bau/cartoon-kern.ts')
  const { gleicheKernAn } = await import('./bau/13-5-kern-gleich.ts')
  const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
  const { ergaenzeTitelRang } = await import('./bau/titel-rang.ts')

  console.log('Leser:')
  legeBestand(null, null)
  pruefe('ohne beide Dateien leer', liesWestliche(), [])
  legeBestand(null, FILME)
  pruefe('ohne Serien nur die Filme', ids(liesWestliche()), [-100900501, -100900502])
  legeBestand(SERIEN, null)
  pruefe('ohne Filme nur die Serien (Stand vor dem ersten Filmbau)', ids(liesWestliche()), [-900501, -900502])
  legeBestand(SERIEN, FILME)
  pruefe('Serien zuerst, dann Filme', ids(liesWestliche()), [-900501, -900502, -100900501, -100900502])

  console.log('Kern:')
  pruefe('Neuigkeiten bekommen genau Serie und Film mit Termin', ids(cartoonsAusReleases([{ titleId: -900502 }, { titleId: -100900501 }, { titleId: 900503 }])), [-900502, -100900501])
  const anime = [{ id: 900503 }, { id: 900504 }] as Title[]
  still(() => schreibeKern(anime, new Set([900504, -900501, -100900502])))
  pruefe('Kern: Anime, Serie und Film mit Termin, die ohne Termin nicht', ids(kern()), [900504, -900501, -100900502])

  console.log('Abgleich:')
  legeBestand([westlich(-900501, 'Serie Eins', 'TV', ['neu'])], [westlich(-100900502, 'Der Zweitfilm', 'MOVIE', ['neu'])])
  schreibe(ausgabe('titles'), [{ id: 900504, titleDe: 'Anime neu' }])
  still(gleicheKernAn)
  pruefe('Kernzeilen von Anime, Serie und Film folgen dem Bestand', kern().map((t) => t.streams?.[0] ?? t.titleDe), ['Anime neu', 'neu', 'neu'])

  console.log('Rang:')
  const raenge = (name: string): (number | undefined)[] => (JSON.parse(readFileSync(pfad(ausgabe(name)), 'utf8')) as { tr?: number }[]).map((t) => t.tr)
  legeBestand(SERIEN, FILME)
  still(ergaenzeTitelRang)
  pruefe('Filme, Serien und Anime teilen eine Reihenfolge nach Name', [raenge('titles'), raenge('animationsfilme'), raenge('cartoons')], [[0], [1, 2], [3, 4]])
  legeBestand(SERIEN, null)
  still(ergaenzeTitelRang)
  pruefe('ohne Filmdatei: Rang für den Rest, keine Datei angelegt', [raenge('titles'), raenge('cartoons'), existsSync(pfad(ausgabe('animationsfilme')))], [[0], [1, 2], false])

  console.log('Meldung:')
  const meldung = (articleTitle: string, n: number) => ({ articleTitle, articleUrl: `https://www.anime2you.de/news/${n}/x/`, publishedAt: '2026-11-01T10:00:00+01:00', platforms: ['netflix'], category: 'termin', dates: [{ iso: '2999-01-10', context: 'startet am 10. Januar 2999' }], dub: 'deutsch' })
  schreibe('data/proposals/anime2you.json', { proposals: [meldung('»Der Altfilm«', 900501), meldung('»Unbekanntes Werk«', 900502)] })
  schreibe('data/cartoons.json', {})
  const termineMit = (filme: unknown): number[] => {
    legeBestand(null, filme)
    const releases: Release[] = []
    still(() => ergaenzeTermineAusNewsUndTv({ titles: new Map(), releases } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0]))
    return releases.map((r) => r.titleId)
  }
  pruefe('ein alter Film aus der Filmdatei bekommt den gemeldeten Termin', termineMit(FILME), [-100900501])
  pruefe('ohne Filmdatei läuft der Schritt, ohne Termin', termineMit(null), [])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
if (verletzt) {
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
