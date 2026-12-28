/**
 * Ein Start je Titel, Anbieter und Kanal, und der Tag am Weg ist der der jüngeren Messung (Issue 8049 E). Ohne Netz.
 *
 *   npx tsx pipeline/check-doppelter-start.ts
 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { stelleGeschaetzteDoppelstartsEin } from './bau/doppelter-start.ts'
import { belegArtenVon, kennzeichneBelege, type BelegQuellen } from './bau/beleg-art.ts'
import { hebeHandbelegeAufMessung } from './bau/09-7-handbeleg-gegen-messung.ts'

let fehler = 0
function fall(name: string, ist: () => unknown, soll: unknown): void {
  try {
    assert.deepEqual(ist(), soll)
    console.log(`ok   ${name}`)
  } catch (e) {
    fehler++
    console.log(`FEHL ${name}: ${(e as Error).message}`)
  }
}

const start = (slug: string, tag: string, o: Record<string, unknown> = {}, plan: Record<string, unknown> = {}): Release =>
  ({
    slug,
    titleId: 3231,
    platform: 'primevideo',
    kanal: 'Aniverse',
    releaseType: 'batch',
    automatisch: true,
    schedule: { firstEpisodeDate: tag, ...plan },
    sources: [`https://example.de/${slug}`],
    ...o,
  }) as unknown as Release
const belegt = (o: Record<string, unknown> = {}, tag = '2026-12-17') => start('belegt', tag, o)
const geschaetzt = (o: Record<string, unknown> = {}, tag = '2026-12-21') => start('geschaetzt', tag, o, { estimated: true })
const bleiben = (...r: Release[]) => (stelleGeschaetzteDoppelstartsEin(r), r.map((x) => x.slug))

fall('der geschätzte Tag entfällt, der belegte bleibt, in beiden Reihenfolgen', () => [bleiben(geschaetzt(), belegt()), bleiben(belegt(), geschaetzt())], [['belegt'], ['belegt']])
fall('der Artikel des entfallenen bleibt als Quelle', () => {
  const r = [geschaetzt(), belegt()]
  stelleGeschaetzteDoppelstartsEin(r)
  return r[0]!.sources
}, ['https://example.de/belegt', 'https://example.de/geschaetzt'])
const beide = ['belegt', 'geschaetzt']
fall('anderer Titel', () => bleiben(belegt({ titleId: 1 }), geschaetzt()), beide)
fall('anderer Anbieter', () => bleiben(belegt({ platform: 'netflix' }), geschaetzt()), beide)
fall('anderer Kanal', () => bleiben(belegt({ kanal: 'ADN' }), geschaetzt()), beide)
const roh = (o: Record<string, unknown> = {}) => belegt({ platform: 'aniverse', kanal: undefined, ...o })
fall('Aniverse ohne Adresse ist der Prime-Kanal Aniverse (vor dem Abschluss)', () => [bleiben(geschaetzt(), roh()), bleiben(roh(), geschaetzt())], [['belegt'], ['belegt']])
fall('Aniverse mit eigener Adresse bleibt ein eigener Zugang', () => bleiben(roh({ platformUrl: 'https://example.de/seite' }), geschaetzt()), beide)
fall('Aniverse ist nicht der Kanal ADN', () => bleiben(roh(), geschaetzt({ kanal: 'ADN' })), beide)
fall('spätere Folgen sind ein eigener Start', () => bleiben(belegt(), geschaetzt({ schedule: { firstEpisodeDate: '2026-12-21', estimated: true, firstEpisodeNumber: 14 } })), beide)
fall('ausdrücklich Folge 1 ist derselbe Start', () => bleiben(belegt(), geschaetzt({ schedule: { firstEpisodeDate: '2026-12-21', estimated: true, firstEpisodeNumber: 1 } })), ['belegt'])
fall('Wochentakt bleibt', () => bleiben(belegt(), geschaetzt({ releaseType: 'weekly' })), beide)
fall('ein Handtermin mit Schätzung bleibt', () => bleiben(belegt(), geschaetzt({ automatisch: false })), beide)
fall('belegter Tag nach der Meldung: kein Zwilling', () => bleiben(belegt({}, '2026-12-22'), geschaetzt()), beide)
fall('derselbe Tag zählt', () => bleiben(belegt({}, '2026-12-21'), geschaetzt()), ['belegt'])
fall('14 Tage zählen, 15 nicht', () => [bleiben(belegt({}, '2026-12-07'), geschaetzt()), bleiben(belegt({}, '2026-12-06'), geschaetzt())], [['belegt'], beide])
fall('zwei geschätzte: keiner gilt als Beleg', () => bleiben(start('a', '2026-12-17', {}, { estimated: true }), geschaetzt()), ['a', 'geschaetzt'])
fall('zwei belegte bleiben (nichts ohne Beleg streichen)', () => bleiben(belegt(), start('zweiter', '2026-12-21')), ['belegt', 'zweiter'])

/* Zwei Artikel, derselbe Tag (Trinity Blood, 31.12.2026): der Handtermin bleibt, sonst Aniverse. */
const prime = (o: Record<string, unknown> = {}, tag = '2026-12-31') => start('prime', tag, o)
const aniverse = (o: Record<string, unknown> = {}, tag = '2026-12-31') => start('aniverse', tag, { platform: 'aniverse', kanal: undefined, ...o })
fall('gleicher Tag: Aniverse bleibt, „Prime Video“ mit Kanal entfällt, in beiden Reihenfolgen', () => [bleiben(prime(), aniverse()), bleiben(aniverse(), prime())], [['aniverse'], ['aniverse']])
fall('beide Artikel stehen am bleibenden Termin', () => {
  const r = [prime(), aniverse()]
  stelleGeschaetzteDoppelstartsEin(r)
  return r[0]!.sources
}, ['https://example.de/aniverse', 'https://example.de/prime'])
fall('ein Handtermin bleibt vor Aniverse', () => [bleiben(prime({ automatisch: undefined }), aniverse()), bleiben(aniverse(), prime({ automatisch: undefined }))], [['prime'], ['prime']])
fall('zwei Handtermine bleiben', () => bleiben(prime({ automatisch: undefined }), aniverse({ automatisch: undefined })), ['prime', 'aniverse'])
fall('Filme ebenso', () => bleiben(prime({ releaseType: 'movie' }), aniverse({ releaseType: 'movie' })), ['aniverse'])
fall('Film mit geschätztem Tag gegen belegten (Overlord, 03.12.2026)', () => bleiben(geschaetzt({ releaseType: 'movie' }, '2026-12-03'), aniverse({ releaseType: 'movie' }, '2026-12-03')), ['aniverse'])
const paar = ['prime', 'aniverse']
fall('Prime ohne Kanal ist ein anderer Zugang', () => bleiben(prime({ kanal: undefined }), aniverse()), paar)
fall('ein Tag Abstand: beide bleiben', () => [bleiben(prime({}, '2026-12-30'), aniverse()), bleiben(prime({}, '2027-01-01'), aniverse())], [paar, paar])
fall('anderer Titel: beide bleiben', () => bleiben(prime({ titleId: 1 }), aniverse()), paar)
fall('Wochentakt bleibt', () => [bleiben(prime({ releaseType: 'weekly' }), aniverse()), bleiben(prime(), aniverse({ releaseType: 'weekly' }))], [paar, paar])
fall('ein geschätzter Aniverse-Termin ersetzt keinen belegten', () => bleiben(aniverse({ schedule: { firstEpisodeDate: '2026-12-31', estimated: true } }), prime()), ['prime'])
fall('zwei Prime-Termine am selben Tag bleiben, keiner ist genauer', () => bleiben(prime(), start('zweiter', '2026-12-31')), ['prime', 'zweiter'])

