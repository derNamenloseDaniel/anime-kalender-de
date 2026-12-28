/**
 * Zusicherung (27.12.2026): Was auf der News-Seite groß steht, welcher Titel für seinen Tag steht, wie die Meldungen eines Tages gebündelt sind und was der
 * Seitenbau dafür in `news.json` schreibt. Eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { aufmacherAus, artWert, gesichterJeTag, meldungGilt, newsWert } from '../shared/news-aufmacher.ts'
import type { NewsEintrag, NewsMeldung, Title } from '../shared/types.ts'
import { countdown, terminZeile } from '../web/src/components/news-aufmacher.tsx'
import { favoritenNews } from '../web/src/components/news-favoriten.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import { aufmacherBild, aufmacherScharf, bannerKachel } from '../web/src/lib/news-bild.ts'
import { ausgabeDatum, buendleTag, nachTermin } from '../web/src/lib/news-buendel.ts'
import '../web/src/lib/i18n-spaet.ts'
import '../web/src/lib/i18n-spaet-news.ts'
import { beliebtVon, ergaenzeNewsGesicht, mitNewsGesicht, mitStaffel } from './lib/news-gesicht.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown): void => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), ist)

const HEUTE = '2026-12-27'
const m = (art: NewsMeldung['art'], datum?: string, mehr: object = {}): NewsMeldung => ({ art, platform: 'netflix', ...(datum ? { datum } : {}), ...mehr }) as NewsMeldung
const e = (titelId: number, meldungen: NewsMeldung[], mehr: object = {}): NewsEintrag => ({ am: HEUTE, titelId, titel: `Titel ${titelId}`, slug: String(titelId), beliebt: 20, meldungen, ...mehr }) as NewsEintrag
const ids = (liste: { titelId: number }[]): number[] => liste.map((x) => x.titelId)
const grosse = (news: NewsEintrag[], weg?: (id: number) => boolean): number[] => ids(aufmacherAus(news, HEUTE, weg).map((a) => a.e))
const zurueck = { zurueckgezogen: { grund: 'x' } }

console.log('\nRang einer Meldung')
gleich('erste deutsche Fassung vor Ankündigung vor Kino vor weiterem Anbieter vor Disc und Folgen', [m('neu'), m('angekuendigt'), m('offiziell'), m('kino'), m('angekuendigt', undefined, { weiterer: true }), m('neu', undefined, { weiterer: true }), m('disc'), m('aktion'), m('folgen'), m('verschoben' as never)].map(artWert), [50, 45, 40, 35, 20, 15, 10, 10, 8, 5])
gleich('früher schon deutsch zählt wie ein weiterer Anbieter', artWert(m('neu', undefined, { frueher: { x: 1 } })), 15)
gleich('Fernsehen: Premiere hoch, Wiederholung niedrig', [artWert(m('angekuendigt', undefined, { platform: 'tv', premiere: true })), artWert(m('angekuendigt', undefined, { platform: 'tv' }))], [40, 10])
gleich('es gilt nicht: zurückgezogen, ersetzt, geschätzt, nur Untertitel', [{}, zurueck, { ersetzt: {} }, { geschaetzt: true }, { omu: 'nur' }, { omu: 'synchro-angekuendigt' }].map((x) => meldungGilt(m('neu', undefined, x))), [true, false, false, false, false, true])
gleich('Eintrag: Beliebtheit plus die stärkste geltende Meldung', [newsWert(e(1, [m('disc'), m('kino')])), newsWert(e(1, [m('disc'), m('neu', undefined, zurueck)])), newsWert(e(1, [m('disc')], { beliebt: undefined }))], [55, 30, 10])
gleich('nur Zurückgezogenes ist nichts wert, nur Geschätztes die Beliebtheit', [newsWert(e(1, [m('neu', undefined, zurueck)])), newsWert(e(1, [m('neu', undefined, { geschaetzt: true })]))], [0, 20])

console.log('\nGroße Kacheln')
{
  const [a] = aufmacherAus([e(1, [m('disc'), m('angekuendigt', '2027-01-19')])], HEUTE)
  pruefe('ein bevorstehender Termin mit Frist und seiner Meldung', a?.tage === 23 && a.m.art === 'angekuendigt', a)
  const [da] = aufmacherAus([e(1, [m('neu', '2026-12-25')])], HEUTE)
  pruefe('jetzt da: ohne Frist', da !== undefined && !('tage' in da), da)
  gleich('heute und in 400 Tagen ja; gestern, in 401 Tagen, ohne Tag, nur Monat und Disc nein', grosse([e(1, [m('kino', HEUTE)])]).concat(grosse([e(2, [m('kino', '2028-01-31')])]), grosse([e(3, [m('kino', '2026-12-26')]), e(4, [m('kino', '2028-02-01')]), e(5, [m('kino')]), e(6, [m('kino', '2027-03')]), e(7, [m('disc', '2027-01-03')])])), [1, 2])
  gleich('ein Termin mit Uhrzeit zählt wie sein Tag', aufmacherAus([e(1, [m('angekuendigt', '2027-01-15T20:15')])], HEUTE).map((x) => x.tage), [19])
  gleich('„jetzt da“ zählt sieben Tage lang', grosse([e(1, [m('neu')], { am: '2026-12-20' }), e(2, [m('neu')], { am: '2026-12-19' })]), [1])
  gleich('eine Ankündigung, solange die Seite sie zeigt', grosse([e(1, [m('kino', '2027-01-19')], { am: '2026-12-13' }), e(2, [m('kino', '2027-01-19')], { am: '2026-12-12' })]), [1])
  gleich('je Titel eine, höchstens zwei je Rubrik, höchstens vier', grosse([1, 2, 3].map((n) => e(n, [m('neu')], { beliebt: 40 - n })).concat(e(1, [m('kino', '2027-01-01')]), [4, 5, 6].map((n) => e(n, [m('kino', '2027-01-10')], { beliebt: 30 - n })), e(7, [m('angekuendigt', '2027-01-10', { platform: 'tv', premiere: true })], { beliebt: 0 }))), [1, 2, 4, 5])
  gleich('… Fernsehen ist eine eigene Rubrik', grosse([1, 2, 3].map((n) => e(n, [m('neu')], { beliebt: 40 - n })).concat(e(7, [m('angekuendigt', '2027-01-10', { platform: 'tv', premiere: true })], { beliebt: 0 }))), [1, 2, 7])
  gleich('der nähere Termin geht bei gleicher Beliebtheit vor', grosse([e(1, [m('kino', '2027-05-01')]), e(2, [m('kino', '2027-01-05')])]), [2, 1])
  gleich('… ab einem halben Jahr zählt die Ferne nicht mehr, dann entscheidet der Name', grosse([e(2, [m('kino', '2027-08-01')]), e(1, [m('kino', '2027-12-01')])]), [1, 2])
  gleich('die frischere Nachricht geht vor', grosse([e(1, [m('neu')], { am: '2026-12-24' }), e(2, [m('neu')])]), [2, 1])
  gleich('ein Tag in der Zukunft gilt nicht als frischer', grosse([e(2, [m('neu')], { am: '2026-12-29' }), e(1, [m('neu')])]), [1, 2])
  gleich('derselbe Titel an zwei Tagen: der jüngere Eintrag', aufmacherAus([e(1, [m('kino', '2027-01-10')], { am: '2026-12-20', beliebt: 27 }), e(1, [m('kino', '2027-01-10')])], HEUTE).map((x) => x.e.am), [HEUTE])
  gleich('ausgeblendete und Einträge ohne Beliebtheit (alter Stand der Daten) nicht', grosse([e(1, [m('neu')]), e(2, [m('neu')], { beliebt: undefined }), e(3, [m('neu')])], (id) => id === 1), [3])
}

console.log('\nGesicht je Tag')
{
  const banner = { banner: 'b' }
  const tage: [string, NewsEintrag[]][] = [
    ['2026-12-27', [e(1, [m('neu')], banner), e(2, [m('neu')], { ...banner, beliebt: 10 }), e(3, [m('neu')], { beliebt: 40 })]],
    ['2026-12-26', [e(2, [m('neu')], { ...banner, beliebt: 10 }), e(1, [m('neu')], banner)]],
    ['2026-12-25', [e(4, [m('disc')], { ...banner, beliebt: 39 })]],
    ['2026-12-24', [e(5, [m('disc')], { ...banner, beliebt: 40 })]],
    ['2026-12-23', [e(6, [m('neu')], { ...banner, beliebt: 1 }), e(7, [m('neu')], { ...banner, beliebt: 9 })]],
  ]
  const gesicht = (weg: number[]) => [...gesichterJeTag(tage, new Set(weg))].map(([tag, x]) => `${tag.slice(8)}:${x.titelId}`)
  gleich('der wichtigste Eintrag mit Banner, jeder Titel nur einmal, erst ab Rang 50', gesicht([]), ['27:1', '26:2', '24:5', '23:7'])
  gleich('was ganz oben schon groß steht, nicht noch einmal', gesicht([1]), ['27:2', '24:5', '23:7'])
}

console.log('\nSeitenbau')
{
  gleich('Beliebtheit: Wertung und Zahl der Anbieter, TMDB-Beliebtheit, je mit Deckel', [beliebtVon(undefined, undefined), beliebtVon({ score: 80, streams: [{}, {}] as never }, undefined), beliebtVon({ score: 80, streams: [{}, {}, {}, {}, {}] as never }, undefined), beliebtVon({ score: 95, streams: [] }, undefined), beliebtVon({ score: 50, streams: [] }, undefined), beliebtVon({ streams: [{}] as never }, undefined), beliebtVon(undefined, 3), beliebtVon(undefined, 900), beliebtVon({ score: 80, streams: [] }, 1)], [0, 30, 33, 36, 0, 0, 20, 40, 24])
  const tmdb = (n: number) => `https://image.tmdb.org/t/p/w1280/${n}.jpg`
  const titel = (id: number, mehr: object = {}) => [id, { id, score: 60 + id, streams: [], bannerImage: tmdb(id), studios: id <= 3 ? ['Klein', 'Ghibli'] : ['Klein'], ...mehr }] as unknown as [number, Title]
  const alle = new Map([titel(1), titel(2), titel(3), titel(4, { studios: ['Solo'] }), titel(5, { bannerImage: 'https://s4.anilist.co/b.jpg', studios: undefined }), titel(6, { studios: ['Solo'] })])
  const roh = [1, 2, 3, 4, 5, 6, 99].map((n) => e(n, [m('neu')], { beliebt: undefined }))
  const alt = e(1, [m('neu')], { am: '2026-11-28', beliebt: undefined })
  const mit = mitNewsGesicht([...roh, alt], alle, () => undefined, HEUTE)
  gleich('Reihenfolge und Meldungen bleiben, jeder Eintrag der letzten vier Wochen bekommt seine Beliebtheit', mit.map((x) => [x.titelId, x.beliebt]), [[1, 1], [2, 2], [3, 4], [4, 5], [5, 6], [6, 7], [99, 0], [1, undefined]])
  gleich('… das Fenster beginnt vor genau 28 Tagen', mitNewsGesicht([{ ...alt, am: '2026-11-29' }], alle, () => undefined, HEUTE)[0]!.beliebt, 1)
  gleich('die vier wichtigsten tragen ihr Banner, klein und nur von TMDB', mit.filter((x) => x.banner).map((x) => x.banner), [3, 4, 6].map((n) => `https://image.tmdb.org/t/p/w500/${n}.jpg`))
  gleich('das Studio steht, wenn es am selben Tag dreimal vorkommt', mit.map((x) => x.studio ?? '-'), ['Klein', 'Klein', 'Klein', '-', '-', '-', '-', '-'])
  gleich('… einmal je Eintrag gezählt, je Tag getrennt', mitNewsGesicht([e(1, [m('neu')]), e(1, [m('neu')], { am: '2026-12-26' }), e(2, [m('neu')])], new Map([titel(1, { studios: ['A', 'A'] }), titel(2, { studios: ['A'] })]), () => undefined, HEUTE).map((x) => x.studio), [undefined, undefined, undefined])

  const staffeln = mitStaffel([e(1, [m('angekuendigt', undefined, { release: 'a' }), m('angekuendigt', undefined, { release: 'b' }), m('disc', undefined, { release: 'a', teil: 'Teil 2' }), m('neu')])], [{ slug: 'a', hinweis: 'Staffel 2, alle 6 Folgen am 19.01.2027.' }, { slug: 'b', hinweis: 'Enthält Staffel 2.' }, { slug: 'c' }])
  gleich('Staffel aus dem Vermerk des Termins, nur ohne Teil und nur am Anfang des Vermerks', staffeln[0]!.meldungen.map((x) => x.staffel ?? '-'), ['Staffel 2', '-', '-', '-'])
  const unberuehrt = e(2, [m('neu')])
  pruefe('ohne Staffel bleibt der Eintrag derselbe', mitStaffel([unberuehrt], [{ slug: 'a', hinweis: 'Staffel 2.' }])[0] === unberuehrt)

  const ordner = mkdtempSync(join(tmpdir(), 'news-gesicht-'))
  try {
    const [daten, rohdaten] = [join(ordner, 'daten'), join(ordner, 'roh')]
    for (const d of [daten, rohdaten]) mkdirSync(d)
    const schreibe = (wo: string, name: string, was: unknown) => writeFileSync(join(wo, name), JSON.stringify(was))
    const lies = () => JSON.parse(readFileSync(join(daten, 'news.json'), 'utf8')) as NewsEintrag[]
    ergaenzeNewsGesicht(daten, rohdaten)
    schreibe(daten, 'news.json', [e(-1, [m('kino', '2027-01-01', { release: 'k' })], { beliebt: undefined }), e(-2, [m('neu')], { beliebt: undefined }), e(3, [m('neu')], { beliebt: undefined })])
    ergaenzeNewsGesicht(daten, rohdaten)
    gleich('ohne den Stand der Daten bleibt die Datei, wie sie ist', lies().map((x) => x.beliebt), [undefined, undefined, undefined])
    schreibe(daten, 'meta.json', { generatedAt: `${HEUTE}T03:00:00Z` })
    schreibe(daten, 'releases.json', [{ slug: 'k', hinweis: 'Staffel 3: im Kino' }])
    /* Film und Serie mit derselben TMDB-Kennung; der Anime trägt zufällig dieselbe. */
    schreibe(daten, 'animationsfilme.json', [{ id: -1, tmdbId: 7, westlich: true }])
    schreibe(daten, 'cartoons.json', [{ id: -2, tmdbId: 7, westlich: true }])
    schreibe(daten, 'titles.json', [{ id: 3, tmdbId: 7, score: 70, streams: [] }])
    schreibe(rohdaten, 'animationsfilme.json', { a: { tmdbId: 7, beliebtheit: 7 } })
    schreibe(rohdaten, 'cartoons.json', { a: { tmdbId: 7, beliebtheit: 1 } })
    ergaenzeNewsGesicht(daten, rohdaten)
    gleich('Film und Serie je aus ihrer Rohdatei, Anime nach Wertung', lies().map((x) => x.beliebt), [30, 10, 12])
    gleich('… samt Staffel des Termins', lies()[0]!.meldungen[0]!.staffel, 'Staffel 3')
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

