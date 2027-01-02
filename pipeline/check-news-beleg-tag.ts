/**
 * **Als Beleg eines Termins steht nur eine Quelle, die diesen Tag nennt** (02.01.2027, `lib/news-beleg-termin.ts`, `shared/quelle-tag.ts`).
 * Echte Fälle aus dem Bestand vom 02.01.2027 (Quellen wörtlich aus `releases.json`, Verlauf aus `news-historie.json`), geprüft am echten
 * Meldungsbau `baueNews`, an Satz, Beleg-Fenster, Panel, Mail und Feed.
 *
 * Aufruf: npx tsx pipeline/check-news-beleg-tag.ts   (Exit 1 bei Verstoß)
 */
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { NewsBeleg, NewsEintrag, NewsMeldung, Quelle, Release, Title } from '../shared/types.ts'
import { tagAussage } from '../shared/quelle-tag.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { ignoriereCss } from '../tools/mini-dom.ts'
import { newsText } from '../worker/src/mail-abschnitte.ts'
import { baueNews, type NewsHistorie } from './lib/news.ts'
import { belegeZumTag, belegZumStand, ohneTagbeleg } from './lib/news-beleg-termin.ts'
import { meldungsKennung } from './lib/news-felder-fest.ts'
import { newsRss } from './lib/news-rss.ts'

festeUhr('2027-01-02T11:00:00Z')
ignoriereCss()
/* Die Typen des Workers prüft `check:worker`, hier zählt nur die Auswahl. */
const WORKER = '../worker/src/news-quelle.ts'
const { newsFuerAbonnent } = (await import(WORKER)) as { newsFuerAbonnent: (news: NewsEintrag[], seit: string | undefined, iso: string, bis: string, takt: 'daily' | 'weekly') => NewsEintrag[] }
const { newsSatz } = await import('../web/src/lib/news-text.ts')
const { Erklaerung } = await import('../web/src/components/beleg-dialog.tsx')
const { VerlaufZeilen } = await import('../web/src/components/news-verlauf.tsx')
const { quelleFuer } = await import('../web/src/components/detail/neuigkeiten.tsx')

let fehler = 0
function fall(name: string, ist: () => unknown, soll: unknown): void {
  try {
    assert.deepEqual(ist(), soll)
    console.log(`  ok   ${name}`)
  } catch (e) {
    fehler++
    console.log(`  FEHL ${name}: ${(e as Error).message}`)
  }
}

const A2Y = 'https://www.anime2you.de/news'
const ASE = 'https://www.anisearch.de/article'
const ID = 900001
const titel = { id: ID, titleDe: 'Probe', slug: 'probe', genres: [], keywords: [], streams: [] } as unknown as Title
const q = (url: string, gesehenAm: string, o: Partial<Quelle> = {}): Quelle => ({ url, name: new URL(url).host.replace('www.', ''), gesehenAm, stand: 'aktuell', ...o })

function release(slug: string, tag: string, quellen: Quelle[], o: Partial<Release> = {}): Release {
  return { slug, titleId: ID, name: 'Probe', platform: 'disc', releaseType: 'disc', year: 2027, schedule: { firstEpisodeDate: tag }, sources: quellen.map((x) => x.url), quellen, ...o } as unknown as Release
}

interface Bild {
  quelle?: string
  belege?: string[]
  offen?: number
}
const bauen = (r: Release, historie: NewsHistorie = { zuerst: {} }): NewsEintrag[] => baueNews([titel], [r], [], [], historie, [], [], new Set(), [], [])
const alle = (news: NewsEintrag[]): (NewsMeldung & { am: string })[] => news.flatMap((e) => e.meldungen.map((m) => ({ ...m, am: e.am })))
const geltend = (r: Release, historie?: NewsHistorie) => {
  const m = alle(bauen(r, historie)).find((x) => x.release === r.slug && x.datum === r.schedule.firstEpisodeDate && !x.ersetzt)
  assert.ok(m, 'keine Meldung zum Termin')
  return m
}
const bild = (m: NewsMeldung): Bild => ({ quelle: m.quelle, belege: m.belege?.map((b) => b.url), offen: m.belege?.filter((b) => b.tagOffen).length })

