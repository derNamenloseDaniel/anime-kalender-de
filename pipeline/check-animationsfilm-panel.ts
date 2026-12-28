/**
 * Westliche Animationsfilme im Detail-Panel: Antwortkasten (laut JustWatch, offen, deutsches Original), Verweis und Quellenzeile auf die Filmseite
 * bei TMDB, Handlung aus der Synopsen-Gruppe, gemeinsame Liste aus Serien und Filmen. Eingaben sind erfunden, Abrufe sind Attrappen.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { isDeepStrictEqual } from 'node:util'
import type { Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'

ignoriereCss()
/* Dieser Bau kennt die Filmdatei; die Tabelle steht, bevor data.ts sie liest. */
Object.assign(globalThis, { __DATEI_KENNUNGEN__: { 'cartoons.json': '1', 'animationsfilme.json': '1' } })
const FILM = -100900001
const GRUPPE = 100900001 % 32
const QUELLE = { name: 'themoviedb.org', url: 'https://www.themoviedb.org/movie/900001' }
const ANTWORTEN: Record<string, unknown> = {
  'cartoons.json': [{ id: -900502, name: 'Serie' }, { id: -900501, name: 'aus der Datei' }],
  'animationsfilme.json': [{ id: FILM, name: 'Film' }],
  [`synopses/c${GRUPPE}.json`]: { [String(FILM)]: { satz: 'Ein Satz zum Film.', deSource: QUELLE }, '-100900033': { satz: 'Ein anderer Film.' } },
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
const { loadCartoons } = await import('../web/src/lib/data.ts')
const { genannteOhneWeg, jwZeilen } = await import('../web/src/components/detail/jw-genannt.ts')
const { JwWeitere } = await import('../web/src/components/detail/jw-ohne-adresse.tsx')
const { AntwortKasten } = await import('../web/src/components/detail/antwort-kasten.tsx')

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
const kasten = (art: 'film' | 'ohne', o: Partial<Title>, hatSynchro = false, ohneSprachbeleg?: boolean): unknown[] => {
  const antwort = art === 'film' ? { art, hatSynchro, raus: 1, ohneWeg: false, imKino: false } : { art }
  const k = antwortKopf({ antwort, title: titel(o), releases: [], deSeitNeben: '', T: translate as never, relativImSatz: (d) => d, betont: (t) => t, ohneSprachbeleg, folgenZahl: undefined })
  return [k.haupt, k.neben]
}
pruefe('erschienener Film mit Hinweis: laut JustWatch, Anbieter daneben', kasten('film', HINWEIS), ['Deutsche Fassung laut JustWatch', 'Bei Netflix, WOW'])
pruefe('erschienener Film ohne Hinweis: offen, nicht „keine deutsche Fassung“', kasten('film', {}), [translate('antwort.synchroOffen'), ''])
pruefe('ein Anime-Film behält seine Zeile', kasten('film', { westlich: undefined })[0], translate('antwort.filmOhneTitel'))
pruefe('belegte Fassung schlägt den Hinweis', kasten('film', HINWEIS, true)[0], translate('antwort.filmTitel'))
const OFFEN = 'Anbieter, Sprache offen'
pruefe('Wege ohne Sprachbeleg: ohne eigenen Stream-Weg bleibt der JustWatch-Satz, sonst „Sprache offen“', [kasten('film', HINWEIS, false, true)[0], kasten('film', { ...HINWEIS, ...WEG }, false, true)[0], kasten('film', {}, false, true)[0], kasten('film', HINWEIS, true, true)[0], kasten('film', { ...HINWEIS, westlich: undefined }, false, true)[0]], ['Deutsche Fassung laut JustWatch', OFFEN, OFFEN, OFFEN, OFFEN])
pruefe('deutsches Original', kasten('ohne', { originalDeutsch: true, ...WEG })[0], 'Deutsches Original')
pruefe('ohne Antwort, mit Hinweis: Film ohne den Serien-Zusatz', kasten('ohne', { ...HINWEIS, ...WEG }), ['Deutsche Fassung laut JustWatch', 'Bei Netflix, WOW'])
pruefe('dieselbe Lage bei einer Serie nennt die Serie', kasten('ohne', { ...HINWEIS, format: 'TV' })[1], 'Für die Serie, nicht je Folge: Netflix, WOW')
pruefe('mit Weg, ohne Hinweis: verfügbar; ohne beides: offen', [kasten('ohne', WEG)[0], kasten('ohne', {})[0]], ['In Deutschland verfügbar', translate('antwort.synchroOffen')])

console.log('Verweis:')
const ziel = (o: Partial<Title>): string | undefined => verweiseFuer(titel(o))[0]?.ziel
pruefe('Film auf die Filmseite, Serie auf die Serienseite', [ziel({}), ziel({ format: 'TV' })], ['https://www.themoviedb.org/movie/900001', 'https://www.themoviedb.org/tv/900001'])
pruefe('ohne TMDB-Kennung oder als Anime kein TMDB-Verweis', [ziel({ tmdbId: undefined }), ziel({ westlich: undefined })], [undefined, undefined])

console.log('Handlung:')
const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
/** Alles, was der Haken für einen Titel nacheinander liefert, nachdem etwas da ist. */
async function handlungen(id: number): Promise<unknown[]> {
  const gesehen: unknown[] = []
  const Sonde = () => {
    const { synopsis } = usePanelSynopse(id)
    if (synopsis !== undefined) gesehen.push(synopsis && [synopsis.satz, synopsis.deSource?.url])
    return null
  }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Sonde)))
  await act(async () => void (await new Promise((r) => setImmediate(r))))
  await act(async () => wurzel.unmount())
  return gesehen
}
abrufe.length = 0
pruefe('Film: Satz aus seiner Synopsen-Gruppe, Quelle ist die Filmseite', await handlungen(FILM), [['Ein Satz zum Film.', QUELLE.url]])
pruefe('abgerufen wird genau die eine Gruppe', abrufe, [`synopses/c${GRUPPE}.json`])
pruefe('Film ohne Eintrag in der Gruppe: kein Satz, der Hinweis steht', await handlungen(FILM - 64), [null])

