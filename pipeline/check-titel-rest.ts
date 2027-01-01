/**
 * Dünne Titellisten (`shared/titel-rest.ts`): `titles-rest.json` und `datenbank-kacheln.json` tragen die Titel des Kerns nur mit den Feldern, die ihm
 * fehlen. Die Seite darf nie eine dünne Zeile ohne ihren Kern zeigen, auch nicht auf einer Titelseite, deren Ausschnitt den Kern nur teilweise kennt.
 * Aufruf: `npm run check:logic` (steckt darin) oder `tsx pipeline/check-titel-rest.ts`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { duenneAus, fuelleAuf, kernStempel, pruefeDuenneListe, type DuenneListe } from '../shared/titel-rest.ts'
import type { Title } from '../shared/types.ts'
import { uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, extra: object = {}): Title =>
  ({ id, slug: `t-${id}`, titleRomaji: `Titel ${id}`, coverImage: `c${id}`, genres: ['Action'], keywords: [], streams: [], dubConfidence: 'high', ...extra }) as unknown as Title
/* Wie im Bestand: Der Kern trägt Felder, die die volle Liste so nicht hat (Trailer), und umgekehrt (`tr`, `os`); ein Wert weicht ab. */
const VOLL = [titel(1, { tr: 11 }), titel(2), titel(3, { os: true, franchiseId: 1, bannerVon: 1 }), titel(4, { score: 60 })]
const KERN = [titel(3, { franchiseId: 1, trailer: { id: 'x' } }), titel(1), titel(4, { score: 70 })]
const erwartet = (voll: Title[], kern: Title[]) => voll.map((t) => ({ ...t, ...kern.find((k) => k.id === t.id) }))
const sortiert = (liste: unknown): string => JSON.stringify(liste, (_, w) => (w && typeof w === 'object' && !Array.isArray(w) ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : 1))) : w))
const gleichWieBisher = (ganze: Title[] | undefined, voll = VOLL, kern = KERN): boolean => !!ganze && sortiert(ganze.map((t) => ({ ...t, ...kern.find((k) => k.id === t.id) }))) === sortiert(erwartet(voll, kern))

console.log('\nDünne Liste: Form')
const duenn = duenneAus(VOLL, KERN)
pruefe('gleiche Titel in gleicher Reihenfolge', duenn.titel.map((t) => t.id).join() === '1,2,3,4', duenn.titel.map((t) => t.id))
pruefe('ein Kern-Titel trägt nur id und die Felder, die dem Kern fehlen', JSON.stringify(duenn.titel[0]) === '{"id":1,"tr":11}' && JSON.stringify(duenn.titel[2]) === '{"id":3,"os":true,"bannerVon":1}', duenn.titel)
pruefe('ein abweichender Wert, den der Kern hat, fällt weg (der Kern gewinnt ohnehin)', JSON.stringify(duenn.titel[3]) === '{"id":4}', duenn.titel[3])
pruefe('ein Titel ohne Kern bleibt ganz', duenn.titel[1] === VOLL[1])

console.log('\nAuffüllen')
pruefe('aufgefüllt steht jeder Titel wie bisher aus voller Liste und Kern', gleichWieBisher(fuelleAuf(duenn, KERN)))
pruefe('ein fehlender Kern-Titel: keine einzige Zeile', fuelleAuf({ ...duenn, kern: kernStempel(KERN.slice(1)) }, KERN.slice(1)) === undefined)
const alterKern = [KERN[0]!, titel(1), titel(4)]
pruefe('ein älterer Kern, dem ein Feld fehlt: keine einzige Zeile statt stiller Lücke', fuelleAuf(duenn, alterKern) === undefined)
pruefe('al aus der Übersetzung ändert den Stempel nicht', kernStempel(KERN.map((t) => ({ ...t, al: 5 }))) === kernStempel(KERN))
pruefe('eine volle Liste ohne Hülle (Bau vor der Umstellung) geht unverändert durch', fuelleAuf(VOLL, []) === VOLL)