/* Bitte zieh dich an, Takamine! Vol. 1: fünf überholte Artikel in `sources`, aniSearch nennt den Tag. */
const TAKAMINE_ASE = `${ASE}/191369,bitte-zieh-dich-an-takamine-vol-1-3-limited-edition-blu-ray-sammelschuber`
const TAKAMINE = release('please-put-them-on-takamine-vol1', '2027-02-05', [
  q(`${A2Y}/1033082/disc-neuheiten-august-2026/`, '2026-10-01', { sagt: '2026-09-04', stand: 'ueberholt', veroeffentlichtAm: '2026-07-25', aktualisiertAm: '2026-09-29' }),
  q(`${A2Y}/1035909/24-blu-ray-termine-verschoben/`, '2026-10-01', { sagt: '2026-09-04', stand: 'ueberholt', veroeffentlichtAm: '2026-07-31', aktualisiertAm: '2026-08-03' }),
  q(`${A2Y}/1087082/22-animoon-ksm-polyband-disc-termine-verschoben/`, '2026-12-20', { sagt: '2027-01-15', stand: 'ueberholt', veroeffentlichtAm: '2026-12-19', aktualisiertAm: '2026-12-21' }),
  q(TAKAMINE_ASE, '2027-01-01', { sagt: '2027-02-05', ausgabeAm: '2027-02-05' }),
])

console.log('Was eine Quelle zum Tag sagt')
const T = '2027-02-12'
fall('sagt den Tag', () => tagAussage('disc', { sagt: T }, T), 'nennt')
fall('heutige Messung der Produktseite schlägt das alte `sagt` (Sakamoto Days Vol. 3)', () => tagAussage('disc', { sagt: '2027-01-29', ausgabeAm: T }, T), 'nennt')
fall('letzter Kalender-Abruf schlägt das alte `sagt` (ADN)', () => tagAussage('adn', { sagt: '2027-01-29', bestaetigt: T }, T), 'nennt')
fall('… auch wenn `sagt` unser alter Termin ist und die Messung heute abweicht (Memories)', () => tagAussage('disc', { sagt: T, ausgabeAm: '2027-02-13' }, T), 'anderer')
fall('der Kalender-Abruf geht der Produktmessung vor', () => tagAussage('adn', { ausgabeAm: '2027-02-13', bestaetigt: T }, T), 'nennt')
fall('ein Monat verdeckt den Tag nicht', () => tagAussage('disc', { ausgabeAm: '2027-02', sagt: T }, T), 'nennt')
fall('ein anderer Tag in `sagt`', () => tagAussage('disc', { sagt: '2027-01-29' }, T), 'anderer')
fall('ein anderer Tag in `ausgabeAm` (Memories)', () => tagAussage('disc', { ausgabeAm: '2027-02-13' }, T), 'anderer')
fall('kein Tag bekannt', () => tagAussage('disc', {}, T), 'offen')
fall('nur ein Monat ist kein Tag', () => tagAussage('disc', { sagt: '2027-03' }, T), 'offen')
fall('Fernsehen: anderer Sichtungstag ist kein Gegenbeweis', () => tagAussage('tv', { sagt: '2027-01-29' }, T), 'offen')
fall('Fernsehen: der Tag selbst zählt', () => tagAussage('tv', { sagt: T }, T), 'nennt')

