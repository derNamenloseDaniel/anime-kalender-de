/**
 * **Frischewache des Weckers** (01.12.2026): `generatedAt` der live ausgelieferten `data/meta.json` darf höchstens 360 min alt sein; `meta.json`
 * muss 200 liefern (die Startseite prüft schon der Monitor). Reine Entscheidung (`frischeBefund`) mit je zwei Gliedern je Rolle, dazu der echte
 * `scheduled`-Einstieg: ALARM-Zeile und Alarm in der Ablage für Claude (seit 12.12.2026 keine Mail an Daniel), nur der Stunden-Cron prüft (nicht Digest-Trigger, nicht 5-Minuten-Cron).
 *
 * Aufruf: `npx tsx tools/worker-frische-wache.test.ts`
 */
import worker from '../worker/src/index.ts'
import { frischeBefund } from '../worker/src/frische-wache.ts'
import type { Env } from '../worker/src/env.ts'
import { fetchAttrappe, neueDatenbank, r2Attrappe, testEnv } from './worker-unteraufrufe-attrappe.ts'
import { offeneAlarme } from '../worker/src/waechter-alarm.ts'
import { festeUhr } from './feste-uhr.ts'

let fehler = 0
const stumm = console.log
const pruefe = (bedingung: boolean, text: string) => {
  stumm(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}`)
  if (!bedingung) fehler++
}
console.log = () => {}
const alarme: string[] = []
console.error = (...a: unknown[]) => void alarme.push(a.join(' '))
/** Zone hinter UTC: lokale und UTC-Stunde unterscheiden sich auch bei TZ=UTC auf dem CI-Rechner (`getHours` statt `getUTCHours` fällt auf). */
process.env.TZ = 'America/Los_Angeles'
festeUhr('2026-12-01T10:30:00Z')

const JETZT = new Date('2026-12-01T12:00:00.000Z')
const vor = (min: number) => new Date(JETZT.getTime() - min * 60000).toISOString()
const meta = (min: number) => ({ status: 200, text: JSON.stringify({ generatedAt: vor(min), titleCount: 3 }) })
const befund = (m: { status: number | null; text: string | null }) => frischeBefund(m, JETZT)

stumm('frischeBefund:')
pruefe(befund(meta(10)) === null, '200 und 10 min alt: in Ordnung')
pruefe(befund(meta(360)) === null, '200 und genau 360 min alt: in Ordnung (Grenze)')
pruefe(/361 min alt/.test(befund(meta(361)) ?? ''), '200 und 361 min alt: Alarm mit Alter')
pruefe(/3000 min alt/.test(befund(meta(3000)) ?? ''), '200 und 3000 min alt: Alarm mit Alter')
pruefe(befund(meta(-30)) === null, 'Stand 30 min in der Zukunft: kein Alarm')
for (const s of [404, 503]) pruefe(/meta\.json antwortet mit/.test(befund({ status: s, text: null }) ?? ''), `meta.json ${s}: Alarm`)
pruefe(/keiner Antwort/.test(befund({ status: null, text: null }) ?? ''), 'meta.json ohne Antwort: Alarm nennt es')
for (const text of ['<html>', '']) pruefe(/unlesbar/.test(befund({ status: 200, text }) ?? ''), `meta.json „${text}“ ist kein JSON: Alarm`)
pruefe(/kein lesbares generatedAt/.test(befund({ status: 200, text: '{"titleCount":3}' }) ?? ''), 'meta.json ohne generatedAt: Alarm')
pruefe(/kein lesbares generatedAt/.test(befund({ status: 200, text: '{"generatedAt":"gestern"}' }) ?? ''), 'meta.json mit Unsinn als generatedAt: Alarm')

stumm('scheduled:')
fetchAttrappe('2026-12-01')
const weiterFetch = globalThis.fetch
let metaStatus: number | 'netz' = 200
let metaAlter = 10
let metaAbrufe = 0
const mails: string[] = []
let ablage = r2Attrappe()
const gespeichert = (): { seit: string; zuletzt: string; befund: string } | null => (ablage.inhalt.has('waechter/frische') ? JSON.parse(ablage.inhalt.get('waechter/frische')!) : null)
globalThis.fetch = (async (e: RequestInfo | URL, i?: RequestInit) => {
  const url = typeof e === 'string' ? e : e instanceof URL ? e.href : e.url
  if (url === 'https://anime-kalender.de/data/meta.json') {
    metaAbrufe++
    if (metaStatus === 'netz') throw new TypeError('fetch failed')
    return new Response(JSON.stringify({ generatedAt: vor(metaAlter) }), { status: metaStatus })
  }
  if (url.includes('api.resend.com')) mails.push(String(i?.body))
  return weiterFetch(e, i)
}) as typeof fetch

async function takt(cron: string, zeit: Date, ohneMonitorMail = false): Promise<void> {
  alarme.length = 0
  mails.length = 0
  metaAbrufe = 0
  const offen: Promise<unknown>[] = []
  const ctx = { waitUntil: (p: Promise<unknown>) => offen.push(p), passThroughOnException: () => {} } as unknown as ExecutionContext
  const umgebung = { ...testEnv(neueDatenbank(), 25), BELEGE: ablage, ...(ohneMonitorMail ? { MONITOR_EMAIL: undefined } : {}) } as Env
  await worker.scheduled({ cron, scheduledTime: zeit.getTime(), noRetry: () => {} }, umgebung, ctx)
  await Promise.allSettled(offen)
}
const frischAlarme = () => alarme.filter((z) => z.includes('[frische] ALARM'))
const SECHS = new Date('2026-12-01T12:00:00.000Z')
const SIEBEN = new Date('2026-12-01T13:00:00.000Z')

await takt('0 * * * *', SECHS)
pruefe(metaAbrufe === 1 && frischAlarme().length === 0 && mails.length === 0, 'Stunden-Cron, frisch: ein Abruf, kein Alarm, keine Mail')
ablage = r2Attrappe()
metaAlter = 400
await takt('0 * * * *', SECHS)
pruefe(metaAbrufe === 1 && frischAlarme().length === 1 && frischAlarme()[0].includes('Datenstand'), 'Stunden-Cron, Stand 400 min: eine ALARM-Zeile')
pruefe(mails.length === 0 && /Datenstand ist 400 min alt/.test(gespeichert()?.befund ?? ''), '12 Uhr UTC: keine Mail an Daniel, der Alarm liegt in der Ablage')
pruefe(/Bestandsbau/.test(gespeichert()?.befund ?? '') && /Signal zum Nachsehen/.test(gespeichert()?.befund ?? ''), 'Befund nennt, wo nachzusehen ist (Bestandsbau-Läufe)')
const seit1 = gespeichert()?.seit
await takt('0 * * * *', SIEBEN)
pruefe(frischAlarme().length === 1 && mails.length === 0, '13 Uhr UTC: ALARM-Zeile, keine Mail')
pruefe(gespeichert()?.seit === seit1 && gespeichert()?.zuletzt === SIEBEN.toISOString(), '13 Uhr UTC: seit bleibt, zuletzt rückt vor')
await takt('0 * * * *', SECHS, true)
pruefe(frischAlarme().length === 1 && mails.length === 0, '12 Uhr UTC ohne MONITOR_EMAIL: ALARM-Zeile, keine Mail')
await takt('0 * * * *', new Date('2026-12-01T18:00:00.000Z'))
pruefe(frischAlarme().length === 1 && mails.length === 0, '18 Uhr UTC: weiterhin keine Mail')
await takt('0 5,6 * * *', SECHS)
pruefe(metaAbrufe === 0 && frischAlarme().length === 0, 'Digest-Trigger: keine Prüfung')
await takt('*/5 * * * *', SECHS)
pruefe(metaAbrufe === 0 && frischAlarme().length === 0, '5-Minuten-Cron: keine Prüfung')
metaAlter = 10
for (const s of [404, 503] as const) {
  metaStatus = s
  await takt('0 * * * *', SIEBEN)
  pruefe(frischAlarme().length === 1 && frischAlarme()[0].includes(String(s)), `meta.json ${s}: ALARM-Zeile mit Status`)
}
metaStatus = 'netz'
await takt('0 * * * *', SECHS)
pruefe(frischAlarme().length === 1 && mails.length === 0 && /keiner Antwort/.test(gespeichert()?.befund ?? ''), 'meta.json nicht erreichbar: ALARM-Zeile und Alarm in der Ablage, keine Mail')
metaStatus = 200
await takt('0 * * * *', SIEBEN)
pruefe(frischAlarme().length === 0, 'wieder gesund: kein Alarm')
pruefe((await offeneAlarme(ablage, new Date(SIEBEN.getTime() + 60_000))).length === 1, 'wieder gesund: der Alarm läuft ab, statt gelöscht zu werden (kein Budget im Stunden-Trigger)')
pruefe((await offeneAlarme(ablage, new Date(SIEBEN.getTime() + 3 * 3600_000))).length === 0, 'drei Stunden nach dem letzten roten Durchlauf: kein offener Alarm mehr')
globalThis.fetch = weiterFetch

if (fehler) {
  stumm(`\n${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
stumm('\nAlle Prüfungen grün.')
