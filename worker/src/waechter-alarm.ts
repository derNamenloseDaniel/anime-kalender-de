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
 * **Budget:** R2 zählt als Unteraufruf (betrieb/worker-cron-50-unteraufrufe-je-aufruf-digest-mit-eigenem.md „Worker-Cron: 50 Unteraufrufe“), `tools/worker-digest-versand.test.ts` lässt dem Stunden-Trigger
 * kaum Luft. Darum: (1) Wer sein `seit` kennt (Frische: Datenstand + Schwelle, Monitor: letzter grüner Stand, Schnellmessung: Zeile in D1), schreibt blind,
 * ein Aufruf je Alarm. (2) Ein grüner Durchlauf löscht (`alarmLoeschen`) nur dort, wo ein eigenes Budget gilt: Schnellmessung (eigener Aufruf) und
 * Konto-Wache im 5-Minuten-Cron. Die Stunden-Wächter lassen den Alarm ablaufen (`bis`, `FRIST_STUENDLICH_MIN`): jeder rote Durchlauf verlängert ihn, der Endpunkt
 * zeigt Abgelaufenes nicht mehr. (3) Aufräumen und Sicherungsmail laufen zur halben Stunde im Takt der Schnellmessung (`alarmAufraeumen`, `alarmSicherung`).
 */
export const ALARM_VORSATZ = 'waechter/'
/** Der Mailtag je Alarm liegt getrennt vom Alarm (die Wächter überschreiben den Alarm blind, ohne ihn zu lesen). */
const MAIL_VORSATZ = 'waechter-mail/'
/** Letzte Sicherung: steht ein Alarm so lange ununterbrochen offen, geht je Alarm und UTC-Tag eine Mail an `MONITOR_EMAIL` (24:00 zählt, 23:59 nicht). */
export const SICHERUNG_NACH_MS = 24 * 60 * 60_000
/** So lange gilt ein Alarm ohne neuen roten Durchlauf: ein Stunden-Takt plus 30 min Luft. Danach gilt er als geschlossen, ein neuer Befund ohne bekanntes `seit` beginnt neu. */
export const FRIST_STUENDLICH_MIN = 90
/** Dasselbe für die Wächter im 5-Minuten-Takt (Schnellmessung): drei ausgefallene Takte. */
export const FRIST_SCHNELL_MIN = 15

export interface AlarmEnv extends MailEnv {
  DB: D1Database
  BELEGE?: R2Bucket
  MONITOR_EMAIL?: string
}

/** Was im Speicher steht; `bis` (Ablauf) verlässt den Worker nicht. */
interface Gespeichert {
  seit: string
  zuletzt: string
  befund: string
  bis: string
}
export type OffenerAlarm = { name: string; seit: string; zuletzt: string; befund: string }

const schluessel = (name: string) => `${ALARM_VORSATZ}${name}`
const mailSchluessel = (name: string) => `${MAIL_VORSATZ}${name}`

async function lies(ablage: R2Bucket | undefined, name: string): Promise<Gespeichert | null> {
  const treffer = await ablage?.get(schluessel(name))
  if (!treffer) return null
  try {
    const z = JSON.parse(await treffer.text()) as Partial<Gespeichert>
    if (typeof z.seit !== 'string' || typeof z.befund !== 'string') return null
    const zuletzt = z.zuletzt ?? z.seit
    return { seit: z.seit, zuletzt, befund: z.befund, bis: z.bis ?? zuletzt }
  } catch (e) {
    fehlerLog(`[waechter] ${name}: Eintrag unlesbar`, e) // wird beim nächsten roten Durchlauf überschrieben, `alarmAufraeumen` löscht ihn
    return null
  }
}

export interface SetzenOptionen {
  /** Seit wann der Befund besteht, wenn der Wächter es kennt: dann schreibt `alarmSetzen` blind (ein Aufruf). Sonst bleibt das `seit` des offenen Alarms (ein Lesen mehr). */
  seit?: string
  fristMin?: number
}