console.log('Wer oben genannt wird, steht unten (N205):')
const coco: Partial<Title> = {
  dubHinweis: { quelle: 'justwatch', anbieter: ['Apple TV Store', 'Disney+', 'maxdome Store', 'YouTube', 'Netzkino', 'ZDF Select Amazon Channel '], arten: ['kl', 'a', 'k', 'a', 'f', 'a'] },
  streams: [{ platform: 'disneyplus', url: 'https://www.disneyplus.com/x' }, { platform: 'youtube', url: '' }] as Title['streams'],
  watchLinks: [{ name: 'ZDF Select', url: 'https://www.zdf.de/x', kind: 'stream' }] as Title['watchLinks'],
}
pruefe('die Kopfzeile bleibt vollständig', kasten('film', coco)[1], 'Bei Apple TV Store, Disney+, maxdome Store, YouTube, Netzkino, ZDF Select Amazon Channel ')
pruefe('unten dazu, was noch keine Zeile hat, mit Art', genannteOhneWeg(titel(coco)), [{ name: 'Apple TV Store', arten: 'kl' }, { name: 'maxdome Store', arten: 'k' }, { name: 'Netzkino', arten: 'f' }])
/** Welche Namen des Hinweises bleiben ohne Zeile, wenn der Titel diese Wege führt? */
const rest = (anbieter: string[], wege: string[], streams: Title['streams'] = []): string[] =>
  genannteOhneWeg(titel({ streams, dubHinweis: { quelle: 'justwatch', anbieter }, watchLinks: wege.map((name) => ({ name, url: 'https://x.invalid/', kind: 'stream' as const })) })).map((a) => a.name)
