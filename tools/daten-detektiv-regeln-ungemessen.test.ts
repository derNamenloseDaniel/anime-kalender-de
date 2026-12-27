/**
 * Seiten-Detektiv DD-58 (`regeln-seite-ungemessen.ts`): Start als deutsch geführt, Ton nie gemessen. Je Grenze ein Fall mit und ohne Fund.
 */
import assert from 'node:assert/strict'
import type { Release } from '../shared/types.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import { startNieGemessen } from './daten-detektiv/regeln-seite-ungemessen.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { MESSUNG } from './daten-detektiv/seiten-liste.ts'

const HEUTE = '2026-12-23'
const rel = (slug: string, datum: string, extra: object = {}): Release =>
  ({ slug, titleId: 1, name: slug, platform: 'primevideo', releaseType: 'batch', schedule: { firstEpisodeDate: datum }, ...extra }) as unknown as Release
const rechne = (releases: Release[], extra: object = {}) => startNieGemessen({ heute: HEUTE, titles: [], releases, handbelege: [], ...extra } as unknown as Bestand)
const slugs = (releases: Release[], extra: object = {}) => rechne(releases, extra).treffer.map((t) => t.schluessel)

// ---- Zeitraum: ab dem dritten Tag nach dem Start, höchstens 120 Tage zurück; jüngste zuerst ----
assert.deepEqual(
  slugs([rel('zu-alt', '2026-08-24'), rel('gerade-noch', '2026-08-25'), rel('drei-tage', '2026-12-20'), rel('zwei-tage', '2026-12-21'), rel('kommt', '2026-12-30'), rel('ohne-datum', '', { schedule: {} })]),
  ['drei-tage', 'gerade-noch'],
)

// ---- Wer einen Vorbehalt zeigt oder kein Stream ist, zählt nicht mit ----
{
  const r = rechne([
    rel('sicher', '2026-12-10'),
    rel('geschaetzt', '2026-12-10', { schedule: { firstEpisodeDate: '2026-12-10', estimated: true } }),
    rel('offen', '2026-12-10', { sprache: 'offen' }),
    rel('widerlegt', '2026-12-10', { widerlegt: { am: HEUTE } }),
    ...['disc', 'kino', 'tv'].map((p) => rel(p, '2026-12-10', { platform: p })),
  ])
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['sicher'])
  assert.equal(r.geprueft, 1)
}

// ---- Handbeleg: nur ein Ja beim selben Titel und Anbieter ----
{
  const mit = (h: object) => slugs([rel('a', '2026-12-10')], { handbelege: [{ anilistId: 1, platform: 'primevideo', ...h }] })
  assert.deepEqual(mit({ dub: true }), [])
  assert.deepEqual(mit({ kanalMessung: 'ja' }), [])
  assert.deepEqual(mit({ dub: true, nurArtikel: true }), ['a'], 'ein zitierter Artikel ist keine Messung')
  assert.deepEqual(mit({ dub: false }), ['a'])
  assert.deepEqual(mit({ kanalMessung: 'nein' }), ['a'])
  assert.deepEqual(mit({ dub: true, platform: 'netflix' }), ['a'])
  assert.deepEqual(mit({ dub: true, anilistId: 2 }), ['a'])
}

// ---- Belegart am Weg: gelesene Sprachangabe zählt, „anderswo“ und Eigenproduktion nicht ----
{
  const mit = (dubBeleg?: string, platform = 'primevideo', id = 1) => slugs([rel('a', '2026-12-10')], { titles: [{ id, streams: [{ platform, dubBeleg }] }] })
  for (const ja of ['hand@2026-12-01', 'katalog@2026-12-01', 'adn', 'meldung', 'tonspur']) assert.deepEqual(mit(ja), [], ja)
  for (const nein of ['artikel@2026-12-01', 'anderswo', 'netflix-eigen', undefined]) assert.deepEqual(mit(nein), ['a'], String(nein))
  assert.deepEqual(mit('adn', 'adn'), ['a'], 'Weg bei einem anderen Anbieter')
  assert.deepEqual(mit('adn', 'primevideo', 2), ['a'], 'Weg eines anderen Titels')
  assert.deepEqual(slugs([rel('a', '2026-12-10')], { titles: [{ id: 1 }] }), ['a'], 'Titel ohne Wege')
}

// ---- Text und Einstufung ----
{
  const r = rechne([rel('kanal', '2026-12-10', { kanal: 'Aniverse', platformUrl: 'https://www.amazon.de/dp/B0' }), rel('ohne-seite', '2026-12-09')])
  assert.deepEqual([r.id, r.name], ['DD-58', 'Start als deutsch geführt, Ton nie gemessen'])
  assert.equal(r.folge, 'Besucher schaltet ein und hört kein Deutsch')
  assert.deepEqual(r.treffer.map((t) => t.text), [
    'kanal, Prime Video (Aniverse), seit 2026-12-10 als deutsch geführt: Ton beim Anbieter nie gemessen',
    'ohne-seite, Prime Video, seit 2026-12-09 als deutsch geführt: Ton beim Anbieter nie gemessen, Titelseite fehlt',
  ])
  assert.ok(EINSTUFUNG['DD-58'], 'eingestuft')
  assert.ok(!MESSUNG.has('DD-58'), 'löst eine Meldung aus')
  assert.deepEqual(rechne([], { handbelege: undefined }).treffer, [])
}

console.log('ok daten-detektiv-regeln-ungemessen')
