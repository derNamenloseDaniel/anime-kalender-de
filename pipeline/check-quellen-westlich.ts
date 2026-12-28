/**
 * „Woher diese Angaben stammen“ bei westlichen Titeln (28.12.2026): Ray Gunn trug den Block mit „(0)“ wie 1921 der 3971 westlichen Titel, die übrigen 2050 nannten aniSearch, das sie
 * gar nicht führt. Sie kommen von TMDB, mit Link auf ihre Seite; ein Block ohne Quelle entfällt. Dazu die Jahre des Filters ohne Lücke
 * (`jahreOhneLuecke`, `bau/12-meta.ts`), auch über den echten Aufrufer `baueMeta`. Titel sind erfunden.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, Title } from '../shared/types.ts'
import { attrappeUhr, installiereMiniDom, klicke } from '../tools/mini-dom.ts'
import { baueMeta, jahreOhneLuecke } from './bau/12-meta.ts'

await import('../web/src/lib/i18n-spaet.ts')
const { act } = await import('react')
const { createRoot } = await import('react-dom/client')
const { Quellenuebersicht } = await import('../web/src/components/Quellenuebersicht.tsx')
const { verweiseFuer } = await import('../web/src/components/detail/verweise.ts')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const titel = (o: Partial<Title>): Title => ({ id: -900001, slug: 'x', format: 'TV', genres: [], keywords: [], streams: [], ...o }) as unknown as Title
const westlich = (o: Partial<Title> = {}): Title => titel({ westlich: true, tmdbId: 900001, ...o })
const kino = { slug: 'k', titleId: -900001, platform: 'kino', releaseType: 'movie', schedule: { firstEpisodeDate: '2999-01-01' }, year: 2999, sources: ['https://www.themoviedb.org/movie/900001'] } as unknown as Release

/** Kopfzahl und Zeilen (Name, Adresse, was sie liefert) des aufgeklappten Blocks. */
async function block(title: Title, releases: Release[] = []): Promise<{ kopf: string; zeilen: string[][] } | null> {
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Quellenuebersicht, { title, releases })))
  const knopf = dom.wurzel.finde((k) => k.tagName === 'BUTTON')[0]
  if (knopf) await act(async () => klicke(dom.wurzel, knopf))
  const zeilen = dom.wurzel
    .finde((k) => k.tagName === 'TR')
    .slice(1)
    .map((z) => [z.finde((k) => k.tagName === 'TD')[0]!.textContent, z.finde((k) => k.tagName === 'A')[0]?.getAttribute('href') ?? '', z.finde((k) => k.tagName === 'TD')[1]!.textContent])
  const kopf = knopf?.textContent ?? ''
  await act(async () => wurzel.unmount())
  dom.entferne()
  return knopf ? { kopf: /\((\d+)\)/.exec(kopf)?.[1] ?? '', zeilen } : null
}

const WERK = 'Titel, Cover, Genres, Jahr, Studio, Folgenzahl'
const film = await block(westlich({ format: 'MOVIE' }))
pruefe('Film ohne deutschen Titel (Ray Gunn): TMDB mit Filmseite', film, { kopf: '1', zeilen: [['TMDB', 'https://www.themoviedb.org/movie/900001', WERK]] })
const serie = await block(westlich({ titleDe: 'Die Serie' }))
pruefe('Serie mit deutschem Titel: TMDB mit Serienseite, nicht aniSearch', serie, { kopf: '1', zeilen: [['TMDB', 'https://www.themoviedb.org/tv/900001', WERK]] })
const mitTermin = await block(westlich({ format: 'MOVIE', titleDe: 'Der Film' }), [kino])
pruefe('Kinostart laut TMDB: eine Zeile für beides', mitTermin, { kopf: '1', zeilen: [['TMDB', 'https://www.themoviedb.org/movie/900001', `Termine · ${WERK}`]] })
const mitKennung = await block(westlich({ titleDe: 'Beide', anisearchId: 900077 }))
pruefe('westlicher Titel mit aniSearch-Kennung: beide Quellen', mitKennung?.zeilen.map((z) => z[0]), ['TMDB', 'aniSearch'])
const anime = await block(titel({ id: 900002, al: 900002, titleDe: 'Anime', tmdbId: 900002 }))
pruefe('Anime: AniList und aniSearch, nie TMDB', anime?.zeilen.map((z) => z[0]), ['AniList', 'aniSearch'])
pruefe('ohne jede Quelle: kein Block', renderToStaticMarkup(h(Quellenuebersicht, { title: titel({}), releases: [], legende: '≈ geschätzt' })), '')
pruefe('die Verweise am Kopf führen auf dieselbe Seite', [verweiseFuer(westlich())[0]?.ziel, verweiseFuer(westlich({ format: 'MOVIE' }))[0]?.ziel, verweiseFuer(westlich({ tmdbId: undefined })).length], ['https://www.themoviedb.org/tv/900001', 'https://www.themoviedb.org/movie/900001', 0])

console.log('Jahresfilter:')
pruefe('Lücken werden gefüllt, neueste zuerst', jahreOhneLuecke([2015, 2019, 2017, 2019]), [2019, 2018, 2017, 2016, 2015])
pruefe('ein Jahr bleibt eins, keines bleibt leer', [jahreOhneLuecke([2020]), jahreOhneLuecke([])], [[2020], []])
const releases = [2011, 2015].map((year) => ({ year, platform: 'netflix' }) as unknown as Release)
pruefe('der Bau schreibt die Jahre ohne Lücke, zurück bis 2000', baueMeta({ titles: new Map(), releases, events: [], motnBelege: 0 }).meta.years, [2015, 2014, 2013, 2012, 2011, 2010, 2009, 2008, 2007, 2006, 2005, 2004, 2003, 2002, 2001, 2000])

if (verletzt) {
  console.error(`\ncheck-quellen-westlich: ${verletzt} Zusicherung(en) rot.`)
  process.exit(1)
}
console.log('\ncheck-quellen-westlich: alles grün')