console.log('\nMeldung zum geltenden Termin')
fall('Takamine Vol. 1: nur aniSearch, keiner der überholten Artikel', () => bild(geltend(TAKAMINE)), { quelle: TAKAMINE_ASE, belege: [TAKAMINE_ASE], offen: 0 })
fall('Takamine Vol. 1: kein „laut anime2you.de vom 31.07.2026“', () => newsSatz(geltend(TAKAMINE), '2027-01-01'), 'Erscheint am 05.02.2027 auf Disc')
const OFFEN_ALT = `${A2Y}/1074234/bofuri-staffel-2-blu-ray-gesamtausgabe/`
const ohneAngabe = release('bofuri-s2-gesamtausgabe', '2027-02-05', [q(OFFEN_ALT, '2026-12-27', { veroeffentlichtAm: '2026-11-22' })])
fall('kein Tag bekannt, nie verschoben (Bofuri): der Artikel bleibt der Beleg', () => bild(geltend(ohneAngabe)), { quelle: OFFEN_ALT, belege: [OFFEN_ALT], offen: 0 })
fall('… und der Satz nennt ihn weiter', () => newsSatz(geltend(ohneAngabe), '2026-12-27'), 'Erscheint am 05.02.2027 auf Disc — laut anime2you.de vom 22.11.2026')
const SAKAMOTO_ASE = `${ASE}/201864,sakamoto-days-vol-3-4-limited-steelcase-edition-blu-ray`
const SAKAMOTO_A2Y = `${A2Y}/1087082/22-animoon-ksm-polyband-disc-termine-verschoben/`
const sakamoto = release('sakamoto-days-teil-2-vol-3-2026-11-13', '2027-02-12', [
  q(SAKAMOTO_ASE, '2026-10-02', { sagt: '2027-01-29', ausgabeAm: '2027-02-12', stand: 'ueberholt' }),
  q(`${A2Y}/1068595/28-blu-ray-verschiebungen/`, '2026-11-11', { sagt: '2027-01-29', stand: 'ueberholt', veroeffentlichtAm: '2026-11-06' }),
  q(SAKAMOTO_A2Y, '2026-12-23', { sagt: '2027-02-12', veroeffentlichtAm: '2026-12-19' }),
])
fall('Sakamoto Days Vol. 3: die Produktseite, die heute den Tag nennt, bleibt', () => bild(geltend(sakamoto)), { quelle: SAKAMOTO_A2Y, belege: [SAKAMOTO_A2Y, SAKAMOTO_ASE], offen: 0 })
const CR = 'https://www.crunchyroll.com/de'
const apothekerin = release('apothecary-diaries-s3-cour1', '2026-10-23', [
  q(`${CR}/news/latest/2026/8/16/die-tagebuecher-der-apothekerin-staffel-3-anime-release-date-trailer-visual`, '2026-10-01', { sagt: '2026-10-02', stand: 'ueberholt', veroeffentlichtAm: '2026-08-16' }),
  q(`${CR}/series/G3KHEVDJ7/the-apothecary-diaries`, '2026-10-25'),
], { platform: 'crunchyroll', releaseType: 'weekly' })
fall('Streaming folgt derselben Regel (Apothekerin Staffel 3)', () => bild(geltend(apothekerin)), { quelle: `${CR}/series/G3KHEVDJ7/the-apothecary-diaries`, belege: [`${CR}/series/G3KHEVDJ7/the-apothecary-diaries`], offen: 0 })
const TV = `${A2Y}/1088255/tv-guide-52-2026/`
fall('Fernsehen: der Programmartikel bleibt trotz anderem Sichtungstag', () => bild(geltend(release('auto-572-tv', '2027-01-07', [q(TV, '2026-12-27', { sagt: '2026-12-30' })], { platform: 'tv', releaseType: 'movie' }))), { quelle: TV, belege: [TV], offen: 0 })
const VR_NEU_ADRESSE = `${A2Y}/1087082/22-animoon-ksm-polyband-disc-termine-verschoben/`
const ADN = 'https://gw.api.animationdigitalnetwork.com/video/calendar'
fall('ADN-Kalender: die Messung bleibt, auch mit altem `sagt`', () => geltend(release('adn-1318', '2027-01-07', [q(ADN, '2026-10-01', { sagt: '2026-12-30', gelesenAm: '2027-01-02' })], { platform: 'adn', releaseType: 'weekly', platformUrl: 'https://animationdigitalnetwork.com/de/video/1318-x/1-y' })).belege?.map((b) => [b.url, Boolean(b.messung), b.tagOffen]), [[ADN, true, undefined]])

