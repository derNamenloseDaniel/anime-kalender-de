/**
 * **`?stand=1&v=<fassung>`: ein frischer Stand je Fassung, nie je Anfrage** (04.12.2026).
 *
 * Das Durable Object `Ereignisse` sendet nach einer Serie von Meldungen genau ein Ereignis `{typ:'pruefung', v}`
 * (`ereignisse-buendeln.ts`). Fragt die Anzeige daraufhin `?stand=1&v=<v>`, ist die 5-Minuten-Antwort aus dem
 * Edge-Cache zu alt. Ist `v` **die aktuelle Fassung des Objekts**, wird frisch gerechnet und unter dem Schlüssel
 * MIT `v` gehalten — alle Leser derselben Fassung teilen eine Berechnung (je Rechenzentrum).
 *
 * Jedes andere `v` (kein Zahlenformat, veraltet, erfunden, Objekt nicht erreichbar) löst **keine** Berechnung aus:
 * Es gibt die gewöhnliche Antwort unter dem Schlüssel OHNE `v`. Sonst könnte jeder mit beliebigen `v` das
 * D1-Kontingent leeren. Ohne `v` bleibt alles wie vor dem 04.12.2026. Jeder Weg wird gezählt (`standWege`) und
 * steht im Kopf `X-Stand-Weg`; ein verworfenes `v` zusätzlich im Log.
 */
import { type Env } from './env.ts'
import { type AusCache } from './cache-kurz.ts'
import { berechnePruefstand } from './pruefung-stand.ts'
import { wartendSchluessel } from './pruefung-stand-briefkasten.ts'

export type StandWeg = 'ohne-v' | 'frisch' | 'ungueltig'

/** Zähler je Weg seit dem Start dieser Worker-Instanz (Stille-Ausfälle-Regel: nichts wird still verworfen). */
export const standWege: Record<StandWeg, number> = { 'ohne-v': 0, frisch: 0, ungueltig: 0 }

/** Eine Fassung ist ein Zeitstempel in ms (12 bis 14 Ziffern); alles andere fragt das Objekt gar nicht erst. */
const FASSUNG_FORM = /^\d{12,14}$/

/** Fragt das Durable Object, ob `v` seine aktuelle Fassung ist. Nicht erreichbar → nein (billigster Weg). */
export async function fassungGueltig(env: Pick<Env, 'EREIGNISSE'>, v: string): Promise<boolean> {
  if (!env.EREIGNISSE || !FASSUNG_FORM.test(v)) return false
  try {
    const stub = env.EREIGNISSE.get(env.EREIGNISSE.idFromName('status'))
    return (await (await stub.fetch('https://ereignisse/fassung')).text()) === v
  } catch {
    return false
  }
}

/** Die Adresse ohne `v` — der Schlüssel der gewöhnlichen Antwort, auch für verworfene `v`. */
function ohneV(adresse: string): string {
  const u = new URL(adresse)
  u.searchParams.delete('v')
  return u.toString()
}

interface StandKontext {
  request: Request
  env: Env
  antwort: (body: unknown, status?: number) => Response
  ausCache: AusCache
}

/** Die Antwort auf `?stand=1`, mit oder ohne `&v=`. */
export async function beantworteStand({ request, env, antwort, ausCache }: StandKontext): Promise<Response> {
  const v = new URL(request.url).searchParams.get('v')
  const weg: StandWeg = v === null ? 'ohne-v' : (await fassungGueltig(env, v)) ? 'frisch' : 'ungueltig'
  standWege[weg]++
  if (weg === 'ungueltig') console.log(`[stand] v verworfen (${standWege.ungueltig}. seit Start): ${v?.slice(0, 20)}`)
  const rechne = () => berechnePruefstand({ env, antwort, zwischen: { ausCache, schluessel: wartendSchluessel(request.url) } })
  const antwortCache = await ausCache(rechne, 300, weg === 'frisch' ? request.url : weg === 'ungueltig' ? ohneV(request.url) : undefined)
  const mitKopf = new Response(antwortCache.body, antwortCache)
  mitKopf.headers.set('X-Stand-Weg', weg)
  return mitKopf
}
