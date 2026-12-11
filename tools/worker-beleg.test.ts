/**
 * Beleg-Ablage (`handleBeleg`, worker/src/beleg.ts) direkt mit einer R2-Attrappe (Map mit get/put/list), ohne Datenbank:
 * Token-Pflicht (Schreiben, Liste), öffentliches Lesen einer Datei, 503 ohne Bucket, Schlüsselprüfung (Zeichen, `..`),
 * 404/200 beim Lesen, 405 für andere Methoden, 413 bei fehlender/zu großer Länge (Grenze 15 MB), Ablegen mit Content-Type.
 *
 * Aufruf: `npx tsx tools/worker-beleg.test.ts`
 */
import assert from 'node:assert/strict'
import { handleBeleg } from '../worker/src/beleg.ts'
import type { Env } from '../worker/src/env.ts'

const GRENZE = 15 * 1024 * 1024
const TOKEN = 'lauf-1'

type Eintrag = { body: string; contentType?: string }
const ablage = new Map<string, Eintrag>()
const listenAufrufe: Array<{ prefix?: string; limit?: number }> = []
const putAufrufe: Array<{ key: string; contentType?: string }> = []

const bucket = {
  async get(key: string) {
    const e = ablage.get(key)
    return e ? { body: e.body, httpMetadata: e.contentType ? { contentType: e.contentType } : undefined } : null
  },
  async put(key: string, body: unknown, opt?: { httpMetadata?: { contentType?: string } }) {
    putAufrufe.push({ key, contentType: opt?.httpMetadata?.contentType })
    ablage.set(key, { body: String(await new Response(body as BodyInit).text()), contentType: opt?.httpMetadata?.contentType })
  },
  async list(opt: { prefix?: string; limit?: number }) {
    listenAufrufe.push(opt)
    const objects = [...ablage.keys()]
      .filter((k) => k.startsWith(opt.prefix ?? ''))
      .slice(0, opt.limit)
      .map((key) => ({ key, size: ablage.get(key)!.body.length, uploaded: '2026-12-10T00:00:00.000Z' }))
    return { objects }
  },
}

const mitBucket = { BELEGE: bucket, LAUF_TOKEN: TOKEN } as unknown as Env
const ohneBucket = { LAUF_TOKEN: TOKEN } as unknown as Env
const ohneSecret = { BELEGE: bucket } as unknown as Env

async function ruf(env: Env, methode: string, suche: string, kopf: Record<string, string> = {}, body?: BodyInit) {
  const url = new URL(`https://w.example.invalid/beleg${suche}`)
  const r = await handleBeleg(new Request(url, { method: methode, headers: kopf, body }), env, url)
  return { status: r.status, kopf: r.headers, text: await r.text() }
}
const mitToken = { 'X-Lauf-Token': TOKEN }
let faelle = 0
function gleich<T>(ist: T, soll: T, text: string) {
  assert.deepEqual(ist, soll, text)
  faelle++
}

/* Token-Pflicht: Schreiben und Liste nur mit Token; Lesen einer Datei (GET ?key=) öffentlich. */
gleich((await ruf(mitBucket, 'POST', '?key=a/b.txt', {}, 'x')).status, 403, 'POST ohne Token: 403')
gleich((await ruf(mitBucket, 'POST', '?key=a/b.txt', { 'X-Lauf-Token': 'falsch' }, 'x')).status, 403, 'POST mit falschem Token: 403')
gleich((await ruf(ohneSecret, 'POST', '?key=a/b.txt', { 'X-Lauf-Token': TOKEN }, 'x')).status, 403, 'POST ohne konfiguriertes Secret: 403')
gleich((await ruf(mitBucket, 'GET', '?liste=a')).status, 403, 'Liste ohne Token: 403')
gleich((await ruf(mitBucket, 'DELETE', '?key=a/b.txt')).status, 403, 'DELETE ohne Token: 403 (nicht 405, nicht lesbar)')
gleich((await ruf(mitBucket, 'POST', '?key=a/b.txt', {}, 'x')).text.includes('Nicht erlaubt'), true, '403-Text')
gleich(ablage.size, 0, 'nichts abgelegt nach den Fehlversuchen')
gleich(putAufrufe.length, 0, 'kein put nach den Fehlversuchen')

