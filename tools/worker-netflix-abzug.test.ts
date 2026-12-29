/**
 * **Der Worker nimmt den Netflix-Abzug ohne Staffel an und lässt alles andere, wie es war** (Issue 8582, `worker/src/netflix-abzug.ts`).
 *
 * Geprüft über die echte Route und die echte Datenbank (Migrationen des Workers, SQLite):
 * - zwei Staffeln mit denselben Folgennummern bleiben beide stehen, jede Angabe unverändert;
 * - 2 geschriebene Zeilen beim ersten Mal (hier zählt die Attrappe ohne Index: 1), 1 je Änderung, 0 bei gleichem Inhalt;
 * - eine kürzere Ladung löscht keine Folge und keinen Ton;
 * - einzelne Meldungen, ihre Auszüge und Ids sind mit und ohne Abzug dieselben;
 * - ein vollständiger Abzug deckt sein Ziel in der Prüfliste, ein unvollständiger nicht; Löschen einer Adresse nimmt ihn mit.
 *
 * Aufruf: `npx tsx tools/worker-netflix-abzug.test.ts`
 */
import { handlePruefung } from '../worker/src/pruefung.ts'
import { gedeckteZiele } from '../worker/src/pruefung-gedeckt.ts'
import { lies, loesche, neueDatenbank, post, stand, umgebung, zahl, zaehlerStimmen } from './worker-titelzeile-hilfe.ts'

let fehler = 0
const gleich = (was: string, ist: unknown, soll: unknown) => {
  const [i, s] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (i !== s) fehler++
  console.log(i === s ? `  ok   ${was}` : `  FEHL ${was}: ${i} statt ${s}`)
}
const warnungen: string[] = []
console.error = () => {}
console.warn = (...a: unknown[]) => void warnungen.push(a.join(' '))

const URL_ = 'https://www.netflix.com/title/80227705'
type Folge = { id: string; nr: number; titel: string | null; sprachen: string[] | null; ton: string | null; vorhanden?: string; text?: string; felder?: unknown }
type Staffel = { seasonId: string; ueberschrift: string | null; folgen: Folge[]; am?: string }
type Abzug = { form: number; reihe: string; menue: unknown[]; menueLaenge: number; staffeln: Staffel[]; am?: string; gekuerzt?: boolean; staffel: null; serientitel: string | null; titelId: number | null; version?: string }

const folgen = (s: number, n: number): Folge[] =>
  Array.from({ length: n }, (_, i) => ({ id: String(900000 + s * 100 + i), nr: i + 1, titel: `S${s} Folge ${i + 1}`, text: 'Beschreibung', sprachen: ['de|Deutsch'], ton: i ? 'angenommen' : 'gemessen', felder: { runtimeSec: 660, 'contextualSynopsis.text': 'Beschreibung' } }))
const abzug = (mehr: Partial<Abzug> = {}): Abzug => ({
  form: 1,
  reihe: '80227705',
  serientitel: 'Pettersson und Findus',
  titelId: null,
  staffel: null,
  menue: [{ pos: 1, text: 'Pettersson und Findus, Staffel 1  (13 Folgen)', folgen: 13 }, { pos: 2, text: 'Pettersson und Findus, Staffel 2  (13 Folgen)', folgen: 13 }],
  menueLaenge: 2,
  staffeln: [1, 2].map((s) => ({ seasonId: `70${s}`, ueberschrift: `Pettersson und Findus, Staffel ${s}`, folgen: folgen(s, 13) })),
  version: '4.40.0',
  ...mehr,
})

