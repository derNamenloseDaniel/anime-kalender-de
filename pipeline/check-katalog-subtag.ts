/**
 * Katalogtag bei Crunchyroll (`lib/katalog-subtag.ts`, 26.12.2026): am japanischen Start ohne deutschen Ton kein Synchro-Datum.
 * Geprüft über den Bauschritt `uebernehmeAnisearchErstausgabe`; die Kennungen haben keinen Detailabruf.
 *
 * Aufruf: npx tsx pipeline/check-katalog-subtag.ts
 */
import { katalogTage } from './bau/anisearch-titel.ts'
import { uebernehmeAnisearchErstausgabe } from './bau/09-5-0-erstausgabe.ts'
import type { KatalogTag } from './lib/katalog-subtag.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
const pruefe = (name: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`ROT ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const titel = new Map<number, Title>()
const lege = (nr: number, k: KatalogTag, streams: unknown[] = [], tag = k.dvon): Title => {
  const id = 90_000_000 + nr
  const t = { id, titleRomaji: `T${nr}`, streams, deErstausgabe: { von: tag, publisher: k.pub?.[0], synchro: true } } as unknown as Title
  titel.set(id, t)
  katalogTage.set(id, k)
  return t
}
const cr = (dvon: string, pub = ['Crunchyroll'], von = dvon): KatalogTag => ({ von, dvon, pub })
const ton = (dub?: boolean) => [{ platform: 'crunchyroll', url: 'u', ...(dub === undefined ? {} : { dub }) }]

const mitDisc = lege(1, cr('2022-07-06', ['Crunchyroll', 'AniMoon Publishing GmbH']), ton())
const ohneDisc = lege(2, cr('2021-06-29', ['Crunchyroll'], '2021-06-28'))
const vorExpress = lege(3, cr('2020-01-01'), ton(true))
const mitTon = lege(4, cr('2022-07-06'), ton(true))
const amRand = lege(5, cr('2022-07-13', ['Crunchyroll'], '2022-07-06'))
const spaeter = lege(6, cr('2022-07-14', ['Crunchyroll'], '2022-07-06'))
const netflix = lege(7, cr('2023-11-23', ['Netflix, Inc.']))
const andererTag = lege(8, cr('2022-07-06'), [], '2025-01-10')
const nurMonat = lege(9, cr('2022-07-06', ['Crunchyroll'], '2022-07'))

uebernehmeAnisearchErstausgabe({ releases: [], titles: titel })

pruefe('Tag weg, Disc-Verlag bleibt, Synchro bleibt', mitDisc.deErstausgabe, { synchro: true, publisher: 'AniMoon Publishing GmbH' })
pruefe('ohne Disc-Verlag bleibt nur die Synchro', ohneDisc.deErstausgabe, { synchro: true })
pruefe('vor dem ersten Express-Dub belegt auch ein heutiger Ton den Tag nicht', vorExpress.deErstausgabe, { synchro: true })
pruefe('deutscher Ton bei Crunchyroll belegt den Tag', mitTon.deErstausgabe?.von, '2022-07-06')
pruefe('sieben Tage nach dem Start zählen noch', amRand.deErstausgabe?.von, undefined)
pruefe('acht Tage danach nicht mehr', spaeter.deErstausgabe?.von, '2022-07-14')
pruefe('Netflix bleibt', netflix.deErstausgabe?.von, '2023-11-23')
pruefe('ein anderer Tag als im Katalog bleibt', andererTag.deErstausgabe?.von, '2025-01-10')
pruefe('japanischer Start nur als Monat: nichts entschieden', nurMonat.deErstausgabe?.von, '2022-07-06')

if (fehler) process.exit(1)
console.log('Katalogtag bei Crunchyroll: 9 Fälle grün')
