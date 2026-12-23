/**
 * **Gerät per Code verbinden** (Daniel, 22.12.2026): ein Weg für Android, iPhone und PC. Die Mail trägt nur den Code, keinen Link; der Code gilt
 * dreißig Minuten, einmal und höchstens fünf Versuche; jeder Fehlschlag gibt dieselbe Antwort. Alte Links aus Mails führen zur Newsletter-Seite.
 *
 * Aufruf: `npx tsx tools/worker-geraet-code.test.ts`
 */
import type { DatabaseSync } from 'node:sqlite'
import worker from '../worker/src/index.ts'
import { codeLesbar, geraetCode } from '../worker/src/geraet-code.ts'
import { codeMail } from '../worker/src/templates.ts'
import { abonnenten, fetchAttrappe, neueDatenbank, testEnv, zaehler, zaehlerZurueck } from './worker-unteraufrufe-attrappe.ts'
import { festeUhr } from './feste-uhr.ts'

festeUhr('2026-12-22T12:00:00Z')

let fehler = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  console.log(`  ${ok ? 'ok  ' : 'FEHL'} ${name}${ok || gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!ok) fehler++
}

const MAIL = 'a0@example.invalid'
type Antwort = { status: number; text: string; token?: string }

function aufbau() {
  const db = neueDatenbank()
  abonnenten(db, 2)
  fetchAttrappe('2026-12-22')
  zaehlerZurueck()
  const env = testEnv(db, 7)
  const kontext = { waitUntil() {} } as unknown as ExecutionContext
  const ruf = async (pfad: string, koerper: unknown, ip = '9.9.9.9'): Promise<Antwort> => {
    const antwort = await worker.fetch(
      new Request(`https://w.example.invalid${pfad}`, {
        method: 'POST',
        body: JSON.stringify(koerper),
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
      }),
      env,
      kontext,
    )
    const text = await antwort.text()
    return { status: antwort.status, text, token: (JSON.parse(text) as { token?: string }).token }
  }
  const hole = (pfad: string): Promise<Response> => worker.fetch(new Request(`https://w.example.invalid${pfad}`, { redirect: 'manual' }), env, kontext)
  const abo = (): { restore_token: string | null; pref_expires: string | null } =>
    db.prepare('SELECT restore_token, pref_expires FROM subscribers WHERE email = ?').get(MAIL) as never
  const anfordern = async (): Promise<string> => {
    await ruf('/restore', { email: MAIL })
    return geraetCode(abo().restore_token!)
  }
  return { db, ruf, hole, abo, anfordern }
}
const setze = (db: DatabaseSync, spalte: string, wert: string): void => void db.prepare(`UPDATE subscribers SET ${spalte} = ? WHERE email = ?`).run(wert, MAIL)

/* Der gute Weg */
{
  const { ruf, abo, anfordern } = aufbau()
  const code = await anfordern()
  pruefe('Anfordern verschickt eine Mail', zaehler.einzelmails === 1, zaehler.einzelmails)
  pruefe('der Code hat acht Ziffern', /^\d{8}$/.test(code), code)
  const gut = await ruf('/restore/code', { email: ` ${MAIL.toUpperCase()} `, code: codeLesbar(code) })
  pruefe('richtiger Code (mit Leerzeichen) liefert den Schlüssel des Abos', gut.status === 200 && gut.token === 'pid0', gut)
  pruefe('die Frist des Schlüssels lebt auf', Date.parse(abo().pref_expires ?? '') > Date.parse('2027-12-01T00:00:00Z'), abo())
  const nochmal = await ruf('/restore/code', { email: MAIL, code })
  pruefe('derselbe Code gilt nur einmal', nochmal.status === 400 && !nochmal.token, nochmal)
}

/* Fehlschläge sehen gleich aus */
{
  const { db, ruf, anfordern } = aufbau()
  const code = await anfordern()
  const falscherCode = String((Number(code) + 1) % 100_000_000).padStart(8, '0')
  const antworten = [
    await ruf('/restore/code', { email: MAIL, code: falscherCode }),
    await ruf('/restore/code', { email: 'fremd@example.invalid', code }),
    await ruf('/restore/code', { email: 'a1@example.invalid', code }),
    await ruf('/restore/code', { code }),
  ]
  pruefe('falscher Code, unbekannte Adresse, Abo ohne Code und fehlende Adresse: dieselbe Antwort', antworten.every((a) => a.status === 400 && a.text === antworten[0]!.text), antworten)
  setze(db, 'restore_expires', '2026-12-22T11:59:59.000Z')
  pruefe('abgelaufener Code gilt nicht', !(await ruf('/restore/code', { email: MAIL, code })).token)
}

/* Raten lohnt nicht */
{
  const { db, ruf, anfordern } = aufbau()
  const code = await anfordern()
  const falsch = code === '00000000' ? '00000001' : '00000000'
  await Promise.all(Array.from({ length: 5 }, (_, i) => ruf('/restore/code', { email: MAIL, code: falsch }, `1.1.1.${i}`)))
  pruefe('nach fünf Fehlversuchen gilt auch der richtige Code nicht mehr', !(await ruf('/restore/code', { email: MAIL, code }, '2.2.2.2')).token)
  setze(db, 'restore_sent_at', '2026-12-22T11:44:00.000Z')
  const neu = await anfordern()
  pruefe('ein neuer Code bekommt neue Versuche', neu !== code && (await ruf('/restore/code', { email: MAIL, code: neu }, '2.2.2.3')).token === 'pid0')
}
{
  const { ruf, anfordern } = aufbau()
  const code = await anfordern()
  for (let i = 0; i < 20; i++) await ruf('/restore/code', { email: `x${i}@example.invalid`, code }, '3.3.3.3')
  pruefe('nach zwanzig Versuchen einer IP ist Schluss', !(await ruf('/restore/code', { email: MAIL, code }, '3.3.3.3')).token)
  pruefe('eine andere IP ist davon nicht betroffen', (await ruf('/restore/code', { email: MAIL, code }, '3.3.3.4')).token === 'pid0')
}

/* Nur noch ein Weg */
{
  const mail = codeMail('12345678')
  pruefe('die Mail trägt den Code und keinen Verbindungslink', mail.html.includes('1234 5678') && mail.text.includes('1234 5678') && !/restore|sync|token/.test(mail.html + mail.text))
  const { db, hole } = aufbau()
  setze(db, 'sync_token', 'alt')
  setze(db, 'sync_expires', '2026-12-23T12:00:00.000Z')
  for (const pfad of ['/sync?token=alt', '/restore/confirm?token=alt']) {
    const ziel = (await hole(pfad)).headers.get('location')
    pruefe(`alter Link ${pfad.split('?')[0]} führt zur Newsletter-Seite, ohne Schlüssel`, ziel === 'https://anime-kalender.de/#/newsletter', ziel)
  }
}

if (fehler) {
  console.error(`worker-geraet-code: ${fehler} Fehler`)
  process.exit(1)
}
console.log('worker-geraet-code: alle Fälle ok')
