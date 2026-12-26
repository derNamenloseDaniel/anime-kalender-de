/**
 * Katalogtag bei Crunchyroll (`lib/katalog-subtag.ts`, 26.12.2026): am japanischen Start ohne deutschen Ton kein Synchro-Datum.
 * Geprüft über den Bauschritt `uebernehmeAnisearchErstausgabe`; die Kennungen haben keinen Detailabruf.
 *
 * Aufruf: npx tsx pipeline/check-katalog-subtag.ts
 */
import { alle, ergaenzeAnisearchTitel, setzeZusatzPaare } from './bau/anisearch-titel.ts'
import { uebernehmeAnisearchErstausgabe } from './bau/09-5-0-erstausgabe.ts'
import { katalogTage, streicheKatalogSubTag, type KatalogTag } from './lib/katalog-subtag.ts'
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

const anderesHaus = lege(10, cr('2022-07-06'))
anderesHaus.deErstausgabe!.publisher = 'AniMoon Publishing GmbH'
const tagNurMonat = lege(11, cr('2022-07', ['Crunchyroll'], '2022-07-06'))
const ohneStart = lege(12, { dvon: '2022-07-06', pub: ['Crunchyroll'] })
const ohneErstausgabe = lege(13, cr('2022-07-06'))
delete ohneErstausgabe.deErstausgabe

const meldungen: string[] = []
const konsole = console.log
console.log = (...teile: unknown[]) => void meldungen.push(teile.join(' '))
uebernehmeAnisearchErstausgabe({ releases: [], titles: titel })
console.log = konsole
pruefe('die Baumeldung nennt Zahl und Kennungen', meldungen.filter((m) => m.includes('Katalogtage')), [
  '[pipeline] 4 Katalogtage von Crunchyroll am japanischen Start ohne deutschen Ton dort, nicht als Synchro-Datum: 90000001, 90000002, 90000003, 90000005',
])

pruefe('Tag weg, Disc-Verlag bleibt, Synchro bleibt', mitDisc.deErstausgabe, { synchro: true, publisher: 'AniMoon Publishing GmbH' })
pruefe('ohne Disc-Verlag bleibt nur die Synchro', ohneDisc.deErstausgabe, { synchro: true })
pruefe('vor dem ersten Express-Dub belegt auch ein heutiger Ton den Tag nicht', vorExpress.deErstausgabe, { synchro: true })
pruefe('deutscher Ton bei Crunchyroll belegt den Tag', mitTon.deErstausgabe?.von, '2022-07-06')
pruefe('sieben Tage nach dem Start zählen noch', amRand.deErstausgabe?.von, undefined)
pruefe('acht Tage danach nicht mehr', spaeter.deErstausgabe?.von, '2022-07-14')
pruefe('Netflix bleibt', netflix.deErstausgabe?.von, '2023-11-23')
pruefe('ein anderer Tag als im Katalog bleibt', andererTag.deErstausgabe?.von, '2025-01-10')
pruefe('japanischer Start nur als Monat: nichts entschieden', nurMonat.deErstausgabe?.von, '2022-07-06')

pruefe('anderer Verlag als im Katalog bleibt', anderesHaus.deErstausgabe?.von, '2022-07-06')
pruefe('deutscher Tag nur als Monat bleibt', tagNurMonat.deErstausgabe?.von, '2022-07')
pruefe('ohne japanischen Start nichts entschieden', ohneStart.deErstausgabe?.von, '2022-07-06')
pruefe('ohne Erstausgabe passiert nichts', ohneErstausgabe.deErstausgabe, undefined)

const direkt = { deErstausgabe: { von: '2022-07-06', publisher: 'Crunchyroll' } } as unknown as Title
pruefe('meldet, ob der Tag gestrichen wurde', [streicheKatalogSubTag(direkt, cr('2022-07-06'), () => false), streicheKatalogSubTag(direkt, cr('2022-07-06'), () => false)], [true, false])

/* Verdrahtung: beide Übernahmewege aus dem Katalog merken sich die Zeile, sonst prüft der Bauschritt nichts. */
const zeilen = Object.entries(alle())
const seite = (dub: string): number => Number(zeilen.find(([, e]) => e.dub === dub && e.dvon)![0])
const [d, c, ohne, geplant, fertig] = [seite('d'), seite('c'), seite('-'), seite('p'), Number(zeilen.filter(([, e]) => e.dub === 'd' && e.dvon)[1]![0])]
const gepaart = new Map<number, Title>(
  [1, 2, 3, 4, 5].map((n) => [n, { id: n, titleDe: 'x', ...(n === 5 ? { deErstausgabe: { von: '2000-01-01' } } : {}) } as unknown as Title]),
)
setzeZusatzPaare([[1, d], [2, c], [3, ohne], [4, geplant], [5, fertig], [6, d]])
katalogTage.clear()
ergaenzeAnisearchTitel(gepaart, new Map(), new Map())
pruefe('Paar mit Deutsch merkt sich die Katalogzeile', [katalogTage.get(1), katalogTage.get(2), gepaart.get(1)!.deErstausgabe?.von], [alle()[d], alle()[c], alle()[d]!.dvon])
pruefe('ohne, geplantes oder schon belegtes Deutsch: keine Zeile', [3, 4, 5, 6].map((n) => katalogTage.has(n)), [false, false, false, false])
const eigene = [...gepaart.values()].find((t) => t.id > 6 && t.deErstausgabe)!
pruefe('eigene aniSearch-Zeile merkt sich den Katalog', katalogTage.get(eigene.id)?.dvon, eigene.deErstausgabe!.von)

if (fehler) process.exit(1)
console.log('Katalogtag bei Crunchyroll: 18 Fälle grün')