console.log('\nVerschoben, und der Artikel nennt uns keinen Tag (Die Königin der tausend Jahre)')
const KOENIGIN_ALT = `${A2Y}/1052189/die-koenigin-der-1000-jahre-blu-ray-komplettbox/`
const KOENIGIN_NEU = `${A2Y}/1076668/ksm-animoon-vier-disc-verschiebungen/`
const KSLUG = 'koenigin-der-tausend-jahre-komplettbox'
const KTAG = '2027-01-28'
const stand = (datum: string, am: string, quelle = KOENIGIN_ALT, o: object = {}) => ({ datum, art: 'disc' as const, titelId: ID, name: 'Probe', wurzel: ID, platform: 'disc' as const, quelle, am, ...o })
const koenigin = (alt: Partial<Quelle> = {}, url = KOENIGIN_ALT, neuGesehen = '2026-12-12') => release(KSLUG, KTAG, [
  q(url, '2026-10-13', { veroeffentlichtAm: '2026-09-20', aktualisiertAm: '2026-09-22', ...alt }),
  q(KOENIGIN_NEU, neuGesehen, { veroeffentlichtAm: '2026-11-27', aktualisiertAm: '2026-11-29' }),
])
const verschoben = (am = '2026-10-13', o: object = {}): NewsHistorie => ({ zuerst: { [`disc:${KSLUG}:${KTAG}`]: '2026-12-12' }, termine: { [KSLUG]: [stand(KTAG, '2026-12-12')] }, vergangen: { [KSLUG]: [stand('2026-12-10', am, KOENIGIN_ALT, o)] } })
const nurNeu: Bild = { quelle: KOENIGIN_NEU, belege: [KOENIGIN_NEU], offen: 0 }
const beide: Bild = { quelle: KOENIGIN_ALT, belege: [KOENIGIN_ALT, KOENIGIN_NEU], offen: 0 }
fall('der Artikel von vor der Verschiebung belegt den neuen Tag nicht', () => bild(geltend(koenigin(), verschoben())), nurNeu)
fall('… der Satz nennt den Artikel zur Verschiebung', () => newsSatz(geltend(koenigin(), verschoben()), '2026-12-12'), 'Erscheint am 28.01.2027 auf Disc — laut anime2you.de vom 27.11.2026')
fall('am Tag der Verschiebung selbst steht der alte Stand noch unter den geltenden', () => bild(geltend(koenigin({}, KOENIGIN_ALT, '2027-01-02'), { zuerst: {}, termine: { [KSLUG]: [stand('2026-12-10', '2026-10-13')] } })), nurNeu)
fall('ohne früheren Tag gilt er', () => bild(geltend(koenigin(), { zuerst: { [`disc:${KSLUG}:${KTAG}`]: '2026-12-12' } })), beide)
fall('ein früherer Stand mit demselben Tag ist keine Verschiebung', () => bild(geltend(koenigin(), { zuerst: { [`disc:${KSLUG}:${KTAG}`]: '2026-12-12' }, vergangen: { [KSLUG]: [stand(KTAG, '2026-10-13')] } })), beide)
fall('eine Meldung anderer Art ist keine Verschiebung', () => bild(geltend(koenigin(), verschoben('2026-10-13', { art: 'angekuendigt' }))), beide)
fall('nach der Verschiebung geändert: er kann den Tag nennen', () => bild(geltend(koenigin({ aktualisiertAm: '2026-12-12' }), verschoben())), beide)
fall('am Tag vor der neuen Meldung geändert: noch der alte', () => bild(geltend(koenigin({ aktualisiertAm: '2026-12-11' }), verschoben())), nurNeu)
fall('mit der neuen Meldung dazugekommen: er gilt', () => bild(geltend(koenigin({ gesehenAm: '2026-12-12', aktualisiertAm: undefined }), verschoben())), beide)
fall('ohne Änderungstag zählt nur, wann er dazukam: noch der alte', () => bild(geltend(koenigin({ aktualisiertAm: undefined }), verschoben())), nurNeu)
fall('der andere Tag stand erst später da: er gilt', () => bild(geltend(koenigin(), verschoben('2026-12-12'))), beide)
fall('er nennt den Tag ausdrücklich: er gilt', () => bild(geltend(koenigin({ sagt: KTAG }), verschoben())), beide)
const SHOP = 'https://shop.example.de/koenigin'
fall('im Fernsehen bleibt auch der ältere Programmartikel', () => {
  const r = { ...koenigin(), platform: 'tv', releaseType: 'movie' } as Release
  const h1 = verschoben()
  return geltend(r, { zuerst: { [`angekuendigt:${KSLUG}:${KTAG}`]: '2026-12-12' }, vergangen: { [KSLUG]: h1.vergangen![KSLUG]!.map((v) => ({ ...v, art: 'angekuendigt' as const, platform: 'tv' as const })) } }).belege?.length
}, 2)
fall('eine Produktseite zieht mit, sie gilt', () => bild(geltend(koenigin({}, SHOP), verschoben())), { quelle: SHOP, belege: [SHOP, KOENIGIN_NEU], offen: 0 })

