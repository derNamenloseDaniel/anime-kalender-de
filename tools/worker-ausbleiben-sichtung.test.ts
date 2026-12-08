/**
 * **`GET /ausbleiben/sichtungen`** (`worker/src/ausbleiben-sichtung-route.ts`) über den echten `fetch`-Einstieg des Workers,
 * mit R2- und Cache-Attrappe. Belegt: nur Termine mit Sichtung, nur `slot`/`gesehen`; kein D1; leerer Stand, kaputter Stand,
 * fehlende Ablage (503, nie gehalten); 60 s Edge-Cache unter fester Adresse (Parameter zählen nicht); nur GET.
 *
 * Aufruf: `npx tsx tools/worker-ausbleiben-sichtung.test.ts`
 */
import worker from '../worker/src/index.ts'
import type { Env } from '../worker/src/env.ts'
import { STAND_SCHLUESSEL } from '../worker/src/ausbleiben-messer.ts'
import { neueDatenbank, testEnv, zaehler, zaehlerZurueck } from './worker-unteraufrufe-attrappe.ts'
import { neuerRouteSammler, zaehleRoute } from '../worker/src/route-zaehler.ts'

let fehler = 0
const pruefe = (bedingung: boolean, text: string, info: unknown = '') => {
  console.log(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}${bedingung ? '' : ` — ${JSON.stringify(info)}`}`)
  if (!bedingung) fehler++
}

const r2Daten = new Map<string, string>()
let r2Lesungen = 0
const r2 = { get: async (k: string) => (r2Lesungen++, r2Daten.has(k) ? { text: async () => r2Daten.get(k) as string } : null) }

const gehalten = new Map<string, { antwort: Response; sekunden: string | null }>()
Object.assign(globalThis, {
  caches: {
    default: {
      match: async (r: Request) => gehalten.get(r.url)?.antwort.clone(),
      put: async (r: Request, a: Response) => void gehalten.set(r.url, { antwort: a.clone(), sekunden: a.headers.get('Cache-Control') }),
    },
  },
})
const warten: Promise<unknown>[] = []
const ctx = { waitUntil: (p: Promise<unknown>) => void warten.push(p), passThroughOnException() {} } as unknown as ExecutionContext

async function frage(pfad: string, mitBelege = true, methode = 'GET'): Promise<{ status: number; body: any; kopf: Headers }> {
  const env = { ...testEnv(neueDatenbank(), 7), ...(mitBelege ? { BELEGE: r2 } : {}) } as unknown as Env
  const r = await worker.fetch(new Request(`https://w.example.invalid${pfad}`, { method: methode }), env, ctx)
  await Promise.all(warten.splice(0))
  return { status: r.status, body: await r.json(), kopf: r.headers }
}
const neu = () => {
  gehalten.clear()
  r2Lesungen = 0
}

const SLOT = Date.UTC(2026, 10, 22, 14, 30) // 15:30 Berlin, Overgeared F9
const GESEHEN = SLOT + 36_000 // 15:30:36
r2Daten.set(STAND_SCHLUESSEL, JSON.stringify({
  'G1:9:2026-11-22': { slotMs: SLOT, staffel: 'GS', gesehenAm: GESEHEN, letzteLesung: GESEHEN, lesungen: 1, protokolliert: true },
  'G2:3:2026-11-22': { slotMs: SLOT, staffel: 'GS', letzteLesung: SLOT + 6e5, lesungen: 2 }, // gelesen, nicht gesehen
  'G3:1:2026-11-22': { slotMs: SLOT, gesehenAm: 'kaputt' },
  'G4:1:2026-11-22': null, // in der Mitte: ein leerer Eintrag darf den Auszug nicht abbrechen
  'G5:1:2026-11-22': 5,
  'G6:2:2026-11-22': { slotMs: SLOT, gesehenAm: GESEHEN + 1 },
}))