/* Ohne Bucket: 503, auch mit Token; ein öffentlicher Einzel-Lesezugriff kommt ebenfalls nur bis 503. */
gleich((await ruf(ohneBucket, 'POST', '?key=a/b.txt', mitToken, 'x')).status, 503, 'POST ohne Bucket: 503')
gleich((await ruf(ohneBucket, 'GET', '?key=a/b.txt')).status, 503, 'GET ohne Bucket: 503')

/* Schlüsselprüfung: Muster aus shared/beleg-schluessel.ts plus `..`. */
for (const schlecht of ['', '../x', 'a/../b', 'a..b', 'A.txt', '/a', 'a b', 'a%00', '-a', 'ä.txt', 'a'.repeat(201)]) {
  const mit = encodeURIComponent(schlecht)
  gleich((await ruf(mitBucket, 'POST', `?key=${mit}`, mitToken, 'x')).status, 400, `POST Schlüssel „${schlecht.slice(0, 12)}“: 400`)
  gleich((await ruf(mitBucket, 'GET', `?key=${mit}`)).status, 400, `GET Schlüssel „${schlecht.slice(0, 12)}“: 400`)
}
gleich((await ruf(mitBucket, 'POST', '', mitToken, 'x')).status, 400, 'POST ganz ohne key: 400')
gleich((await ruf(mitBucket, 'POST', '?key=../x', mitToken, 'x')).text.includes('Ungültiger Schlüssel'), true, '400-Text')
/* Gültige Randfälle bleiben gültig (kein zu enger Fix): 200 Zeichen, Punkt/Unterstrich/Bindestrich/Ziffer vorn. */
gleich((await ruf(mitBucket, 'GET', `?key=${'a'.repeat(200)}`)).status, 404, '200 Zeichen gelten (404 statt 400)')
gleich((await ruf(mitBucket, 'GET', '?key=0a/b_c-d.e')).status, 404, 'Ziffer vorn, / _ - . gelten')
gleich(ablage.size, 0, 'nichts abgelegt nach ungültigen Schlüsseln')

/* Ablegen: Content-Type wird mitgespeichert, ohne Angabe application/octet-stream. */
const ok = await ruf(mitBucket, 'POST', '?key=belege/2026/a.html', { ...mitToken, 'content-length': '5', 'content-type': 'text/html' }, 'hallo')
gleich([ok.status, JSON.parse(ok.text)], [200, { ok: true, key: 'belege/2026/a.html' }], 'POST legt ab')
gleich(putAufrufe.at(-1), { key: 'belege/2026/a.html', contentType: 'text/html' }, 'put mit Content-Type')
gleich(ablage.get('belege/2026/a.html')?.body, 'hallo', 'Rumpf abgelegt')
const roh = await ruf(mitBucket, 'POST', '?key=belege/2026/b.bin', { Authorization: `Bearer ${TOKEN}`, 'content-length': '3' }, new Uint8Array([97, 98, 99]))
gleich(roh.status, 200, 'Bearer-Token gilt')
const roh2 = putAufrufe.at(-1)
assert.equal(roh2?.key, 'belege/2026/b.bin')
assert.equal(roh2?.contentType, 'application/octet-stream', 'ohne Content-Type (Rumpf ohne Typ): octet-stream')
faelle++