console.log('\nKeine Quelle nennt den Tag (Memories)')
const MEMORIES = `${ASE}/216207,memories-blu-ray`
/* Wie im Bestand: zwei frühere Fassungen der Adresse tragen unseren alten Termin als `sagt`. */
const memories: Release = {
  ...release('memories-2026-11-18', '2026-11-18', [q(MEMORIES, '2026-10-02', { ausgabeAm: '2026-11-19', veroeffentlichtAm: '2026-09-12' })]),
  quellen: [
    q(MEMORIES, '2026-10-02', { ausgabeAm: '2026-11-19', veroeffentlichtAm: '2026-09-12' }),
    q(`${ASE}/216207`, '2026-10-01', { stand: 'vermutlich-ueberholt', sagt: '2026-11-18', ausgabeAm: '2026-11-19' }),
    { url: 'memories-blu-ray', name: 'anisearch.de', gesehenAm: '2026-10-01', stand: 'vermutlich-ueberholt', sagt: '2026-11-18' },
  ],
}
fall('die Meldung bleibt, der Beleg ist als offen markiert, kein Quellenlink', () => bild(geltend(memories)), { quelle: undefined, belege: [MEMORIES], offen: 1 })
fall('der Satz behauptet keine Quelle', () => newsSatz(geltend(memories), '2026-11-18'), 'Erscheint am 18.11.2026 auf Disc')
fall('auch die Mail nicht', () => newsText(bauen(memories), 'https://x.test').includes('Quelle:'), false)
fall('das Gedächtnis merkt sich die Adresse, sonst fiele die überholte Meldung später weg', () => {
  const h1: NewsHistorie = { zuerst: {} }
  bauen(memories, h1)
  return h1.termine?.[memories.slug]?.map((v) => v.quelle)
}, [MEMORIES])

fall('ohne `sources` gilt weiter, was dasteht, auch überholt', () => geltend({ ...memories, sources: [], quellen: [{ ...memories.quellen![1]!, ausgabeAm: undefined }] }).quelle, `${ASE}/216207`)
fall('je Adresse: unbekannte und die Messung einer API bleiben, die abweichende nicht', () => {
  const ohne = ohneTagbeleg(release('x', T, [q(MEMORIES, '2026-10-02', { sagt: '2027-01-29' }), q(ADN, '2026-10-02', { sagt: '2027-01-29' })]))
  return [MEMORIES, ADN, VR_NEU_ADRESSE].map(ohne)
}, [true, false, false])
fall('ohne Belege bleibt es dabei', () => belegeZumTag(undefined, () => true), undefined)

console.log('\n„Neu auf Deutsch“: die überholte Quelle belegt die Fassung weiter')
fall('alle Dokumente bleiben, keines als offen', () => {
  const r = release('memories-2026-11-18', '2026-11-18', [q(MEMORIES, '2026-10-02', { sagt: '2026-11-19', stand: 'ueberholt' }), q(OFFEN_ALT, '2026-10-02')])
  const m = alle(baueNews([titel], [r], [{ id: ID, seit: '2026-11-20' }], [], { zuerst: {} }, [], [], new Set(), [], [])).find((x) => x.art === 'neu')
  return m && { belege: m.belege?.map((b) => b.url), offen: m.belege?.filter((b) => b.tagOffen).length }
}, { belege: [OFFEN_ALT, MEMORIES], offen: 0 })