fall('zwei Aniverse-Termine am selben Tag bleiben, keiner ist genauer', () => bleiben(aniverse(), aniverse({ slug: 'zweiter' })), ['aniverse', 'zweiter'])
fall('Kino, Disc und Fernsehen sind kein Anbieterstart', () => ['kino', 'disc', 'tv'].map((platform) => bleiben(belegt({ platform, releaseType: 'movie', kanal: undefined }), geschaetzt({ platform, releaseType: 'movie', kanal: undefined })).length), [2, 2, 2])

/** Die Protokollzeilen eines Aufrufs. */
const protokoll = (fn: () => unknown): string => {
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    fn()
  } finally {
    console.log = alt
  }
  return zeilen.join('\n')
}
fall('das Protokoll nennt jeden entfallenen Termin, ohne Fund schweigt es', () => [
  protokoll(() => bleiben(prime(), aniverse(), start('film', '2026-12-31', { titleId: 7 }), aniverse({ titleId: 7 }))),
  protokoll(() => bleiben(aniverse())),
], ['[pipeline] 2 Doppelstarts entfallen, ein anderer Termin nennt Tag und Anbieter: film, prime', ''])

/* Der Tag am Weg: Handbeleg 07.10., Katalogmessung 13.12. hebt Folge 2–12. */
const url = 'https://www.crunchyroll.com/de/series/GT00384004/overgeared'
const weg = (): StreamLink => ({ platform: 'crunchyroll', url, dub: true, dubRanges: [{ from: 1, to: 1, dub: true }] }) as StreamLink
const quellen = (hand: string): BelegQuellen =>
  ({ hand: new Map([['212888|crunchyroll', hand]]), artikel: new Map(), katalog: new Map(), video: new Map(), youtube: new Set(), adn: () => false, meldung: new Set(), motnTon: new Set(), netflixGemessen: () => false, netflixEigen: new Set(), anderswo: { anAdresse: new Set(), beiAnbieter: new Set() } }) as unknown as BelegQuellen
