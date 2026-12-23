/**
 * Seiten-Detektiv DD-59 (`regeln-seite-vollmeldung.ts`): Weg nennt weniger deutsche Folgen, als eine Vollmeldung belegt.
 */
import assert from 'node:assert/strict'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import { wegUnterVollmeldung, type BelegZeile } from './daten-detektiv/regeln-seite-vollmeldung.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { MESSUNG } from './daten-detektiv/seiten-liste.ts'

const URL = 'https://animationdigitalnetwork.com/de/video/1327-durarara'
const TON = 'mit deutschem Ton — Tonspuren: ja, de'
const zeile = (extra: Partial<BelegZeile> = {}): BelegZeile => ({ anilistId: 1, platform: 'adn', url: URL, dub: true, checkedAt: '2026-12-23', note: `Folgen 1–24 ${TON}`, ...extra })
const ja = (from: number, to: number) => ({ from, to, dub: true })
const nein = (from: number, to: number) => ({ from, to, dub: false })
const rechne = (belegZeilen: BelegZeile[] | undefined, dubRanges: object[] | undefined = [ja(12, 12)], weg: object = {}) =>
  wegUnterVollmeldung({ titles: [{ id: 1, titleDe: 'Durarara!!', streams: [{ platform: 'adn', url: URL, dub: true, dubRanges, ...weg }] }, { id: 2 }], belegZeilen } as unknown as Bestand)
const zahl = (...a: Parameters<typeof rechne>) => rechne(...a).treffer.length

// ---- Der Fall Durarara!!: Vollmeldung und Teilmeldung nebeneinander ----
{
  const r = rechne([zeile(), zeile({ note: `Folge 12 ${TON}`, dubRanges: [ja(12, 12)] })])
  assert.deepEqual([r.id, r.geprueft], ['DD-59', 1])
  assert.deepEqual(r.treffer, [{ schluessel: '1|adn', text: 'Durarara!!, ADN: 1 deutsche Folgen am Weg, die Meldung belegt 24' }])
}

// ---- Zahl der deutschen Folgen am Weg: Bereiche addiert, Nein zählt nicht ----
assert.equal(zahl([zeile()], [ja(1, 24)]), 0)
assert.equal(zahl([zeile()], [ja(1, 23)]), 1)
assert.equal(zahl([zeile()], [ja(1, 12), ja(13, 24)]), 0)
assert.equal(zahl([zeile()], [ja(1, 12), nein(13, 24)]), 1)
assert.equal(rechne([zeile()], []).geprueft, 0, 'ohne Bereiche sagt der Weg „alle“')

// ---- Ein Nein derselben Seite geht vor, wenn es nicht älter ist ----
const teilNein = (checkedAt: string, extra: Partial<BelegZeile> = {}) => zeile({ checkedAt, note: '', dubRanges: [ja(1, 12), nein(13, 24)], ...extra })
assert.equal(zahl([zeile(), teilNein('2026-12-24')]), 0, 'jünger')
assert.equal(zahl([zeile(), teilNein('2026-12-23')]), 0, 'gleicher Tag')
assert.equal(zahl([zeile(), teilNein('2026-12-22')]), 1, 'älter')
assert.equal(zahl([zeile(), teilNein('2026-12-24'), teilNein('2026-12-01')]), 0, 'das jüngste Nein zählt')
assert.equal(zahl([zeile(), zeile({ dub: false, checkedAt: '2026-12-24' })]), 0, 'ganzes Nein')
assert.equal(zahl([zeile(), teilNein('2026-12-24', { url: 'https://animationdigitalnetwork.com/de/video/9-anderes' })]), 1, 'andere Seite')

// ---- Nur echte Vollmeldungen derselben Seite; die jüngste zählt ----
assert.equal(zahl([zeile({ note: `Folgen 5–24 ${TON}` })]), 0)
assert.equal(zahl([zeile({ note: 'Folgen 1–24 mit deutschem Ton, Folge 25 ohne deutschen Ton' })]), 0)
assert.equal(zahl([zeile({ note: 'Folgen 1–24 mit deutschem Ton' })]), 1)
assert.equal(zahl([zeile({ dub: undefined })]), 0)
assert.equal(zahl([zeile({ dubRanges: [ja(1, 24)] })]), 0, 'mit Bereichen keine Vollmeldung')
assert.equal(zahl([zeile({ anilistId: 2 })]), 0)
assert.equal(zahl([zeile({ platform: 'netflix' })]), 0)
assert.equal(zahl([zeile({ checkedAt: '2026-12-01', note: `Folgen 1–12 ${TON}` }), zeile()], [ja(1, 12)]), 1)
assert.equal(zahl([zeile(), zeile({ checkedAt: '2026-12-01', note: `Folgen 1–12 ${TON}` })], [ja(1, 12)]), 1, 'Reihenfolge egal')
assert.equal(zahl(undefined), 0)

assert.ok(EINSTUFUNG['DD-59'], 'eingestuft')
assert.ok(!MESSUNG.has('DD-59'), 'löst eine Meldung aus')
console.log('ok daten-detektiv-regeln-vollmeldung')
