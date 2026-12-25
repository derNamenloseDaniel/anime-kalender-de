/**
 * Zusicherung (Daniel, 25.12.2026, F194): Draußen bleibt nur, was aniSearch oder AniList als Hentai führt; `isAdult` und „Keine Jugendfreigabe"
 * sperren allein nicht. Ein AniList-Titel ab 18 und seine aniSearch-Seite stehen einmal da, und ab 18 geht kein ungeprüftes Bild raus.
 * Sammler (`sortiereEin`) und Bau (`baueTitel`) laufen echt, gegen eine Kulisse unter `AK_ROOT` mit Kennungen ab 900000.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const BASIS = 10_000_000
const wurzel = mkdtempSync(join(tmpdir(), 'ak-ab18-'))
const schreibe = (name: string, inhalt: unknown) => {
  const ziel = join(wurzel, 'data', name)
  mkdirSync(join(ziel, '..'), { recursive: true })
  writeFileSync(ziel, typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const seite = (mal: number, mehr: Record<string, unknown> = {}) => ({ t: `Probe ${mal}`, ty: 'OVA', y: 2021, f: 1, dub: 'd', dvon: '2021-09-28', pub: ['Probeverlag'], mal, ...mehr })
schreibe('anisearch-eintraege.json', {
  '901': seite(801, { de: 'Probe deutsch', a18: 1 }), // Seite zum AniList-Titel 900001 (ab 18)
  '905': seite(805), // AniList ohne `isAdult`: bleibt unverbunden
  '906': seite(806), // zwei Seiten zu einer MAL: keine Verbindung
  '907': seite(806),
  '908': seite(808, { a18: 1 }), // nur bei aniSearch, ab 18
  '909': seite(809, { a18: 1 }), // nur bei aniSearch, ab 18, angesehen
  '910': seite(810), // stand schon vor F194 als Zeile da, AniList 900007 ist ab 18
  '902': seite(802), // Seite zur MAL eines AniList-Hentai-Titels
})
schreibe('anisearch.json', { '900040': { anisearchId: 990 } }) // AniList-Titel, dessen zugeordnete Seite aniSearch als Hentai führt
schreibe('cover-eigen.json', { '905': { datei: 'anisearch/905.webp' }, '908': { datei: 'anisearch/908.webp' } })
schreibe('tmdb-banner.json', { '900004': { p: '/z.jpg' }, '900012': { p: '/y.jpg' } })
schreibe('anisearch-eintraege-ausgelassen.json', { '990': { g: 'hentai', mal: 803 }, '991': { g: 'unnoetig', mal: 804 }, '992': { g: 'hentai-anilist', mal: 810 } })
for (const leer of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml', 'synchro-von-hand.yaml', 'ohne-synchro-von-hand.yaml']) schreibe(leer, '[]')
schreibe('ankuendigungen.yaml', 'eintraege: []')
schreibe('curated/.leer', '')
schreibe('cover-ab18-geprueft.yaml', `- id: 900004\n  tmdb: true\n- id: 900011\n  nurCover: true\n- id: ${BASIS + 909}\n- id: 900012\n`)
const katalog = (id: number, mal: number, genres: string[], mehr = {}) => ({ id, mal, t: [`Katalog ${id}`, null, null], format: 'TV', jahr: 2021, folgen: 8, genres, score: null, cover: null, rel: [], ...mehr })
schreibe('cache/anilist-katalog.json', { eintraege: [katalog(900020, 820, ['Drama'], { ab18: true }), katalog(900021, 821, ['Hentai']), katalog(900022, 803, ['Drama']), katalog(900023, 810, ['Drama'], { ab18: true })] })
schreibe('stammdaten/anilist-eingefroren.json', { eintraege: [katalog(900020, 820, ['Drama'], { ab18: true, folgen: 9 }), katalog(900024, 824, ['Drama']), katalog(900025, 825, ['Hentai'])] })
process.env.AK_ROOT = wurzel

const { istHentaiAniSearch, istHentaiAniList, hentaiLautAniSearch, hentaiGrund } = await import('./lib/hentai.ts')
const { malAlsZeile, ladeGeprueft, setzeAb18Sperre, bildGesperrt, bannerGesperrt, nurEigenesBild } = await import('./lib/ab18-bild.ts')
const { ab18Paare, ab18Kennungen, bereiteAb18Vor } = await import('./bau/ab18.ts')
const { auslassGrund, anilistUrteilZu, sortiereEin, gruendeText, istAb18AniSearch } = await import('./fetch-anisearch-eintraege.ts')
const { ladeKatalogEintraege } = await import('./lib/katalog-eingefroren.ts')
const { katalogEintragAus } = await import('./lib/anilist.ts')
const { offeneKennungen } = await import('./lib/anisearch-cover-eigen.ts')
const { coverFuer } = await import('./bau/cover-regel.ts')
const { mitProduktFeldern } = await import('./bau/produkt-regel.ts')
const { baueTitel } = await import('./bau/02-titel.ts')
const { ergaenzeAnisearchTitel, setzeZusatzPaare } = await import('./bau/anisearch-titel.ts')

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
}
const leise = <T>(f: () => T): T => {
  const { log, warn } = console
  console.log = console.warn = () => {}
  try {
    return f()
  } finally {
    Object.assign(console, { log, warn })
  }
}
/** Ein Abbruch ist eine verletzte Zusicherung, kein Ende der Prüfung. */
function versuche(f: () => unknown): unknown {
  try {
    return leise(f)
  } catch (err) {
    return `Abbruch: ${(err as Error).message}`
  }
}

