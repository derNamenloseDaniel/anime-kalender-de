/** Test für DD-62 (`daten-detektiv/regeln-filme.ts`): erfundene Filme, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { beliebterFilmFehlt } from './daten-detektiv/regeln-filme.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import type { FilmRoh } from '../pipeline/lib/animationsfilm-roh.ts'

const film = (tmdbId: number, o: Partial<FilmRoh> = {}): FilmRoh => ({
  id: -(100_000_000 + tmdbId),
  tmdbId,
  titleOrig: `Film ${tmdbId}`,
  genres: [],
  anbieterDe: ['Netflix'],
  land: [],
  studios: ['Studio'],
  stimmen: 500,
  laufzeit: 90,
  sprache: 'en',
  start: '2020-01-01',
  geholtAm: '2026-12-25',
  ...o,
})
const roh = Object.fromEntries(
  [film(1), film(2), film(3, { sprache: 'ja' }), film(4, { stimmen: 499 }), film(5, { anbieterDe: [] })].map((f) => [String(f.id), f]),
)
const b = { heute: '2026-12-25', titles: [], ohneSynchro: [] }

const r = beliebterFilmFehlt(b, roh, [{ id: -100000001 }], {})
assert.equal(r.id, 'DD-62')
assert.equal(r.geprueft, 3, 'gezählt: beliebt und in Deutschland zu sehen')
assert.deepEqual(r.treffer.map((t) => t.schluessel), ['2'], 'Film 1 ist da, 3 hat einen Grund, 4 und 5 sind nicht beliebt oder nicht zu sehen')
assert.equal(beliebterFilmFehlt(b, roh, [], {}).treffer.length, 2, 'ohne ausgelieferte Datei ist jeder beliebte Film ein Fund')
assert.deepEqual([EINSTUFUNG['DD-62']?.wirkung, EINSTUFUNG['DD-62']?.sicherheit, EINSTUFUNG['DD-62']?.empfehlung], [3, 1, 'weich'], 'eingestuft: sicherer Fund, hält den Bau nicht auf')
console.log('  ✓ DD-62: beliebter Animationsfilm ohne Eintrag')