console.log('\nÜberholte Meldungen')
const VR_ASE = `${ASE}/198025,virgin-road-vol-2-3-limited-mediabook-edition-blu-ray`
const VR_ALT = `${A2Y}/1068595/28-blu-ray-verschiebungen/`
const VR_NEU = `${A2Y}/1087082/22-animoon-ksm-polyband-disc-termine-verschoben/`
const virgin = release('virgin-road-vol2', '2027-01-08', [
  q(VR_ALT, '2026-11-18', { sagt: '2026-12-17', stand: 'ueberholt' }),
  q(VR_ASE, '2026-11-25', { sagt: '2027-01-15', stand: 'ueberholt', ausgabeAm: '2027-01-15' }),
  q(VR_NEU, '2026-12-20', { sagt: '2027-01-08' }),
])
const je = new Map([[virgin.slug, virgin]])
const alt = (o: Partial<NewsMeldung>): NewsMeldung => ({ art: 'disc', platform: 'disc', release: virgin.slug, datum: '2027-01-15', quelle: VR_ALT, ersetzt: { datum: '2027-01-08', release: virgin.slug, quelle: VR_NEU }, ...o })
const zeige = (m: NewsMeldung) => ({ ...bild(belegZumStand(m, je)), ersetzt: belegZumStand(m, je).ersetzt?.quelle })
fall('Virgin Road Vol. 2 zum 15.01.: die Quelle, die ihn damals nannte', () => zeige(alt({})), { quelle: VR_ASE, belege: undefined, offen: undefined, ersetzt: VR_NEU })
fall('… zum 18.12., den keine nannte: gemerkte Quelle als offen, kein Link', () => zeige(alt({ datum: '2026-12-18' })), { quelle: undefined, belege: [VR_ALT], offen: 1, ersetzt: VR_NEU })
fall('… zum 17.12.: die richtige bleibt', () => zeige(alt({ datum: '2026-12-17' })), { quelle: VR_ALT, belege: undefined, offen: undefined, ersetzt: VR_NEU })
fall('der Hinweis auf den neuen Tag führt zu dessen Quelle', () => zeige(alt({ datum: '2026-12-17', ersetzt: { datum: '2027-01-15', release: virgin.slug, quelle: VR_ALT } })).ersetzt, VR_ASE)
fall('… und ohne Link, wenn keine ihn nannte', () => zeige(alt({ datum: '2026-12-17', ersetzt: { datum: '2026-12-18', release: virgin.slug, quelle: VR_ALT } })).ersetzt, undefined)
fall('unbekannter Termin und unbekannte Quelle: unverändert', () => [zeige(alt({ release: 'weg', ersetzt: undefined })).quelle, zeige(alt({ quelle: KOENIGIN_ALT })).quelle], [VR_ALT, KOENIGIN_ALT])
fall('die Produktseite nannte den Tag zuerst und zeigt heute einen anderen: sie bleibt', () => {
  const r = { ...virgin, quellen: [q(VR_ASE, '2026-11-25', { sagt: '2027-01-15', ausgabeAm: '2027-01-22' })] }
  return belegZumStand(alt({ quelle: VR_ASE, ersetzt: undefined }), new Map([[virgin.slug, r]])).quelle
}, VR_ASE)
fall('auch eine Produktseite, deren Tag wir nur gemessen haben, zählt', () => {
  const r = { ...virgin, quellen: [q(VR_ALT, '2026-11-18', { sagt: '2026-12-17' }), q(VR_ASE, '2026-11-25', { ausgabeAm: '2027-01-15' })] }
  return belegZumStand(alt({ ersetzt: undefined }), new Map([[virgin.slug, r]])).quelle
}, VR_ASE)
fall('ein Rhythmus-Ende ist kein Termin-Tag: unverändert', () => zeige(alt({ art: 'rhythmus' })).quelle, VR_ALT)
fall('von zwei Quellen zum alten Tag die jüngste, nie eine Kennung ohne Adresse', () => {
  const zwei = { ...virgin, quellen: [...virgin.quellen!, { ...q(KOENIGIN_ALT, '2026-11-20'), sagt: '2027-01-15' }, { url: 'virgin-road-vol-2', name: 'x', gesehenAm: '2026-12-30', sagt: '2027-01-15' }] }
  return belegZumStand(alt({}), new Map([[virgin.slug, zwei]])).quelle
}, VR_ASE)
fall('im Bau: die abgelöste Meldung bekommt ihre Quelle', () => {
  const news = bauen(virgin, { zuerst: {}, termine: { [virgin.slug]: [stand('2027-01-15', '2026-12-06', VR_ALT)] } })
  return alle(news).filter((m) => m.ersetzt).map((m) => [m.datum, m.quelle, m.ersetzt?.quelle])
}, [['2027-01-15', VR_ASE, VR_NEU]])

