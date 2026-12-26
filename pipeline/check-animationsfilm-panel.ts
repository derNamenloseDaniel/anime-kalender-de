/**
 * Westliche Animationsfilme im Detail-Panel: Antwortkasten (laut JustWatch, offen, deutsches Original), Verweis und Quellenzeile auf die Filmseite
 * bei TMDB, Beschreibung aus der Gruppendatei, gemeinsame Liste aus Serien und Filmen. Eingaben sind erfunden, Abrufe sind Attrappen.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { isDeepStrictEqual } from 'node:util'
import type { Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'

ignoriereCss()
/* Dieser Bau kennt die Filmdatei; die Tabelle steht, bevor data.ts sie liest. */
Object.assign(globalThis, { __DATEI_KENNUNGEN__: { 'cartoons.json': '1', 'animationsfilme.json': '1' } })
const FILM = -100900001
const GRUPPE = 900001 % 32
const ANTWORTEN: Record<string, unknown> = {
  'cartoons.json': [{ id: -900502, name: 'Serie' }, { id: -900501, name: 'aus der Datei' }],
  'animationsfilme.json': [{ id: FILM, name: 'Film' }],
  [`film-texte/${GRUPPE}.json`]: { [String(FILM)]: 'Ein Text zum Film.', '-100900033': 'Ein anderer Film.' },
}
const abrufe: string[] = []
globalThis.fetch = (async (adresse: string) => {
  const name = Object.keys(ANTWORTEN).find((n) => String(adresse).split('?')[0]!.endsWith(n))
  abrufe.push(name ?? String(adresse))
  return name ? new Response(JSON.stringify(ANTWORTEN[name])) : new Response('', { status: 404 })
}) as typeof fetch

await import('../web/src/lib/i18n-spaet.ts')
const { translate } = await import('../web/src/lib/i18n.tsx')
const { antwortKopf } = await import('../web/src/components/detail/antwort-kopf.tsx')
const { verweiseFuer } = await import('../web/src/components/detail/verweise.ts')
const { usePanelSynopse } = await import('../web/src/components/detail/panel-synopse.ts')
const { loadCartoons, loadFilmText } = await import('../web/src/lib/data.ts')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const titel = (o: Partial<Title> = {}): Title => ({ id: FILM, slug: 'x', format: 'MOVIE', westlich: true, tmdbId: 900001, genres: [], keywords: [], dubConfidence: 'low', streams: [], ...o }) as unknown as Title
const HINWEIS = { dubHinweis: { quelle: 'justwatch' as const, anbieter: ['Netflix', 'WOW'] } }
const WEG = { streams: [{ platform: 'netflix', url: '' }] as Title['streams'] }

console.log('Antwortkasten:')
const kasten = (art: 'film' | 'ohne', o: Partial<Title>, hatSynchro = false): unknown[] => {
  const antwort = art === 'film' ? { art, hatSynchro, raus: 1, ohneWeg: false, imKino: false } : { art }
  const k = antwortKopf({ antwort, title: titel(o), releases: [], deSeitNeben: '', T: translate as never, relativImSatz: (d) => d, betont: (t) => t, ohneSprachbeleg: undefined, folgenZahl: undefined })
  return [k.haupt, k.neben]
}
pruefe('erschienener Film mit Hinweis: laut JustWatch, Anbieter daneben', kasten('film', HINWEIS), ['Deutsche Fassung laut JustWatch', 'Bei Netflix, WOW'])
pruefe('erschienener Film ohne Hinweis: offen, nicht „keine deutsche Fassung“', kasten('film', {}), [translate('antwort.synchroOffen'), ''])
pruefe('ein Anime-Film behält seine Zeile', kasten('film', { westlich: undefined })[0], translate('antwort.filmOhneTitel'))
pruefe('belegte Fassung schlägt den Hinweis', kasten('film', HINWEIS, true)[0], translate('antwort.filmTitel'))
pruefe('deutsches Original', kasten('ohne', { originalDeutsch: true, ...WEG })[0], 'Deutsches Original')
pruefe('ohne Antwort, mit Hinweis: Film ohne den Serien-Zusatz', kasten('ohne', { ...HINWEIS, ...WEG }), ['Deutsche Fassung laut JustWatch', 'Bei Netflix, WOW'])
pruefe('dieselbe Lage bei einer Serie nennt die Serie', kasten('ohne', { ...HINWEIS, format: 'TV' })[1], 'Für die Serie, nicht je Folge: Netflix, WOW')
pruefe('mit Weg, ohne Hinweis: verfügbar; ohne beides: offen', [kasten('ohne', WEG)[0], kasten('ohne', {})[0]], ['In Deutschland verfügbar', translate('antwort.synchroOffen')])