console.log('\nBündel eines Tages')
{
  const kurz = (liste: NewsEintrag[], nur?: 'disc') => buendleTag(liste, nur).map((b) => `${b.ueberschrift}: ${ids(b.liste).join()}`)
  const tv = (n: number, datum: string, anbieter = 'ProSieben MAXX', mehr: object = {}) => e(n, [m('angekuendigt', datum, { platform: 'tv', anbieter })], mehr)
  gleich('Festtag: Sender und Zahl, die Beliebtesten zuerst', kurz([tv(1, '2026-12-31'), tv(2, '2026-12-31', undefined, { beliebt: 30 }), tv(3, '2026-12-31T20:15')]), ['Silvester bei ProSieben MAXX: 3 Titel: 2,1,3'])
  gleich('jeder Festtag trägt seinen Namen', ['2026-12-24', '2026-12-25', '2026-12-26', '2027-01-01'].map((d) => kurz([1, 2, 3].map((n) => tv(n, `${d}T20:15`)))[0]!.split(' bei ')[0]), ['Heiligabend', 'Weihnachten', 'Weihnachten', 'Neujahr'])
  gleich('ohne Sender oder Tag kein eigenes Bündel', [...kurz([1, 2, 3].map((n) => e(n, [m('angekuendigt', '2027-01-15', { platform: 'tv' })]))), ...kurz([1, 2, 3].map((n) => e(n, [m('angekuendigt', undefined, { platform: 'tv', anbieter: 'X' })])))], ['3 Titel demnächst im Fernsehen: 1,2,3', '3 Titel demnächst im Fernsehen: 1,2,3'])
  gleich('drei Zurückgezogene desselben Senders und Tages bleiben unter „zurückgezogen“', kurz([1, 2, 3].map((n) => tv(n, '2027-01-15')).map((x) => ({ ...x, meldungen: x.meldungen.map((y) => ({ ...y, ...zurueck })) }) as NewsEintrag)), ['3 Angaben zurückgezogen: 1,2,3'])
  gleich('mit Filter bündelt der Kontext der gewählten Art', kurz([1, 2, 3].map((n) => e(n, [m('disc', '2027-01-02'), m('neu', undefined, { platform: 'joyn', weiterer: true })])), 'disc'), ['3 Veröffentlichungen auf Disc im Januar: 1,2,3'])
  gleich('anderer Tag: Wochentag und Datum', kurz([1, 2, 3].map((n) => tv(n, '2027-01-15'))), ['Freitag, 15. Januar bei ProSieben MAXX: 3 Titel: 1,2,3'])
  gleich('zu zweit oder an verschiedenen Tagen und Sendern: gemeinsam „demnächst im Fernsehen“', kurz([tv(1, '2027-01-15'), tv(2, '2027-01-15'), tv(3, '2027-01-16'), tv(4, '2027-01-15', 'ProSieben FUN')]), ['4 Titel demnächst im Fernsehen: 1,2,3,4'])
  gleich('ein einzelner Fernsehtermin', kurz([tv(1, '2027-01-15')]), ['Demnächst im Fernsehen: 1'])
  const joyn = (n: number, mehr: object = {}) => e(n, [m('neu', undefined, { platform: 'joyn', weiterer: true })], mehr)
  gleich('drei bei einem neuen Anbieter; mit gemeinsamem Studio steht es davor', [...kurz([1, 2, 3].map((n) => joyn(n))), ...kurz([1, 2, 3].map((n) => joyn(n, { studio: 'Ghibli' }))), ...kurz([1, 2, 3].map((n) => joyn(n, { studio: n > 2 ? 'Anderes' : 'Ghibli' })))], ['3 Titel neu bei Joyn: 1,2,3', 'Ghibli bei Joyn: 3 Titel: 1,2,3', '3 Titel neu bei Joyn: 1,2,3'])
  gleich('zu zweit bei einem neuen Anbieter', kurz([joyn(1), joyn(2)]), ['Neuer Anbieter: 1,2'])
  const disc = (n: number, datum?: string, mehr: object = {}) => e(n, [m('disc', datum, mehr)])
  gleich('Zeitraum: ein Monat, bis zu einem Monat, ab zwei Jahren nur das Jahr', [kurz([disc(1, '2027-01-02'), disc(2, '2027-01-30')]), kurz([disc(1, '2027-01-02'), disc(2, '2028-06-30')]), kurz([disc(1, '2027-06-02'), disc(2, '2029-01-30')])].flat(), ['2 Veröffentlichungen auf Disc im Januar: 1,2', '2 Veröffentlichungen auf Disc bis Juni 2028: 1,2', '2 Veröffentlichungen auf Disc bis 2029: 1,2'])
  gleich('… ohne Termin keiner; ein einzelner ohne Zahl', [...kurz([disc(1), disc(2)]), ...kurz([disc(1, '2027-01-02')])], ['2 Veröffentlichungen auf Disc: 1,2', 'Neu auf Disc: 1'])
  gleich('ein zurückgezogener Termin zählt nicht zum Zeitraum', kurz([e(1, [m('disc', '2027-01-02'), m('disc', '2029-01-02', zurueck)]), disc(2, '2027-01-30')]), ['2 Veröffentlichungen auf Disc im Januar: 1,2'])
  gleich('Rangfolge: erste Fassung, neuer Anbieter, Ankündigung, Fernsehen, Kino, Disc, Folgen, Zurückgezogenes am Ende', kurz([e(9, [m('angekuendigt', '2027-01-01', zurueck)]), e(8, [m('folgen')]), disc(7, '2027-01-02'), e(6, [m('kino', '2027-01-02')]), tv(5, '2027-01-15'), e(4, [m('angekuendigt', '2027-01-02')]), joyn(2), e(1, [m('neu')])]), ['Neu auf Deutsch: 1', 'Neuer Anbieter: 2', 'Neu angekündigt: 4', 'Demnächst im Fernsehen: 5', 'Neuer Kinotermin: 6', 'Neu auf Disc: 7', 'Neue Folgen auf Deutsch: 8', 'Angabe zurückgezogen: 9'])
  gleich('mehrere je Art', kurz([1, 2].flatMap((n) => [e(n, [m('neu')]), e(n + 2, [m('angekuendigt', '2027-01-02')]), e(n + 4, [m('folgen')]), e(n + 6, [m('kino', '2027-01-02', zurueck)])])), ['2 Titel neu auf Deutsch: 1,2', '2 neue Ankündigungen: 3,4', 'Neue Folgen auf Deutsch bei 2 Titeln: 5,6', '2 Angaben zurückgezogen: 7,8'])
  gleich('ein Eintrag mit zwei Arten steht einmal; mit Filter unter der gewählten', [...kurz([e(1, [m('disc', '2027-01-02'), m('angekuendigt', '2027-02-02')])]), ...kurz([e(1, [m('disc', '2027-01-02'), m('angekuendigt', '2027-02-02')])], 'disc')], ['Neu angekündigt: 1', 'Neu auf Disc: 1'])
  gleich('der Rest nach Termin, dann nach Name', ids(nachTermin([disc(3, '2027-02-01'), disc(2, '2027-01-01'), disc(1, '2027-02-01'), disc(4)])), [4, 2, 1, 3])
  gleich('Kopfzeile: mit Jahr nur, wenn es nicht das laufende ist', [ausgabeDatum('2026-12-27', HEUTE), ausgabeDatum('2026-12-27', '2027-01-02')], ['Sonntag, 27. Dezember', 'Sonntag, 27.12.2026'])
}

