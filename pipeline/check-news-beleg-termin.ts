/**
 * Der Beleg einer Disc-Meldung ist der Artikel, der das gezeigte Datum nennt (`lib/news-beleg-termin.ts`), geprüft am echten
 * Meldungsbau `baueNews`. Aufruf: npx tsx pipeline/check-news-beleg-termin.ts
 */
import assert from 'node:assert/strict'
import type { Quelle, Release, Title } from '../shared/types.ts'
import { baueNews } from './lib/news.ts'
import { belegeNachTermin, belegZumTermin, vorneweg } from './lib/news-beleg-termin.ts'

const HEUTE = '2026-12-23'
const TAG = '2027-02-12'
const A = 'https://www.anime2you.de/news/900001/alt/'
const B = 'https://www.anime2you.de/news/900002/mitte/'
const C = 'https://www.anime2you.de/news/900003/neu/'
const API = 'https://gw.api.example.de/disc/900001'

const titel = { id: 900001, titleDe: 'Probe', streams: [] } as unknown as Title

const q = (url: string, o: Partial<Quelle>): Quelle => ({ url, name: 'anime2you.de', gesehenAm: '2026-11-01', stand: 'aktuell', ...o })

function meldung(quellen: Quelle[], sources = quellen.map((x) => x.url), art: Release['releaseType'] = 'disc') {
  const r = { slug: 'probe-vol1', titleId: titel.id, name: 'Probe – Vol. 1', platform: art === 'disc' ? 'disc' : 'netflix', releaseType: art, schedule: { firstEpisodeDate: TAG }, year: 2027, sources, quellen } as unknown as Release
  const m = baueNews([titel], [r], [], [], { zuerst: {} }).flatMap((e) => e.meldungen).find((x) => x.release === r.slug)
  assert.ok(m, 'keine Meldung zum Release')
  return { quelle: m.quelle, belege: (m.belege ?? []).map((b) => b.url) }
}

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

const alt = q(A, { veroeffentlichtAm: '2026-11-06' })
const neu = (url: string, am: string) => q(url, { sagt: TAG, veroeffentlichtAm: am })

fall('der Artikel mit dem Datum vor dem ersten aus `sources`, kein Beleg fällt weg', () => meldung([alt, neu(B, '2026-12-19')]), { quelle: B, belege: [B, A] })
fall('bei mehreren der jüngste, gleich an welcher Stelle', () => meldung([alt, neu(B, '2026-11-27'), neu(C, '2026-12-19'), neu('https://x.example.de/d', '2026-11-28')]).quelle, C)
fall('ohne Veröffentlichung zählt die Erstsichtung', () => meldung([alt, q(B, { sagt: TAG, gesehenAm: '2026-12-20' }), neu(C, '2026-12-01')]).quelle, B)
fall('Veröffentlichung geht der Erstsichtung vor', () => meldung([alt, q(B, { sagt: TAG, veroeffentlichtAm: '2026-12-02', gesehenAm: '2026-12-22' }), neu(C, '2026-12-19')]).quelle, C)
fall('bei Gleichstand der spätere in `sources`', () => meldung([alt, neu(C, '2026-12-19'), neu(B, '2026-12-19')], [A, C, B]).quelle, B)
fall('der Erscheinungstag der Seite (`ausgabeAm`) nennt das Datum', () => meldung([alt, q(B, { ausgabeAm: TAG })]).quelle, B)
fall('anderer Tag: bisheriger Beleg, die abweichenden fehlen (`check-news-beleg-tag.ts`)', () => meldung([alt, q(B, { sagt: '2027-01-29' }), q(C, { ausgabeAm: '2027-01-29' })]), { quelle: A, belege: [A] })
fall('überholt zählt nicht', () => meldung([alt, q(B, { sagt: TAG, stand: 'ueberholt' })]).quelle, A)
fall('vermutlich überholt zählt nicht', () => meldung([alt, q(B, { sagt: TAG, stand: 'vermutlich-ueberholt' })]).quelle, A)
fall('ohne Stand gilt aktuell', () => meldung([alt, q(B, { sagt: TAG, stand: undefined })]).quelle, B)
fall('eine API-Adresse ist kein Artikel', () => meldung([alt, q(API, { sagt: TAG })]).quelle, A)
fall('andere Arten bleiben bei der bisherigen Wahl', () => meldung([alt, neu(B, '2026-12-19')], [A, B], 'batch'), { quelle: A, belege: [A, B] })

fall('ohne Termin gibt es keinen Beleg zum Termin', () => belegZumTermin({ releaseType: 'disc', schedule: {}, sources: [], quellen: [q(B, {})] } as unknown as Release), undefined)
fall('vorneweg reiht nur um', () => vorneweg([{ url: A }, { url: B }, { url: C }], C).map((x) => x.url), [C, A, B])
fall('belegeNachTermin: nur Discs mit Beleg, Schlüssel aus Slug und Tag', () => [...belegeNachTermin([
  { slug: 'a', releaseType: 'disc', schedule: { firstEpisodeDate: TAG }, sources: [B], quellen: [neu(B, '2026-12-19')] },
  { slug: 'b', releaseType: 'disc', schedule: { firstEpisodeDate: TAG }, sources: [A], quellen: [alt] },
] as unknown as Release[])], [[`a|${TAG}`, B]])

console.log(fehler ? `${fehler} Fälle rot` : `Beleg zum Termin: alle Fälle grün (Stand ${HEUTE})`)
process.exit(fehler ? 1 : 0)