console.log('\nDie Regel:')
gleich('aniSearch Hauptgenre Hentai', istHentaiAniSearch({ genres: { main: ['Hentai'] } }), true)
gleich('aniSearch Hentai als zweites Hauptgenre', istHentaiAniSearch({ genres: { main: ['Drama', 'Hentai'] } }), true)
gleich('aniSearch Schlagwort Hentai', istHentaiAniSearch({ genres: { main: ['Drama'], tags: ['Hentai'] } }), true)
gleich('„Keine Jugendfreigabe" allein ist kein Hentai', istHentaiAniSearch({ genres: { main: ['Drama'], tags: ['Keine Jugendfreigabe', 'Ecchi'] } }), false)
gleich('ohne Genres', istHentaiAniSearch({}), false)
gleich('AniList Genre Hentai / Ecchi / ohne', [istHentaiAniList({ genres: ['Hentai'] }), istHentaiAniList({ genres: ['Ecchi'] }), istHentaiAniList({})], [true, false, false])
const laut = hentaiLautAniSearch()
gleich('aniSearch-Hentai: nur Grund hentai, als Seite und MAL', [[...laut.ids], [...laut.mal]], [[990], [803]])
gleich('AniList sagt Hentai', hentaiGrund({ idMal: 1, genres: ['Hentai'] }, laut), 'AniList')
gleich('Widerspruch: aniSearch sagt Hentai über die MAL', hentaiGrund({ idMal: 803, genres: ['Drama'] }, laut), 'aniSearch')
gleich('Widerspruch: aniSearch sagt Hentai über die zugeordnete Seite', hentaiGrund({ idMal: 2, genres: [] }, laut, 990), 'aniSearch')
gleich('unnötig ausgelassen ist kein Hentai', hentaiGrund({ idMal: 804, genres: [] }, laut, 991), undefined)

