/**
 * **Alarme der Worker-Wächter an Claude** (12.12.2026, Daniel: „du und nacht-orchester seid die technisch verantwortlichen, also müsst ihr selbst
 * überblick behalten und sowas handlen, nicht ich“): Speichern und Löschen des Zustands (`seit`/`zuletzt`/`befund`), Ablauf der Stunden-Alarme,
 * der Endpunkt `GET /waechter-alarme`, die Anbindung von Schnellmessung und Seiten-Monitor und die 24-h-Sicherung (Grenzfall 23:59 / 24:00).
 * Frische- und Konto-Wache stehen in `worker-frische-wache.test.ts` und `worker-wecker.test.ts`.
 *
 * Aufruf: `npx tsx tools/worker-waechter-alarm.test.ts`
 */
import worker, { runMonitor } from '../worker/src/index.ts'
import type { Env } from '../worker/src/env.ts'
import { runSchnellmessung } from '../worker/src/schnellmessung.ts'
import { monitorAlarm } from '../worker/src/monitor-lauf.ts'
import { frischeSeit } from '../worker/src/frische-wache.ts'
import { FRIST_STUENDLICH_MIN, SICHERUNG_NACH_MS, alarmAufraeumen, alarmLoeschen, alarmSetzen, alarmSicherung, offeneAlarme } from '../worker/src/waechter-alarm.ts'
import { fetchAttrappe, neueDatenbank, r2Attrappe, testEnv } from './worker-unteraufrufe-attrappe.ts'
import { festeUhr } from './feste-uhr.ts'