console.log('\nKennungen kippen nicht, keine Meldung geht erneut hinaus')
{
  /* Stand nach dem Bau vom 01.01.2027: Die Meldungen stehen mit der alten, falschen Quelle im Gedächtnis. */
  const falsch = TAKAMINE.sources[0]!
  const schluessel = `disc:${TAKAMINE.slug}:2027-02-05`
  const vorher: NewsHistorie = { zuerst: { [schluessel]: '2027-01-01' }, termine: { [TAKAMINE.slug]: [stand('2027-02-05', '2027-01-01', falsch)] } }
  const news = bauen(TAKAMINE, vorher)
  const m = alle(news)
  fall('dieselbe Meldung am selben Tag, nichts abgelöst', () => m.map((x) => [meldungsKennung(x.am, ID, x), Boolean(x.ersetzt ?? x.zurueckgezogen)]), [[`2027-01-01|${ID}|disc|disc|${TAKAMINE.slug}|2027-02-05`, false]])
  fall('das Gedächtnis führt denselben einen Schlüssel', () => vorher.zuerst, { [schluessel]: '2027-01-01' })
  fall('die Kennung im Feed bleibt', () => /<guid[^>]*>([^<]+)</.exec(newsRss(news, 'https://x.test', (id) => id, new Set()))?.[1], `2027-01-01-${ID}`)
  fall('wer die Mail vom 01.01. hat, bekommt sie nicht noch einmal', () => newsFuerAbonnent(news, '2027-01-01', '2027-01-02', '2027-01-02', 'daily').length, 0)
  fall('Gegenprobe: wer sie nicht hat, bekommt sie', () => newsFuerAbonnent(news, '2026-12-31', '2027-01-02', '2027-01-02', 'daily').length, 1)
  const ohne: NewsHistorie = { zuerst: { [`disc:${memories.slug}:2026-11-18`]: '2026-10-02' }, termine: { [memories.slug]: [stand('2026-11-18', '2026-10-02', MEMORIES)] } }
  fall('ebenso, wenn kein Quellenlink bleibt', () => alle(bauen(memories, ohne)).map((x) => [x.am, x.datum, x.ersetzt, x.zurueckgezogen]), [['2026-10-02', '2026-11-18', undefined, undefined]])
}

console.log('\nTag der Meldung und Quelle wie bisher')
fall('ein vergangener Termin steht am Termin-Tag', () => alle(bauen(memories)).map((m) => m.am), ['2026-11-18'])
fall('ein rückwirkender Nachtrag steht am Tag des Baus', () => alle(bauen({ ...memories, nachtrag: { kurz: 'x' } } as Release)).map((m) => [m.art, m.am]), [['nachgetragen', '2027-01-02']])
fall('nur eine API-Adresse in `sources`: sie ist die Quelle', () => geltend(release('adn-1318', '2027-01-07', [], { platform: 'adn', releaseType: 'weekly', sources: [ADN] })).quelle, ADN)
fall('eine lesbare Seite geht der API-Adresse vor, auch hinter ihr', () => {
  const o: Partial<Release> = { platform: 'adn', releaseType: 'weekly' }
  const beide = [q(ADN, '2026-10-01', { stand: 'vermutlich-ueberholt' }), q(OFFEN_ALT, '2026-10-01', { stand: 'vermutlich-ueberholt' })]
  return [geltend(release('adn-1318', '2027-01-07', beide, o)).quelle, geltend(release('adn-1318', '2027-01-07', beide, { ...o, sources: [] })).quelle]
}, [OFFEN_ALT, OFFEN_ALT])
fall('Schätzung und weiterer Anbieter stehen weiter an der Meldung, sonst nicht', () => {
  const wo = (r: Release, t: Title) => alle(baueNews([t], [r], [], [], { zuerst: {} }, [], [], new Set(), [], [])).filter((m) => m.release === r.slug).map((m) => [m.art, m.geschaetzt, m.weiterer])
  const anderswo = { ...titel, streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true }] } as unknown as Title
  const stream = release('x', '2027-01-07', [q(OFFEN_ALT, '2026-12-27')], { platform: 'crunchyroll', releaseType: 'weekly' })
  const geschaetzt = { ...stream, schedule: { ...stream.schedule, estimated: true } } as Release
  return [wo(stream, titel), wo(geschaetzt, titel), wo(stream, anderswo), wo(ohneAngabe, anderswo)]
}, [[['angekuendigt', undefined, undefined]], [['angekuendigt', true, undefined]], [['angekuendigt', undefined, true]], [['disc', undefined, undefined]]])
fall('nur eine API-Adresse und keine `sources`: sie ist die Quelle', () => geltend(release('adn-1318', '2027-01-07', [q(ADN, '2026-10-01')], { platform: 'adn', releaseType: 'weekly', sources: [] })).quelle, ADN)
fall('am Tag des Eintrags erschienen: kein „laut …“', () => newsSatz(geltend(ohneAngabe), '2026-11-22'), 'Erscheint am 05.02.2027 auf Disc')

