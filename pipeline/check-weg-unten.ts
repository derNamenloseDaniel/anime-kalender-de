/**
 * Zusicherung zur Unterzeile einer Bezugsweg-Pille (`wegUnten` in `web/src/components/detail/wege-zeilen.tsx`):
 * Folge-Hinweis vor Folgenzahl aus Belegen, eine Zahl über den Verweis nur bei `dub: true`, sonst keine Unterzeile.
 * Gerendert wird `streamZeilen`. Aufruf: `npm run check:logic`.
 */
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Title, WatchLink } from '../shared/types.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { gruppiereKaufwege } from '../web/src/components/detail/pillen.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const deutsch = [{ from: 1, to: 12, dub: true }]
const weg = (url: string, extra: Partial<WatchLink>): WatchLink => ({ name: 'Videoload', url, kind: 'stream', zugang: 'kauf', ...extra })
const titel = (streams: unknown[]) => ({ id: 1, slug: 'x', format: 'TV', episodes: 12, streams, watchLinks: [] }) as unknown as Title

function pille(w: WatchLink, title: Title, art = 'kauf'): string {
  const zeilen = streamZeilen({
    sortiertNachZugang: [{ art, plattformen: [], streamWege: gruppiereKaufwege([w]) }] as never,
    title,
    t: ((k: string, p?: { n?: number }) => (p?.n === undefined ? k : `${k}:${p.n}`)) as never,
    today: '2026-10-13',
    folgenAngabeFuer: (s) => `ZAHL(${s?.url}|${s?.dubRanges?.length ?? 0})`,
    dubZeilen: () => [],
    releaseJePlattform: new Map(),
    streamReleases: [],
    releases: [],
    tvVorbei: [],
  })
  return renderToStaticMarkup(createElement(Fragment, null, ...zeilen))
}

console.log('\nUnterzeile eines Bezugswegs:')
const leer = titel([])
const nurFolge = pille(weg('https://x/a', { nurFolge: 7, dubRanges: deutsch }), leer)
pruefe('nurFolge: Folge-Hinweis statt Folgenzahl', nurFolge.includes('detail.nurFolge:7') && !nurFolge.includes('ZAHL('), nurFolge.slice(0, 300))
const nurFolge2 = pille(weg('https://x/b', { nurFolge: 3 }), leer)
pruefe('nurFolge ohne Ranges: Folge-Hinweis mit eigener Zahl', nurFolge2.includes('detail.nurFolge:3'), nurFolge2.slice(0, 300))
const beleg = pille(weg('https://x/c', { dubRanges: deutsch }), leer)
pruefe('Beleg mit Ranges: Folgenzahl der Adresse', beleg.includes('ZAHL(https://x/c|1)'), beleg.slice(0, 300))
const verweisJa = pille(weg('https://x/d', {}), titel([{ platform: 'netflix', url: 'https://x/d', dub: true }]))
pruefe('Verweis mit dub: true: Folgenzahl', verweisJa.includes('ZAHL(https://x/d|0)'), verweisJa.slice(0, 300))
const verweisNein = pille(weg('https://x/e', {}), titel([{ platform: 'netflix', url: 'https://x/e', dub: false }]))
pruefe('Verweis mit dub: false: keine Zahl', !verweisNein.includes('ZAHL(') && !verweisNein.includes('detail.nurFolge'), verweisNein.slice(0, 300))
const ohneVerweis = pille(weg('https://x/f', {}), titel([{ platform: 'netflix', url: 'https://x/andere', dub: true }]))
pruefe('Verweis mit anderer Adresse: keine Zahl', !ohneVerweis.includes('ZAHL('), ohneVerweis.slice(0, 300))

const vorbei = [{ ab: '2000-01-01T00:00', ende: '2000-01-02T00:00', staffel: 1, von: 1, bis: 5 }]
const toggoTitel = titel([])
toggoTitel.watchLinks = [
  { name: 'andere', url: 'https://www.toggo.de/andere', kind: 'stream' },
  { name: 'Toggo', url: 'https://www.toggo.de/serie', kind: 'stream', toggo: vorbei },
] as never
const toggo = pille(weg('https://www.toggo.de/serie', { dubRanges: deutsch }), toggoTitel)
pruefe('Toggo: Fenster der eigenen Adresse statt Folgenzahl', toggo.includes('gerade keine Folge') && !toggo.includes('ZAHL('), toggo.slice(0, 300))
const toggoOhne = pille(weg('https://www.toggo.de/andere', { dubRanges: deutsch }), toggoTitel)
pruefe('Toggo ohne Fenster: keine Unterzeile, keine Zahl', !toggoOhne.includes('gerade keine Folge') && !toggoOhne.includes('ZAHL('), toggoOhne.slice(0, 300))

console.log('\nZugang unter den Shops eines westlichen Films:')
const film = (o: Partial<Title> = {}): Title => ({ ...titel([]), format: 'MOVIE', westlich: true, ...o })
const zugang = (title: Title, art: string): string[] => ['bereich.kauf', 'bereich.abo', 'kostenlos.ganz'].filter((k) => pille(weg('https://x/g', {}), title, art).includes(k))
const jeArt = ['kauf', 'abo', 'kostenlos', 'unbekannt'].map((art) => zugang(film(), art).join())
pruefe('Kauf, Abo, kostenlos; ohne bekannte Art nichts', jeArt.join('|') === 'bereich.kauf|bereich.abo|kostenlos.ganz|', jeArt)
const andere = [zugang(film({ format: 'TV' }), 'kauf'), zugang(film({ westlich: undefined }), 'kauf')].flat()
pruefe('Serie und Anime-Film bleiben ohne die Zeile', andere.length === 0, andere)
const gemeldet = pille(weg('https://x/h', { gemeldet: 'Magazin' }), leer)
pruefe('nur gemeldet: die Quelle steht darunter, sonst nie', gemeldet.includes('kal.laut') && !verweisJa.includes('kal.laut'), gemeldet.slice(0, 300))

if (verletzt) {
  console.error(`\n${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