/* Länge: fehlend/0 und > 15 MB sind 413, genau 15 MB gilt (Grenzfall darunter und darüber). */
const vorher = putAufrufe.length
gleich((await ruf(mitBucket, 'POST', '?key=l/0.txt', { ...mitToken, 'content-length': '0' }, '')).status, 413, 'Länge 0: 413')
gleich((await ruf(mitBucket, 'POST', '?key=l/n.txt', mitToken)).status, 413, 'ohne Rumpf und Länge: 413')
gleich((await ruf(mitBucket, 'POST', '?key=l/gross.txt', { ...mitToken, 'content-length': String(GRENZE + 1) }, 'x')).status, 413, '15 MB + 1: 413')
gleich((await ruf(mitBucket, 'POST', '?key=l/gross.txt', { ...mitToken, 'content-length': String(GRENZE + 1) }, 'x')).text.includes('15 MB'), true, '413-Text')
gleich(putAufrufe.length, vorher, 'bei 413 kein put')
gleich((await ruf(mitBucket, 'POST', '?key=l/genau.txt', { ...mitToken, 'content-length': String(GRENZE) }, 'x')).status, 200, 'genau 15 MB: ok')
gleich((await ruf(mitBucket, 'POST', '?key=l/eins.txt', { ...mitToken, 'content-length': '1' }, 'x')).status, 200, 'Länge 1: ok')

/* Lesen: öffentlich, 404 unbekannt, 200 mit gespeichertem Content-Type und Cache-Kopf. */
const lies = await ruf(mitBucket, 'GET', '?key=belege/2026/a.html')
gleich([lies.status, lies.text, lies.kopf.get('content-type'), lies.kopf.get('Cache-Control')], [200, 'hallo', 'text/html', 'public, max-age=3600'], 'GET ohne Token liefert die Datei')
gleich(lies.kopf.get('Access-Control-Allow-Origin'), '*', 'Standard-Origin *')
const eigenerOrigin = await ruf({ ...mitBucket, ALLOWED_ORIGIN: 'https://a.example' } as unknown as Env, 'GET', '?key=belege/2026/a.html')
gleich(eigenerOrigin.kopf.get('Access-Control-Allow-Origin'), 'https://a.example', 'ALLOWED_ORIGIN gilt')
ablage.set('o/ohne-typ.bin', { body: 'roh' })
gleich((await ruf(mitBucket, 'GET', '?key=o/ohne-typ.bin')).kopf.get('content-type'), 'application/octet-stream', 'ohne gespeicherten Typ: octet-stream')
const fehlt = await ruf(mitBucket, 'GET', '?key=belege/gibt-es-nicht.txt')
gleich([fehlt.status, fehlt.text.includes('Nicht gefunden')], [404, true], 'GET unbekannt: 404')

/* Methode: nur GET und POST; DELETE/PUT mit Token und gültigem Schlüssel: 405 (nichts gelöscht). */
for (const m of ['DELETE', 'PUT']) {
  gleich((await ruf(mitBucket, m, '?key=belege/2026/a.html', mitToken)).status, 405, `${m} mit Token: 405`)
}
gleich(ablage.has('belege/2026/a.html'), true, 'Datei nach DELETE noch da')

/* Liste: nur mit Token, nach Präfix, höchstens 100 (limit), Felder key/groesse/am. */
const liste = await ruf(mitBucket, 'GET', '?liste=belege/2026/', mitToken)
gleich(liste.status, 200, 'Liste mit Token: 200')
gleich(JSON.parse(liste.text).schluessel.map((s: { key: string }) => s.key), ['belege/2026/a.html', 'belege/2026/b.bin'], 'Liste nach Präfix')
gleich(JSON.parse(liste.text).schluessel[0], { key: 'belege/2026/a.html', groesse: 5, am: '2026-12-10T00:00:00.000Z' }, 'Listenfelder')
gleich(listenAufrufe.at(-1), { prefix: 'belege/2026/', limit: 100 }, 'Präfix und limit 100 an R2')
gleich(JSON.parse((await ruf(mitBucket, 'GET', '?liste=gibt-es-nicht/', mitToken)).text).schluessel, [], 'Liste leer')
const alle = await ruf(mitBucket, 'GET', '?liste=', mitToken)
gleich(alle.status, 200, 'leeres Präfix ist eine Liste, kein Schlüsselfehler')
/* ?liste= mit POST ist keine Liste: läuft in die Schlüsselprüfung (kein key -> 400). */
gleich((await ruf(mitBucket, 'POST', '?liste=belege/', mitToken, 'x')).status, 400, 'POST mit liste: keine Liste, sondern 400')

process.stdout.write(`worker-beleg.test: ${faelle} Fälle grün\n`)
