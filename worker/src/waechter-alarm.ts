import { type Mail, type MailEnv } from './mail.ts'
import { sendeUndZaehle } from './mail-zaehler.ts'
import { fehlerLog } from './werte.ts'

/**
 * **Alarme der Worker-Wächter gehen an Claude, nicht an Daniel** (12.12.2026).
 * Daniel, 12.12.2026 11:47: „warum werde ich per email benachrichtigt, statt dass du benachrichtigt wirst? änder alles technische so, dass du den
 * überblick hast … ein alter datenstand ist nur ein signal zum nachgucken … du und nacht-orchester seid die technisch verantwortlichen, also müsst
 * ihr selbst überblick behalten und sowas handlen, nicht ich“.
 *
 * Jeder Wächter (Frische, Konto, Schnellmessung je Probe, Seiten-Monitor) schreibt seinen Befund als offenen Alarm in die R2-Ablage `BELEGE`
 * (Schlüssel `waechter/<name>`, Felder `seit`/`zuletzt`/`befund`). KV gibt es im Konto nicht (keine Bindung), D1 bräuchte eine Migration;
 * `export-speicher.ts` nutzt dieselbe Ablage schon für Zwischenstände. `GET /waechter-alarme` liefert die offenen Alarme;
 * `tools/laeufe-aufraeumen.mjs` macht daraus `ALARM Worker-Wächter …`-Zeilen im Überblick von Dirigent und Nacht-Orchester.
 *
 * **Löschen:** Ein grüner Durchlauf löscht den Alarm (`alarmLoeschen`: Schnellmessung im eigenen Takt, Konto im 5-Minuten-Cron). Der Stunden-Trigger
 * (Frische, Monitor) hat dafür kein Budget: R2 zählt als Unteraufruf (betrieb.md „Worker-Cron: 50 Unteraufrufe“), `tools/worker-digest-versand.test.ts`
 * lässt dort null Luft. Dort läuft der Alarm stattdessen ab (`bis`, `FRIST_STUENDLICH_MIN`): jeder rote Durchlauf verlängert ihn, ein grüner tut nichts,
 * der Endpunkt zeigt Abgelaufenes nicht mehr, und `alarmAufraeumen` (stündlich im Takt der Schnellmessung, eigenes Budget) löscht es.
 */
export const ALARM_VORSATZ = 'waechter/'
/** Letzte Sicherung: steht ein Alarm so lange ununterbrochen offen, geht je Alarm und UTC-Tag eine Mail an `MONITOR_EMAIL` (24:00 zählt, 23:59 nicht). */
export const SICHERUNG_NACH_MS = 24 * 60 * 60_000
/** So lange gilt ein Alarm ohne neuen roten Durchlauf: ein Stunden-Takt plus 30 min Luft. Danach gilt er als geschlossen, ein neuer Befund beginnt mit neuem `seit`. */
export const FRIST_STUENDLICH_MIN = 90
/** Dasselbe für die Wächter im 5-Minuten-Takt (Schnellmessung): drei ausgefallene Takte. */
export const FRIST_SCHNELL_MIN = 15

export interface AlarmEnv extends MailEnv {
  DB: D1Database
  BELEGE?: R2Bucket
  MONITOR_EMAIL?: string
}

/** Was im Speicher steht; `bis` (Ablauf) und `mailTag` (UTC-Tag der letzten Sicherungsmail) verlassen den Worker nicht. */
interface Gespeichert {
  seit: string
  zuletzt: string
  befund: string
  bis: string
  mailTag?: string
}
export type OffenerAlarm = { name: string; seit: string; zuletzt: string; befund: string }

const schluessel = (name: string) => `${ALARM_VORSATZ}${name}`

async function lies(ablage: R2Bucket | undefined, name: string): Promise<Gespeichert | null> {
  const treffer = await ablage?.get(schluessel(name))
  if (!treffer) return null
  try {
    const z = JSON.parse(await treffer.text()) as Partial<Gespeichert>
    if (typeof z.seit !== 'string' || typeof z.befund !== 'string') return null
    const zuletzt = z.zuletzt ?? z.seit
    return { seit: z.seit, zuletzt, befund: z.befund, bis: z.bis ?? zuletzt, mailTag: z.mailTag }
  } catch (e) {
    fehlerLog(`[waechter] ${name}: Eintrag unlesbar`, e) // wird beim nächsten roten Durchlauf überschrieben, `alarmAufraeumen` löscht ihn
    return null
  }
}