function welt() {
  const db = neueDatenbank()
  const h: { geschrieben: number; vorUpdate?: () => void } = { geschrieben: 0 }
  const env = umgebung(db, h, 'disneyplus,netflix')
  const zaehle = () => zahl(db, 'SELECT COALESCE(SUM(version), 0) AS n FROM titel_zeile')
  return {
    db,
    env,
    h,
    /** Antwort, Status und wie viele Titelzeilen die Anfrage geschrieben hat (`version` zählt jede Änderung). */
    sende: async (body: unknown) => {
      const vorher = zaehle()
      const r = await handlePruefung(post(body), env)
      return { status: r.status, inhalt: (await r.json()) as Record<string, unknown>, zeilen: zaehle() - vorher }
    },
    schicke: async (a: unknown, url = URL_) => await handlePruefung(post({ plattform: 'netflix', url, abzug: a }), env).then(async (r): Promise<Record<string, unknown>> => ({ status: r.status, ...((await r.json()) as object) })),
    abzuege: async (suche = '') => (await lies(env, `abzug=1${suche}`)) as { abzuege: Abzug[]; weiter: string | null },
    stelleZurueck: (am: string) => {
      const z = db.prepare("SELECT daten FROM titel_zeile WHERE plattform = 'netflix-abzug'").get() as { daten: string }
      const d = JSON.parse(z.daten) as { a: Abzug }
      d.a.am = am
      db.prepare("UPDATE titel_zeile SET daten = ?, gemeldet_am = ? WHERE plattform = 'netflix-abzug'").run(JSON.stringify(d), am)
    },
  }
}
const ohneZeit = (a: Abzug) => ({ ...a, am: undefined, staffeln: a.staffeln.map((s) => ({ ...s, am: undefined })) })

console.log('Annehmen: zwei Staffeln zu 13 Folgen, beide ohne Staffelnummer')
{
  const w = welt()
  const erste = await w.sende({ plattform: 'netflix', url: URL_, abzug: abzug() })
  gleich('angenommen, eine Titelzeile geschrieben', [erste.status, erste.inhalt, erste.zeilen], [200, { ok: true, abzug: '80227705' }, 1])
  const { abzuege, weiter } = await w.abzuege()
  gleich('unverändert wieder da, samt Beschreibung und Feldern', abzuege.map(ohneZeit), [ohneZeit(abzug())])
  gleich('eine Seite', weiter, null)
  gleich('jede Staffel und der Abzug tragen den Zeitpunkt', [abzuege[0]!.staffeln.every((s) => /^\d{4}-/.test(s.am ?? '')), /^\d{4}-/.test(abzuege[0]!.am ?? '')], [true, true])
  const noch = await w.sende({ plattform: 'netflix', url: `${URL_}?s=1`, abzug: abzug({ version: '4.41.0' }) })
  gleich('gleicher Inhalt am selben Tag: nichts geschrieben, auch bei neuer Version', [noch.inhalt, noch.zeilen], [{ ok: true, abzug: '80227705', unveraendert: true }, 0])
  const anders = abzug()
  anders.staffeln[1]!.folgen[4]!.titel = 'Neuer Name'
  gleich('eine geänderte Folge: eine Zeile', (await w.sende({ plattform: 'netflix', url: URL_, abzug: anders })).zeilen, 1)
  gleich('und nur sie ist anders', (await w.abzuege()).abzuege[0]!.staffeln.map((s) => s.folgen[4]!.titel), ['S1 Folge 5', 'Neuer Name'])
  gleich('keine Folge in den Auszügen des Baus, die Zähler stimmen', [((await lies(w.env, '')) as { pruefungen: unknown[] }).pruefungen, ((await lies(w.env, 'rohfolgen=1&alle=1')) as { folgen: unknown[] }).folgen, zaehlerStimmen(w.db)], [[], [], true])
  gleich('im Stapel ebenso', ((await w.sende({ stapel: [{ plattform: 'netflix', url: 'https://www.netflix.com/title/900', abzug: abzug() }] })).inhalt.ergebnisse as { ok: boolean }[]).map((e) => e.ok), [true])
  gleich('neben Unbrauchbarem im Stapel', ((await w.sende({ stapel: [null, { plattform: 'netflix' }, { plattform: 'netflix', url: 'https://www.netflix.com/title/900', abzug: abzug() }] })).inhalt.ergebnisse as { ok: boolean }[]).map((e) => e.ok), [false, false, true])
  gleich('die Kennung kommt aus der Adresse', (await w.abzuege()).abzuege.map((a) => a.reihe), ['80227705', '900'])
}

