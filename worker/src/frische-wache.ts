import type { Env } from './env.ts'
import { alarmSetzen } from './waechter-alarm.ts'

/**
 * **Frischewache des Weckers** (01.12.2026): Prüft stündlich, wie alt der live ausgelieferte Datenstand ist (`generatedAt` in `data/meta.json`).
 * „Seite antwortet mit 200“ prüft schon der Monitor (`sites.ts`: Startseite und `events.json`, Mail bei Ausfall); ein zweiter Abruf der Startseite
 * sprengte das Unteraufruf-Budget des Stunden-Triggers (`tools/worker-digest-versand.test.ts`: 45 + 5 Puffer < 50).
 * Schwelle 6 h (360 min): der Bestandsbau läuft stündlich, sein ALARM greift bei 6 h Rot (`tools/bestand-rot-alarm.mjs`); die Lücken über
 * 180 min (11 in 30 Tagen, betrieb/notbetrieb-der-oracle-vm-springt-bei-ausfall-von-github-von.md „Notbetrieb“) sind meist gesundes GitHub und keinen Alarm wert.
 */
export const FRISCHE_MAX_MIN = 360
/** Name des Alarms in der Ablage (`waechter-alarm.ts`). */
export const FRISCHE_ALARM = 'frische'
/** Daniel, 12.12.2026: „ein alter datenstand ist nur ein signal zum nachgucken“. Der Befund trennt „Bau läuft, aber nichts Neues“ nicht von „Bau steht“; er sagt, wo nachzusehen ist. */
export const FRISCHE_HINWEIS = 'Nur ein Signal zum Nachsehen: Bestandsbau-Läufe prüfen (ALARM Bestandsbau in node tools/laeufe-aufraeumen.mjs --trocken); läuft der Bau grün und es gibt nichts Neues, ist nichts zu tun.'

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

/** Ein Abruf; der Befund wird als Alarm für Claude abgelegt (`waechter-alarm.ts`, dazu die ALARM-Zeile im Log), ein grüner Durchlauf lässt ihn ablaufen (Budget des Stunden-Triggers). Keine Mail an Daniel. */
export async function frischeWache(env: Env, jetzt: Date): Promise<void> {
  const url = `${env.SITE_URL.replace(/\/$/, '')}/data/meta.json`
  const meta = await ladeMeta(url)
  const befund = frischeBefund(meta, jetzt)
  if (!befund) return // grün: nichts tun, der Alarm läuft ab (waechter-alarm.ts, kein Budget für ein Löschen im Stunden-Trigger)
  console.error(`[frische] ALARM: ${befund}`)
  await alarmSetzen(env, FRISCHE_ALARM, `${befund}. ${FRISCHE_HINWEIS}`, jetzt, { seit: frischeSeit(meta, jetzt) })
}

/** Seit wann der Befund besteht: der Datenstand wurde mit `generatedAt` + Schwelle zu alt (nie nach `jetzt`); ohne lesbares `generatedAt` unbekannt (der Alarm liest dann sein altes `seit`). */
export function frischeSeit(meta: { status: number | null; text: string | null }, jetzt: Date): string | undefined {
  const roh = meta.status === 200 ? /"generatedAt"\s*:\s*"([^"]+)"/.exec(meta.text ?? '')?.[1] : undefined
  const t = roh === undefined ? NaN : Date.parse(roh)
  return Number.isNaN(t) ? undefined : new Date(Math.min(t + FRISCHE_MAX_MIN * 60000, jetzt.getTime())).toISOString()
}