const PRIME = [{ platform: 'primevideo', url: 'https://watch.amazon.de/x' }] as Title['streams']
pruefe('derselbe Kanal über Amazon oder Apple TV hat schon seine Zeile', rest(['Wow Fiction', 'ZDFtivi Amazon channel', 'Amazon Arthaus Channel', 'Arthaus+ Apple TV channel', 'Kixi Select', 'Magenta TV+'], ['Amazon Prime (Wow Fiction)', 'Amazon Prime (ZDFtivi)', 'Amazon Prime (Arthaus)', 'Arthaus+ über Apple TV', 'KIXI', 'MagentaTV']), [])
pruefe('Kauf und Werbetarif bei Amazon öffnen die Prime-Seite', [rest(['Amazon Video', 'Amazon MX Player'], [], PRIME), rest(['Amazon Video', 'Amazon MX Player'], ['maxdome'])], [[], ['Amazon Video', 'Amazon MX Player']])
pruefe('verschiedene Anbieter mit ähnlichem Namen bleiben beide', rest(['ZDF Select Amazon Channel', 'Netzkino Select', 'Sky Store', 'Apple TV Store'], ['ZDF', 'Netzkino', 'Sky Go', 'Amazon Prime (Allstars)']), ['ZDF Select Amazon Channel', 'Netzkino Select', 'Sky Store', 'Apple TV Store'])
const hinweis = (anbieter: string[], arten?: string[], format: Title['format'] = 'MOVIE') => jwZeilen(titel({ format, dubHinweis: { quelle: 'justwatch', anbieter, arten } })).map((z) => [z.text.slice('detail.jw'.length), z.anbieter])
pruefe('eine Zeile je Art: Abo vor kostenlos vor Kauf, jeder einmal', hinweis(['A', 'B', 'C', 'D', 'E'], ['l', 'ak', 'fk', 'k', 'af']), [['Abo', 'B, E'], ['Frei', 'C'], ['KaufLeihe', 'A, D']])
pruefe('nur Kauf, nur Leihe, beides in einem Anbieter', [hinweis(['A'], ['k']), hinweis(['A'], ['l']), hinweis(['A'], ['kl'])], [[['Kauf', 'A']], [['Leihe', 'A']], [['KaufLeihe', 'A']]])
pruefe('ohne Art: Serie ist Abo, Film „Auch bei“', [hinweis(['Kixi'], undefined, 'TV'), hinweis(['Kixi'])], [[['Abo', 'Kixi']], [['Auch', 'Kixi']]])
pruefe('ohne Hinweis keine Zeile', jwZeilen(titel(WEG)), [])
/** Gezeichnetes Ergebnis: Text und ob darin etwas Antippbares steckt. */
const zeichne = async (element: ReturnType<typeof h>): Promise<{ text: string; antippbar: boolean }> => {
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(element))
  const gesehen: string[] = []
  const lauf = (k: { nodeName?: string; childNodes: unknown[] }): void => {
    gesehen.push(String(k.nodeName ?? '').toUpperCase())
    for (const kind of k.childNodes) lauf(kind as never)
  }
  lauf(dom.wurzel as never)
  const ergebnis = { text: dom.wurzel.textContent ?? '', antippbar: gesehen.includes('A') || gesehen.includes('BUTTON') }
  await act(async () => wurzel.unmount())
  return ergebnis
}
pruefe('Zeilen als Text, nicht antippbar, ohne „Link folgt“', await zeichne(h(JwWeitere, { title: titel(coco), t: translate as never })), { text: 'Kostenlos bei NetzkinoKauf und Leihe bei Apple TV Store, maxdome Store', antippbar: false })
const roh = (o: Partial<Title>): string => renderToStaticMarkup(h(JwWeitere, { title: titel(o), t: translate as never }))
pruefe('ohne offene Anbieter kein Element', roh(WEG), '')
pruefe('fehlt nichts mehr, ist der Text sichtbar', [roh(coco).includes('data-ohne-adresse'), roh(coco).includes('invisible')], [true, false])
const imKasten = await zeichne(h(AntwortKasten, { antwort: { art: 'film', hatSynchro: false, raus: 1, ohneWeg: false, imKino: false } as never, title: titel(coco), t: translate as never, today: '2026-12-28', stream: [h('a', { key: 'w', href: 'https://www.disneyplus.com/x' }, 'WegMitLink')] }))
pruefe('im Kasten stehen die Zeilen nach den Wegen', imKasten.text.indexOf('WegMitLink') >= 0 && imKasten.text.indexOf('Kauf und Leihe bei') > imKasten.text.indexOf('WegMitLink'), true)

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