console.log('\nWächter des Baus')
pruefe('die geschnittene Liste besteht', pruefeDuenneListe(duenn, VOLL, KERN).length === 0, pruefeDuenneListe(duenn, VOLL, KERN))
const mit = (i: number, zeile: object): DuenneListe => ({ ...duenn, titel: duenn.titel.map((t, n) => (n === i ? (zeile as Title) : t)) })
pruefe('eine dünne Zeile ohne Kern fällt auf', pruefeDuenneListe(mit(1, { id: 2 }), VOLL, KERN).length > 0)
pruefe('ein Feld, das weder Kern noch Zeile trägt, fällt auf', pruefeDuenneListe(mit(0, { id: 1 }), VOLL, KERN).length > 0)
pruefe('ein erfundenes Feld fällt auf', pruefeDuenneListe(mit(0, { id: 1, tr: 11, neu: 1 }), VOLL, KERN).length > 0)
pruefe('ein geänderter Wert in einer ganzen Zeile fällt auf', pruefeDuenneListe(mit(1, { ...VOLL[1], score: 1 }), VOLL, KERN).length > 0)
pruefe('ein fehlender Titel fällt auf', pruefeDuenneListe({ ...duenn, titel: duenn.titel.slice(0, 3) }, VOLL, KERN).length > 0)
pruefe('vertauschte Reihenfolge fällt auf und nennt die Stelle', pruefeDuenneListe({ ...duenn, titel: [...duenn.titel].reverse() }, VOLL, KERN)[0] === 'Dünne Liste: Titel an Stelle 0 ist 4 statt 1')
pruefe('ein überzähliger Titel fällt auf', pruefeDuenneListe({ ...duenn, titel: [...duenn.titel, titel(9)] }, VOLL, KERN).join() === 'Dünne Liste: 5 Titel statt 4')

console.log('\nEigene Kennungen')
const ak = (n: number) => n + 1000
const ausKern = uebersetzeDatei('titles-core.json', KERN, ak) as Title[]
const ausVoll = uebersetzeDatei('titles.json', VOLL, ak) as Title[]
for (const name of ['titles-rest.json', 'datenbank-kacheln.json']) {
  const aus = uebersetzeDatei(name, duenn, ak) as DuenneListe
  pruefe(`${name}: dünne Zeilen laufen auf ak und bekommen kein al`, aus.titel[0]!.id === 1001 && !('al' in aus.titel[0]!) && (aus.titel[2] as unknown as { bannerVon: number }).bannerVon === 1001, aus.titel)
  pruefe(`${name}: aufgefüllt wie titles.json mit Kern, auch in eigenen Kennungen`, gleichWieBisher(fuelleAuf(aus, ausKern), ausVoll, ausKern))
}
pruefe('eine volle Kachel-Datei wird übersetzt wie bisher', (uebersetzeDatei('datenbank-kacheln.json', VOLL, ak) as { al: number }[])[0]!.al === 1)

console.log('\nSeite: nachladen')
const { ladeTitelliste, kachelTitel } = await import('../web/src/lib/titel-rest-laden.ts')
async function lauf(dateien: Record<string, unknown>, kern: Title[], mitRest = true): Promise<[Title[], string[]]> {
  const gefragt: string[] = []
  const lade = async <T>(datei: string): Promise<T> => {
    gefragt.push(datei)
    if (!(datei in dateien)) throw new Error(`404 ${datei}`)
    return dateien[datei] as T
  }
  const still = console.warn
  console.warn = () => {}
  try {
    return [await ladeTitelliste(lade, async () => kern, mitRest), gefragt]
  } finally {
    console.warn = still
  }
}
{
  const beide = { 'titles-rest.json': duenn, 'titles.json': VOLL }
  const passt = await lauf(beide, KERN)
  pruefe('passt der Kern, wird titles.json nie geholt', passt[1].join() === 'titles-rest.json' && gleichWieBisher(passt[0]), passt[1])
  const alt = await lauf(beide, alterKern)
  pruefe('passt der Kern nicht, kommt die ganze titles.json', alt[0] === VOLL && alt[1].join() === 'titles-rest.json,titles.json', alt[1])
  const fehlt = await lauf({ 'titles.json': VOLL }, KERN)
  pruefe('fehlt titles-rest.json, kommt titles.json', fehlt[0] === VOLL, fehlt[1])
  const unbekannt = await lauf(beide, KERN, false)
  pruefe('kennt der Bau titles-rest.json nicht, wird sie nicht gefragt', unbekannt[0] === VOLL && unbekannt[1].join() === 'titles.json', unbekannt[1])
  pruefe('Kachel-Datei: dünne Zeilen mit Kern', gleichWieBisher(await kachelTitel(duenn, async () => KERN, new Map())))
  const scheitert = await kachelTitel(duenn, async () => alterKern, new Map()).then(() => false, () => true)
  pruefe('Kachel-Datei: passt der Kern nicht, scheitert der Start statt halbe Titel zu zeigen', scheitert)
}