console.log('\nBeleg-Fenster, Verlauf, Panel')
const offen: NewsBeleg = { url: MEMORIES, name: 'anisearch.de', ausgabeAm: '2026-11-19', tagOffen: true }
const text = (b: NewsBeleg) => renderToStaticMarkup(h(Erklaerung, { beleg: b, mitBild: false })).replace(/<[^>]+>/g, '')
fall('das Fenster sagt, dass die Quelle den Tag nicht belegt', () => text(offen), 'Produktseite bei anisearch.de; die Ausgabe erscheint am 19.11.2026. Kein Beleg für diesen Tag.')
fall('… bei einem gewöhnlichen Beleg nicht', () => text({ ...offen, tagOffen: undefined }), 'Produktseite bei anisearch.de; die Ausgabe erscheint am 19.11.2026.')
const verlauf = (b: NewsBeleg) => renderToStaticMarkup(h(VerlaufZeilen, { staende: [{ am: '2026-10-02', m: { art: 'disc', datum: '2026-11-18', belege: [b] } }] as never })).includes('<a ')
fall('… mit Messzeilen bleibt „So sah …“', () => renderToStaticMarkup(h(Erklaerung, { beleg: { url: SHOP, name: 'x', gemessenAm: '2027-01-02' }, mitBild: true })).includes('So sah x an diesem Tag aus.'), true)
fall('von zwei Quellen zum Tag nennt der Satz die früheste', () => {
  const je2 = (am: string, name: string): NewsBeleg => ({ url: `https://x.test/${name}`, name, veroeffentlichtAm: am })
  return [[je2('2026-11-01', 'a'), je2('2026-10-01', 'b'), je2('2026-12-01', 'c')], [{ ...je2('2026-09-01', 'd'), tagOffen: true as const }, je2('2026-10-01', 'b')]].map((belege) => newsSatz({ art: 'disc', datum: T, belege }, '2026-12-20').split('laut ')[1])
}, ['b vom 01.10.2026', 'b vom 01.10.2026'])
fall('im Verlauf kein Link neben dem durchgestrichenen Tag, sonst schon', () => [verlauf(offen), verlauf({ url: MEMORIES, name: 'anisearch.de' })], [false, true])
const panel = (r: Release, m: Partial<NewsMeldung>) => quelleFuer({ am: '2027-01-01', teilId: ID, m: { art: 'disc', release: r.slug, ...m } as NewsMeldung }, { releaseBySlug: new Map([[r.slug, r]]), releases: [r], titleById: new Map() } as never)?.url
const umgekehrt: Release = { ...TAKAMINE, quellen: TAKAMINE.quellen!.map((x) => (x.url === TAKAMINE_ASE ? { ...x, gesehenAm: '2026-08-01' } : x)) }
fall('Panel ohne Belege an der Meldung: die Quelle, die den Tag nennt, nicht die jüngste', () => panel(umgekehrt, { datum: '2027-02-05' }), TAKAMINE_ASE)
fall('… ohne Tag in der Meldung wie bisher die jüngste', () => panel(umgekehrt, {}), TAKAMINE.sources[2])
fall('… nennt keine den Tag, führt sie zur Kaufseite statt zur falschen Quelle', () => panel({ ...memories, platformUrl: SHOP } as Release, { datum: '2026-11-18' }), SHOP)

fall('… im Fernsehen widerlegt ein anderer Sichtungstag nichts', () => panel(release('tv', '2027-01-07', [q(TV, '2026-12-27', { sagt: '2026-12-30' })], { platform: 'tv' }), { datum: '2027-01-07' }), TV)
fall('… aus `sources` nie eine API-Adresse', () => panel(release('adn', '2027-01-07', [], { sources: [ADN, OFFEN_ALT] }), { datum: '2027-01-07' }), OFFEN_ALT)

console.log(fehler ? `\n${fehler} Fälle rot` : '\nNur Quellen, die den Tag nennen: alle Fälle grün')
process.exit(fehler ? 1 : 0)
