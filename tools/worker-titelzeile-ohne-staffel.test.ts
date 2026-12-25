/**
 * **Zwei Folgen ohne Staffel ersetzen sich nicht** (25.12.2026). Netflix nannte im Player keine Staffel mehr; zwei Staffeln zu je
 * zwölf Folgen (80175351) kamen beide als `staffel: null, folge_nr: 1 … 12` an, und die zweite überschrieb die erste.
 *
 * Geprüft über die echte Route und die echte Sicht `pruefung_titel` (Migrationen des Workers, SQLite):
 * - beide Staffeln bleiben stehen, einzeln wie im Stapel, jede Folge mit eigener Id;
 * - Abhaken und Löschen treffen nur die gemeinte Folge, auch mit einer Id von vor einer Änderung;
 * - eine Meldung ohne Folgenkennung ersetzt nichts, wenn mehrere in Frage kommen; bei genau einer bleibt es beim Ersetzen;
 * - mit Staffel entscheidet weiter Staffel und Nummer.
 *
 * Aufruf: `npx tsx tools/worker-titelzeile-ohne-staffel.test.ts`
 */
import { handlePruefung } from '../worker/src/pruefung.ts'
import { eintragsId, FASSUNG, leereDaten, setzeEin, type Eintrag, type TitelDaten } from '../worker/src/titelzeile-format.ts'
import { fuehreZusammen } from './worker-titelzeile-einspielen-bau.ts'
import { lies, loesche, neueDatenbank, post, umgebung, zaehlerStimmen } from './worker-titelzeile-hilfe.ts'

let fehler = 0
const pruefe = (bedingung: boolean, text: string) => {
  console.log(`  ${bedingung ? 'ok  ' : 'FEHL'} ${text}`)
  if (!bedingung) fehler++
}
console.error = () => {}
console.warn = () => {}

const URL_ = 'https://www.netflix.com/title/80175351'
type Zeile = { id: number; folge: string; folge_nr: number; staffel: number | null; ton_de: string }

/** Folge `nr` der Netflix-Staffel `s` (Kennung `90<s>0<nr>`), wie die Randprobe sie meldet. */
const folge = (s: number, nr: number, mehr: Record<string, unknown> = {}) => {
  const kennung = String(900000 + s * 1000 + nr)
  return {
    plattform: 'netflix',
    url: URL_,
    sprachen: ['de|Deutsch'],
    vorhanden: 'ja',
    ton_de: 'ja',
    art: 'gemessen',
    folge: kennung,
    folge_nr: nr,
    staffel: null,
    rohfolgen: [{ gti: kennung, nummer: nr, titel: `S${s} Karte ${nr}`, vorhanden: 'ja', ton_de: 'ja' }],
    ...mehr,
  }
}
const staffel = (s: number, von = 1, bis = 12) => Array.from({ length: bis - von + 1 }, (_, i) => folge(s, von + i))
const kennungen = (zeilen: Zeile[]) => zeilen.map((z) => z.folge).sort().join()

function welt() {
  const db = neueDatenbank()
  const env = umgebung(db, { geschrieben: 0 }, 'disneyplus,netflix')
  return {
    db,
    env,
    sende: (body: unknown) => handlePruefung(post(body), env),
    offen: async () => ((await lies(env, '')) as { pruefungen: Zeile[] }).pruefungen,
    alle: () => db.prepare('SELECT id, folge, folge_nr, staffel, ton_de FROM pruefung_titel').all() as unknown as Zeile[],
    auszug: async () => ((await lies(env, 'alle=1&nach=0')) as { pruefungen: Zeile[] }).pruefungen,
    paare: async () => ((await lies(env, `gemeldet=${encodeURIComponent(URL_)}`)) as { paare: { folge: string; staffelBekannt: boolean }[] }).paare,
  }
}

console.log('Zwei Staffeln zu zwölf Folgen, beide ohne Staffelangabe')
{
  const w = welt()
  const soll = kennungen([...staffel(1), ...staffel(2)] as unknown as Zeile[])
  for (const s of [1, 2]) for (const [von, bis] of [[1, 10], [11, 12]] as const) await w.sende({ stapel: staffel(s, von, bis) })
  const offen = await w.offen()
  pruefe(offen.length === 24 && kennungen(offen) === soll, `Stapel: alle 24 Folgen stehen da (${offen.length})`)
  pruefe(new Set(offen.map((z) => z.id)).size === 24, `jede Folge hat eine eigene Id (${new Set(offen.map((z) => z.id)).size})`)
  pruefe((await w.auszug()).length === 24 && zaehlerStimmen(w.db), 'der seitenweise Auszug zeigt sie auch, die Zähler stimmen')
  const paare = await w.paare()
  pruefe(paare.length === 24 && paare.every((p) => p.staffelBekannt === false), `die Erweiterung bekommt alle 24 zurück, Staffel unbekannt (${paare.length})`)
  await w.sende({ stapel: staffel(2, 1, 10) })
  pruefe((await w.offen()).length === 24, 'dieselbe Staffel noch einmal gemeldet: keine Dublette')
}