console.log('\nSeite: Titelseite mit Ausschnitt')
{
  const dateien: Record<string, unknown> = { 'titles-core.json': KERN, 'releases.json': [], 'events.json': [], 'meta.json': { genres: ['Action'] }, 'titles-rest.json': duenn, 'datenbank-kacheln.json': duenn }
  const gefragt: string[] = []
  const global = globalThis as unknown as { fetch: unknown }
  global.fetch = async (url: string) => {
    const datei = String(url).split('?')[0]!.split('/').pop()!
    gefragt.push(datei)
    return { ok: datei in dateien, status: datei in dateien ? 200 : 404, json: async () => dateien[datei] }
  }
  const { baueDataset, loadAllTitles, loadDatenbankStart, loadDataset } = await import('../web/src/lib/data.ts')
  /* Der Ausschnitt kennt nur einen der drei Kern-Titel und hat den vollen Datensatz noch nicht. */
  const ausschnitt = baueDataset([KERN[1]!], [], [], { genres: ['Action'] } as never)
  ausschnitt.dannVoll = () => {}
  const alle = await loadAllTitles(ausschnitt)
  pruefe('jede Zeile ist ein ganzer Titel', alle.every((t) => !!t.slug && !!t.titleRomaji) && gleichWieBisher(alle), alle)
  pruefe('titles.json wurde nicht gebraucht', !gefragt.includes('titles.json'), gefragt)
  const start = await loadDatenbankStart(ausschnitt)
  pruefe('auch der Start der Datenbank zeigt nur ganze Titel', start.every((t) => !!t.slug && !!t.titleRomaji) && gleichWieBisher(start), start)
  await loadDataset()
  pruefe('erst die Listen, dann der volle Datensatz: der Kern wird einmal geholt', gefragt.filter((d) => d === 'titles-core.json').length === 1, gefragt)
  await loadDataset()
  pruefe('ein weiterer voller Datensatz holt ihn wie bisher selbst', gefragt.filter((d) => d === 'titles-core.json').length === 2, gefragt)
  await loadAllTitles(ausschnitt)
  await loadDatenbankStart(ausschnitt)
  pruefe('nach dem vollen Datensatz holt keine Liste den Kern noch einmal', gefragt.filter((d) => d === 'titles-core.json').length === 2, gefragt)
}

console.log('\nBau: der Schreiber gegen eine Kulisse')
{
  const schreiber = pathToFileURL(join(import.meta.dirname, 'lib', 'duenne-listen.ts')).href
  const baue = (voll: Title[]) => {
    const wurzel = mkdtempSync(join(tmpdir(), 'titel-rest-'))
    const aufruf = `import(${JSON.stringify(schreiber)}).then((m) => m.schreibeDuenneListen('public/data', [['datenbank-kacheln', ${JSON.stringify(VOLL)}], ['titles-rest', ${JSON.stringify(voll)}]], ${JSON.stringify(KERN)}))`
    const p = spawnSync(process.execPath, ['--import', 'tsx', '-e', aufruf], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000, windowsHide: true })
    const lies = (name: string): DuenneListe | undefined => {
      const pfad = join(wurzel, 'public', 'data', name)
      return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as DuenneListe) : undefined
    }
    const ergebnis = { status: p.status, fehler: p.stderr, rest: lies('titles-rest.json'), kacheln: lies('datenbank-kacheln.json') }
    rmSync(wurzel, { recursive: true, force: true })
    return ergebnis
  }
  const gut = baue(VOLL)
  pruefe('beide Dateien stehen dünn da', gut.status === 0 && sortiert(gut.rest) === sortiert(duenn) && sortiert(gut.kacheln) === sortiert(duenn), gut)
  /* Ein Titel ohne slug sähe auf der Seite wie eine dünne Zeile aus: Der Bau muss abbrechen, auch wenn erst die zweite Liste ihn trägt. */
  const ohneSlug = baue([...VOLL, { id: 9, titleRomaji: 'ohne' } as Title])
  pruefe('bei Widerspruch bricht der Bau ab und schreibt keine Datei', ohneSlug.status !== 0 && !ohneSlug.rest && !ohneSlug.kacheln, ohneSlug)
  const schritt = readFileSync(new URL('./bau/13-14-datenbank-kacheln.ts', import.meta.url), 'utf8')
  const rufe = unbedingteAufrufe(schritt, 'schreibeDatenbankKacheln')
  pruefe('der Bauschritt ruft den Schreiber mit beiden Listen und dem Kern', rufe.find((a) => a.name === 'schreibeDuenneListen')?.args[1] === 'listen' && schritt.includes('[[DB_KACHEL_DATEI, kacheln], [TITEL_REST_DATEI, titles]]') && schritt.includes('titles-core.json'), rufe.map((a) => a.name))
  const kopfSchritt = readFileSync(new URL('./bau/13-14-1-datenbank-kopf.ts', import.meta.url), 'utf8')
  pruefe('der Kopf-Schritt füllt die dünne Kachel-Datei mit dem Kern auf und bricht ab, wenn sie nicht passt', /const kacheln = fuelleAuf\(readJson<DuenneListe>\(.*\), kern\)\r?\n  if \(!kacheln\?\.length\) throw /.test(kopfSchritt) && kopfSchritt.includes('titles-core.json'))
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-titel-rest: ok (Form, Auffüllen, Wächter, Kennungen, Nachladen, Ausschnitt, Bau)')