console.log('Sichtungen-Route:')
zaehlerZurueck()
neu()
let a = await frage('/ausbleiben/sichtungen')
pruefe(a.status === 200, 'Status 200', a.status)
pruefe(JSON.stringify(a.body) === JSON.stringify({ sichtungen: { 'G1:9:2026-11-22': { slot: SLOT, gesehen: GESEHEN }, 'G6:2:2026-11-22': { slot: SLOT, gesehen: GESEHEN + 1 } } }), 'nur die gesehenen Folgen, nur slot und gesehen (null, Zahl, Text übersprungen)', a.body)
pruefe(a.kopf.get('Content-Type') === 'application/json', 'Content-Type JSON', a.kopf.get('Content-Type'))
pruefe(zaehler.d1 === 0, 'kein D1', zaehler.d1)
pruefe(a.kopf.get('Cache-Control') === 'public, max-age=60', 'Browser darf 60 s halten', a.kopf.get('Cache-Control'))
pruefe(a.kopf.get('Access-Control-Allow-Origin') === 'https://anime-kalender.de', 'CORS für die Seite', a.kopf.get('Access-Control-Allow-Origin'))
pruefe(r2Lesungen === 1, 'eine R2-Lesung', r2Lesungen)
pruefe(gehalten.get('https://w.example.invalid/ausbleiben/sichtungen')?.sekunden === 'public, max-age=60', 'an der Edge 60 s gehalten', [...gehalten.entries()].map(([k, v]) => [k, v.sekunden]))

a = await frage('/ausbleiben/sichtungen?x=1')
pruefe(a.status === 200 && r2Lesungen === 1, 'zweite Anfrage (anderer Parameter) aus dem Cache, keine zweite R2-Lesung', r2Lesungen)

neu()
r2Daten.set(STAND_SCHLUESSEL, 'kein json')
a = await frage('/ausbleiben/sichtungen')
pruefe(a.status === 200 && JSON.stringify(a.body) === '{"sichtungen":{}}', 'kaputter Stand: leer, kein 500', a)

neu()
r2Daten.delete(STAND_SCHLUESSEL)
a = await frage('/ausbleiben/sichtungen')
pruefe(a.status === 200 && JSON.stringify(a.body) === '{"sichtungen":{}}', 'kein Stand (Messer aus): leer', a)

neu()
a = await frage('/ausbleiben/sichtungen', false)
pruefe(a.status === 503 && a.body?.error === 'Ablage nicht eingerichtet', 'ohne Ablage 503 mit Grund', [a.status, a.body])
pruefe(gehalten.size === 0, 'ein 503 wird nicht gehalten', [...gehalten.keys()])
pruefe(a.kopf.get('Cache-Control') === null, '503 ohne Cache-Control', a.kopf.get('Cache-Control'))

neu()
a = await frage('/ausbleiben/sichtungen', true, 'POST')
pruefe(a.status === 405 && r2Lesungen === 0 && a.body?.error === 'GET erwartet', 'POST: 405 mit Grund, keine R2-Lesung', [a.status, a.body, r2Lesungen])

for (const [name, roh] of [['Zahl', '5'], ['Text', '"x"'], ['null', 'null']] as const) {
  neu()
  r2Daten.set(STAND_SCHLUESSEL, roh)
  a = await frage('/ausbleiben/sichtungen')
  pruefe(a.status === 200 && JSON.stringify(a.body) === '{"sichtungen":{}}', `Stand ist ${name}: leer`, a)
}

// Auflage PR 6323: der Sichtungen-Abruf nimmt nicht am Routenzähler teil, schreibt also auch gebündelt nichts nach D1.
// Eigene Sammler und Uhr: 501 Anfragen, dann 11 min später eine weitere (Schwellen BUCHEN_AB 500, BUCHEN_NACH_MS 10 min).
console.log('Routenzähler:')
{
  const d1Aufrufe: string[] = []
  const anweisung = (sql: string) => ({ bind: () => anweisung(sql), run: async () => void d1Aufrufe.push(sql), all: async () => (d1Aufrufe.push(sql), { results: [] }), first: async () => (d1Aufrufe.push(sql), null) })
  const db = { prepare: (sql: string) => anweisung(sql), batch: async (l: unknown[]) => (d1Aufrufe.push(`batch ${l.length}`), []) }
  const env = { DB: db } as unknown as Env
  const T0 = Date.UTC(2026, 11, 9, 13, 0)
  for (const [pfad, sollD1] of [['/ausbleiben/sichtungen', false], ['/health', true]] as const) {
    d1Aufrufe.length = 0
    const s = neuerRouteSammler()
    for (let i = 0; i <= 500; i++) await zaehleRoute(env, pfad, new Date(T0 + i), s)
    await zaehleRoute(env, pfad, new Date(T0 + 11 * 6e4), s)
    pruefe(sollD1 ? d1Aufrufe.length > 0 : d1Aufrufe.length === 0, sollD1 ? `Gegenprobe ${pfad}: bucht nach D1` : `${pfad}: kein D1-Aufruf, auch nach 501 Anfragen und 11 min`, d1Aufrufe)
  }
}

if (fehler) {
  console.log(`${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
console.log('Alle Prüfungen grün.')
