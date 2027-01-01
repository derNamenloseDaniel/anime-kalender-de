/**
 * `?seite=<Kennung>`: Eine je gemeldete Amazon-Seite bleibt bekannt, auch lange nach Übernahme und Prüfstand.
 *
 * Mit echter SQLite-Datenbank (`node:sqlite`, im Speicher, nie die echte D1) und der echten Lese-Route.
 * Aufruf: `npx tsx tools/worker-seite-gemeldet.test.ts`
 */
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { beantwortePruefungLesen } from '../worker/src/pruefung-lesen.ts'
import { leseSeite, SEITE_SEKUNDEN, SEITE_SQL } from '../worker/src/pruefung-seite.ts'

const db = new DatabaseSync(':memory:')
db.exec(`CREATE TABLE pruefung (url TEXT, folge_nr INTEGER, staffel INTEGER, seiten_kennung TEXT, gemeldet_am TEXT, uebernommen INTEGER);
  CREATE INDEX pruefung_folge ON pruefung (url, folge_nr, staffel, seiten_kennung);
  CREATE INDEX pruefung_seite ON pruefung (seiten_kennung) WHERE seiten_kennung IS NOT NULL;
  CREATE TABLE prime_folge (seiten_kennung TEXT, gemeldet_am TEXT);
  CREATE INDEX prime_folge_seite ON prime_folge (seiten_kennung);`)
const melde = (url: string, kennung: string | null, am: string) => db.prepare('INSERT INTO pruefung VALUES (?, 1, 1, ?, ?, 1)').run(url, kennung, am)
const GTI = 'amzn1.dv.gti.aaaaaaaa-1111-2222-3333-444444444444'
melde('https://www.amazon.de/dp/B0LISTE001', 'B0SEITE001', '2026-09-01T10:00:00Z')
melde('https://www.amazon.de/dp/B0LISTE001', 'B0SEITE001', '2026-10-01T10:00:00Z')
melde('https://www.amazon.de/dp/B0OHNE0001', null, '2026-08-20T10:00:00Z')
melde('https://www.amazon.de/gp/video/detail/B0OHNE0002', null, '2026-08-21T10:00:00Z')
db.prepare('INSERT INTO prime_folge VALUES (?, ?)').run(GTI, '2026-11-01T10:00:00Z')

let abfragen = 0
const env = {
  DB: {
    prepare: (sql: string) => ({
      bind: (...b: string[]) => ({ first: async () => (abfragen++, db.prepare(sql).get(...b) ?? null) }),
    }),
  },
} as never

/** Die echte Route, ohne Token; `ausCache` merkt Frist und Schlüssel. */
let cache: unknown[] = []
async function hole(frage: string) {
  const res = await beantwortePruefungLesen({
    request: new Request(`https://worker.test/pruefung?${frage}`) as never,
    env,
    antwort: (body, status = 200) => new Response(JSON.stringify(body), { status }),
    ausCache: (bauen, sekunden, schluessel) => ((cache = [sekunden, schluessel]), bauen()),
  })
  return { status: res.status, ...((await res.json()) as object) }
}

const ja = (seite: string, am: string) => ({ status: 200, seite, gemeldet: true, am })
assert.deepEqual(await hole('seite=B0SEITE001'), ja('B0SEITE001', '2026-10-01T10:00:00Z'), 'Seitenkennung, jüngstes Datum')
assert.deepEqual(cache, [SEITE_SEKUNDEN, undefined])
assert.deepEqual(await hole('seite=B0LISTE001'), ja('B0LISTE001', '2026-10-01T10:00:00Z'), 'die Listenadresse zählt auch')
assert.deepEqual(await hole('seite=B0OHNE0001'), ja('B0OHNE0001', '2026-08-20T10:00:00Z'), 'alte Meldung ohne Seitenkennung, /dp/')
assert.deepEqual(await hole('seite=B0OHNE0002'), ja('B0OHNE0002', '2026-08-21T10:00:00Z'), 'alte Meldung ohne Seitenkennung, /gp/video/detail/')
assert.deepEqual(await hole(`seite=${GTI}`), ja(GTI, '2026-11-01T10:00:00Z'), 'nur als Rohfolge gemeldet')
assert.deepEqual(await hole('seite=B0FREMD001'), { status: 200, seite: 'B0FREMD001', gemeldet: false, am: null })

const vorher = abfragen
for (const falsch of ['B0', 'https://www.amazon.de/dp/B0SEITE001', "B0SEITE001' OR 1=1", 'b0seite001']) {
  assert.equal(await leseSeite(env, falsch), null)
  assert.equal((await hole(`seite=${encodeURIComponent(falsch)}`)).status, 400)
}
assert.equal(abfragen, vorher, 'keine Kennung: keine Abfrage')

const plan = db.prepare(`EXPLAIN QUERY PLAN ${SEITE_SQL}`).all('a', 'b', 'c').map((r) => String(r.detail)).join(' | ')
assert.ok(!/SCAN (pruefung|prime_folge)/.test(plan), plan)
for (const index of ['pruefung_seite', 'prime_folge_seite', 'pruefung_folge']) assert.match(plan, new RegExp(`USING (?:COVERING )?INDEX ${index}\\b`))
console.log('?seite=: je gemeldete Amazon-Seiten bleiben bekannt, drei Indexsuchen, kein Durchlauf.')
