import type { Env } from './env.ts'
import { type Mail } from './mail.ts'
import { sendeUndZaehle } from './mail-zaehler.ts'
import { fehlerLog } from './werte.ts'

/**
 * **Frischewache des Weckers** (01.12.2026): Prüft stündlich, wie alt der live ausgelieferte Datenstand ist (`generatedAt` in `data/meta.json`).
 * „Seite antwortet mit 200“ prüft schon der Monitor (`sites.ts`: Startseite und `events.json`, Mail bei Ausfall); ein zweiter Abruf der Startseite
 * sprengte das Unteraufruf-Budget des Stunden-Triggers (`tools/worker-digest-versand.test.ts`: 45 + 5 Puffer < 50).
 * Schwelle 6 h (360 min): der Bestandsbau läuft stündlich, sein ALARM greift bei 6 h Rot (`tools/bestand-rot-alarm.mjs`); die Lücken über
 * 180 min (11 in 30 Tagen, betrieb.md „Notbetrieb“) sind meist gesundes GitHub und keinen Alarm wert.
 */
export const FRISCHE_MAX_MIN = 360
/** Mails nur in UTC-Stunden mit Vielfachem dieser Zahl (höchstens vier am Tag); die ALARM-Zeile im Log kommt stündlich. */
export const MAIL_ALLE_STUNDEN = 6

/** `null` = in Ordnung, sonst der Befund als Satz. `status`: HTTP-Status von `meta.json` (`null` = keine Antwort). */
export function frischeBefund(meta: { status: number | null; text: string | null }, jetzt: Date): string | null {
  if (meta.status !== 200) return `data/meta.json antwortet mit ${meta.status ?? 'keiner Antwort'} statt 200`
  let stand: unknown
  try {
    stand = (JSON.parse(meta.text ?? '') as { generatedAt?: unknown }).generatedAt
  } catch {
    return 'data/meta.json ist unlesbar'
  }
  const t = typeof stand === 'string' ? Date.parse(stand) : NaN
  if (Number.isNaN(t)) return 'data/meta.json hat kein lesbares generatedAt'
  const alterMin = Math.floor((jetzt.getTime() - t) / 60000)
  return alterMin > FRISCHE_MAX_MIN ? `Datenstand ist ${alterMin} min alt (Schwelle ${FRISCHE_MAX_MIN} min)` : null
}

async function ladeMeta(url: string): Promise<{ status: number | null; text: string | null }> {
  try {
    const r = await fetch(url)
    return { status: r.status, text: r.ok ? await r.text() : null }
  } catch {
    return { status: null, text: null }
  }
}

/** Ein Abruf; Alarm über die ALARM-Zeile im Log und (alle 6 h) die Mail an `MONITOR_EMAIL`, wie die Konto-Wache. */
export async function frischeWache(env: Env, jetzt: Date): Promise<void> {
  const url = `${env.SITE_URL.replace(/\/$/, '')}/data/meta.json`
  const befund = frischeBefund(await ladeMeta(url), jetzt)
  if (!befund) return
  console.error(`[frische] ALARM: ${befund}`)
  if (!env.MONITOR_EMAIL || jetzt.getUTCHours() % MAIL_ALLE_STUNDEN !== 0) return
  const text = `${befund}. Geprüft: ${url}.`
  const mail: Mail = { to: env.MONITOR_EMAIL, subject: 'Anime-Kalender: Datenstand nicht frisch', text, html: `<p>${text}</p>`, fromName: 'Anime-Kalender Wächter' }
  await sendeUndZaehle(env, mail).catch((e) => fehlerLog('[frische] Alarmmail fehlgeschlagen', e))
}
