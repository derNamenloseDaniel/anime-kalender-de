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

// 401 kommt vor 400: ein ungültiger Name ohne Token verrät nichts
assert.equal((await rufe(env, '/stand/Gross', 'GET')).status, 401, 'ungültiger Name ohne Token')

// 400: Name nur [a-z0-9.-], nicht leer, kein Punkt am Anfang
for (const schlecht of ['', 'Gross', 'a_b', 'a%2Fb', 'a/b', '.versteckt', 'A', 'aB', 'a'.repeat(81)]) {
  assert.equal((await rufe(env, `/stand/${schlecht}`, 'GET', bearer)).status, 400, `Name „${schlecht}“`)
}
assert.equal((await rufe(env, `/stand/${'a'.repeat(80)}`, 'GET', bearer)).status, 404, '80 Zeichen sind gültig (404, nicht 400)')
assert.equal((await rufe(env, '/stand/a-1.b', 'GET', bearer)).status, 404, 'Ziffer, Punkt und Strich nach dem ersten Zeichen')

// Präfix: nur `/stand/<name>` gehört der Route, `/standfoo` und `/standxfoo` sind unbekannte Pfade
for (const pfad of ['/standfoo', '/standxfoo', '/stand']) assert.equal((await rufe(env, pfad, 'GET', bearer)).status, 404, pfad)
// SHA: 7 bis 40 Hex-Zeichen (die volle `GITHUB_SHA` hat 40), leer erlaubt
const shaStatus = async (sha: string) => (await rufe(env, '/stand/sha', 'PUT', { ...bearer, 'X-Stand-Sha': sha }, 'x')).status
for (const [sha, erwartet] of [['kein-sha', 400], ['a'.repeat(6), 400], ['a'.repeat(7), 200], ['a'.repeat(39), 200], ['a'.repeat(40), 200], ['a'.repeat(41), 400], ['A'.repeat(7), 400]] as const) {
  assert.equal(await shaStatus(sha), erwartet, `SHA ${sha.length} Zeichen`)
}
assert.equal(await shaStatus(''), 200, 'ohne SHA')

// 404 vor dem ersten PUT, 503 ohne Bindung, 405 bei anderer Methode
assert.equal((await rufe(env, '/stand/daten.tar.gz', 'GET', bearer)).status, 404, 'unbekannter Name')
assert.equal((await rufe(ohneBindung, '/stand/daten', 'GET', bearer)).status, 503, 'ohne Bindung')
assert.equal((await rufe(env, '/stand/daten', 'DELETE', bearer)).status, 405, 'DELETE')
assert.equal((await rufe(env, '/stand/daten', 'HEAD', bearer)).status, 405, 'HEAD')
assert.equal((await rufe(env, '/stand/daten', 'POST', bearer, 'x')).status, 405, 'POST')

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
const grenze = (n: number) => rufe(env, '/stand/grenze', 'PUT', { ...bearer, 'content-length': String(n) }, 'x')
assert.equal((await grenze(25 * 1024 * 1024)).status, 200, 'genau 25 MB')
assert.equal((await grenze(25 * 1024 * 1024 + 1)).status, 413, '25 MB + 1')
// Ohne `content-length` (chunked) kommt 413, auch wenn ein Rumpf da ist
const chunked = await worker.fetch(
  new Request('https://w.example.invalid/stand/chunked', { method: 'PUT', headers: { ...bearer, 'transfer-encoding': 'chunked' }, body: 'x' }),
  env,
  { waitUntil() {} } as unknown as ExecutionContext,
)
assert.equal(chunked.status, 413, 'chunked ohne Länge')

// content-type: ohne Angabe beim PUT und ohne gespeicherte Metadaten beim GET gilt application/octet-stream
assert.equal((await rufe(env, '/stand/typ', 'PUT', bearer, inhalt)).status, 200)
assert.deepEqual(objekte.get('typ')?.httpMetadata, { contentType: 'application/octet-stream' }, 'PUT ohne content-type')
objekte.set('ohnemeta', { bytes: inhalt, httpMetadata: undefined, customMetadata: {} })
const ohneMeta = await rufe(env, '/stand/ohnemeta', 'GET', bearer)
assert.equal(ohneMeta.headers.get('content-type'), 'application/octet-stream', 'GET ohne Metadaten')
assert.equal(ohneMeta.headers.get('X-Stand-Sha'), '', 'GET ohne Marke')

process.stdout.write('worker-stand.test: grün (401, 400, 404, 405, 413, 503, Grenzen, Präfix, PUT/GET rund mit Marke)\n')
