/**
 * **Eine gewählte Prime-Karte bleibt erledigt, auch nach Übernahme und neuem Prüfstand** (06.12.2026).
 *
 * Anlass (Daniel): „ich hab gestern erst alles gemeldet, warum sind schon wieder soviele einträge auf der liste?" und
 * „laufstatus app sagt nur 5 offen für amazon, obwohl es 36 sind". `gemeldeteSeiten` hat die Zeitgrenze `gemeldet_am >
 * erzeugtAm` (Absicht, Touken Ranbu); für Karten gilt `gemeldeteKarten` ohne Grenze. Der Laufstatus bekommt sie als `karten`.
 *
 * Kreislauf mit echter SQLite-Datenbank (`node:sqlite`, im Speicher, nie die echte D1): Meldung → Übernahme (uebernommen = 1)
 * → neuer Prüfstand → `?zaehlen=1` und `?stand=1`-Rechnung.
 *
 * Aufruf: `npx tsx tools/worker-karten-erledigt.test.ts`
 */
import { DatabaseSync } from 'node:sqlite'
import { gemeldeteKarten, zaehleOffenePruefungen } from '../worker/src/pruefung-zaehlen.ts'
import { offeneKarten, rechneAnbieter, type Gemeldet } from '../worker/src/pruefung-stand-anbieter.ts'