console.log('Gleicher Inhalt an einem anderen Tag oder vor dem Listenbau: nur der Zeitpunkt')
{
  const w = welt()
  await w.schicke(abzug())
  w.stelleZurueck('2026-01-02T10:00:00Z')
  await w.schicke(abzug())
  const am = (await w.abzuege()).abzuege[0]!.am!
  gleich('aufgefrischt', am > '2026-01-02T10:00:00Z', true)
  stand.erzeugtAm = '2999-01-01T00:00:00.000Z'
  gleich('älter als der Listenbau: noch einmal', (await w.schicke(abzug())).unveraendert, undefined)
  stand.erzeugtAm = '2020-01-02T00:00:00.000Z'
  gleich('jünger: unverändert', (await w.schicke(abzug())).unveraendert, true)
  stand.erzeugtAm = (await w.abzuege()).abzuege[0]!.am!
  gleich('genau so alt: unverändert', (await w.schicke(abzug())).unveraendert, true)
  stand.erzeugtAm = '2020-01-02T00:00:00.000Z'
}

console.log('Eine kürzere Ladung nimmt nichts weg')
{
  const w = welt()
  await w.schicke(abzug())
  const kurz = abzug({ menue: [], menueLaenge: 0, serientitel: null, staffeln: [{ seasonId: '702', ueberschrift: null, folgen: folgen(2, 3).map((f) => ({ ...f, sprachen: null, ton: null })) }] })
  await w.schicke(kurz)
  const [a] = (await w.abzuege()).abzuege
  gleich('Staffel 1 bleibt, Staffel 2 behält 13 Folgen', a!.staffeln.map((s) => [s.seasonId, s.folgen.length]).sort(), [['701', 13], ['702', 13]])
  gleich('Ton, Überschrift, Menü und Name bleiben', [a!.staffeln[0]!.folgen[0]!.ton, a!.staffeln[0]!.folgen[0]!.sprachen, a!.staffeln[0]!.ueberschrift, a!.menueLaenge, a!.menue.length, a!.serientitel], ['gemessen', ['de|Deutsch'], 'Pettersson und Findus, Staffel 2', 2, 2, 'Pettersson und Findus'])
  await w.schicke(abzug({ staffeln: [{ seasonId: '702', ueberschrift: 'x', folgen: folgen(3, 13) }] }))
  gleich('eine gleich lange Ladung mit neuen Kennungen ersetzt die Staffel', (await w.abzuege()).abzuege[0]!.staffeln.find((s) => s.seasonId === '702')!.folgen.map((f) => f.id).join(), folgen(3, 13).map((f) => f.id).join())
}

console.log('Was kein Abzug ist, bekommt 400 mit Grund')
{
  const w = welt()
  const grund = async (a: unknown, url?: string) => { const r = await w.schicke(a, url); return [r.status, r.error] }
  gleich('fremde Adresse', await grund(abzug(), 'https://www.netflix.com/browse'), [400, 'abzug braucht plattform netflix und eine Titeladresse'])
  gleich('anderer Anbieter', (await w.sende({ plattform: 'disneyplus', url: URL_, abzug: abzug() })).status, 400)
  gleich('kein Objekt', [await grund(null), await grund([abzug()]), await grund('x')], Array(3).fill([400, 'abzug ist kein Objekt']))
  gleich('andere Form', await grund(abzug({ form: 2 })), [400, 'abzug.form muss 1 sein'])
  gleich('Menü ohne Position', await grund(abzug({ menue: [{ text: 'Staffel 1' }] })), [400, 'abzug.menue fehlt oder ist unlesbar'])
  gleich('keine Staffel', await grund(abzug({ staffeln: [] })), [400, 'abzug ohne Staffeln'])
  const kaputt = [null, { seasonId: '1', folgen: [] }, { seasonId: 1, folgen: folgen(1, 1) }, { seasonId: '1' }, { seasonId: '1', folgen: { length: 1 } }]
  for (const s of kaputt) gleich(`Staffel ${JSON.stringify(s)?.slice(0, 40)}`, await grund(abzug({ staffeln: [s as never] })), [400, 'abzug.staffeln braucht je Eintrag seasonId und folgen'])
  gleich('seasonId doppelt', await grund(abzug({ staffeln: [abzug().staffeln[0]!, abzug().staffeln[0]!] })), [400, 'abzug nennt seasonId 701 doppelt'])
  gleich('Folge ohne Kennung', await grund(abzug({ staffeln: [{ seasonId: '1', ueberschrift: null, folgen: [{ ...folgen(1, 1)[0]!, id: '' }] }] })), [400, 'abzug: Folge ohne Kennung in seasonId 1'])
  gleich('nichts davon ist gespeichert', zahl(w.db, 'SELECT COUNT(*) AS n FROM titel_zeile'), 0)
}

