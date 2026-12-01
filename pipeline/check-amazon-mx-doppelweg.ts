/**
 * Zusicherung: „Amazon MX Player“ (JustWatchs Werbetarif von Prime Video) wird nie ein eigener Weg neben Prime Video (01.12.2026, Anlass
 * Chaika: „Prime Video“ und „Amazon Mx Player · kostenlos“ führten auf dieselbe Seite „In Prime enthalten“). Kanal-Links
 * („Amazon Prime (<Kanal>)“) entstehen in 09-6-3 und bleiben unberührt (Bestandswächter, Fall unten). Angebote wörtlich aus `data/justwatch-audio.json` (Eintrag 20462), Fixture-Titel.
 */
import type { Title } from '../shared/types.ts'
import { findeAmazonDoppelwege } from './check-amazon-mx-doppelweg-bestand.ts'
import { ergaenzeWegeOhneWeg, istAmazonMxPlayer, type JwEintrag } from './bau/11-2-2-wege-ohne-weg.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const GTI = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.2cb3e453-c7ef-794a-d0c3-1cb0f5ded346'
const KANAL = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.31e10a59-2146-4e0a-8837-bb8d9fda7457'
const jw = (id: number): Record<string, JwEintrag> => ({
  [String(id)]: {
    angebote: [
      { anbieter: 'Crunchyroll Amazon Channel', art: 'FLATRATE', audio: ['ja'], url: KANAL },
      { anbieter: 'Amazon MX Player', art: 'ADS', audio: ['de'], url: GTI },
      { anbieter: 'Amazon Prime Video', art: 'FLATRATE', audio: ['de'], url: GTI },
      { anbieter: 'Thalia', art: 'BUY', audio: [], url: 'https://www.thalia.de/shop/home/artikeldetails/A1056119825' },
    ],
  },
})
const titel = (id: number, streams: Title['streams']): Map<number, Title> =>
  new Map([[id, { id, streams, watchLinks: [], keywords: [], genres: [] } as unknown as Title]])
const lauf = (t: Map<number, Title>, id: number) => {
  ergaenzeWegeOhneWeg({ titles: t, jw: jw(id), handNein: new Set(), tmdbMehrdeutig: new Set(), istTot: () => false })
  return (t.get(id)!.watchLinks ?? []).map((w) => w.name)
}

console.log('\nAmazon MX Player neben Prime:')
pruefe('istAmazonMxPlayer("Amazon MX Player")', istAmazonMxPlayer('Amazon MX Player'))
pruefe('Kontrolle: „Amazon Prime Video“ ist kein MX Player', !istAmazonMxPlayer('Amazon Prime Video'))
pruefe('Kontrolle: „Crunchyroll Amazon Channel“ ist kein MX Player', !istAmazonMxPlayer('Crunchyroll Amazon Channel'))

const mitPrime = lauf(titel(900001, [{ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B07LHFLDBS' }] as Title['streams']), 900001)
pruefe('Titel mit Prime-Stream: kein „Amazon Mx Player“', !mitPrime.some((n) => /mx player/i.test(n)), mitPrime)
pruefe('Titel mit Prime-Stream: auch kein zweiter Prime-Weg (Amazon Prime Video)', !mitPrime.some((n) => /prime video/i.test(n)), mitPrime)

const ohnePrime = lauf(titel(900002, [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/G60919PW6' }] as Title['streams']), 900002)
pruefe('Titel ohne Prime-Stream: auch kein „Amazon Mx Player“ (kein Gratis-Beleg)', !ohnePrime.some((n) => /mx player/i.test(n)), ohnePrime)

/* Ohne jeden Stream gilt der Riegel „ohne jeden Weg“ nicht (leer): dort kommt der Kanal-Weg dazu, der MX Player nicht. */
const ohneStream = lauf(titel(900004, []), 900004)
pruefe('Titel ohne Stream: Kanal-Weg „Crunchyroll Amazon Channel“ steht weiter als Weg da', ohneStream.includes('Crunchyroll Amazon Channel'), ohneStream)
pruefe('Titel ohne Stream: trotzdem kein „Amazon Mx Player“', !ohneStream.some((n) => /mx player/i.test(n)), ohneStream)

console.log('\nBestandswächter (Fixture):')
const prime = { platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B07LHFLDBS' }
const wl = (name: string, url: string) => ({ name, url, kind: 'stream' })
const fall = (watchLinks: unknown[]) => findeAmazonDoppelwege([{ id: 900003, streams: [prime], watchLinks }] as never, { 'amazon:b07lhfldbs': 'amzn1.dv.gti.2cb3e453-c7ef-794a-d0c3-1cb0f5ded346' })
pruefe('Mx Player wird gefunden', fall([wl('Amazon Mx Player', GTI)]).length === 1)
pruefe('anderer Amazon-Name auf derselben gti wird gefunden', fall([wl('Amazon Video', GTI)]).length === 1)
pruefe('Kanal-Link auf derselben gti bleibt unbeanstandet', fall([wl('Amazon Prime (Aniverse)', GTI)]).length === 0)
pruefe('Link auf fremde gti bleibt unbeanstandet', fall([wl('Amazon Video', KANAL)]).length === 0)

console.log(`\nAmazon-MX-Doppelweg: ${verletzt === 0 ? 'ok' : `${verletzt} Verstöße`}`)
if (verletzt) process.exit(1)