console.log('\nSammler:')
const roh = (id: number, mal: number, mehr: Record<string, unknown> = {}) => ({ id, title: `Roh ${id}`, type: 'OVA', year: 2021, external_ids: { myanimelist: mal }, genres: { main: ['Drama'] }, releases: { de: { dubbed: 'Ja' } }, ...mehr })
const nichtFrei = roh(950, 850, { genres: { main: ['Drama'], tags: ['Keine Jugendfreigabe'] } })
const hentaiRoh = roh(951, 851, { genres: { main: ['Hentai'] } })
const nurAniList = roh(952, 852)
const musik = roh(953, 853, { type: 'Musikvideo' })
gleich('Vermerk a18: Schlagwort, Cover 18, Cover 16', [istAb18AniSearch(nichtFrei), istAb18AniSearch({ cover: { nsfw: 18 } }), istAb18AniSearch({ cover: { nsfw: 16 } })], [true, true, false])
const anilistSagt = new Set([852])
gleich('Gründe je Fall', [nichtFrei, hentaiRoh, nurAniList, musik].map((r) => auslassGrund(r, anilistSagt) ?? 'geführt'), ['geführt', 'hentai', 'hentai-anilist', 'unnoetig'])
const eintraege: Record<string, Record<string, unknown>> = { '954': { t: 'alt', dub: 'd' } }
const ausgelassen: Parameters<typeof sortiereEin>[2] = {}
const urteil = { hentai: anilistSagt, ab18: new Set([856]) }
const zahl = sortiereEin([nichtFrei, hentaiRoh, nurAniList, musik, roh(954, 854, { synonyms: ['Neu'], related: { anime: { '7': 'Sequel' } } }), roh(956, 856), roh(957, 857)], eintraege, ausgelassen, urteil)
gleich('verarbeitet, geführt, mit a18', [zahl, Object.keys(eintraege).sort(), eintraege['950']?.a18, eintraege['950']?.dub], [7, ['950', '954', '956', '957'], 1, 'd'])
gleich('AniList isAdult setzt a18, sonst nicht', [eintraege['956']?.a18, eintraege['957']?.a18], [1, undefined])
gleich('vorhandener Eintrag bekommt nur Synonyme', eintraege['954'], { t: 'alt', dub: 'd', syn: ['Neu'], rel: { '7': 'Sequel' } })
gleich('ausgelassen mit Grund und MAL', ausgelassen, { '951': { g: 'hentai', mal: 851 }, '952': { g: 'hentai-anilist', mal: 852 }, '953': { g: 'unnoetig', mal: 853 } })
gleich('Gründe gezählt, häufigster zuerst', gruendeText({ '1': { g: 'hentai' }, '2': { g: 'unnoetig' }, '3': { g: 'unnoetig' } }), '2 unnoetig, 1 hentai')
const ohne: [Record<string, Record<string, unknown>>, Parameters<typeof sortiereEin>[2]] = [{}, {}]
const ohneMal = roh(955, 0)
gleich('AniList stumm: mit MAL wartet, ohne MAL und Hentai laufen weiter', [sortiereEin([nichtFrei, nurAniList, hentaiRoh, ohneMal], ...ohne, undefined), Object.keys(ohne[0]), Object.keys(ohne[1])], [2, ['955'], ['951']])
const gefragt: number[][] = []
const antwort = await anilistUrteilZu([nichtFrei, hentaiRoh, nurAniList, musik], async (...args: unknown[]) => {
  gefragt.push(args as never)
  return new Map([[850, { genres: ['Ecchi'], isAdult: true }], [852, { genres: ['Hentai'], isAdult: false }]]) as never
})
gleich('AniList wird nur nach offenen MAL gefragt und nennt Hentai und isAdult', [gefragt, [...antwort!.hentai], [...antwort!.ab18]], [[[[850, 852], undefined, true]], [852], [850]])
const gemeldet: string[] = []
const { warn } = console
console.warn = (...a: unknown[]) => void gemeldet.push(a.join(' '))
const ausfall = await anilistUrteilZu([nurAniList], async () => Promise.reject(new Error('503')))
console.warn = warn
gleich('AniList-Ausfall ist keine Auskunft und wird gemeldet', [ausfall, gemeldet.some((z) => z.includes('503'))], [undefined, true])