console.log('Einzeln gemeldet, abgehakt, geändert, gelöscht')
{
  const w = welt()
  for (const s of [1, 2, 3]) await w.sende(folge(s, 5))
  const id = (s: number) => w.alle().find((z) => z.folge === String(900005 + s * 1000))?.id ?? 0
  const alteIds = [id(1), id(2), id(3)]
  pruefe(new Set(alteIds).size === 3, `drei Folgen 5, drei Ids (${alteIds.join()})`)
  await w.sende({ uebernommen: [alteIds[1]] })
  pruefe(kennungen(await w.offen()) === '901005,903005', `Abhaken trifft nur die gemeinte Folge (${kennungen(await w.offen())})`)
  for (const s of [1, 3]) await w.sende(folge(s, 5, { ton_de: 'nein' }))
  const nachher = w.alle()
  pruefe(nachher.filter((z) => z.ton_de === 'nein').map((z) => z.folge).sort().join() === '901005,903005' && nachher.length === 3, 'eine Änderung ändert nur ihre Folge')
  await w.sende({ uebernommen: [...alteIds] })
  pruefe(kennungen(await w.offen()) === '901005,903005', `eine Id von vor der Änderung hakt keine andere Folge ab (${kennungen(await w.offen())})`)
  await handlePruefung(loesche({ ids: [id(3)] }), w.env)
  pruefe(kennungen(w.alle()) === '901005,902005', `Löschen nach Id trifft nur die gemeinte Folge (${kennungen(w.alle())})`)
}

console.log('Unverändert an einem neuen Tag: nur die gemeinte Folge wird aufgefrischt')
{
  const w = welt()
  for (const s of [1, 2]) await w.sende(folge(s, 5, { titel: 'Kakegurui' }))
  await w.sende({ uebernommen: (await w.offen()).map((z) => z.id) })
  const zeile = w.db.prepare('SELECT daten FROM titel_zeile').get() as { daten: string }
  const alt = JSON.parse(zeile.daten) as TitelDaten
  for (const e of alt.f) e[9] = '2026-01-02T10:00:00Z'
  w.db.prepare('UPDATE titel_zeile SET daten = ?').run(JSON.stringify(alt))
  const antwort = (await (await w.sende(folge(2, 5))).json()) as { unveraendert?: boolean }
  const kopfDanach = (JSON.parse((w.db.prepare('SELECT daten FROM titel_zeile').get() as { daten: string }).daten) as TitelDaten).t
  pruefe(antwort.unveraendert === true && kopfDanach === 'Kakegurui', `die Antwort sagt „unverändert“, der Titel bleibt stehen (${kopfDanach})`)
  pruefe(kennungen(await w.offen()) === '902005' && kennungen(w.alle()) === '901005,902005', `wieder offen ist nur Folge 902005 (${kennungen(await w.offen())})`)
}