/** Alarm offen halten: `zuletzt` und `befund` sind die jüngsten. Wirft nie; ohne Ablage steht der Fehler im Log (kein stiller Ausfall). */
export async function alarmSetzen(env: AlarmEnv, name: string, befund: string, jetzt: Date, opt: SetzenOptionen = {}): Promise<void> {
  try {
    if (!env.BELEGE) return fehlerLog(`[waechter] ${name}: Alarm nicht gespeichert, Bindung BELEGE fehlt`, new Error(befund))
    const iso = jetzt.toISOString()
    let seit = opt.seit
    if (!seit) {
      const gelesen = await lies(env.BELEGE, name)
      seit = gelesen && Date.parse(gelesen.bis) >= jetzt.getTime() ? gelesen.seit : iso
    }
    const neu: Gespeichert = { seit, zuletzt: iso, befund, bis: new Date(jetzt.getTime() + (opt.fristMin ?? FRIST_STUENDLICH_MIN) * 60_000).toISOString() }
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

/**
 * Abgelaufene und unlesbare Einträge löschen (stündlich zur halben Stunde aus dem Takt der Schnellmessung, nie im Takt der Stunden-Wächter um :00),
 * dazu Mailtage ohne Alarm; gibt zurück, wie viele Alarme. Jeder Alarm wird vor dem Löschen neu gelesen: schreibt ein Wächter dazwischen, bleibt sein
 * frischer Eintrag stehen.
 */
export async function alarmAufraeumen(env: Pick<AlarmEnv, 'BELEGE'>, jetzt: Date): Promise<number> {
  try {
    let geloescht = 0
    const bleiben = new Set<string>()
    for (const { name, z } of await ladeAlle(env.BELEGE)) {
      if (z && Date.parse(z.bis) >= jetzt.getTime()) {
        bleiben.add(name)
        continue
      }
      const neu = await lies(env.BELEGE, name)
      if (neu && Date.parse(neu.bis) >= jetzt.getTime()) {
        bleiben.add(name)
        continue
      }
      await env.BELEGE?.delete(schluessel(name))
      geloescht++
    }
    for (const o of (await env.BELEGE?.list({ prefix: MAIL_VORSATZ }))?.objects ?? []) if (!bleiben.has(o.key.slice(MAIL_VORSATZ.length))) await env.BELEGE?.delete(o.key)
    return geloescht
  } catch (e) {
    fehlerLog('[waechter] Aufräumen fehlgeschlagen', e)
    return 0
  }
}

/**
 * Letzte Sicherung (Auftrag Daniel, 12.12.2026): jeder offene Alarm, der seit `SICHERUNG_NACH_MS` ununterbrochen steht, bekommt je UTC-Tag eine Mail an `MONITOR_EMAIL`.
 * Läuft zur halben Stunde im Takt der Schnellmessung (eigenes Budget): im Stunden-Trigger kostete die Mail je Alarm zwei Unteraufrufe (Abruf, Mailzähler).
 * Gibt zurück, wie viele Mails gingen.
 */
export async function alarmSicherung(env: AlarmEnv, jetzt: Date): Promise<number> {
  if (!env.BELEGE || !env.MONITOR_EMAIL) return 0
  const tag = jetzt.toISOString().slice(0, 10)
  let gesendet = 0
  try {
    for (const { name, z } of await ladeAlle(env.BELEGE)) {
      if (!z || Date.parse(z.bis) < jetzt.getTime() || jetzt.getTime() - Date.parse(z.seit) < SICHERUNG_NACH_MS) continue
      if ((await (await env.BELEGE.get(mailSchluessel(name)))?.text()) === tag) continue
      const text = `${z.befund}\nOffen seit ${z.seit}. Der Alarm steht mehr als 24 Stunden, ohne dass Claude ihn abgenommen hat (Überblick: node tools/laeufe-aufraeumen.mjs --trocken, Zeile „ALARM Worker-Wächter“).`
      const mail: Mail = { to: env.MONITOR_EMAIL, subject: `Anime-Kalender: ${name} seit 24 h ohne Abnahme durch Claude`, text, html: `<p>${text.replace(/\n/g, '<br>')}</p>`, fromName: 'Anime-Kalender Wächter' }
      try {
        await sendeUndZaehle(env, mail)
        gesendet++
        await env.BELEGE.put(mailSchluessel(name), tag)
      } catch (e) {
        fehlerLog(`[waechter] ${name}: Sicherungsmail fehlgeschlagen`, e)
      }
    }
  } catch (e) {
    fehlerLog('[waechter] Sicherung fehlgeschlagen', e)
  }
  return gesendet
}

/** `GET /waechter-alarme`: wie `GET /lauf` öffentlich lesbar (der Befund enthält keine Geheimnisse und keine Mailadressen). Ohne Ablage 503, damit der Überblick es merkt. */
export async function handleWaechterAlarme(env: Pick<AlarmEnv, 'BELEGE'>, jetzt: Date): Promise<Response> {
  const kopf = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }
  if (!env.BELEGE) return new Response(JSON.stringify({ error: 'Ablage nicht eingerichtet' }), { status: 503, headers: kopf })
  return new Response(JSON.stringify({ jetzt: jetzt.toISOString(), alarme: await offeneAlarme(env.BELEGE, jetzt) }), { headers: kopf })
}
