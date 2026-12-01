import type { Env } from './env.ts'
import { type Mail } from './mail.ts'
import { sendeUndZaehle } from './mail-zaehler.ts'
import { fehlerLog } from './werte.ts'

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

/** Der ALARM-Weg des Workers ist die Mail an `MONITOR_EMAIL` (wie die Schnellmessung); dazu die ALARM-Zeile im Log. Mails nur zur vollen Stunde (höchstens 24 am Tag). */
export async function meldeKontoMarkiert(env: Env, besitzer: string, mitMail: boolean): Promise<void> {
  console.error(`[wecker] ALARM: GET /users/${besitzer} liefert 404 (Konto markiert?), keine Starts`)
  if (!mitMail || !env.MONITOR_EMAIL) return
  const text = `GET https://api.github.com/users/${besitzer} antwortet mit 404: das GitHub-Konto ist vermutlich als „spammy“ markiert. Der Wecker startet keine Datenläufe und keinen Bestandsbau, bis die Antwort wieder 200 ist.`
  const mail: Mail = { to: env.MONITOR_EMAIL, subject: 'Anime-Kalender: GitHub-Konto markiert, Wecker steht', text, html: `<p>${text}</p>`, fromName: 'Anime-Kalender Wächter' }
  await sendeUndZaehle(env, mail).catch((e) => fehlerLog('[wecker] Alarmmail fehlgeschlagen', e))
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