console.log('Die Regel an festen Einträgen')
{
  const e = (staffelNr: number | null, nr: number, gti: string | null, folgeText: string | null = gti, ton = 'ja'): Eintrag =>
    [staffelNr, nr, folgeText, gti, null, 'ja', ton, 'gemessen', null, '2026-12-25T12:00:00Z', 0, 0, null, 0]
  const kopf = { s: null, t: null, st: null }
  const baue = (...liste: Eintrag[]) => liste.reduce((d, x) => setzeEin(d, x, kopf).daten, leereDaten())
  const namen = (d: TitelDaten) => d.f.map((x) => `${x[0]}/${x[3] ?? x[2]}`).join(' ')
  const einesHand = baue(e(null, 1, '900001'), e(null, 1, null, null, 'nein'))
  pruefe(namen(einesHand) === 'null/null', `Meldung ohne Kennung ersetzt die einzige Folge wie bisher (${namen(einesHand)})`)
  const zweiHand = baue(e(null, 1, '900001'), e(null, 1, '900002'), e(null, 1, null, null, 'nein'))
  pruefe(namen(zweiHand) === 'null/900001 null/900002 null/null', `bei zweien ersetzt sie keine (${namen(zweiHand)})`)
  const nachgereicht = baue(e(null, 1, '900001'), e(null, 1, '900002'), e(null, 1, null, null), e(null, 1, '900003'))
  pruefe(namen(nachgereicht) === 'null/900001 null/900002 null/900003', `eine Kennung füllt den Eintrag ohne Kennung (${namen(nachgereicht)})`)
  const nurFolge = baue(e(null, 1, null, '900001'), e(null, 1, null, '900002'), e(null, 1, '900001', '900001', 'nein'))
  pruefe(namen(nurFolge) === 'null/900002 null/900001', `ohne Rohfolge gilt die Zahl in „folge“ als Kennung (${namen(nurFolge)})`)
  const andere = baue(e(null, 1, 'a1', 'Der Titel'), e(null, 1, 'b2', 'Der Titel'))
  pruefe(namen(andere) === 'null/a1 null/b2', `die Kennung der Rohfolge zählt auch ohne Zahl (${namen(andere)})`)
  const texte = baue(e(null, 1, null, 'Folge 86'), e(null, 1, null, '86 Folgen'))
  pruefe(namen(texte) === 'null/86 Folgen', `ein Folgentitel ist keine Kennung (${namen(texte)})`)
  const mit = baue(e(2, 1, '900001'), e(2, 1, '900002'), e(1, 1, '900003'))
  pruefe(namen(mit) === '2/900002 1/900003', `mit Staffel zählen Staffel und Nummer (${namen(mit)})`)
  pruefe(mit.f[0]![FASSUNG] === 1 && mit.f[1]![FASSUNG] === 0, 'mit Staffel zählt die Fassung wie bisher')

  const verlauf = [e(null, 1, '900001'), e(null, 1, '900002'), e(null, 1, '900001', '900001', 'nein'), e(null, 1, '900001'), e(null, 1, '900002', '900002', 'nein')]
  const vergeben: number[] = []
  let stand = leereDaten()
  for (const x of verlauf) {
    stand = setzeEin(stand, x, kopf).daten
    vergeben.push(eintragsId(1, stand.f.at(-1)!)!)
  }
  pruefe(new Set(vergeben).size === 5, `keine Id kommt an einer Stelle zweimal vor, auch nicht bei der anderen Folge (${vergeben.map((n) => n % 1e10).join()})`)

  const viele = baue(...Array.from({ length: 100 }, (_, i) => e(null, 1, String(900100 + i))))
  pruefe(new Set(viele.f.map((x) => eintragsId(1, x))).size === 100, 'hundert Folgen an einer Stelle: hundert Ids')
  let wurf = ''
  try {
    baue(...viele.f, e(null, 1, '900999'))
  } catch (err) {
    wurf = String(err)
  }
  pruefe(/zu viele Folgen/.test(wurf), `die hunderterste wird abgewiesen statt still abgelegt (${wurf})`)
  const umlauf = baue(e(null, 1, '900001'), e(null, 1, '900002'))
  umlauf.f[0]![FASSUNG] = 0
  umlauf.f[1]![FASSUNG] = 99
  const weiter = setzeEin(umlauf, e(null, 1, '900003'), kopf).daten
  pruefe(weiter.f[2]![FASSUNG] === 1, `nach 99 geht es bei der ersten freien Fassung weiter (${weiter.f[2]![FASSUNG]})`)

  const vorhanden = { url: URL_, plattform: 'netflix', nr: 1, version: 1, gemeldet_am: '2026-12-25T12:00:00Z', daten: JSON.stringify(baue(e(null, 1, '900001'), e(null, 1, '900002'))) }
  const juenger = e(null, 1, '900002', '900002', 'nein')
  juenger[9] = '2026-12-25T13:00:00Z'
  const kopfAm = { s: '', t: '', st: '' }
  const zusammen = fuehreZusammen(vorhanden as never, { daten: { ...kopf, f: [juenger] }, kopfAm } as never)
  pruefe(zusammen !== null && namen(zusammen) === 'null/900001 null/900002' && zusammen.f[1]![6] === 'nein', `das Einspielen ersetzt nur die Folge mit derselben Kennung (${zusammen && namen(zusammen)})`)
}

if (fehler) {
  console.log(`${fehler} Prüfung(en) fehlgeschlagen.`)
  process.exit(1)
}
console.log('Alles in Ordnung.')
