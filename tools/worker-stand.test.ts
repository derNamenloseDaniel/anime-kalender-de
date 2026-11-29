/**
 * Route `/stand/<name>` (R2-Ablage des gebauten Datenstands): 401 ohne Token, 400 bei ungültigem Namen,
 * PUT und GET rund samt Marke, 404 bei unbekanntem Namen, 413 bei Überlänge. Läuft über `worker.fetch`.
 *
 * Aufruf: `npx tsx tools/worker-stand.test.ts`
 */
import assert from 'node:assert/strict'
import worker from '../worker/src/index.ts'
import type { Env } from '../worker/src/env.ts'
import { fetchAttrappe, neueDatenbank, testEnv } from './worker-unteraufrufe-attrappe.ts'

fetchAttrappe('2026-11-29')
console.error = () => {}
console.log = () => {}

const objekte = new Map<string, { bytes: Uint8Array; httpMetadata: unknown; customMetadata: Record<string, string> }>()
const stand = {
  put: async (k: string, body: ReadableStream | null, opt: { httpMetadata: unknown; customMetadata: Record<string, string> }) => {
    objekte.set(k, { bytes: new Uint8Array(await new Response(body).arrayBuffer()), ...opt })
  },
  get: async (k: string) => {
    const o = objekte.get(k)
    return o ? { body: new Response(o.bytes).body, httpMetadata: o.httpMetadata, customMetadata: o.customMetadata } : null
  },
}
const env = { ...testEnv(neueDatenbank(), 7), LAUF_TOKEN: 'lauf-1', STAND: stand } as unknown as Env
const ohneBindung = { ...env, STAND: undefined } as unknown as Env
const bearer = { Authorization: 'Bearer lauf-1' }

const rufe = (e: Env, pfad: string, methode: string, kopf: Record<string, string> = {}, body?: string | Uint8Array) =>
  // Die Netzschicht setzt `content-length`, ein `Request` im Test nicht: hier nachgebildet.
  worker.fetch(
    new Request(`https://w.example.invalid${pfad}`, { method: methode, headers: { ...(body ? { 'content-length': String(new Blob([body]).size) } : {}), ...kopf }, body }),
    e,
    { waitUntil() {} } as unknown as ExecutionContext,
  )

// 401: ohne, falsch, ohne Secret, Token in der Adresse
for (const [text, e, kopf, pfad] of [
  ['ohne Token', env, {}, '/stand/daten'],
  ['falscher Token', env, { Authorization: 'Bearer falsch' }, '/stand/daten'],
  ['Token in der Adresse', env, {}, '/stand/daten?token=lauf-1'],
  ['ohne Secret', { ...env, LAUF_TOKEN: undefined } as unknown as Env, bearer, '/stand/daten'],
] as const) {
  for (const methode of ['GET', 'PUT']) assert.equal((await rufe(e, pfad, methode, kopf, methode === 'PUT' ? 'x' : undefined)).status, 401, `${methode} ${text}`)
}

// 400: Name nur [a-z0-9.-], nicht leer, kein Punkt am Anfang
for (const schlecht of ['', 'Gross', 'a_b', 'a%2Fb', 'a/b', '.versteckt', 'a'.repeat(81)]) {
  assert.equal((await rufe(env, `/stand/${schlecht}`, 'GET', bearer)).status, 400, `Name „${schlecht}“`)
}
assert.equal((await rufe(env, '/stand/daten', 'PUT', { ...bearer, 'X-Stand-Sha': 'kein-sha' }, 'x')).status, 400, 'ungültige SHA')

// 404 vor dem ersten PUT, 503 ohne Bindung, 405 bei anderer Methode
assert.equal((await rufe(env, '/stand/daten.tar.gz', 'GET', bearer)).status, 404, 'unbekannter Name')
assert.equal((await rufe(ohneBindung, '/stand/daten', 'GET', bearer)).status, 503, 'ohne Bindung')
assert.equal((await rufe(env, '/stand/daten', 'DELETE', bearer)).status, 405, 'DELETE')

// PUT/GET rund mit Marke
const inhalt = new Uint8Array([0, 1, 2, 250, 251, 252])
const put = await rufe(env, '/stand/daten.tar.gz', 'PUT', { ...bearer, 'X-Stand-Sha': 'abc1234', 'content-type': 'application/gzip' }, inhalt)
assert.equal(put.status, 200)
const antwort = (await put.json()) as { ok: boolean; sha: string; zeit: string }
assert.equal(antwort.ok, true)
assert.equal(antwort.sha, 'abc1234')
const get = await rufe(env, '/stand/daten.tar.gz', 'GET', bearer)
assert.equal(get.status, 200)
assert.deepEqual(new Uint8Array(await get.arrayBuffer()), inhalt)
assert.equal(get.headers.get('X-Stand-Sha'), 'abc1234')
assert.equal(get.headers.get('X-Stand-Zeit'), antwort.zeit)
assert.equal(get.headers.get('content-type'), 'application/gzip')
assert.equal(get.headers.get('Cache-Control'), 'no-store')

// Überschreiben ersetzt, X-Lauf-Token gilt wie bei /beleg
assert.equal((await rufe(env, '/stand/daten.tar.gz', 'PUT', { 'X-Lauf-Token': 'lauf-1' }, 'neu')).status, 200)
assert.equal(await (await rufe(env, '/stand/daten.tar.gz', 'GET', bearer)).text(), 'neu')

// 413: leer und zu groß (nur der Kopf zählt, der Rumpf wird nicht gelesen)
assert.equal((await rufe(env, '/stand/leer', 'PUT', bearer)).status, 413, 'leer')
const zuGross = await rufe(env, '/stand/gross', 'PUT', { ...bearer, 'content-length': String(25 * 1024 * 1024 + 1) }, 'x')
assert.equal(zuGross.status, 413, 'über 25 MB')

process.stdout.write('worker-stand.test: grün (401, 400, 404, 405, 413, 503, PUT/GET rund mit Marke)\n')
