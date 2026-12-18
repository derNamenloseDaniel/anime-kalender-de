/**
 * Wächter zum Vorladen des Banners auf `/t/<Kennung>/` (17.12.2026, N-461): Der gebaute Kopf einer Seite mit Banner trägt ein `preload` auf
 * genau die Adresse, die das Panel als Hintergrund zeigt (`title.bannerImage`, unverändert); ohne Banner keine solche Zeile. Beide Seitenarten
 * (schlichte Titelseite und Seite mit Termin) und beide Bildquellen (TMDB, AniList) sind belegt. Feste Daten. Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { bannerVorladen } from './lib/banner-vorladen.ts'
import { head } from './lib/termin-seite.ts'
import { titelKopf } from './lib/titel-seite.ts'
import type { Umfeld } from './lib/titel-umfeld.ts'
import { ROOT } from './lib/util.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${info}`)
}

const TMDB = 'https://image.tmdb.org/t/p/w1280/7SJ4Oz86UgKuKivmMXvOanTVCJa.jpg'
const ANILIST = 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/135432-kmwEDXyeMdhE.jpg'
const UMFELD = { krumenJsonLd: '', krumenHtml: '', aehnlichHtml: '' } as unknown as Umfeld
const HEUTE = '2026-12-17'

const titel = (extra: Partial<Title>): Title => ({ id: 21, slug: 'one-piece', titleDe: 'One Piece', format: 'TV', episodes: 1000, genres: [], streams: [], ...extra }) as unknown as Title
const release = {
  slug: 'one-piece-joyn',
  titleId: 21,
  name: 'One Piece',
  platform: 'joyn',
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2026-12-01', lastEpisodeDate: '2026-12-24', episodeCount: 4, observed: { 1: '2026-12-01', 4: '2026-12-24' } },
  sources: [],
} as unknown as Release

const zeilen = (html: string, muster: RegExp): string[] => html.split('\n').filter((z) => muster.test(z))
const preloads = (html: string): string[] => zeilen(html, /rel="preload"/)
const seiten = (t: Title): [string, string][] => [
  ['Titelseite', titelKopf(t, UMFELD, 'abc12345')],
  ['Seite mit Termin', head(release, t, HEUTE, 21, 'one-piece', UMFELD)],
]

for (const [quelle, banner] of [['TMDB', TMDB], ['AniList', ANILIST]] as const) {
  for (const [art, html] of seiten(titel({ bannerImage: banner }))) {
    const p = preloads(html)
    pruefe(`${art}, ${quelle}: genau ein preload`, p.length === 1, String(p.length))
    pruefe(`${art}, ${quelle}: preload als Bild mit hoher Priorität auf die Adresse des Banners`, p[0] === `    <link rel="preload" as="image" href="${banner}" fetchpriority="high" />`, p[0])
    pruefe(`${art}, ${quelle}: preconnect auf dieselbe Herkunft, ohne crossorigin`, zeilen(html, /rel="preconnect"/).join() === `    <link rel="preconnect" href="${new URL(banner).origin}" />`)
    pruefe(`${art}, ${quelle}: preload steht vor dem Skript, das den Hash setzt`, html.indexOf('rel="preload"') < html.indexOf('<script>'))
  }
}

for (const [art, html] of [...seiten(titel({})), ...seiten(titel({ coverImage: TMDB }))]) {
  pruefe(`${art} ohne Banner: keine preload- oder preconnect-Zeile`, !html.includes('rel="preload"') && !html.includes('rel="preconnect"'))
}
pruefe('Seite mit Termin ohne Titel: keine Zeile', !head(release, undefined, HEUTE, 21, 'one-piece', UMFELD).includes('rel="preload"'))

/* Gegenproben des Helfers: nur https, keine Anführungszeichen, `&` maskiert. */
pruefe('Adresse ohne https: nichts', bannerVorladen('http://image.tmdb.org/x.jpg') === '' && bannerVorladen('//image.tmdb.org/x.jpg') === '')
pruefe('Adresse mit Anführungszeichen: nichts', bannerVorladen('https://a.example/x.jpg" onerror="x') === '')
pruefe('leer oder fehlend: nichts', bannerVorladen('') === '' && bannerVorladen(undefined) === '')
pruefe('& wird maskiert', bannerVorladen('https://a.example/x.jpg?a=1&b=2').includes('href="https://a.example/x.jpg?a=1&amp;b=2"'))

/* Das Panel zeigt `title.bannerImage` unverändert; ändert sich das, stimmt die Voraberhebung nicht mehr (kein zweiter Abruf, sonst doppelt). */
const buehne = readFileSync(resolve(ROOT, 'web/src/components/detail/buehne.tsx'), 'utf8')
pruefe('Panel-Kopf nimmt title.bannerImage unverändert', buehne.includes('<KopfGrund banner={title.bannerImage} '))
const kopfBild = readFileSync(resolve(ROOT, 'web/src/components/detail/kopf-bild.tsx'), 'utf8')
pruefe('Hintergrund nutzt die Adresse unverändert', kopfBild.includes('const bild = banner ?? cover') && kopfBild.includes('backgroundImage: bild ? `url(${bild})`'))

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-banner-vorladen: ok')
