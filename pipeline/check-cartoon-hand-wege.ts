/**
 * Handwege für Cartoons (`data/watch-links.yaml`, negative Kennung; 26.12.2026): `ergaenzeCartoonHandWege` legt den Weg an,
 * ohne Quelle oder ohne Titel nicht, und dieselbe Adresse nie doppelt. Aufruf: `npm run check:logic`.
 */
import { ergaenzeCartoonHandWege } from './bau/cartoon-belege.ts'
import { ohneStreamingWeg } from '../shared/ohne-weg.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function erwarte(name: string, ok: boolean): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}`)
}

const titel = (id: number, watchLinks?: Title['watchLinks']) => ({ id, streams: [], ...(watchLinks ? { watchLinks } : {}) }) as unknown as Title
const zdf = { name: 'ZDF', url: 'https://example.org/serie', kind: 'stream' as const }
const kauf = { name: 'Shop', url: 'https://example.org/kauf', kind: 'buy' as const }
const eintrag = (anilistId: number, sources: string[] | undefined) => ({ anilistId, links: [zdf], sources }) as Parameters<typeof ergaenzeCartoonHandWege>[1] extends (infer E)[] | undefined ? E : never

const mit = titel(-1, [kauf])
erwarte('Weg mit Quelle zählt 1', ergaenzeCartoonHandWege([mit], [eintrag(-1, ['https://example.org/serie'])]) === 1)
erwarte('der Stream-Weg steht vorn, der Kaufweg bleibt', mit.watchLinks?.map((w) => w.name).join() === 'ZDF,Shop')
erwarte('damit hat der Titel einen Streaming-Weg', !ohneStreamingWeg(mit))
erwarte('dieselbe Adresse kommt nicht doppelt', ergaenzeCartoonHandWege([mit], [eintrag(-1, ['x'])]) === 0 && mit.watchLinks?.length === 2)

const ohneQuelle = titel(-2)
erwarte('ohne sources kein Weg', ergaenzeCartoonHandWege([ohneQuelle], [eintrag(-2, undefined)]) === 0 && !ohneQuelle.watchLinks)
erwarte('leere sources: kein Weg', ergaenzeCartoonHandWege([ohneQuelle], [eintrag(-2, [])]) === 0 && !ohneQuelle.watchLinks)
erwarte('unbekannter Titel: nichts', ergaenzeCartoonHandWege([ohneQuelle], [eintrag(-3, ['x'])]) === 0)

const tot = titel(-4)
erwarte('tote Adresse kommt nicht an den Titel', ergaenzeCartoonHandWege([tot], [eintrag(-4, ['x'])], (url) => url === zdf.url) === 0 && !tot.watchLinks)

const echt = titel(-66554)
ergaenzeCartoonHandWege([echt])
erwarte('Beutolomäus und die Prinzessin bekommt den ZDF-Weg aus der Datei', echt.watchLinks?.[0]?.name === 'ZDF' && !ohneStreamingWeg(echt))

if (verletzt) process.exit(1)
