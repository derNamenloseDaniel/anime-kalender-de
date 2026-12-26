/**
 * **Laufstatus sofort aktuell** (04.12.2026): Entprellen im Durable Object `Ereignisse` und `?stand=1&v=` (`pruefung-stand-fassung.ts`).
 * Das echte Objekt läuft gegen einen Speicher und Sockets im Arbeitsspeicher, der Stand gegen eine DB-Attrappe, die jeden Zugriff zählt
 * (ein Zugriff = eine Berechnung); `caches.default` ist eine Attrappe. Zählt jeden Weg: ohne v, gültig, ungültig.
 *
 * Aufruf: `npx tsx tools/worker-stand-fassung.test.ts`
 */
import { Ereignisse } from '../worker/src/ereignisse.ts'
import { ABSTAND_MS, alarmZeit, typDerNachricht } from '../worker/src/ereignisse-buendeln.ts'
import { beantworteStand, standWege } from '../worker/src/pruefung-stand-fassung.ts'
import { ausCacheFuer } from '../worker/src/cache-kurz.ts'
import { type Env } from '../worker/src/env.ts'

let fehler = 0
const pruefe = (bedingung: boolean, text: string) => {
  console.log(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}`)
  if (!bedingung) fehler++
}

// --- Durable Object mit Speicher, Alarm und Sockets im Arbeitsspeicher -------------------------------------------
const speicher = new Map<string, unknown>()
let alarm: number | null = null
const gesendet: string[] = []
/** Ankündigungen (`pruefung-wartet`) getrennt, damit `gesendet` nur Fassungen und fremde Ereignisse zählt. */
const angekuendigt: number[] = []
const socket = {
  send: (n: string) => {
    if (typDerNachricht(n) === 'pruefung-wartet') angekuendigt.push((JSON.parse(n) as { ab: number }).ab)
    else gesendet.push(n)
  },
}
const state = {
  storage: {
    get: async (k: string) => speicher.get(k),
    put: async (k: string, v: unknown) => void speicher.set(k, v),
    delete: async (k: string) => void speicher.delete(k),
    setAlarm: async (t: number) => void (alarm = t),
    getAlarm: async () => alarm,
  },
  getWebSockets: () => [socket],
}
const objekt = new Ereignisse(state as unknown as DurableObjectState)
let jetzt = 1_800_000_000_000
Date.now = () => jetzt

const senden = (typ: string) =>
  objekt.fetch(new Request('https://ereignisse/senden', { method: 'POST', body: JSON.stringify({ typ, plattform: 'disneyplus' }) }))
const fassung = async () => (await (await objekt.fetch(new Request('https://ereignisse/fassung'))).text())

console.log('Entprellen')
const T = 1_000_000
pruefe(ABSTAND_MS === 120_000, 'Mindestabstand 2 min')
pruefe(alarmZeit(T, T, 0) === T + 2000, 'einzelne Meldung: Alarm 2 s später')
pruefe(alarmZeit(T + 14_000, T, 0) === T + 15_000, 'spät in der Serie: Höchstfrist ab der ersten Meldung')
pruefe(alarmZeit(T, T, T - 5_000) === T + 115_000, 'kurz nach der vorigen Fassung: Rest des Abstands')
pruefe(alarmZeit(T + 60_000, T, T - 5_000) === T + 115_000, 'Dauerfeuer schiebt den Abstand nicht weiter')
pruefe(alarmZeit(T, T, T - 118_000) === T + 2000 && alarmZeit(T, T, T - 117_999) === T + 2001, 'Grenze: ab 118 s Pause gilt wieder die kurze Frist')

pruefe((await objekt.begruessung()) === '{"typ":"verbunden"}', 'Begrüßung ohne Fassung und ohne wartende Meldung')

const start = jetzt
for (let i = 0; i < 30; i++) {
  await senden('pruefung')
  jetzt += 1000 // 1 Meldung/s
}
pruefe(gesendet.length === 0, '30 Meldungen: noch nichts gesendet')
pruefe(alarm === start + 15_000, 'Dauerfeuer: Alarm bei der Höchstfrist (15 s nach der ersten), nicht weiter geschoben')
pruefe((await fassung()) === '', 'vor dem Alarm keine Fassung')
pruefe(angekuendigt[0] === start + 2000 && angekuendigt.at(-1) === alarm, 'Serie: erste und letzte Ankündigung nennen den jeweils gültigen Abruf')
pruefe(angekuendigt.length === 14 && new Set(angekuendigt).size === 14, 'Serie: eine Ankündigung je neuem Zeitpunkt, an der Höchstfrist keine mehr')
pruefe(JSON.parse(await objekt.begruessung()).ab === alarm, 'Begrüßung während der Serie nennt den Abruf')

jetzt = alarm!
await objekt.alarm()
pruefe(gesendet.length === 1, 'Alarm: genau ein Versand')
const nachricht = JSON.parse(gesendet[0]!) as { typ: string; v: number }
pruefe(nachricht.typ === 'pruefung' && nachricht.v === jetzt, 'Nachricht {typ:pruefung, v:<ms>}')
pruefe((await fassung()) === String(nachricht.v), 'Fassung im Speicher = gesendetes v')
pruefe(!speicher.has('serieBeginn'), 'Serie beendet')
pruefe((await objekt.begruessung()) === JSON.stringify({ typ: 'verbunden', v: nachricht.v }), 'Begrüßung nach der Serie: nur die Fassung')

/* Ein Durchgang von 30 min mit einer Meldung je 5 s: höchstens eine Fassung je Abstand, die letzte Meldung kommt an. */
const vorDurchgang = gesendet.length
const vorAnkuendigungen = angekuendigt.length
const ende = jetzt + 30 * 60_000
let letzteMeldung = 0
alarm = null
while (jetzt < ende) {
  if (alarm !== null && alarm <= jetzt) {
    alarm = null
    await objekt.alarm()
  }
  await senden('pruefung')
  letzteMeldung = jetzt
  jetzt += 5000
}
pruefe(alarm !== null && alarm > letzteMeldung && alarm <= letzteMeldung + ABSTAND_MS, 'nach der letzten Meldung steht noch ein Alarm aus, spätestens nach dem Abstand')
jetzt = alarm!
await objekt.alarm()
const fassungen = gesendet.length - vorDurchgang
pruefe(fassungen >= 14 && fassungen <= 16, `30 min Durchgang: ${fassungen} Fassungen, eine je 2 min`)
pruefe(angekuendigt.length - vorAnkuendigungen === fassungen, 'je Fassung genau eine Ankündigung')
pruefe(angekuendigt.at(-1) === jetzt, 'im Durchgang stimmt der angekündigte Zeitpunkt auf die Millisekunde')

jetzt += ABSTAND_MS
await senden('pruefung')
const zweiteSerie = alarm
pruefe(zweiteSerie === jetzt + 2000, 'nach einer Pause beginnt die nächste Serie neu (2 s)')
jetzt += 1500
await senden('pruefung')
pruefe(alarm === jetzt + 2000, 'Meldung nach 1,5 s schiebt den Alarm weiter')

const vorher = gesendet.length
await senden('lauf')
pruefe(gesendet.length === vorher + 1 && JSON.parse(gesendet.at(-1)!).typ === 'lauf', 'Lauf-Ereignis geht sofort hinaus, ungebündelt')

/* Kein gültiges JSON: nicht gebündelt, nicht verworfen — geht sofort hinaus (Prüfer-Befund 5). */
const vorKaputt = gesendet.length
const alarmVorher = alarm
await objekt.fetch(new Request('https://ereignisse/senden', { method: 'POST', body: 'kein json' }))
pruefe(gesendet.length === vorKaputt + 1 && gesendet.at(-1) === 'kein json', 'ungültiges JSON geht sofort hinaus')
pruefe(alarm === alarmVorher, 'ungültiges JSON setzt keinen Alarm')
pruefe(typDerNachricht('kein json') === null && typDerNachricht('{"typ":3}') === null && typDerNachricht('{"typ":"lauf"}') === 'lauf', 'typDerNachricht: JSON-Fehler und falscher Typ → null')

// --- ?stand=1 mit und ohne v -------------------------------------------------------------------------------------
const halde = new Map<string, Response>()
Object.assign(globalThis, {
  caches: { default: { match: async (r: Request) => halde.get(r.url)?.clone(), put: async (r: Request, a: Response) => void halde.set(r.url, a) } },
})
globalThis.fetch = (async () => new Response(JSON.stringify({ erzeugtAm: '2026-12-04T10:00:00.000Z', anbieter: [] }))) as typeof fetch

let dbZugriffe = 0
let objektFragen = 0
const stub = { fetch: (u: string, i?: RequestInit) => (objektFragen++, objekt.fetch(new Request(u, i))) }
const env = {
  DB: { prepare: () => (dbZugriffe++, { all: async () => ({ results: [] }), bind() { return this } }) },
  SITE_URL: 'https://attrappe.test/',
  EREIGNISSE: { get: () => stub, idFromName: () => 'status' },
} as unknown as Env

async function stand(query: string) {
  const request = new Request(`https://w.test/pruefung?stand=1${query}`)
  const zusagen: Promise<unknown>[] = []
  const ctx = { waitUntil: (p: Promise<unknown>) => void zusagen.push(p), passThroughOnException() {} } as unknown as ExecutionContext
  const res = await beantworteStand({ request, env, antwort: (b) => Response.json(b), ausCache: ausCacheFuer(request, ctx) })
  await Promise.all(zusagen)
  return res.headers.get('X-Stand-Weg')
}
const aktuell = await fassung()
const zaehle = () => ({ ...standWege })

