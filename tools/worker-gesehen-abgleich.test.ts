/**
 * **`/favorites` trägt „gesehen bis“** (22.12.2026, Migration 068): lesen, nur mit `ersetzen` übernehmen, ohne das Feld nichts anfassen
 * (ältere Seitenfassungen), Unlesbares verwerfen.
 *
 * Aufruf: `npx tsx tools/worker-gesehen-abgleich.test.ts`
 */
import assert from 'node:assert/strict'
import worker from '../worker/src/index.ts'
import { leseGesehen, schreibeGesehen } from '../worker/src/gesehen-stand.ts'
import { abonnenten, fetchAttrappe, neueDatenbank, testEnv } from './worker-unteraufrufe-attrappe.ts'

const db = neueDatenbank()
abonnenten(db, 2)
fetchAttrappe('2026-12-22')
const env = testEnv(db, 7)
const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext
const kopf = { 'content-type': 'application/json', origin: 'https://anime-kalender.de' }
const gespeichert = (token = 'pid0') => (db.prepare('SELECT gesehen FROM subscribers WHERE pref_token = ?1').get(token) as { gesehen: string }).gesehen
const sende = async (rumpf: Record<string, unknown>) =>
  (await worker.fetch(new Request('https://w.example.invalid/favorites', { method: 'POST', headers: kopf, body: JSON.stringify({ token: 'pid0', ak: 1, favorites: [1], ...rumpf }) }), env, ctx)).status
const hole = async () => (await (await worker.fetch(new Request('https://w.example.invalid/favorites?token=pid0', { headers: kopf }), env, ctx)).json()) as { gesehen?: unknown; favorites?: number[] }

assert.deepEqual((await hole()).gesehen, {}, 'neues Abo: leerer Stand, Feld vorhanden')
assert.equal(await sende({ ersetzen: true, gesehen: { 12: 7, '-3': 1, 15: 0 } }), 200)
assert.deepEqual((await hole()).gesehen, { 12: 7, '-3': 1, 15: 0 }, 'gesendet und wieder gelesen')
assert.equal(gespeichert('pid1'), '', 'anderes Abo unberührt')
await sende({ ersetzen: true })
assert.deepEqual((await hole()).gesehen, { 12: 7, '-3': 1, 15: 0 }, 'ohne das Feld (ältere Seite) bleibt der Stand')
await sende({ gesehen: { 12: 1 } })
assert.deepEqual((await hole()).gesehen, { 12: 7, '-3': 1, 15: 0 }, 'ohne ersetzen kein Überschreiben')
await sende({ ersetzen: true, gesehen: [1, 2] })
assert.deepEqual((await hole()).gesehen, { 12: 7, '-3': 1, 15: 0 }, 'eine Liste ist kein Stand')
await sende({ ersetzen: true, gesehen: {} })
assert.equal(gespeichert(), '', 'leerer Stand löscht alles')

assert.equal(schreibeGesehen({ 5: 3, a: 1, 0: 2, 6: -1, 7: 1.5, 8: '4', 9: 100_001, 10: 100_000 }), '5:3,10:100000', 'nur ganze Kennungen ungleich 0 und Folgen von 0 bis 100.000')
assert.equal(schreibeGesehen(null), null)
assert.equal(schreibeGesehen('12:7'), null)
assert.equal(schreibeGesehen(Object.fromEntries(Array.from({ length: 10_001 }, (_, i) => [i + 1, 1])))!.split(',').length, 10_000, 'Obergrenze')
assert.deepEqual(leseGesehen(null), {})
console.log('worker-gesehen-abgleich: ok')