console.log('Zusammenstoß und Nachricht an die Anzeige')
{
  const w = welt()
  await w.schicke(abzug())
  const anders = abzug({ menue: [{ pos: 1, text: 'Staffel 1', folgen: 13 }, { pos: 2, text: 'Staffel 2', folgen: 13 }] })
  w.h.vorUpdate = () => void w.db.exec('UPDATE titel_zeile SET version = version + 1')
  gleich('immer jemand dazwischen: 503, bitte wiederholen', await w.schicke(anders), { status: 503, error: 'Titelzeile gerade belegt, bitte wiederholen' })
  w.h.vorUpdate = undefined
  const gesendet: unknown[] = []
  const wartet: Promise<unknown>[] = []
  const kanal = { idFromName: () => 'status', get: () => ({ fetch: async (_: string, r: { body: string }) => void gesendet.push(JSON.parse(r.body)) }) }
  const sql: string[] = []
  const db = (w.env as { DB: { prepare: (s: string) => unknown } }).DB
  const env = { ...(w.env as object), EREIGNISSE: kanal, DB: { ...db, prepare: (s: string) => (sql.push(s), db.prepare(s)) } } as never
  const ctx = { waitUntil: (p: Promise<unknown>) => void wartet.push(p) } as never
  const r = await handlePruefung(post({ plattform: 'netflix', url: URL_, abzug: anders }), env, ctx)
  await Promise.all(wartet)
  gleich('nur das Menü ist neu: geschrieben, die Anzeige erfährt es', [(await r.json()) as object, gesendet.map((g) => ({ ...(g as object), zeit: 0 }))], [{ ok: true, abzug: '80227705' }, [{ typ: 'pruefung', plattform: 'netflix', zeit: 0 }]])
  gleich('ohne eine Abfrage auf `pruefung`', sql.filter((s) => /FROM pruefung/.test(s)), [])
  await handlePruefung(post({ stapel: [{ plattform: 'netflix', url: URL_, abzug: abzug() }] }), env)
  gleich('im Stapel ebenso', sql.filter((s) => /FROM pruefung/.test(s)), [])
}

console.log('Seitenweise und ab einem Zeitpunkt')
{
  const w = welt()
  for (let i = 0; i < 12; i++) await w.schicke(abzug({ staffeln: [{ seasonId: '1', ueberschrift: null, folgen: folgen(1, 1) }] }), `https://www.netflix.com/title/${8000 + i}`)
  const erste = await w.abzuege()
  const zweite = await w.abzuege(`&nach=${encodeURIComponent(erste.weiter ?? '')}`)
  gleich('zehn, dann zwei, keiner doppelt', [erste.abzuege.length, zweite.abzuege.length, zweite.weiter, new Set([...erste.abzuege, ...zweite.abzuege].map((a) => a.reihe)).size], [10, 2, null, 12])
  gleich('nur ab `seit`', (await w.abzuege('&seit=2999-01-01')).abzuege.length, 0)
  const ohneToken = await handlePruefung(new Request('https://worker.test/pruefung?abzug=1'), w.env)
  gleich('ohne Token verschlossen', ohneToken.status, 403)
}