console.log('\nPaare und Bildsperre:')
const medium = (id: number, idMal: number, isAdult: boolean) => ({ id, idMal, isAdult })
const seiten = { '901': { mal: 801 }, '905': { mal: 805 }, '906': { mal: 806 }, '907': { mal: 806 }, '908': { a18: 1 as const } }
gleich('Paar nur ab 18 und nur bei genau einer Seite', ab18Paare([medium(900001, 801, true), medium(900005, 805, false), medium(900006, 806, true)], seiten), [[900001, 901]])
gleich('Kennungen ab 18: Titel, Katalog, Zeile zur MAL, Zeile mit Vermerk', ab18Kennungen([medium(900001, 801, true), medium(900005, 805, false)], seiten, [{ id: 900020, ab18: true }, { id: 900023 }]), [900001, 900020, BASIS + 901, BASIS + 908])
gleich('geprüft-Liste gelesen', [...ladeGeprueft().keys()], [900004, 900011, BASIS + 909, 900012])
gleich('Zahl ohne Cover', setzeAb18Sperre([900003, 900004, 900011, 900012, 900003]), 1)
gleich('ungeprüft: beide Bilder gesperrt', [bildGesperrt(900003), bannerGesperrt(900003)], [true, true])
gleich('geprüft: beide frei', [bildGesperrt(900004), bannerGesperrt(900004)], [false, false])
gleich('nurCover: Banner bleibt weg', [bildGesperrt(900011), bannerGesperrt(900011)], [false, true])
gleich('TMDB nur mit eigenem Vermerk; ungesperrt ohne Vermerk nur das eigene Bild', [nurEigenesBild(900004), nurEigenesBild(900011), nurEigenesBild(900003), nurEigenesBild(900099)], [false, true, false, false])
schreibe('tmdb-poster.json', { '900004': { p: '/a.jpg' }, '900011': { p: '/b.jpg' } })
gleich('TMDB-Plakat verdrängt das angesehene Bild nur mit Vermerk', [coverFuer(900011, 'x.jpg'), coverFuer(900004, 'x.jpg')], ['x.jpg', 'https://image.tmdb.org/t/p/w500/a.jpg'])
gleich('Cover-Regel achtet die Sperre', [coverFuer(900003, 'x.jpg'), coverFuer(900099, 'x.jpg')], [undefined, 'x.jpg'])
setzeAb18Sperre([BASIS + 908])
gleich('ohne Plakat gilt die eigene Kopie, ab 18 ungeprüft auch sie nicht', [coverFuer(BASIS + 905, undefined), coverFuer(BASIS + 908, undefined)], ['https://cover.anime-kalender.de/anisearch/905.webp', undefined])
setzeAb18Sperre([900003, 900004, 900011, 900012])
const bild = (id: number) => mitProduktFeldern({ id, bannerImage: 'b.jpg', genres: [] } as unknown as Title, undefined).bannerImage
gleich('Produktregel achtet Sperre und TMDB-Vermerk beim Banner', leise(() => [bild(900011), bild(900012), bild(900004)]), [undefined, 'b.jpg', 'https://image.tmdb.org/t/p/w1280/z.jpg'])
gleich('aniSearch-Bild einer Seite ab 18 wird nicht gespiegelt', offeneKennungen([{ id: BASIS + 1010 }, { id: BASIS + 908 }, { id: BASIS + 905 }], {}), ['905', '1010'])

gleich('als Zeile gilt: MAL, deutsche Fassung, ohne a18', [...malAlsZeile({ '1': { mal: 1, dub: 'd' }, '2': { mal: 2, dub: '-' }, '3': { mal: 3, dub: 'p', a18: 1 }, '4': { dub: 'd' } })], [1])
console.log('\nKatalog:')
gleich('ohne Hentai beider Quellen, eingefrorene Einträge ersetzen und ergänzen den Abruf', ladeKatalogEintraege().map((e) => [e.id, e.folgen]), [[900020, 9], [900024, 8]])
const k = (isAdult: boolean) => katalogEintragAus({ id: 1, idMal: 2, title: { romaji: 'x', english: null, native: null }, format: 'TV', episodes: 1, seasonYear: 2021, averageScore: null, genres: [], coverImage: { large: null }, isAdult }).ab18
gleich('Katalog merkt isAdult', [k(true), k(false)], [true, undefined])

