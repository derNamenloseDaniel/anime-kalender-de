import type { Env } from './env.ts'
import { alarmSetzen } from './waechter-alarm.ts'

/**
 * **Notbremse und Leerlauf-Wächter des Weckers** (30.11.2026): Am 28.11.2026 war das GitHub-Personenkonto als „spammy“ markiert (Actions und Pages gesperrt).
 * Ein Konto in diesem Zustand antwortet auf `GET /users/<Besitzer>` mit 404. Nur 404 zählt; 403, 5xx und Netzfehler lassen den Wecker normal weiterlaufen.
 */
export async function kontoMarkiert(kopf: Record<string, string>, besitzer: string): Promise<boolean> {
  try {
    const r = await fetch(`https://api.github.com/users/${besitzer}`, { headers: kopf })
    return r.status === 404
  } catch {
    return false
  }
}

/** Name des Alarms in der Ablage (`waechter-alarm.ts`). */
export const KONTO_ALARM = 'konto'

/** Der ALARM-Weg des Workers ist der Alarm für Claude (`waechter-alarm.ts`; seit 12.12.2026 keine Mail an Daniel mehr) und die ALARM-Zeile im Log; jeder Takt hält ihn offen. */
export async function meldeKontoMarkiert(env: Env, besitzer: string, jetzt: Date): Promise<void> {
  console.error(`[wecker] ALARM: GET /users/${besitzer} liefert 404 (Konto markiert?), keine Starts`)
  await alarmSetzen(env, KONTO_ALARM, `GET https://api.github.com/users/${besitzer} antwortet mit 404: das GitHub-Konto ist vermutlich als „spammy“ markiert. Der Wecker startet keine Datenläufe und keinen Bestandsbau, bis die Antwort wieder 200 ist.`, jetzt)
}

/**
 * Gibt es überhaupt einen offenen, nicht-Entwurfs-PR mit Freigabe (`review:approved`)? Das ist die Obermenge der Nacht-Merger-Kandidaten
 * (`tools/nacht-merger-wahl.mjs`, `vorabGrund`: APPROVED ist Pflicht); eine Abfrage. Bei jedem Fehler `true`: im Zweifel startet der Merger.
 */
export async function mergebereitePrs(kopf: Record<string, string>, repo: string): Promise<boolean> {
  try {
    const q = encodeURIComponent(`repo:${repo} is:pr is:open draft:false review:approved`)
    const r = await fetch(`https://api.github.com/search/issues?q=${q}&per_page=1`, { headers: kopf })
    if (!r.ok) return true
    const n = ((await r.json()) as { total_count?: unknown }).total_count
    return typeof n === 'number' ? n > 0 : true
  } catch {
    return true
  }
}

/**
 * Hat der Sammelzug Fracht (Zweig `zug` mit Commits, die main nicht hat)? Ein leerer Zug fährt nicht und startet keinen Lauf (Daniel, 01.12.2026).
 * 404 (kein Zweig `zug`) heißt nein; jeder andere Fehler ja: im Zweifel startet die Fahrt, das Werkzeug erkennt den leeren Zug selbst.
 */
export async function zugHatFracht(kopf: Record<string, string>, repo: string): Promise<boolean> {
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}/compare/main...zug?per_page=1`, { headers: kopf })
    if (r.status === 404) return false
    if (!r.ok) return true
    const n = ((await r.json()) as { ahead_by?: unknown }).ahead_by
    return typeof n === 'number' ? n > 0 : true
  } catch {
    return true
  }
}