console.log('?stand=1 ohne v')
let z0 = dbZugriffe
pruefe((await stand('')) === 'ohne-v' && dbZugriffe > z0, 'erste Anfrage rechnet')
z0 = dbZugriffe
await stand('')
pruefe(dbZugriffe === z0, 'zweite Anfrage: aus dem Cache, kein DB-Zugriff')
pruefe(zaehle()['ohne-v'] === 2, 'Weg ohne-v gezählt (2)')

console.log('?stand=1 mit gültigem v')
z0 = dbZugriffe
pruefe((await stand(`&v=${aktuell}`)) === 'frisch', 'gültiges v: Weg frisch')
const nachFrisch = dbZugriffe
pruefe(nachFrisch > z0, 'gültiges v rechnet neu, obwohl der Stand ohne v im Cache liegt')
pruefe(halde.has(`https://w.test/pruefung?stand=1&v=${aktuell}`), 'unter dem Schlüssel MIT v gehalten')
await stand(`&v=${aktuell}`)
await stand(`&v=${aktuell}`)
pruefe(dbZugriffe === nachFrisch, 'weitere Leser derselben Fassung teilen die Berechnung')

console.log('?stand=1 mit ungültigem v')
const vorUngueltig = dbZugriffe
/* Ein v ohne Zeitstempel-Form fragt das Objekt gar nicht erst (spart den Aufruf je Müll-Anfrage). */
const vorFormfehler = objektFragen
await stand('&v=abc')
await stand('&v=1')
pruefe(objektFragen === vorFormfehler, 'v ohne Zeitstempel-Form: das Objekt wird nicht gefragt')
await stand(`&v=${Number(aktuell) - 1}`)
pruefe(objektFragen === vorFormfehler + 1, 'v in Zeitstempel-Form, aber veraltet: das Objekt wird gefragt')
for (const v of ['1', 'abc', String(Number(aktuell) - 1), String(Number(aktuell) + 1), '99999999999999999999', '']) {
  const weg = await stand(`&v=${v}`)
  pruefe(weg === 'ungueltig', `v=${JSON.stringify(v)}: ungültig`)
}
pruefe(dbZugriffe === vorUngueltig, 'ungültige v lösen keine Berechnung aus (Antwort aus dem Cache ohne v)')
pruefe(![...halde.keys()].some((k) => k.includes('v=1&') || k.endsWith('v=abc')), 'ungültiges v wird nicht als Schlüssel gehalten')
pruefe(zaehle().ungueltig === 9, 'Weg ungueltig gezählt (3 Formproben + 6 Fälle)')

console.log('Objekt nicht erreichbar')
const ohneObjekt = { ...env, EREIGNISSE: { get: () => ({ fetch: async () => { throw new Error('weg') } }), idFromName: () => 'x' } } as unknown as Env
const req = new Request(`https://w.test/pruefung?stand=1&v=${aktuell}`)
const r = await beantworteStand({ request: req, env: ohneObjekt, antwort: (b) => Response.json(b), ausCache: ausCacheFuer(req, undefined) })
pruefe(r.headers.get('X-Stand-Weg') === 'ungueltig', 'Ausfall des Objekts zählt als ungültig, nicht als frisch')

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('alles ok')