console.log('Zu groß für eine D1-Zeile: ohne Beschreibung und Felder, mit Vermerk')
{
  const w = welt()
  const gross = abzug()
  for (const s of gross.staffeln) for (const f of s.folgen) f.text = 'ü'.repeat(40_000)
  gross.staffeln[1]!.folgen[2]!.vorhanden = 'nein'
  warnungen.length = 0
  gleich('angenommen', (await w.schicke(gross)).ok, true)
  gleich('im Protokoll', warnungen.filter((x) => /^Netflix-Abzug 80227705: \d{7} Byte/.test(x)).length, 1)
  const [a] = (await w.abzuege()).abzuege
  gleich('gesperrte Folgen bleiben gesperrt', a!.staffeln[1]!.folgen.map((f) => f.vorhanden ?? '-').join(''), '--nein----------')
  gleich('alle Folgen mit Titel und Ton, gekürzt vermerkt', [a!.gekuerzt, a!.staffeln.map((s) => s.folgen.length), a!.staffeln[0]!.folgen[0]], [true, [13, 13], { id: '900100', nr: 1, titel: 'S1 Folge 1', sprachen: ['de|Deutsch'], ton: 'gemessen' }])
}

console.log('Einzelne Meldungen: mit und ohne Abzug dasselbe')
{
  const meldung = (s: number, nr: number) => ({ plattform: 'netflix', url: URL_, sprachen: ['de|Deutsch'], vorhanden: 'ja', ton_de: 'ja', art: 'gemessen', folge: String(900000 + s * 100 + nr), folge_nr: nr, staffel: null, rohfolgen: [{ gti: String(900000 + s * 100 + nr), nummer: nr, titel: `S${s} Karte ${nr}` }] })
  const sicht = async (mitAbzug: boolean) => {
    const w = welt()
    w.db.exec("INSERT INTO pruefung (plattform, url, befund, gemeldet_am) VALUES ('netflix', 'https://www.netflix.com/title/900', 'dub', '2026-01-01T00:00:00Z')")
    for (const s of [1, 2]) for (const nr of [1, 2, 3]) await w.sende(meldung(s, nr))
    if (mitAbzug) {
      await w.schicke(abzug())
      await w.schicke(abzug(), 'https://www.netflix.com/title/900')
    }
    const zeilen = async (suche: string, feld: string) => ((await lies(w.env, suche))[feld] as Record<string, unknown>[]).map(({ gemeldet_am: _, ...z }) => z)
    const zaehlen = (await lies(w.env, 'zaehlen=1')) as { gemeldet: string[] }
    return { offen: await zeilen('', 'pruefungen'), alle: await zeilen('alle=1', 'pruefungen'), roh: await zeilen('rohfolgen=1', 'folgen'), rohAlle: await zeilen('rohfolgen=1&alle=1', 'folgen'), gemeldet: zaehlen.gemeldet }
  }
  const [ohne, mit] = [await sicht(false), await sicht(true)]
  gleich('sechs Folgen und die Altzeile', [ohne.offen.length, ohne.roh.length], [7, 6])
  gleich('alle Auszüge gleich, Zeichen für Zeichen', mit, ohne)
}