/** Alarm offen halten: `seit` bleibt vom ersten Befund (solange er nicht abgelaufen war), `zuletzt` und `befund` sind die jüngsten. Wirft nie; ohne Ablage steht der Fehler im Log (kein stiller Ausfall). */
export async function alarmSetzen(env: AlarmEnv, name: string, befund: string, jetzt: Date, fristMin: number = FRIST_STUENDLICH_MIN): Promise<void> {
  try {
    if (!env.BELEGE) return fehlerLog(`[waechter] ${name}: Alarm nicht gespeichert, Bindung BELEGE fehlt`, new Error(befund))
    const gelesen = await lies(env.BELEGE, name)
    const alt = gelesen && Date.parse(gelesen.bis) >= jetzt.getTime() ? gelesen : null
    const iso = jetzt.toISOString()
    const neu: Gespeichert = { seit: alt?.seit ?? iso, zuletzt: iso, befund, bis: new Date(jetzt.getTime() + fristMin * 60_000).toISOString(), mailTag: alt?.mailTag }
    if (jetzt.getTime() - Date.parse(neu.seit) >= SICHERUNG_NACH_MS && neu.mailTag !== iso.slice(0, 10) && env.MONITOR_EMAIL) {
      neu.mailTag = iso.slice(0, 10)
      const text = `${befund}\nOffen seit ${neu.seit}. Der Alarm steht mehr als 24 Stunden, ohne dass Claude ihn abgenommen hat (Überblick: node tools/laeufe-aufraeumen.mjs --trocken, Zeile „ALARM Worker-Wächter“).`
      const mail: Mail = { to: env.MONITOR_EMAIL, subject: `Anime-Kalender: ${name} seit 24 h ohne Abnahme durch Claude`, text, html: `<p>${text.replace(/\n/g, '<br>')}</p>`, fromName: 'Anime-Kalender Wächter' }
      await sendeUndZaehle(env, mail).catch((e) => fehlerLog(`[waechter] ${name}: Sicherungsmail fehlgeschlagen`, e))
    }
    await env.BELEGE.put(schluessel(name), JSON.stringify(neu))
  } catch (e) {
    fehlerLog(`[waechter] ${name}: Alarm nicht gespeichert`, e)
  }
}

/** Grüner Durchlauf: den Alarm löschen (ohne Lesen, ein Aufruf). */
export async function alarmLoeschen(env: Pick<AlarmEnv, 'BELEGE'>, name: string): Promise<void> {
  try {
    await env.BELEGE?.delete(schluessel(name))
  } catch (e) {
    fehlerLog(`[waechter] ${name}: Alarm nicht gelöscht`, e)
  }
}

async function ladeAlle(ablage: R2Bucket | undefined): Promise<{ name: string; z: Gespeichert | null }[]> {
  const liste = (await ablage?.list({ prefix: ALARM_VORSATZ }))?.objects ?? []
  return Promise.all(liste.map(async (o) => ({ name: o.key.slice(ALARM_VORSATZ.length), z: await lies(ablage, o.key.slice(ALARM_VORSATZ.length)) })))
}

/** Die offenen (nicht abgelaufenen) Alarme, älteste zuerst; nur Befundtexte und Zeiten. */
export async function offeneAlarme(ablage: R2Bucket | undefined, jetzt: Date): Promise<OffenerAlarm[]> {
  const offen = (await ladeAlle(ablage)).flatMap(({ name, z }) => (z && Date.parse(z.bis) >= jetzt.getTime() ? [{ name, seit: z.seit, zuletzt: z.zuletzt, befund: z.befund }] : []))
  return offen.sort((a, b) => a.seit.localeCompare(b.seit))
}

/** Abgelaufene und unlesbare Einträge löschen (stündlich aus dem Takt der Schnellmessung); gibt zurück, wie viele. */
export async function alarmAufraeumen(env: Pick<AlarmEnv, 'BELEGE'>, jetzt: Date): Promise<number> {
  try {
    const weg = (await ladeAlle(env.BELEGE)).filter(({ z }) => !z || Date.parse(z.bis) < jetzt.getTime()).map(({ name }) => schluessel(name))
    for (const key of weg) await env.BELEGE?.delete(key)
    return weg.length
  } catch (e) {
    fehlerLog('[waechter] Aufräumen fehlgeschlagen', e)
    return 0
  }
}

/** `GET /waechter-alarme`: wie `GET /lauf` öffentlich lesbar (der Befund enthält keine Geheimnisse und keine Mailadressen). Ohne Ablage 503, damit der Überblick es merkt. */
export async function handleWaechterAlarme(env: Pick<AlarmEnv, 'BELEGE'>, jetzt: Date): Promise<Response> {
  const kopf = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }
  if (!env.BELEGE) return new Response(JSON.stringify({ error: 'Ablage nicht eingerichtet' }), { status: 503, headers: kopf })
  return new Response(JSON.stringify({ jetzt: jetzt.toISOString(), alarme: await offeneAlarme(env.BELEGE, jetzt) }), { headers: kopf })
}
