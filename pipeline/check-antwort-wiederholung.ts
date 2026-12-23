/**
 * Eine wöchentliche Wiederholung bei einem zweiten Anbieter macht eine abgeschlossene, anderswo ganz deutsche Serie nicht wieder zu „läuft“
 * (Oshi no Ko, Joyn ab 26.12.2026: „1 von 11 Folgen“, „gesehen bis / 1“, während Crunchyroll 1–11 führt). Fixture, feste Uhr. Läuft in `check:logic`.
 */
import assert from 'node:assert/strict'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'

/* Folge 1 ist erschienen (27.12.), die übrigen stehen aus. */
const HEUTE = '2026-12-30'
const JETZT = new Date('2026-12-30T11:00:00Z')

const joyn: Release = {
  slug: 'wdh-joyn',
  titleId: 1,
  name: 'Wiederholung',
  platform: 'joyn',
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2026-12-26', episodeCount: 11 },
  sources: [],
} as unknown as Release

const weg = (platform: string, extra: Partial<StreamLink> = {}): StreamLink =>
  ({ platform, url: 'https://www.example.org/x', dub: true, ...extra }) as StreamLink

const titel = (streams: StreamLink[], extra: Partial<Title> = {}): Title =>
  ({ id: 1, format: 'TV', episodes: 11, titleDe: 'Wiederholung', jpEnd: '2023-06-28', streams, ...extra }) as unknown as Title

const art = (t: Title) => berechneAntwort({ title: t, releases: [joyn], today: HEUTE, jetzt: JETZT })

const alle = [{ from: 1, to: 11, dub: true }]
const fertig = art(titel([weg('crunchyroll', { dubRanges: alle }), weg('joyn')]))
assert.equal(fertig?.art, 'fertig', 'anderer Anbieter führt 1–11 belegt: fertig')
assert.equal(fertig?.art === 'fertig' ? fertig.gesamt : 0, 11)

assert.equal(art(titel([weg('crunchyroll'), weg('joyn')]))?.art, 'laeuft', 'ohne Folgenbereiche kein Beleg (Overgeared)')
assert.equal(art(titel([weg('crunchyroll', { dubRanges: [{ from: 1, to: 10, dub: true }] })]))?.art, 'laeuft', 'eine Folge fehlt: läuft')
assert.equal(art(titel([weg('joyn', { dubRanges: alle })]))?.art, 'laeuft', 'nur der sendende Anbieter selbst: läuft')
assert.equal(art(titel([weg('crunchyroll', { dubRanges: alle, dub: undefined })], { hasVoices: true }))?.art, 'laeuft', 'Weg ohne deutsches Ja belegt nichts')
const haelften = [weg('crunchyroll', { dubRanges: [{ from: 1, to: 10, dub: true }] }), weg('netflix', { dubRanges: [{ from: 11, to: 11, dub: true }] })]
assert.equal(art(titel(haelften))?.art, 'laeuft', 'zwei Teile, keiner deckt alles: läuft (vorsichtig)')
assert.equal(art(titel([weg('crunchyroll', { dubRanges: alle })], { jpEnd: '2027-03-31' }))?.art, 'laeuft', 'in Japan noch nicht zu Ende: läuft')

console.log('check-antwort-wiederholung: ok')