console.log('Prüfliste: gedeckt, sobald der Abzug samt Ton vollständig ist')
{
  const offen = async (a: Abzug | null, ziel: Record<string, unknown> = {}, meldungen: [staffel: number | null, nr: number | null][] = [], am = '') => {
    const w = welt()
    if (a) await w.schicke(a)
    if (am) w.stelleZurueck(am)
    for (const [staffel, nr] of meldungen) await w.sende({ plattform: 'netflix', url: URL_, vorhanden: 'ja', ton_de: 'ja', art: 'gemessen', staffel, folge_nr: nr, folge: `9${staffel}${nr}` })
    stand.anbieter = [{ name: 'Netflix', plattform: 'netflix', offen: 1, gesamt: 9, gemeldet: 0, ziele: [{ url: URL_, titel: 'Pettersson und Findus', staffeln: [1, 2], ...ziel }] }]
    const r = (await lies(w.env, 'stand=1')) as { anbieter: { ziele: unknown[] }[] }
    stand.anbieter = []
    return r.anbieter[0]!.ziele.length
  }
  const aendere = (tu: (a: Abzug) => void) => { const a = abzug(); tu(a); return a }
  gleich('ohne Abzug offen', await offen(null), 1)
  gleich('vollständig: nicht mehr in der Liste, obwohl keine Staffel zugeordnet ist', await offen(abzug()), 0)
  gleich('eine Folge ohne Ton: bleibt', await offen(aendere((a) => { a.staffeln[1]!.folgen[6]!.sprachen = null })), 1)
  gleich('eine gesperrte Folge ohne Ton: gedeckt', await offen(aendere((a) => { Object.assign(a.staffeln[1]!.folgen[6]!, { sprachen: null, ton: null, vorhanden: 'nein' }) })), 0)
  gleich('eine Staffel fehlt: bleibt', await offen(aendere((a) => { a.staffeln.pop() })), 1)
  gleich('Folgen fehlen: bleibt', await offen(aendere((a) => { a.staffeln[0]!.folgen.pop() })), 1)
  gleich('Menü nicht ganz gelesen: bleibt', await offen(aendere((a) => { a.menue.pop() })), 1)
  gleich('eine Staffel fehlt, das Menü nennt keine Zahlen: bleibt', await offen(aendere((a) => { for (const e of a.menue as { folgen: null }[]) e.folgen = null; a.staffeln.pop() })), 1)
  gleich('eine alte Staffel mehr als im Menü: gedeckt', await offen(aendere((a) => { a.staffeln.push({ seasonId: '700', ueberschrift: null, folgen: folgen(7, 1) }) })), 0)
  gleich('Menüeintrag ohne Folgenzahl: die geladenen Folgen zählen', await offen(aendere((a) => { (a.menue[0] as { folgen: null }).folgen = null })), 0)
  gleich('ohne Menü: eine Staffel genügt', await offen(aendere((a) => { a.menue = []; a.menueLaenge = 0; a.staffeln.pop() })), 0)
  gleich('Wiedervorlage nach dem Abzug: bleibt', await offen(abzug(), { seit: '2999-01-01' }), 1)
  gleich('… mit demselben Zeitpunkt: gedeckt', await offen(abzug(), { seit: '2026-01-02T10:00:00Z' }, [], '2026-01-02T10:00:00Z'), 0)
  /* Nach dem Listenbau zählt jede Meldung ohnehin als angekommen; hier geht es um die davor. */
  stand.erzeugtAm = '2999-01-01T00:00:00.000Z'
  gleich('einzelne Meldungen decken wie bisher: jede offene Staffel eine', [await offen(null, {}, [[1, 4], [2, 1]]), await offen(null, {}, [[1, 4]]), await offen(null, { staffeln: [1] }, [[null, 3]]), await offen(null, { seit: '2999-01-01' }, [[1, 4], [2, 1]]), await offen(null, { seit: '2020-01-01' }, [[1, 4], [2, 1]])], [0, 1, 0, 1, 0])
  stand.erzeugtAm = '2020-01-02T00:00:00.000Z'
  const w = welt()
  await w.sende({ plattform: 'netflix', url: URL_, vorhanden: 'ja', ton_de: 'ja', art: 'gemessen', staffel: 1, folge_nr: null, folge: '91' })
  gleich('eine Meldung ohne Folgennummer deckt keine Staffel', [...(await gedeckteZiele(w.env, [{ url: URL_, staffeln: [1] }]))], [])
  await w.sende({ plattform: 'netflix', url: URL_, vorhanden: 'ja', ton_de: 'ja', art: 'gemessen', staffel: 1, folge_nr: 4, folge: '94' })
  gleich('mit Nummer schon, wenn sie nach der Wiedervorlage kam', [...(await gedeckteZiele(w.env, [{ url: URL_, staffeln: [1], seit: '2020-01-01' }]))], [URL_])
}

console.log('Löschen')
{
  const w = welt()
  await w.schicke(abzug())
  await w.schicke(abzug(), 'https://www.netflix.com/title/900')
  await w.sende({ plattform: 'netflix', url: URL_, vorhanden: 'ja', ton_de: 'ja', art: 'gemessen', staffel: 1, folge_nr: 1, folge: '900101' })
  await handlePruefung(loesche({ url: URL_ }), w.env)
  gleich('die Adresse nimmt Folgen und Abzug mit, den anderen Abzug nicht', w.db.prepare('SELECT url FROM titel_zeile').all().map((z) => z.url), ['netflix-abzug:900'])
}

if (fehler) {
  console.log(`\nFEHL worker-netflix-abzug: ${fehler}`)
  process.exit(1)
}
console.log('\nworker-netflix-abzug: alles in Ordnung')
