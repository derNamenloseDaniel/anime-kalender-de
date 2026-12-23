/**
 * Seiten-Detektiv, DD-50 (`regeln-seite-verpasst.ts`): Fixture-Bestand, kein Netz. Der alte Fehler ist nachgestellt: „Verpasst?“, das nur Kalendertermine kennt.
 */
import assert from 'node:assert/strict'
import { verpasstVerschwindet } from './daten-detektiv/regeln-seite-verpasst.ts'
import { regelnSeite } from './daten-detektiv/seiten-liste.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { expandEvents } from '../shared/logic.ts'
import { berlinToUtc } from '../shared/time.ts'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { festeUhr } from './feste-uhr.ts'

const HEUTE = '2026-12-22'
festeUhr('2026-12-22T11:00:00Z')
const titel = (id: number, extra: Partial<Title>): Title =>
  ({ id, slug: `t${id}`, titleDe: `Name ${id}`, format: 'TV', jpYear: 2015, jpEnd: '2015-12-20', dubConfidence: 'high', genres: [], keywords: [], streams: [], ...extra }) as unknown as Title
const bestand = (titles: Title[], releases: Release[] = []): Bestand =>
  ({ titles, releases, ohneSynchro: [], cartoons: [], franchises: {}, news: [], heute: HEUTE, jetzt: berlinToUtc(HEUTE, '12:00'), events: releases.flatMap((r) => expandEvents(r)) }) as unknown as Bestand
const mitWeg = (id: number, episodes: number) => titel(id, { episodes, streams: [{ platform: 'crunchyroll', url: `https://www.crunchyroll.com/de/series/S${id}`, dub: true, zugang: 'abo', dubRanges: [{ from: 1, to: episodes, dub: true }] } as StreamLink] })
const disc = (titleId: number): Release =>
  ({ slug: `d${titleId}`, titleId, name: `Disc ${titleId}`, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2026-12-01' }, year: 2026, sources: ['https://www.anime2you.de/x/'] }) as unknown as Release
const b = bestand([mitWeg(900601, 170), mitWeg(900602, 2), titel(900603, { episodes: 12, streams: [] })], [disc(900601), disc(900602), disc(900603)])

{
  const r = verpasstVerschwindet(b)
  assert.deepEqual([r.id, r.name, r.folge], ['DD-50', 'Titel verschwindet aus „Verpasst?“, bevor alles gesehen ist', 'Favorit verliert die Folgen aus dem Blick, die noch fehlen'])
  assert.deepEqual(r.treffer, [], 'mit dem Stand des Panels bleibt jeder Titel bis zur letzten Folge')
  assert.equal(r.geprueft, 2, 'Nenner: Einträge mit einem Feld „gesehen bis“; ohne Stream gibt es keins')
}
{
  /* Vor dem Fix: nur der Kalender. Die Disc zählt als Folge 1, bei „1 gesehen“ ist der Titel weg. */
  const alt = verpasstVerschwindet(b, () => undefined)
  assert.deepEqual(alt.treffer.map((t) => [t.schluessel, t.text.split(': ')[1], t.ort]), [
    ['900601|weg', 'verschwindet aus „Verpasst?“ bei 1 von 170 gesehenen Folgen', '/t/t900601/'],
    ['900602|weg', 'verschwindet aus „Verpasst?“ bei 1 von 2 gesehenen Folgen', '/t/t900602/'],
  ])
}
{
  /* Zählt „Verpasst?“ weniger Folgen als das Feld, ist der Titel eine Folge zu früh weg. */
  const kurz = verpasstVerschwindet(b, (id, bis) => (id === 900601 && bis < 100 ? { folgen: 100, wo: ['Crunchyroll'], film: false } : id === 900602 ? { folgen: 2, wo: ['Crunchyroll'], film: false } : undefined))
  assert.deepEqual(kurz.treffer.map((t) => t.text.split(': ')[1]), ['verschwindet aus „Verpasst?“ bei 169 von 170 gesehenen Folgen'])
  /* Zählt „Verpasst?“ mehr, trägt „Gesehen“ eine Zahl ein, die das Feld nicht kennt. */
  const lang = verpasstVerschwindet(b, (id) => ({ folgen: id === 900601 ? 170 : 3, wo: ['Crunchyroll'], film: false }))
  assert.deepEqual(lang.treffer.map((t) => [t.schluessel, t.text.split(': ')[1]]), [['900602|knopf', '„Gesehen“ trägt 3 ein, „gesehen bis“ geht bis 2']])
}
{
  /* Ein Film hat ein Häkchen, keine Zahl: ausgelassen. */
  const film = verpasstVerschwindet(b, () => undefined, () => '<input type="checkbox"/>')
  assert.deepEqual([film.geprueft, film.treffer.length], [0, 0])
}
assert.ok(regelnSeite(bestand([])).some((r) => r.id === 'DD-50'), 'läuft täglich mit')
assert.equal(EINSTUFUNG['DD-50']?.empfehlung, 'nein')
console.log('daten-detektiv-regeln-verpasst: ok')
