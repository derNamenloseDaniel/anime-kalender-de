/**
 * **Ablage des gebauten Datenstands in R2** (Plan „weniger GitHub-Aktivität“, Schritt 2): ein Archiv je Name,
 * Schreiben und Lesen nur mit `LAUF_TOKEN` (Bearer; es liegen Rohdaten des Baus darin, kein öffentlicher Zugang).
 *
 *   PUT /stand/<name>   Rumpf = Datei; `X-Stand-Sha` (Bau-SHA, optional) und die Zeit werden als Marke gespeichert
 *   GET /stand/<name>   liefert die Datei samt `X-Stand-Sha` und `X-Stand-Zeit`
 */
import type { Env } from './env.ts'
import { tokenAusKopf, tokenGleich } from './lauf-token.ts'

/** Gemessen 29.11.2026: `public/data` als tar.gz 9,5 MB; 25 MB lassen Raum für gut das Zweieinhalbfache. */
const HOECHSTENS_BYTES = 25 * 1024 * 1024
const NAME = /^[a-z0-9][a-z0-9.-]{0,79}$/
const SHA = /^[0-9a-f]{7,40}$/

function antwort(daten: unknown, status: number): Response {
  return new Response(JSON.stringify(daten), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}

export async function handleStand(request: Request, env: Env, url: URL): Promise<Response> {
  if (!tokenGleich(tokenAusKopf(request), env.LAUF_TOKEN)) return antwort({ error: 'Nicht erlaubt' }, 401)
  const name = url.pathname.slice('/stand/'.length)
  if (!NAME.test(name)) return antwort({ error: 'Ungültiger Name' }, 400)
  if (request.method !== 'GET' && request.method !== 'PUT') return antwort({ error: 'GET oder PUT erwartet' }, 405)
  if (!env.STAND) return antwort({ error: 'Stand-Ablage nicht eingerichtet' }, 503)

  if (request.method === 'GET') {
    const objekt = await env.STAND.get(name)
    if (!objekt) return antwort({ error: 'Nicht gefunden' }, 404)
    return new Response(objekt.body, {
      headers: {
        'content-type': objekt.httpMetadata?.contentType ?? 'application/octet-stream',
        'X-Stand-Sha': objekt.customMetadata?.sha ?? '',
        'X-Stand-Zeit': objekt.customMetadata?.zeit ?? '',
        'Cache-Control': 'no-store',
      },
    })
  }

  const sha = request.headers.get('X-Stand-Sha') ?? ''
  if (sha && !SHA.test(sha)) return antwort({ error: 'Ungültige X-Stand-Sha' }, 400)
  const laenge = Number(request.headers.get('content-length') ?? 0)
  if (!laenge || laenge > HOECHSTENS_BYTES) return antwort({ error: 'Leer oder größer als 25 MB' }, 413)
  const zeit = new Date().toISOString()
  await env.STAND.put(name, request.body, {
    httpMetadata: { contentType: request.headers.get('content-type') ?? 'application/octet-stream' },
    customMetadata: { sha, zeit },
  })
  return antwort({ ok: true, name, sha, zeit }, 200)
}