let fehler = 0
const pruefe = (bedingung: boolean, text: string) => {
  console.log(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}`)
  if (!bedingung) fehler++
}

const SUCHE = 'https://www.amazon.de/s?k=Black%20Butler&i=instant-video'
const KARTEN = ['B0BYY9NN5D', 'B0B8TN9LSJ', 'B0FVDZ286F']
const ERZEUGT = '2026-12-06T04:43:00.000Z'

/** Eine D1-Attrappe über SQLite: `prepare(sql).bind(...).all()`. Zählt die Abfragen, damit „keine Abfrage ohne Erwartung" prüfbar ist. */
function datenbank() {
  const db = new DatabaseSync(':memory:')
  db.exec(`CREATE TABLE pruefung (plattform TEXT, url TEXT, folge_nr INTEGER, staffel INTEGER, such_url TEXT, seiten_kennung TEXT,
    gemeldet_am TEXT, uebernommen INTEGER DEFAULT 0, befund TEXT);
    CREATE INDEX pruefung_gemeldet ON pruefung (gemeldet_am, plattform, url, staffel);
    CREATE INDEX pruefung_seite ON pruefung (seiten_kennung) WHERE seiten_kennung IS NOT NULL;
    CREATE TABLE such_erwartung (such_url TEXT PRIMARY KEY, kennungen TEXT NOT NULL, gesetzt_am TEXT NOT NULL);`)
  const abfragen: string[] = []
  /** Tabellen, die dieser Test nicht anlegt (Titelzeilen u. a.), sind leer. */
  const lies = (sql: string, bindungen: unknown[]) => {
    try {
      return db.prepare(sql).all(...(bindungen as never[]))
    } catch (e) {
      if (/no such (table|column)/.test(String(e))) return []
      throw e
    }
  }
  const env = {
    DB: {
      prepare: (sql: string) => {
        abfragen.push(sql)
        let bindungen: unknown[] = []
        const a = { bind: (...b: unknown[]) => ((bindungen = b), a), all: async () => ({ results: lies(sql, bindungen) }) }
        return a
      },
    },
    SITE_URL: 'https://attrappe.test/',
  } as never
  return { db, env, abfragen }
}
/** Meldung am 05.12. 14:40 Z, übernommen: steht im Datensatz, liegt vor dem Prüfstand. */
const melde = (db: DatabaseSync, kennung: string, am = '2026-12-05T14:40:00.000Z', uebernommen = 1) =>
  db.prepare("INSERT INTO pruefung (plattform, url, such_url, seiten_kennung, gemeldet_am, uebernommen, befund) VALUES ('primevideo', ?, ?, ?, ?, ?, 'x')").run(`https://www.amazon.de/dp/${kennung}`, SUCHE, kennung, am, uebernommen)

console.log('gemeldeteKarten: ohne Zeitgrenze, nur erwartete Kennungen')
{
  const { db, env, abfragen } = datenbank()
  melde(db, KARTEN[0])
  melde(db, KARTEN[1])
  melde(db, 'B0FREMD000') // gemeldet, aber nicht erwartet
  const erwartungen = { [SUCHE]: KARTEN }
  pruefe(JSON.stringify((await gemeldeteKarten(env, erwartungen)).sort()) === JSON.stringify([KARTEN[1], KARTEN[0]].sort()), 'zwei von drei Karten: genau die gemeldeten, auch die übernommenen und alten')
  pruefe(!(await gemeldeteKarten(env, erwartungen)).includes('B0FREMD000'), 'fremde Kennung ohne Erwartung fehlt')
  const vorher = abfragen.length
  pruefe((await gemeldeteKarten(env, {})).length === 0 && abfragen.length === vorher, 'ohne Erwartungen: leer und keine Abfrage')
  const plan = db.prepare('EXPLAIN QUERY PLAN SELECT DISTINCT seiten_kennung FROM pruefung WHERE seiten_kennung IN (SELECT value FROM json_each(?1))').all('["a"]').map((r) => String(r.detail)).join(' | ')
  pruefe(/SEARCH pruefung USING (COVERING )?INDEX pruefung_seite/.test(plan), `Plan: Indexsuche statt Durchlauf (${plan})`)
}

console.log('Kreislauf: Meldung → Übernahme → neuer Prüfstand → ?zaehlen=1')
{
  const { db, env } = datenbank()
  db.prepare('INSERT INTO such_erwartung VALUES (?1, ?2, ?3)').run(SUCHE, JSON.stringify(KARTEN), '2026-12-05T14:30:00Z')
  globalThis.fetch = (async () => new Response(JSON.stringify({ erzeugtAm: ERZEUGT }))) as typeof fetch
  const antwort = (b: unknown) => new Response(JSON.stringify(b))
  const hole = async (q: string) => (await (await zaehleOffenePruefungen({ request: new Request(`https://worker.test/pruefung?${q}`) as never, env, antwort })).json()) as Record<string, string[]>
  pruefe((await hole('zaehlen=1')).gemeldeteKarten.length === 0, 'vor der Meldung: keine Karte gemeldet')
  for (const k of KARTEN) melde(db, k)
  const nach = await hole('zaehlen=1')
  pruefe(nach.gemeldeteSeiten.length === 0, 'neuer Prüfstand: gemeldeteSeiten kennt sie nicht mehr (Zeitgrenze bleibt, Touken Ranbu)')
  pruefe(KARTEN.every((k) => nach.gemeldeteKarten.includes(k)), 'gemeldeteKarten führt alle drei trotzdem')
  const mit = await hole('zaehlen=1&nummern=1')
  pruefe(JSON.stringify(mit.gemeldeteKarten) === JSON.stringify(nach.gemeldeteKarten), 'mit nummern=1 dasselbe Feld (Obermenge)')
}

console.log('?stand=1: Feld karten je Anbieter')
{
  const erwartungen = { [SUCHE]: KARTEN, 'https://www.amazon.de/s?k=Zwei': ['B0ZWEI0001'] }
  const roh = (plattform: string) => ({ name: plattform, plattform, offen: 2, gesamt: 5, gemeldet: 0, ziele: [{ url: 'https://x/1', titel: 'A' }, { url: 'https://x/2', titel: 'B' }], suchAdressen: [SUCHE] })
  const leer = { unterwegs: new Map(), seitPruefstand: new Map(), staffeln: new Map(), wartendeStaffeln: new Map() }
  const gemeldet = (gemeldetKarten: string[]): Gemeldet => ({ ...leer, erwartet: new Set(Object.keys(erwartungen)), karten: { erwartungen, gemeldet: new Set(gemeldetKarten) } })
  pruefe(offeneKarten(gemeldet([]).karten) === 4, 'vier erwartete Karten, keine gemeldet: 4 offen')
  const a = rechneAnbieter(roh('primevideo'), gemeldet([KARTEN[0], KARTEN[1]]))
  pruefe(a.karten === 2, 'zwei gemeldet: karten = 2')
  pruefe(a.titel === 2, 'titel bleibt die Zahl der offenen Titelseiten (unverändert)')
  pruefe(rechneAnbieter(roh('primevideo'), gemeldet([...KARTEN, 'B0ZWEI0001'])).karten === 0, 'alle gemeldet: karten = 0')
  pruefe(rechneAnbieter(roh('netflix'), gemeldet([])).karten === 0, 'andere Anbieter: karten = 0')
  pruefe(rechneAnbieter(roh('primevideo'), leer).karten === 0, 'ohne Auskunft (kein karten-Feld): 0, kein Absturz')
}

if (fehler) {
  console.log(`${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('Gewählte Karten bleiben erledigt; karten im Stand.')