console.log('\nTexte und Bilder der Kacheln')
{
  const t = translate as never
  gleich('Frist in Worten', [undefined, 0, 1, 2, 23].map((n) => countdown(n, t)), ['Jetzt da', 'Heute', 'Morgen', 'noch 2 Tage', 'noch 23 Tage'])
  gleich('wann und wo', [m('angekuendigt', '2027-01-19'), m('kino', '2027-01-28'), m('neu', '2026-12-20', { platform: 'adn' }), m('angekuendigt', '2027-01-15T20:15', { platform: 'tv', anbieter: 'ProSieben MAXX' })].map((x) => terminZeile({ m: x }, t)), ['19. Januar 2027 bei Netflix', '28. Januar 2027 im Kino', 'bei ADN', '15. Januar 2027 bei ProSieben MAXX'])
  const b = bannerKachel('https://image.tmdb.org/t/p/w500/x.jpg')
  pruefe('Banner in drei Breiten, am Handy die kleinste', b.src.endsWith('/w500/x.jpg') && b.srcSet?.split(', ').map((x) => x.split(' ')[1]).join() === '500w,780w,1280w' && b.srcSet.includes('/w1280/x.jpg 1280w') && b.sizes?.endsWith(', 140px') === true, b)
  gleich('fremdes Banner bleibt, wie es ist', bannerKachel('https://x.test/b.jpg'), { src: 'https://x.test/b.jpg' })
  const cover = (breite: number) => ({ cover: `https://image.tmdb.org/t/p/w${breite}/c.jpg` })
  const STUFEN = 'https://image.tmdb.org/t/p/w220_and_h330_face/c.jpg 220w, https://image.tmdb.org/t/p/w342/c.jpg 342w'
  gleich('ohne Banner zuerst das leichte Cover: am Handy 70 px, bis Dichte 3 also nie `w342`', aufmacherBild(cover(500)), { src: 'https://image.tmdb.org/t/p/w220_and_h330_face/c.jpg', srcSet: STUFEN, sizes: '(min-width: 640px) 180px, 70px' })
  gleich('… danach das scharfe aus denselben Dateien', aufmacherScharf(cover(500)), { src: 'https://image.tmdb.org/t/p/w220_and_h330_face/c.jpg', srcSet: STUFEN, sizes: '180px' })
  const eineStufe = [{ cover: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx1.jpg' }, cover(185), { ...cover(500), banner: 'https://image.tmdb.org/t/p/w500/b.jpg' }, {}]
  gleich('AniList, kleines Original, Banner, gar kein Bild: keine zweite Fassung', eineStufe.map((e) => aufmacherScharf(e)), [undefined, undefined, undefined, undefined])
  gleich('… und die erste wie bisher', eineStufe.map((e) => aufmacherBild(e).src), ['https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx1.jpg', 'https://image.tmdb.org/t/p/w185/c.jpg', 'https://image.tmdb.org/t/p/w500/b.jpg', undefined])
  gleich('ab einem Original in `w342` gibt es beide', aufmacherScharf(cover(342))?.sizes, '180px')
  pruefe('ohne Banner das Cover, ohne beides nichts', aufmacherBild({ cover: 'https://image.tmdb.org/t/p/w500/c.jpg' }).src?.endsWith('/c.jpg') === true && aufmacherBild({ banner: 'https://x.test/b.jpg', cover: 'c' }).src === 'https://x.test/b.jpg' && !aufmacherBild({}).src)
}

console.log('\nFavoriten')
{
  const tage: [string, NewsEintrag[]][] = [[HEUTE, [e(1, [m('neu')]), e(2, [m('neu', undefined, { teilId: 22 })])]], ['2026-12-26', [e(1, [m('disc')]), ...[3, 4, 5, 6, 7, 8].map((n) => e(n, [m('neu')]))]]]
  gleich('je Titel der neueste Eintrag, auch über den gemerkten Teil einer Reihe', favoritenNews(tage, new Set([1, 22])).map((x) => `${x.titelId} ${x.meldungen[0]!.art}`), ['1 neu', '2 neu'])
  gleich('höchstens sechs; ohne Favoriten keiner', [ids(favoritenNews(tage, new Set([1, 3, 4, 5, 6, 7, 8]))), favoritenNews(tage, new Set())], [[1, 3, 4, 5, 6, 7], []])
}

if (verletzt) {
  console.error(`\ncheck-news-ueberblick: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\ncheck-news-ueberblick: in Ordnung')