console.log('\nBau:')
const media = (id: number, idMal: number, mehr: Record<string, unknown> = {}) => ({ id, idMal, isAdult: true, episodes: 1, format: 'OVA', title: { romaji: `Probe ${idMal}` }, genres: ['Drama'], coverImage: { large: `c${id}.jpg` }, startDate: { year: 2021, month: 1, day: 1 }, ...mehr }) as never
const byMal = { 801: media(900001, 801), 802: media(900002, 802, { genres: ['Hentai'] }), 803: media(900003, 803), 804: media(900004, 804), 810: media(900007, 810), 840: media(900040, 840) }
leise(() => bereiteAb18Vor([]))
const protokoll: string[] = []
const { log } = console
console.log = (...a: unknown[]) => void protokoll.push(a.join(' '))
const byAniId = { 900030: media(900030, 830, { genres: ['Hentai'] }), 900032: media(900032, 832, { genres: ['Hentai'] }), 900031: media(900031, 831), 900001: media(900001, 801, { title: { romaji: 'Doppelt' } }) }
const gebaut = baueTitel({ byMal, confidenceRaw: {}, byAniId }).titles
console.log = log
const zeile = (anfang: string) => protokoll.map((z) => z.slice(z.indexOf(anfang))).find((z) => z.startsWith(anfang))
gleich('Protokoll zählt Hentai je Quelle', zeile('Hentai ausgelassen'), 'Hentai ausgelassen: 5 AniList-Titel (3 nach AniList-Genre, 2 nur nach aniSearch)')
gleich('Protokoll nennt Paare und Bildsperre', zeile('Ab 18:'), 'Ab 18: 1 AniList-Titel mit ihrer aniSearch-Seite verbunden, 5 Kennungen ohne Bild (ungeprüft)')
gleich('zugeordnete Hentai-Seite sperrt den AniList-Titel', gebaut.has(900040), false)
gleich('by-id überschreibt den MyDubList-Titel nicht', gebaut.get(900001)?.titleRomaji, 'Probe 801')
gleich('ein Hentai-Titel zählt nicht zur Bildsperre', bildGesperrt(900002), false)
gleich('ab 18 kommt, Hentai beider Quellen nicht (auch nicht aus by-id)', [900001, 900002, 900003, 900004, 900030, 900031].map((id) => gebaut.has(id)), [true, false, false, true, false, true])
gleich('was schon als Zeile mit Deutsch dasteht, behält sie', [gebaut.has(900007), gebaut.has(BASIS + 910), bildGesperrt(BASIS + 910)], [false, true, false])
gleich('keine zweite Zeile neben dem AniList-Titel', gebaut.has(BASIS + 901), false)
gleich('der AniList-Titel erbt den deutschen Namen seiner Seite', gebaut.get(900001)?.titleDe, 'Probe deutsch')
gleich('der AniList-Titel erbt die deutsche Erstausgabe seiner Seite', gebaut.get(900001)?.deErstausgabe, { von: '2021-09-28', publisher: 'Probeverlag', synchro: true })
gleich('Seite ohne AniList-Titel bleibt eine Zeile', gebaut.has(BASIS + 908), true)
gleich('nach dem Bau: ungeprüft gesperrt, geprüft frei', [900001, 900004, 900031, BASIS + 908, BASIS + 909].map(bildGesperrt), [true, false, true, true, false])

console.log('\nPaar und deutscher Name:')
const benannt = new Map([[900051, { id: 900051, titleDe: 'Schon benannt' }], [900052, { id: 900052 }], [900053, { id: 900053 }]] as unknown as [number, Title][])
setzeZusatzPaare([[900051, 901], [900052, 905], [900053, 901], [900059, 901]])
gleich('ein Paar ohne Titel im Bestand bricht den Bau nicht ab', versuche(() => ergaenzeAnisearchTitel(benannt, new Map(), new Map()) > 0), true)
gleich('vorhandener Name bleibt, ohne Namen der Seite kommt kein Feld, sonst der Name der Seite', [benannt.get(900051)?.titleDe, 'titleDe' in benannt.get(900052)!, benannt.get(900053)?.titleDe], ['Schon benannt', false, 'Probe deutsch'])

console.log('\nFehlende Dateien (frischer Klon) gelten als leer:')
for (const name of ['anisearch-eintraege.json', 'anisearch-eintraege-ausgelassen.json']) rmSync(join(wurzel, 'data', name))
gleich('Liste der Ausgelassenen', versuche(() => hentaiLautAniSearch().ids.size), 0)
gleich('Einträge beim Spiegeln', versuche(() => offeneKennungen([{ id: BASIS + 905 }], {})), ['905'])
gleich('Einträge im Katalog', versuche(() => ladeKatalogEintraege().map((e) => e.id)), [900020, 900022, 900023, 900024])

rmSync(wurzel, { recursive: true, force: true })
if (verletzt) {
  console.error(`check-ab18: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-ab18: ok')
