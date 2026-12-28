/**
 * Seiten-Detektiv: Die Panel-Regeln (DD-41, DD-45, DD-46, DD-47, DD-60) rechnen auch mit Cartoons und Animationsfilmen. Alles ist Kulisse.
 */
import assert from 'node:assert/strict'
import { expandEvents } from '../shared/logic.ts'
import { berlinToUtc } from '../shared/time.ts'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import type { KastenSicht } from './daten-detektiv/seite-kasten.ts'
import { gesehenBisFalsch, kalenderknopfOhneTermin } from './daten-detektiv/regeln-seite-meldungen.ts'
import { pilleMehrAlsKasten } from './daten-detektiv/regeln-seite-panel.ts'
import { synchroTrotzOffen } from './daten-detektiv/regeln-seite-sprache.ts'
import { anbieterOderZielMehrfach } from './daten-detektiv/regeln-seite-ziel.ts'
import { panelTitelAlle, type SeitenBestand } from './daten-detektiv/seite-hilfen.ts'

const HEUTE = '2026-12-28'
const seite = 'https://www.netflix.com/title/900001'
const weg = (extra: Partial<StreamLink> = {}): StreamLink => ({ platform: 'netflix', url: seite, dub: true, zugang: 'abo', ...extra }) as StreamLink
const titel = (id: number, extra: Partial<Title> = {}): Title =>
  ({ id, slug: `t${id}`, titleDe: `Name ${-id}`, format: 'TV', westlich: true, episodes: 5, genres: [], keywords: [], dubConfidence: 'low', streams: [weg({ dubRanges: [{ from: 1, to: 6, dub: true }] })], ...extra }) as unknown as Title
const release = (titleId: number, tag: string, extra: Partial<Release> = {}): Release =>
  ({ slug: `r${-titleId}`, titleId, platform: 'netflix', platformUrl: seite, releaseType: 'batch', schedule: { firstEpisodeDate: tag, episodeCount: 5 }, sources: ['https://example.org/'], ...extra }) as unknown as Release
const bestand = (cartoons: Title[], filme: Title[], releases: Release[]): SeitenBestand =>
  ({ titles: [], ohneSynchro: [], cartoons, filme, releases, events: releases.flatMap((r) => expandEvents(r)), franchises: {}, news: [], heute: HEUTE, jetzt: berlinToUtc(HEUTE, '12:00') }) as unknown as SeitenBestand

const cartoon = titel(-900001)
const film = titel(-900002)
const b = bestand([cartoon], [film], [release(cartoon.id, '2027-03-01', { sprache: 'offen' })])
assert.deepEqual(panelTitelAlle({ titles: [titel(1)], cartoons: [cartoon], filme: [film] }).map((t) => t.id), [1, cartoon.id, film.id])
assert.deepEqual(panelTitelAlle({ titles: [], cartoons: [], filme: undefined }), [])

/* DD-41: Netflix zählt sechs Folgen, der Titel fünf (Olaf präsentiert). */
assert.deepEqual(pilleMehrAlsKasten(bestand([cartoon], [film], [])).treffer.map((t) => t.schluessel), [`${cartoon.id}|netflix`, `${film.id}|netflix`])

const doppelt: KastenSicht = () => [{ gruppe: 'abo', angaben: ['a', 'b'].map((x) => ({ anbieter: 'netflix', name: 'Netflix', optionen: [{ href: `${seite}?${x}`, kalenderknopf: true }] })) }]
const mitZwei = (t: Title): Title => ({ ...t, streams: [weg(), weg({ url: `${seite}?zwei` })] })
/* DD-45: beide Hälften (Pillen je Bereich, Knöpfe je Seite). */
const vier = anbieterOderZielMehrfach(bestand([mitZwei(cartoon)], [mitZwei(film)], []), doppelt)
assert.equal(vier.geprueft, 2)
const gleich: KastenSicht = () => [{ gruppe: 'sonst', angaben: [{ anbieter: 'netflix', name: 'Netflix', optionen: [{ href: seite, kalenderknopf: false }, { href: seite, kalenderknopf: false }] }] }]
assert.equal(anbieterOderZielMehrfach(bestand([mitZwei(cartoon)], [], []), gleich).treffer.length, 1)

/* DD-46: nur ein Titel mit ausstehendem Termin wird geprüft, hier der Cartoon. */
const knopf: KastenSicht = () => [{ gruppe: 'abo', angaben: [{ anbieter: 'netflix', name: 'Netflix', optionen: [{ href: seite, kalenderknopf: true }] }] }]
assert.equal(kalenderknopfOhneTermin(b, knopf).geprueft, 1)

/* DD-47: deutscher Weg ohne „gesehen bis“. */
assert.deepEqual(gesehenBisFalsch(bestand([], [film], []), () => '', doppelt).geprueft, 1)

/* DD-60: der Termin sagt offen, die Überschrift verspricht. */
const r60 = synchroTrotzOffen(bestand([titel(-900003, { streams: [] })], [], [release(-900003, '2027-03-01', { sprache: 'offen' })]), () => '<p class="text-t2">Die erste Folge mit deutscher Synchro erscheint am 01.03.2027</p>')
assert.deepEqual([r60.geprueft, r60.treffer.length], [1, 1])
console.log('ok daten-detektiv-regeln-westlich')
