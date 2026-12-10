/**
 * **POST /prefs und POST /feed-token** (N-37/N-59, 10.12.2026): Einstellungen des verbundenen Browsers und die Adresse
 * des persönlichen Kalender-Abos. Vorher rief kein Test `handlePrefsPost` oder `handleFeedToken` auf.
 *
 * Festgenagelt: Rückfall der Häufigkeit auf „weekly“, Filter der Anbieterkürzel, `franchiseHinweis` (fehlt = Spalte
 * bleibt, `false` = 0, `true` = 1; Altclients dürfen nicht stillschweigend abmelden), Feed-Token wird bei leerer Spalte
 * erzeugt, bleibt bei Wiederholung gleich und wird nur mit `neu: true` ersetzt (alte Adresse danach tot).
 *
 * Aufruf: `npx tsx tools/worker-abo-einstellungen.test.ts`
 */
import worker from '../worker/src/index.ts'
import { abonnenten, fetchAttrappe, neueDatenbank, testEnv } from './worker-unteraufrufe-attrappe.ts'

let fehler = 0
const pruefe = (bedingung: boolean, text: string, gefunden?: unknown) => {
  console.log(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}${bedingung ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!bedingung) fehler++
}
console.error = () => {}

const db = neueDatenbank()
abonnenten(db, 2)
fetchAttrappe('2026-12-10')
const env = testEnv(db, 7)
const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext

type Antwort = { status: number; koerper: Record<string, unknown> }
const sende = async (pfad: string, rumpf: string): Promise<Antwort> => {
  const r = await worker.fetch(
    new Request(`https://w.example.invalid${pfad}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://anime-kalender.de' },
      body: rumpf,
    }),
    env,
    ctx,
  )
  return { status: r.status, koerper: (await r.json()) as Record<string, unknown> }
}
const prefs = (rumpf: Record<string, unknown>) => sende('/prefs', JSON.stringify({ token: 'pid0', ...rumpf }))
const zeile = (token: string) =>
  db.prepare('SELECT frequency, platforms, franchise_hinweis AS h, feed_token AS f FROM subscribers WHERE pref_token = ?1').get(token) as {
    frequency: string
    platforms: string
    h: number
    f: string | null
  }

console.log('POST /prefs, Fehlerwege:')
let a = await sende('/prefs', '{kaputt')
pruefe(a.status === 400 && a.koerper.error === 'Ungültige Anfrage.', 'kaputtes JSON: 400', a)
a = await sende('/prefs', JSON.stringify({ frequency: 'daily' }))
pruefe(a.status === 400 && a.koerper.error === 'Kein Abgleich-Schlüssel übergeben.', 'ohne Schlüssel: 400', a)
a = await sende('/prefs', JSON.stringify({ token: '   ', frequency: 'daily' }))
pruefe(a.status === 400, 'Schlüssel nur aus Leerzeichen: 400', a)
a = await prefs({ token: 'gibt-es-nicht', frequency: 'daily' })
pruefe(a.status === 404, 'unbekannter Schlüssel: 404', a)
pruefe(zeile('pid0').frequency === 'daily' && zeile('pid1').frequency === 'daily', 'nach 404 ist nichts verändert', [zeile('pid0'), zeile('pid1')])
db.prepare("UPDATE subscribers SET pref_expires = '2026-01-01T00:00:00.000Z' WHERE pref_token = 'pid1'").run()
a = await prefs({ token: 'pid1', frequency: 'weekly' })
pruefe(a.status === 404 && zeile('pid1').frequency === 'daily', 'abgelaufener Schlüssel: 404, Zeile bleibt', { a, z: zeile('pid1') })
db.prepare("UPDATE subscribers SET pref_expires = NULL WHERE pref_token = 'pid1'").run()

console.log('POST /prefs, Häufigkeit:')
a = await prefs({ frequency: 'weekly' })
pruefe(a.status === 200 && a.koerper.ok === true && zeile('pid0').frequency === 'weekly', 'weekly wird gespeichert', { a, z: zeile('pid0') })
a = await prefs({ frequency: 'daily' })
pruefe(a.status === 200 && zeile('pid0').frequency === 'daily', 'daily bleibt daily', zeile('pid0'))
a = await prefs({ frequency: 'hourly' })
pruefe(zeile('pid0').frequency === 'weekly', 'unbekannter Wert fällt auf weekly zurück', zeile('pid0'))
db.prepare("UPDATE subscribers SET frequency = 'daily' WHERE pref_token = 'pid0'").run()
a = await prefs({})
pruefe(zeile('pid0').frequency === 'weekly', 'fehlendes Feld fällt auf weekly zurück', zeile('pid0'))

console.log('POST /prefs, Anbieter:')
await prefs({ frequency: 'daily', platforms: ['crunchyroll', 'Netflix', 'prime2', 'tv', 'a-b', '', 'disney'] })
pruefe(zeile('pid0').platforms === 'crunchyroll,tv,disney', 'nur Kleinbuchstaben-Kürzel bleiben, Reihenfolge erhalten', zeile('pid0'))
await prefs({ frequency: 'daily' })
pruefe(zeile('pid0').platforms === '', 'fehlende Liste leert die Anbieter', zeile('pid0'))
pruefe(zeile('pid1').platforms === '', 'das andere Abo bleibt unberührt', zeile('pid1'))

console.log('POST /prefs, franchiseHinweis:')
db.prepare("UPDATE subscribers SET franchise_hinweis = 1 WHERE pref_token = 'pid0'").run()
await prefs({ frequency: 'daily' })
pruefe(zeile('pid0').h === 1, 'Feld fehlt (Altclient), Hinweis war an: bleibt an', zeile('pid0'))
db.prepare("UPDATE subscribers SET franchise_hinweis = 0 WHERE pref_token = 'pid0'").run()
await prefs({ frequency: 'daily' })
pruefe(zeile('pid0').h === 0, 'Feld fehlt, Hinweis war aus: bleibt aus', zeile('pid0'))
await prefs({ frequency: 'daily', franchiseHinweis: true })
pruefe(zeile('pid0').h === 1, 'true schaltet ein', zeile('pid0'))
await prefs({ frequency: 'daily', franchiseHinweis: false })
pruefe(zeile('pid0').h === 0, 'false schaltet aus', zeile('pid0'))
await prefs({ frequency: 'daily' })
pruefe(zeile('pid0').h === 0, 'Feld fehlt nach false: bleibt aus', zeile('pid0'))

console.log('POST /feed-token:')
a = await sende('/feed-token', '{kaputt')
pruefe(a.status === 400 && a.koerper.error === 'Ungültige Anfrage.', 'kaputtes JSON: 400', a)
a = await sende('/feed-token', JSON.stringify({ neu: true }))
pruefe(a.status === 400 && a.koerper.error === 'Kein Abgleich-Schlüssel übergeben.', 'ohne Schlüssel: 400', a)
a = await sende('/feed-token', JSON.stringify({ token: 'gibt-es-nicht' }))
pruefe(a.status === 404, 'unbekannter Schlüssel: 404', a)
pruefe(zeile('pid0').f === null && zeile('pid1').f === null, 'nach 404 wurde kein Token erzeugt', [zeile('pid0'), zeile('pid1')])

pruefe(zeile('pid0').f === null, 'Ausgang: Spalte feed_token ist leer', zeile('pid0'))
a = await sende('/feed-token', JSON.stringify({ token: 'pid0' }))
const erster = a.koerper.feedToken as string
pruefe(a.status === 200 && a.koerper.ok === true && typeof erster === 'string' && erster.length >= 32, 'leere Spalte: Token wird erzeugt', a)
pruefe(zeile('pid0').f === erster, 'erzeugter Token steht in der Datenbank', zeile('pid0'))
pruefe(zeile('pid1').f === null, 'das andere Abo bekommt keinen Token', zeile('pid1'))
a = await sende('/feed-token', JSON.stringify({ token: 'pid0' }))
pruefe(a.status === 200 && a.koerper.feedToken === erster && zeile('pid0').f === erster, 'Wiederholung liefert denselben Token', a)
a = await sende('/feed-token', JSON.stringify({ token: 'pid0', neu: false }))
pruefe(a.koerper.feedToken === erster, 'neu: false ersetzt nicht', a)
a = await sende('/feed-token', JSON.stringify({ token: 'pid0', neu: true }))
const zweiter = a.koerper.feedToken as string
pruefe(a.status === 200 && typeof zweiter === 'string' && zweiter !== erster, 'neu: true liefert einen anderen Token', { erster, zweiter })
pruefe(zeile('pid0').f === zweiter, 'neuer Token steht in der Datenbank', zeile('pid0'))
const alteAdresse = db.prepare('SELECT COUNT(*) AS n FROM subscribers WHERE feed_token = ?1').get(erster) as { n: number }
pruefe(alteAdresse.n === 0, 'alte Adresse ist danach tot', alteAdresse)
a = await sende('/feed-token', JSON.stringify({ token: 'pid0' }))
pruefe(a.koerper.feedToken === zweiter, 'danach bleibt der neue Token stehen', a)
a = await sende('/feed-token', JSON.stringify({ token: 'pid1' }))
pruefe(a.status === 200 && a.koerper.feedToken !== zweiter && zeile('pid0').f === zweiter, 'zweites Abo bekommt eigenen Token, das erste bleibt', a)

if (fehler) process.exit(1)
