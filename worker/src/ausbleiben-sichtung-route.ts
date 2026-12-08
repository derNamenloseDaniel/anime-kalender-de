/**
 * **`GET /ausbleiben/sichtungen`** (08.12.2026): der öffentliche Auszug aus dem Stand des Ausbleiben-Messers, damit das
 * Panel unter „Folge 9 seit 15:30 Uhr“ klein „bestätigt 15:30“ zeigen kann.
 *
 * **Kein D1**, nur eine R2-Lesung (`ausbleiben/stand.json`, Klasse B). 60 s im Cache der Edge unter einer festen Adresse
 * (Anfrageparameter zählen nicht): höchstens eine R2-Lesung je Rechenzentrum und Minute, egal wie viele Panels offen sind.
 * Fehlt die Ablage, ist das ein 503 (nie gecacht); fehlt nur der Stand, ist die Antwort leer (Messer aus oder noch nie gelaufen).
 */
import type { Env } from './env.ts'
import { cors } from './antwort.ts'
import { ausEdgeCache } from './cache-kurz.ts'
import { STAND_SCHLUESSEL } from './ausbleiben-messer.ts'
import { SICHTUNGEN_PFAD, sichtungenAusStand } from '../../shared/ausbleiben-sichtung.ts'

export { SICHTUNGEN_PFAD }
/** So lange gilt eine Antwort an der Edge und im Browser; der Messer schreibt höchstens alle 5 min. */
export const SICHTUNGEN_CACHE_S = 60

function antwort(env: Env, body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors(env), ...(status === 200 ? { 'Cache-Control': `public, max-age=${SICHTUNGEN_CACHE_S}` } : {}) },
  })
}

/** Der Auszug selbst, ohne Cache (testbar mit einer R2-Attrappe). */
export async function sichtungenAntwort(env: Pick<Env, 'BELEGE' | 'ALLOWED_ORIGIN'>): Promise<Response> {
  const e = env as Env
  if (!env.BELEGE) return antwort(e, { error: 'Ablage nicht eingerichtet' }, 503)
  const o = await env.BELEGE.get(STAND_SCHLUESSEL)
  let stand: unknown = null
  try {
    stand = o ? JSON.parse(await o.text()) : null
  } catch {
    // kaputter Stand: bleibt null, also leer statt 500 (der Messer schreibt ihn beim nächsten Takt neu)
  }
  return antwort(e, { sichtungen: sichtungenAusStand(stand) }, 200)
}

export function handleSichtungen(request: Request, env: Env, ctx: ExecutionContext | undefined): Promise<Response> | Response {
  if (request.method !== 'GET') return antwort(env, { error: 'GET erwartet' }, 405)
  const kanonisch = new URL(SICHTUNGEN_PFAD, request.url).toString()
  return ausEdgeCache(request, ctx, SICHTUNGEN_CACHE_S, () => sichtungenAntwort(env), kanonisch)
}