const serie = { url, seriesId: 'GT00384004', titel: 'Overgeared', katalog: 'de', deutschImAngebot: true, geprueftAm: '2026-12-13', staffeln: [{ name: 'Staffel 1', deutscheFolgen: Array.from({ length: 12 }, (_, i) => ({ nummer: String(i + 1) })) }] }

fall('Messung nach dem Handbeleg: der Weg nennt den Messtag und behält keine Bau-Marke', () => {
  const stream = weg()
  const t = { id: 212888, titleDe: 'Overgeared', episodes: 12, streams: [stream] } as unknown as Title
  hebeHandbelegeAufMessung(new Map([[t.id, t]]), { serien: [serie] } as never, () => ({ checkedAt: '2026-10-07', dubRanges: [{ from: 1, to: 1, dub: true }] }) as never)
  kennzeichneBelege([t], quellen('2026-10-07'))
  return [stream.dubBeleg, 'messTag' in stream]
}, ['katalog@2026-12-13', false])
const art = (hand: string, messTag?: string) => belegArtenVon(212888, { ...weg(), ...(messTag ? { messTag } : {}) }, quellen(hand))[0]
fall('ohne Hebung bleibt die Handprüfung', () => art('2026-10-07'), 'hand@2026-10-07')
fall('eine Handprüfung nach der Messung bleibt vorn', () => art('2026-12-20', '2026-12-13'), 'hand@2026-12-20')
fall('die Messung überholt die Handprüfung, der Artikel bleibt dahinter stehen', () =>
  belegArtenVon(212888, { ...weg(), messTag: '2026-12-13' }, { ...quellen('2026-10-07'), artikel: new Map([['212888|crunchyroll', '2026-10-01']]) }), ['katalog@2026-12-13', 'artikel@2026-10-01'])

const phase08 = readFileSync(new URL('./bau/08-news-tv.ts', import.meta.url), 'utf8')
fall('Phase 08 ruft den Schritt nach den Claude-Lesungen', () => phase08.indexOf('stelleGeschaetzteDoppelstartsEin(releases)') > phase08.indexOf('releases.push(...ausClaude.releases)'), true)

/* Daten: keine Suchadresse als Quelle. */
const kuratiert = readdirSync(new URL('../data/curated/', import.meta.url)).filter((f) => f.endsWith('.yaml')).map((f) => readFileSync(new URL(`../data/curated/${f}`, import.meta.url), 'utf8')).join('\n')
fall('keine Amazon-Suche als Quelle in data/curated', () => kuratiert.match(/^\s*- https:\/\/www\.amazon\.de\/s\?.*$/gm), null)

console.log(fehler ? `${fehler} Fälle rot` : 'Doppelter Start und Messtag: alle Fälle grün')
process.exit(fehler ? 1 : 0)