let fehler = 0
const stumm = console.log
const pruefe = (bedingung: boolean, text: string) => {
  stumm(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}`)
  if (!bedingung) fehler++
}
console.log = () => {}
console.error = () => {}

festeUhr('2026-12-12T08:00:00Z')
const T0 = new Date('2026-12-12T08:00:00.000Z')
const nach = (min: number) => new Date(T0.getTime() + min * 60_000)
const mails: Record<string, unknown>[] = []
fetchAttrappe('2026-12-12')
const attrappe = globalThis.fetch
globalThis.fetch = (async (e: RequestInfo | URL, i?: RequestInit) => {
  if (String(e).includes('api.resend.com')) mails.push(JSON.parse(String(i?.body)))
  return attrappe(e, i)
}) as typeof fetch
const umgebung = () => {
  const ablage = r2Attrappe()
  return { ablage, env: { ...testEnv(neueDatenbank(), 25), BELEGE: ablage } as Env }
}
const roh = (a: ReturnType<typeof r2Attrappe>, name: string) => JSON.parse(a.inhalt.get(`waechter/${name}`) ?? 'null') as Record<string, string> | null

stumm('Speichern und Löschen:')
{
  const { ablage, env } = umgebung()
  await alarmSetzen(env, 'frische', 'zu alt', T0)
  const eins = roh(ablage, 'frische')
  pruefe(eins?.seit === T0.toISOString() && eins?.zuletzt === T0.toISOString() && eins?.befund === 'zu alt', 'erster Befund: seit = zuletzt = jetzt, Befund gespeichert')
  await alarmSetzen(env, 'frische', 'noch älter', nach(60))
  const zwei = roh(ablage, 'frische')
  pruefe(zwei?.seit === T0.toISOString() && zwei?.zuletzt === nach(60).toISOString() && zwei?.befund === 'noch älter', 'zweiter Befund: seit bleibt, zuletzt und Befund rücken vor')
  await alarmSetzen(env, 'konto', 'markiert', nach(60))
  pruefe((await offeneAlarme(ablage, nach(61))).map((a) => a.name).join() === 'frische,konto', 'zwei Alarme, älteste zuerst')
  await alarmLoeschen(env, 'frische')
  pruefe(roh(ablage, 'frische') === null && (await offeneAlarme(ablage, nach(61))).map((a) => a.name).join() === 'konto', 'grüner Durchlauf löscht genau diesen Alarm')
  await alarmLoeschen({ BELEGE: undefined }, 'frische')
  pruefe(true, 'Löschen ohne Ablage wirft nicht')
}

stumm('Ablauf (Stunden-Wächter ohne Budget zum Löschen):')
{
  const { ablage, env } = umgebung()
  await alarmSetzen(env, 'frische', 'a', T0)
  pruefe((await offeneAlarme(ablage, nach(FRIST_STUENDLICH_MIN))).length === 1, `genau ${FRIST_STUENDLICH_MIN} min nach dem roten Durchlauf: noch offen`)
  pruefe((await offeneAlarme(ablage, nach(FRIST_STUENDLICH_MIN + 1))).length === 0, `${FRIST_STUENDLICH_MIN + 1} min danach: abgelaufen, nicht mehr gelistet`)
  await alarmSetzen(env, 'frische', 'b', nach(300))
  pruefe(roh(ablage, 'frische')?.seit === nach(300).toISOString(), 'neuer roter Durchlauf nach Ablauf: neues seit (der alte Alarm war geschlossen)')
  await alarmSetzen(env, 'konto', 'x', nach(300))
  pruefe((await alarmAufraeumen(env, nach(300 + FRIST_STUENDLICH_MIN + 1))) === 2 && ablage.inhalt.size === 0, 'Aufräumen löscht abgelaufene Alarme')
  await alarmSetzen(env, 'frische', 'a', T0)
  ablage.inhalt.set('waechter/kaputt', '{kein json')
  pruefe((await alarmAufraeumen(env, nach(10))) === 1 && ablage.inhalt.has('waechter/frische') && !ablage.inhalt.has('waechter/kaputt'), 'Aufräumen lässt Offenes stehen und räumt Unlesbares weg')
}

stumm('Blind schreiben (Budget des Stunden-Triggers):')
{
  const { ablage, env } = umgebung()
  let lesen = 0
  const echtGet = ablage.get.bind(ablage)
  Object.assign(ablage, { get: async (k: string) => { lesen++; return echtGet(k) } })
  await alarmSetzen(env, 'frische', 'a', nach(60), { seit: T0.toISOString() })
  pruefe(lesen === 0 && roh(ablage, 'frische')?.seit === T0.toISOString(), 'bekanntes seit: ein Schreibzugriff, kein Lesen, seit wie angegeben')
  await alarmSetzen(env, 'konto', 'b', nach(60))
  pruefe(lesen === 1, 'unbekanntes seit: der Alarm liest sein altes seit (ein Lesen mehr)')
  pruefe(frischeSeit({ status: 200, text: JSON.stringify({ generatedAt: '2026-12-12T00:00:00Z' }) }, T0) === '2026-12-12T06:00:00.000Z', 'Frische: seit = Datenstand + 360 min')
  pruefe(frischeSeit({ status: 200, text: JSON.stringify({ generatedAt: '2026-12-12T07:00:00Z' }) }, T0) === T0.toISOString(), 'Frische: seit nie nach jetzt')
  pruefe(frischeSeit({ status: 404, text: null }, T0) === undefined && frischeSeit({ status: 200, text: '<html>' }, T0) === undefined, 'Frische: ohne lesbares generatedAt unbekannt')
  ablage.inhalt.set('waechter-mail/verwaist', '2026-12-11')
  ablage.inhalt.set('waechter-mail/frische', '2026-12-12')
  await alarmAufraeumen(env, nach(61))
  pruefe(!ablage.inhalt.has('waechter-mail/verwaist') && ablage.inhalt.has('waechter-mail/frische'), 'Aufräumen räumt Mailtage ohne Alarm weg, lässt die zu offenen Alarmen stehen')
}

stumm('Aufräumen gegen einen zweiten Schreiber:')
{
  const { ablage, env } = umgebung()
  const abgelaufen = JSON.stringify({ seit: T0.toISOString(), zuletzt: T0.toISOString(), befund: 'alt', bis: nach(30).toISOString() })
  const frisch = JSON.stringify({ seit: nach(60).toISOString(), zuletzt: nach(60).toISOString(), befund: 'neu', bis: nach(150).toISOString() })
  ablage.inhalt.set('waechter/frische', abgelaufen)
  const echtGet = ablage.get.bind(ablage)
  let gelesen = 0
  // Der Wächter schreibt zwischen Liste/erstem Lesen und Löschen: ab dem zweiten Lesen steht der frische Eintrag da.
  Object.assign(ablage, {
    get: async (key: string) => {
      if (++gelesen === 2) ablage.inhalt.set(key, frisch)
      return echtGet(key)
    },
  })
  const weg = await alarmAufraeumen(env, nach(70))
  pruefe(weg === 0 && ablage.inhalt.get('waechter/frische') === frisch, 'frisch geschriebener Eintrag überlebt das Aufräumen (kein Löschen auf Grundlage der alten Lesung)')
  // Zeitpunkt: nur zur halben Stunde im Takt der Schnellmessung, nicht um :00 neben den Stunden-Wächtern
  const { ablage: a2, env: e2 } = umgebung()
  a2.inhalt.set('waechter/frische', abgelaufen)
  await runSchnellmessung(e2 as never, nach(0 + 60)) // 09:00 UTC
  pruefe(a2.inhalt.has('waechter/frische'), 'Schnellmessung um :00 räumt nicht auf')
  await runSchnellmessung(e2 as never, nach(90)) // 09:30 UTC
  pruefe(!a2.inhalt.has('waechter/frische'), 'Schnellmessung um :30 räumt Abgelaufenes auf')
}

stumm('Endpunkt GET /waechter-alarme:')
{
  const { ablage, env } = umgebung()
  const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext
  const rufe = (e: Env, methode = 'GET') => worker.fetch(new Request('https://w.example.invalid/waechter-alarme', { method: methode }), e, ctx)
  const leer = await rufe(env)
  pruefe(leer.status === 200 && JSON.stringify((await leer.json() as { alarme: unknown[] }).alarme) === '[]', 'ohne Alarm: 200 und leere Liste')
  const jetzt = T0 // die Uhr steht fest (festeUhr): der Endpunkt rechnet mit T0
  ablage.inhalt.set('waechter/frische', JSON.stringify({ seit: new Date(jetzt.getTime() - 26 * 3600_000).toISOString(), zuletzt: jetzt.toISOString(), befund: 'Datenstand ist 400 min alt', bis: new Date(jetzt.getTime() + 3600_000).toISOString(), mailTag: '2026-12-12' })) // mit internen Feldern, wie nach der 24-h-Mail
  const antwort = await rufe({ ...env, MONITOR_EMAIL: 'geheim@example.invalid', LAUF_TOKEN: 'sehr-geheim' } as Env)
  const text = await antwort.text()
  const koerper = JSON.parse(text) as { alarme: { name: string; befund: string; seit: string; zuletzt: string }[] }
  pruefe(antwort.status === 200 && koerper.alarme.length === 1 && koerper.alarme[0].name === 'frische' && koerper.alarme[0].befund === 'Datenstand ist 400 min alt', 'offener Alarm: Name, Befund, seit, zuletzt')
  pruefe(Object.keys(koerper.alarme[0]).sort().join() === 'befund,name,seit,zuletzt' && !/example\.invalid|sehr-geheim|mailTag|bis/.test(text), 'nur Befundtexte: keine Mailadresse, kein Secret, keine internen Felder')
  pruefe((await rufe(env, 'POST')).status === 405, 'POST: 405')
  pruefe((await rufe({ ...env, BELEGE: undefined } as Env)).status === 503, 'ohne Ablage: 503, damit der Überblick es merkt')
  ablage.inhalt.clear()
}

stumm('Schnellmessung (eigener Takt, mit Löschen):')
{
  const { ablage, env } = umgebung()
  const echt = globalThis.fetch
  globalThis.fetch = (async (u: unknown, i?: unknown) =>
    String(u).startsWith('https://anime-kalender.de/') ? new Response('kaputt', { status: 500 }) : echt(u as string, i as RequestInit)) as typeof fetch
  mails.length = 0
  for (const min of [0, 5, 10]) await runSchnellmessung(env as never, nach(min))
  const namen = (await offeneAlarme(ablage, nach(11))).map((a) => a.name).join()
  pruefe(namen === 'schnellmessung-seite,schnellmessung-daten' || namen === 'schnellmessung-daten,schnellmessung-seite', `drei schlechte Messungen in Folge: ein Alarm je Probe (${namen})`)
  pruefe(mails.length === 0, 'keine Mail an Daniel')
  pruefe(/HTTP 500/.test(roh(ablage, 'schnellmessung-seite')?.befund ?? ''), 'Befund nennt den Grund')
  const seit = roh(ablage, 'schnellmessung-seite')?.seit
  await runSchnellmessung(env as never, nach(15))
  pruefe(roh(ablage, 'schnellmessung-seite')?.seit === seit && roh(ablage, 'schnellmessung-seite')?.zuletzt === nach(15).toISOString(), 'weiter schlecht: seit bleibt, zuletzt rückt vor')
  globalThis.fetch = (async (u: unknown, i?: unknown) => (String(u).startsWith('https://anime-kalender.de/') ? new Response('x'.repeat(5000)) : echt(u as string, i as RequestInit))) as typeof fetch // gesund: genug Bytes für beide Proben
  for (const min of [20, 25]) await runSchnellmessung(env as never, nach(min)) // genau zwei gute Messungen schließen; der Alarm ist sofort weg, nicht erst beim nächsten Takt
  pruefe((await offeneAlarme(ablage, nach(26))).length === 0 && ablage.inhalt.size === 0, 'wieder gut: der Alarm ist gelöscht')
}

stumm('Seiten-Monitor:')
{
  const { ablage, env } = umgebung()
  const zeile = (ok: boolean) => ({ name: 'Startseite', url: 'https://anime-kalender.de/', ok, reason: ok ? undefined : 'HTTP 503', ms: 1, failStreak: ok ? 0 : 2 })
  await monitorAlarm(env, [zeile(false)], T0)
  const a = (await offeneAlarme(ablage, nach(1)))[0]
  pruefe(a?.name === 'seiten-monitor' && /Startseite.*HTTP 503/.test(a.befund), 'bestätigte Störung: Alarm mit Seite und Grund')
  await monitorAlarm(env, [], nach(60))
  pruefe((await offeneAlarme(ablage, nach(60))).length === 1, 'grüner Durchlauf: kein Ablage-Zugriff, der Alarm läuft ab')
  pruefe((await offeneAlarme(ablage, nach(61 + FRIST_STUENDLICH_MIN))).length === 0, 'nach Ablauf nicht mehr gelistet')
}

stumm('Seiten-Monitor, echter Lauf (runMonitor):')
{
  const { ablage, env } = umgebung()
  const echt = globalThis.fetch
  globalThis.fetch = (async (u: unknown, i?: unknown) =>
    String(u).startsWith('https://anime-kalender.de/') ? new Response('kaputt', { status: 503 }) : echt(u as string, i as RequestInit)) as typeof fetch
  mails.length = 0
  const echtesWarten = globalThis.setTimeout
  globalThis.setTimeout = ((fn: () => void) => echtesWarten(fn, 0)) as typeof setTimeout // die Nachprüfung wartet sonst minutenlang
  const ergebnis = await runMonitor(env, T0)
  pruefe(mails.length === 0 && /keine Mail/.test(ergebnis), `Störung bestätigt: keine Störungsmail an Daniel (${ergebnis})`)
  pruefe(/gestört/.test(roh(ablage, 'seiten-monitor')?.befund ?? ''), 'Störung bestätigt: Alarm „seiten-monitor“ liegt in der Ablage')
  mails.length = 0
  await runMonitor(env, T0, 'alert')
  globalThis.setTimeout = echtesWarten
  pruefe(mails.length === 1, 'erzwungener Probelauf (/debug/monitor?alert) mailt weiterhin')
  globalThis.fetch = echt
}

stumm('24-h-Sicherung (nur Mail, wenn ein Alarm ununterbrochen so lange steht):')
{
  const grenze = SICHERUNG_NACH_MS / 60_000
  // Der Stunden-Wächter schreibt (alarmSetzen), die Sicherung läuft im Takt der Schnellmessung (alarmSicherung); der Test ruft beide zum selben Zeitpunkt.
  const setze = async (env: Env, name: string, befund: string, t: Date) => {
    await alarmSetzen(env, name, befund, t)
    await alarmSicherung(env, t)
  }
  const { ablage, env } = umgebung()
  const e = env as Env & { MONITOR_EMAIL: string }
  mails.length = 0
  // Stündlicher Takt, wie der Stunden-Cron: bis 23:00 Stunden offen, noch keine Mail
  for (let min = 0; min <= grenze - 60; min += 60) await setze(e, 'frische', 'alt', nach(min))
  pruefe(mails.length === 0, '23 h offen: keine Mail')
  // Grenzfall: 23:59 (eine Minute vor der Grenze) mailt nicht, 24:00 mailt
  await setze(e, 'frische', 'alt', nach(grenze - 1))
  pruefe(mails.length === 0, '23:59 offen: keine Mail')
  await setze(e, 'frische', 'alt', nach(grenze))
  pruefe(mails.length === 1, '24:00 offen: genau eine Mail')
  const m = mails[0] as { subject: string; to: string[] | string; text: string }
  pruefe(/seit 24 h ohne Abnahme durch Claude/.test(m.subject) && /frische/.test(m.subject), `Betreff nennt Alarm und „seit 24 h ohne Abnahme durch Claude“ (${m.subject})`)
  await setze(e, 'frische', 'alt', nach(grenze + 60))
  await setze(e, 'frische', 'alt', nach(grenze + 120))
  pruefe(mails.length === 1, 'am selben UTC-Tag keine zweite Mail')
  for (let min = grenze + 180; min <= grenze + 24 * 60; min += 60) await setze(e, 'frische', 'alt', nach(min)) // stündlich weiter, ohne Lücke
  pruefe(mails.length === 2, 'am nächsten UTC-Tag wieder eine Mail')
  pruefe(ablage.inhalt.get('waechter-mail/frische') === '2026-12-14', 'Mailtag steht getrennt vom Alarm im Speicher')
  ablage.inhalt.delete('waechter/frische') // die Zeit springt für den zweiten Alarm zurück: der erste Alarm ist erledigt
  for (let min = grenze; min < grenze + 24 * 60; min += 60) await setze(e, 'konto', 'x', nach(min)) // konto offen seit 24:00 des ersten Alarms
  pruefe(mails.length === 2, 'jüngerer Alarm (konto, 23 h offen) mailt noch nicht')
  await setze(e, 'konto', 'x', nach(grenze + 24 * 60))
  pruefe(mails.length === 3 && /konto seit 24 h/.test(String((mails[2] as { subject: string }).subject)), 'konto nach 24 h: eigene Mail, je Alarm eine')
  // Unterbrechung: Ablauf dazwischen setzt die Uhr zurück
  mails.length = 0
  const { env: env2 } = umgebung()
  await setze({ ...env2, MONITOR_EMAIL: 'x@example.invalid' } as Env, 'frische', 'alt', T0)
  await setze({ ...env2, MONITOR_EMAIL: 'x@example.invalid' } as Env, 'frische', 'alt', nach(grenze))
  pruefe(mails.length === 0, 'Lücke über die Frist hinaus: der Alarm zählt neu, keine Mail')
  // ohne Empfänger keine Mail, der Alarm wird trotzdem gespeichert
  const { ablage: a3, env: env3 } = umgebung()
  await setze({ ...env3, MONITOR_EMAIL: undefined } as Env, 'frische', 'alt', T0)
  for (let min = 60; min <= grenze + 60; min += 60) await setze({ ...env3, MONITOR_EMAIL: undefined } as Env, 'frische', 'alt', nach(min))
  pruefe(mails.length === 0 && a3.inhalt.has('waechter/frische'), 'ohne MONITOR_EMAIL: keine Mail, Alarm gespeichert')
}

stumm('Ausfälle der Ablage:')
{
  const { env } = umgebung()
  const kaputt = { get: async () => { throw new Error('R2 weg') }, put: async () => { throw new Error('R2 weg') }, delete: async () => { throw new Error('R2 weg') }, list: async () => { throw new Error('R2 weg') } }
  const e = { ...env, BELEGE: kaputt } as unknown as Env
  const fehlerZeilen: string[] = []
  console.error = (...a: unknown[]) => void fehlerZeilen.push(a.join(' '))
  await alarmSetzen(e, 'frische', 'x', T0)
  await alarmLoeschen(e, 'frische')
  pruefe(fehlerZeilen.length === 2, 'kaputte Ablage: weder Setzen noch Löschen wirft, beides steht im Log')
  fehlerZeilen.length = 0
  await alarmSetzen({ ...env, BELEGE: undefined } as Env, 'frische', 'x', T0)
  pruefe(fehlerZeilen.some((z) => /BELEGE fehlt/.test(z)), 'ohne Bindung: Fehler im Log statt stillem Ausfall')
}

globalThis.fetch = attrappe
if (fehler) {
  stumm(`\n${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
stumm('\nAlle Prüfungen grün.')