console.log('Verweis:')
const ziel = (o: Partial<Title>): string | undefined => verweiseFuer(titel(o))[0]?.ziel
pruefe('Film auf die Filmseite, Serie auf die Serienseite', [ziel({}), ziel({ format: 'TV' })], ['https://www.themoviedb.org/movie/900001', 'https://www.themoviedb.org/tv/900001'])
pruefe('ohne TMDB-Kennung oder als Anime kein TMDB-Verweis', [ziel({ tmdbId: undefined }), ziel({ westlich: undefined })], [undefined, undefined])

console.log('Beschreibung:')
const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
/** Alle Beschreibungen, die der Haken für einen Titel nacheinander liefert. */
async function beschreibungen(id: number, t: Title | undefined): Promise<unknown[]> {
  const gesehen: unknown[] = []
  const Sonde = () => {
    const { synopsis } = usePanelSynopse(id, t)
    if (synopsis) gesehen.push([synopsis.de, synopsis.deSource?.url])
    return null
  }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Sonde)))
  await act(async () => void (await new Promise((r) => setImmediate(r))))
  await act(async () => wurzel.unmount())
  return gesehen
}
abrufe.length = 0
pruefe('Film: Text aus seiner Gruppendatei, Quelle ist die Filmseite', await beschreibungen(FILM, titel()), [['Ein Text zum Film.', 'https://www.themoviedb.org/movie/900001']])
pruefe('abgerufen wird genau die eine Gruppe', abrufe, [`film-texte/${GRUPPE}.json`])
pruefe('ein Text am Film steht sofort da und weicht dem nachgeladenen', (await beschreibungen(FILM, titel({ synopsis: 'Kurz.' }))).map((s) => (s as string[])[0]), ['Kurz.', 'Ein Text zum Film.'])
pruefe('Serie: Text und Quelle wie bisher, kein Abruf', [await beschreibungen(-5, titel({ id: -5, tmdbId: 5, format: 'TV', synopsis: 'Serientext.' })), abrufe.length], [[['Serientext.', 'https://www.themoviedb.org/tv/5']], 1])
pruefe('Film ohne geladenen Titel: nichts, kein Abruf', [await beschreibungen(FILM, undefined), abrufe.length], [[], 1])

pruefe('fehlt die Gruppendatei: kein Text, kein Fehler', await loadFilmText(FILM - 1).catch(() => 'Fehler'), undefined)

console.log('Liste:')
const bekannt = { id: -900501, name: 'schon im Kern' }
const titleById = new Map<number, unknown>([[bekannt.id, bekannt]])
const liste = await loadCartoons({ titleById } as unknown as Parameters<typeof loadCartoons>[0])
pruefe('Serien und Filme in einer Liste', liste.map((t) => t.id), [-900502, -900501, FILM])
pruefe('alle im Index, der Kerntitel gewinnt', [...titleById.entries()].map(([id, t]) => [id, (t as { name: string }).name]), [[-900501, 'schon im Kern'], [-900502, 'Serie'], [FILM, 'Film']])

if (verletzt) {
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
