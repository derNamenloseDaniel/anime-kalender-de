/**
 * Dünne Termine (`shared/termin-duenn.ts`): `events-duenn.json` lässt weg, was das Release schon trägt. Die Seite muss daraus genau die Liste aus `events.json`
 * machen, kein Feld mehr und keines weniger, und sie im Zweifel ganz laden. Dass das für alle echten Termine gilt, prüft jeder Seitenbau selbst
 * (`pipeline/lib/termine-ausduennen.ts` bricht sonst ab). Aufruf: `npm run check:logic` (steckt darin) oder `npx tsx pipeline/check-termin-duenn.ts`.
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { duenneTermine, fuelleTermine, pruefeDuenneTermine, releaseStempel, type DuenneTermine } from '../shared/termin-duenn.ts'
import { gleicheFelder } from '../shared/titel-rest.ts'
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { eigeneKennungen, uebersetzteKopie } from '../tools/vite-kennungen.ts'
import { vorladeSkript } from '../tools/vite-vorladen.ts'
import { ergaenzeDuenneTermine } from './lib/termine-ausduennen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = isDeepStrictEqual

const release = (slug: string, titleId: number, extra: object = {}): Release =>
  ({ slug, titleId, name: `Titel ${titleId}`, platform: 'crunchyroll', releaseType: 'weekly', schedule: {}, sources: ['q'], sender: 'X', ...extra }) as unknown as Release
/** Ein Termin, wie ihn `expandEvents` aus dem Release macht. */
const termin = (r: Release, date: string, extra: object = {}): ReleaseEvent =>
  ({ releaseSlug: r.slug, titleId: r.titleId, releaseType: r.releaseType, platform: r.platform, name: r.name, id: `${r.slug}@${date}`, date, ...extra }) as ReleaseEvent
const ohne = (e: ReleaseEvent, feld: string): ReleaseEvent => Object.fromEntries(Object.entries(e).filter(([k]) => k !== feld)) as unknown as ReleaseEvent

const A = release('a', 900001)
const OMU = release('b', 900002, { platform: 'adn', sprache: 'omu' })
const C = release('c', 900003, { platform: 'tv', releaseType: 'movie' })
const RELEASES = [A, OMU, C]
const FREMD = release('weg', 900009)
const VOLL: ReleaseEvent[] = [
  termin(A, '2026-12-01', { episode: 1 }),
  termin(A, '2026-12-08', { name: 'Eigener Name', episode: 2 }),
  termin(A, '2026-12-08', { id: 'a@2026-12-08#3', episode: 3 }),
  termin(OMU, '2026-12-09'),
  termin(C, '2026-12-10', { platform: 'netflix' }),
  termin(FREMD, '2026-12-11'),
  ohne(termin(C, '2026-12-12'), 'name'),
  termin(C, '2026-12-13', { titleId: 900008, releaseType: 'weekly' }),
]
const kopie = <T>(x: T): T => structuredClone(x)
const duenn = duenneTermine(VOLL, RELEASES)

console.log('\nAusdünnen')
pruefe('was das Release trägt und die Kennung aus Release und Tag fehlen', gleich(duenn.termine[0], { releaseSlug: 'a', date: '2026-12-01', episode: 1 }), duenn.termine[0])
pruefe('ein abweichender Name bleibt am Termin', gleich(duenn.termine[1], { releaseSlug: 'a', date: '2026-12-08', episode: 2, name: 'Eigener Name' }), duenn.termine[1])
pruefe('eine Kennung mit Folge bleibt', duenn.termine[2]!.id === 'a@2026-12-08#3', duenn.termine[2])
pruefe('jedes andere abweichende Feld bleibt', duenn.termine[4]!.platform === 'netflix' && duenn.termine[7]!.titleId === 900008 && duenn.termine[7]!.releaseType === 'weekly' && !('titleId' in duenn.termine[4]!), [duenn.termine[4], duenn.termine[7]])
pruefe('ohne Release und mit fehlendem Feld steht die Zeile ganz da', gleich(duenn.ganz, [5, 6]) && gleich(duenn.termine[5], VOLL[5]) && gleich(duenn.termine[6], VOLL[6]), duenn.ganz)
pruefe('die Vorlage bleibt unberührt', VOLL[0]!.id === 'a@2026-12-01' && VOLL[0]!.titleId === 900001)

console.log('\nAuffüllen')
pruefe('aufgefüllt ist die Liste genau die volle', gleich(fuelleTermine(kopie(duenn), RELEASES), VOLL), fuelleTermine(kopie(duenn), RELEASES))
pruefe('ein Feld, das nur das Release führt, kommt nicht an den Termin', !fuelleTermine(kopie(duenn), RELEASES)!.some((e) => 'sender' in e || 'sprache' in e))
pruefe('ein fehlender Name bleibt fehlend, obwohl das Release einen hat', !('name' in fuelleTermine(kopie(duenn), RELEASES)![6]!))
pruefe('leere Liste ohne Releases', gleich(fuelleTermine(duenneTermine([], []), []), []))
/* Gleich viele Releases, gleich lange Werte: Der Stempel merkt den Tausch nicht, das fehlende Release schon. */
const umbenannt = [A, { ...OMU, slug: 'x' }, C]
pruefe('fehlt einer Zeile ihr Release, gilt die ganze Liste nicht', releaseStempel(umbenannt) === duenn.releases && fuelleTermine(kopie(duenn), umbenannt) === undefined)
for (const [was, andere] of [
  ['ein Release mehr', [...RELEASES, { ...A, slug: '', name: '', platform: '', releaseType: '' } as never]],
  ['längere Release-Kennung', [A, OMU, { ...C, slug: 'cc' }]],
  ['längerer Name', [{ ...A, name: 'Titel 900001!' }, OMU, C]],
  ['andere Plattform', [{ ...A, platform: 'netflix' as const }, OMU, C]],
  ['andere Art', [{ ...A, releaseType: 'movie' as const }, OMU, C]],
] as [string, Release[]][]) pruefe(`Releases aus einem anderen Bau: ${was}`, fuelleTermine({ ...kopie(duenn), termine: kopie(duenn.termine.slice(0, 1)) }, andere) === undefined)
pruefe('die eigene Titelkennung statt der von AniList ändert den Stempel nicht', releaseStempel(RELEASES.map((r) => ({ ...r, titleId: 1 }))) === duenn.releases)

console.log('\nWächter des Seitenbaus')
pruefe('die geschnittene Liste besteht', pruefeDuenneTermine(duenn, VOLL, RELEASES).length === 0, pruefeDuenneTermine(duenn, VOLL, RELEASES))
const mit = (i: number, zeile: object): DuenneTermine => ({ ...duenn, termine: duenn.termine.map((t, n) => (n === i ? (zeile as never) : t)) })
pruefe('ein verlorener eigener Name fällt auf und nennt die Stelle', pruefeDuenneTermine(mit(1, { releaseSlug: 'a', date: '2026-12-08', episode: 2 }), VOLL, RELEASES).join() === 'Dünne Termine: Stelle 1 (a@2026-12-08) weicht aufgefüllt ab')
pruefe('ein Feld zu viel fällt auf', pruefeDuenneTermine(mit(0, { ...duenn.termine[0], time: '10:00' }), VOLL, RELEASES).length === 1)
pruefe('ein Termin zu viel fällt auf', pruefeDuenneTermine({ ...duenn, termine: [...duenn.termine, duenn.termine[0]!] }, VOLL, RELEASES).join() === 'Dünne Termine: 9 statt 8')
pruefe('ein Termin zu wenig fällt auf', pruefeDuenneTermine({ ...duenn, termine: duenn.termine.slice(0, 7) }, VOLL, RELEASES).length === 2)
pruefe('verglichen werden Felder und Werte, nicht ihre Reihenfolge', gleicheFelder({ a: 1, b: [2] }, { b: [2], a: 1 }) && !gleicheFelder({ a: 1 }, { a: 1, b: 2 }) && !gleicheFelder({ a: 1, b: 2 }, { a: 1 }) && !gleicheFelder({ a: 1 }, { a: 2 }) && !gleicheFelder({ a: undefined }, { b: undefined }))
pruefe('fremde Releases fallen auf', pruefeDuenneTermine(duenn, VOLL, [A]).length === 1)

console.log('\nSeitenbau: beide Kopien tragen die Datei, mit unseren Kennungen')
{
  const wurzel = mkdtempSync(join(tmpdir(), 'termin-duenn-'))
  const vorher = process.cwd()
  try {
    const quelle = join(wurzel, 'public/data')
    for (const d of [quelle, join(wurzel, 'data'), join(wurzel, 'dist')]) mkdirSync(d, { recursive: true })
    const schreibe = (n: string, d: unknown) => writeFileSync(join(quelle, `${n}.json`), JSON.stringify(d))
    pruefe('ohne Quellen entsteht nichts', ergaenzeDuenneTermine(quelle) === undefined)
    schreibe('events', VOLL)
    pruefe('ohne Releases auch nicht', ergaenzeDuenneTermine(quelle) === undefined && !existsSync(join(quelle, 'events-duenn.json')))
    rmSync(join(quelle, 'events.json'))
    schreibe('releases', RELEASES)
    pruefe('ohne Termine auch nicht', ergaenzeDuenneTermine(quelle) === undefined && !existsSync(join(quelle, 'events-duenn.json')))
    schreibe('events', VOLL)
    writeFileSync(join(wurzel, 'data/kennungen.json'), JSON.stringify({ titel: [1, 2, 3, 8, 9].map((n) => [n, 900000 + n, 0]) }))
    const ziel = uebersetzteKopie(wurzel)
    const lies = <T>(ordner: string, n: string): T => JSON.parse(readFileSync(join(ordner, `${n}.json`), 'utf8')) as T
    const voll = lies<ReleaseEvent[]>(ziel, 'events')
    pruefe('events.json bleibt vollständig', gleich(voll, VOLL.map((e) => ({ ...e, titleId: e.titleId - 900000 }))), voll)
    pruefe('dünn und aufgefüllt ist sie dieselbe Liste', gleich(fuelleTermine(lies<DuenneTermine>(ziel, 'events-duenn'), lies(ziel, 'releases')), voll))
    cpSync(quelle, join(wurzel, 'dist/data'), { recursive: true })
    process.chdir(wurzel)
    const liefereAus = eigeneKennungen(ziel).closeBundle as () => void
    liefereAus()
    pruefe('die ausgelieferte Fassung ist dieselbe Datei', readFileSync(join(wurzel, 'dist/data/events-duenn.json'), 'utf8') === readFileSync(join(ziel, 'events-duenn.json'), 'utf8'))
    rmSync(join(quelle, 'events-duenn.json'), { force: true })
    schreibe('events', [{ ...VOLL[0], id: null }])
    let fehler = ''
    try {
      ergaenzeDuenneTermine(quelle)
    } catch (e) {
      fehler = (e as Error).message
    }
    pruefe('ein Widerspruch bricht den Bau ab, es entsteht keine Datei', /^events-duenn\.json: Dünne Termine: Stelle 0/.test(fehler) && !existsSync(join(quelle, 'events-duenn.json')), fehler)
  } finally {
    process.chdir(vorher)
    rmSync(wurzel, { recursive: true, force: true })
  }
}

console.log('\nVorladen')
{
  const namen = ['meta', 'titles-core', 'releases', 'events']
  const skript = (n: string[]) => vorladeSkript({ base: '/', kennungen: Object.fromEntries(n.map((x) => [`${x}.json`, 'k'])), ersatz: 'ersatz' })
  const neu = skript([...namen, 'events-duenn'])
  pruefe('führt der Bau die dünne Datei, lädt das Skript sie statt der vollen vor', neu.includes('voll = ["meta","titles-core","releases","events-duenn"]') && neu.includes('"events-duenn":"/data/events-duenn.json?v=k"') && !neu.includes('/data/events.json'))
  const alt = skript(namen)
  pruefe('sonst die volle', alt.includes('voll = ["meta","titles-core","releases","events"]') && !alt.includes('events-duenn'))
}

console.log('\nSeite: laden')
const g = globalThis as Record<string, unknown>
g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
g.__DATEI_KENNUNGEN__ = { 'events-duenn.json': 'k', 'events.json': 'k' }
const { ladeTermine } = await import('../web/src/lib/titel-rest-laden.ts')
const { loadDataset } = await import('../web/src/lib/data.ts')
/* Derselbe Code in einem Bau, der die dünne Datei nicht führt: eigene Fassung des Moduls, weil die Tabelle beim Laden gelesen wird. */
g.__DATEI_KENNUNGEN__ = { 'events.json': 'k' }
const ohneDuenn = (await import(`../web/src/lib/data.ts${'?ohne-duenne-termine'}`)) as { loadDataset: typeof loadDataset }
/** Fährt `tu` mit stummer Konsole; liefert Ergebnis oder Fehler und die abgerufenen Dateien. */
async function lauf<T>(dateien: Record<string, unknown>, tu: (lade: <D>(datei: string) => Promise<D>) => Promise<T>): Promise<{ wert?: T; fehler?: string; gefragt: string[]; gewarnt: number }> {
  const gefragt: string[] = []
  const lade = async <D>(datei: string): Promise<D> => {
    gefragt.push(datei)
    if (!(datei in dateien)) throw new Error(`404 ${datei}`)
    return kopie(dateien[datei]) as D
  }
  g.fetch = async (url: string) => {
    const datei = String(url).split('?')[0]!.split('/').pop()!
    return lade(datei).then((d) => ({ ok: true, status: 200, json: async () => d }), () => ({ ok: false, status: 404, json: async () => undefined }))
  }
  const still = console.warn
  let gewarnt = 0
  console.warn = () => void gewarnt++
  try {
    return { wert: await tu(lade), gefragt, gewarnt }
  } catch (e) {
    return { fehler: (e as Error).message, gefragt, gewarnt }
  } finally {
    console.warn = still
  }
}
{
  const BEIDE = { 'events-duenn.json': duenn, 'events.json': VOLL }
  const passt = await lauf(BEIDE, (lade) => ladeTermine(lade, Promise.resolve(RELEASES)))
  pruefe('passen die Releases, wird events.json nie geholt', gleich(passt.wert, VOLL) && passt.gefragt.join() === 'events-duenn.json' && passt.gewarnt === 0, passt.gefragt)
  const alt = await lauf(BEIDE, (lade) => ladeTermine(lade, Promise.resolve([A])))
  pruefe('passen sie nicht, kommt die ganze events.json', gleich(alt.wert, VOLL) && alt.gefragt.join() === 'events-duenn.json,events.json' && alt.gewarnt === 1, alt)
  const fehlt = await lauf({ 'events.json': VOLL }, (lade) => ladeTermine(lade, Promise.resolve(RELEASES)))
  pruefe('fehlt die dünne Datei, ebenso', gleich(fehlt.wert, VOLL) && fehlt.gefragt.join() === 'events-duenn.json,events.json' && fehlt.gewarnt === 1, fehlt)
  const ohneReleases = await lauf(BEIDE, (lade) => ladeTermine(lade, Promise.reject(new Error('503 releases'))))
  pruefe('scheitern die Releases, scheitert der Abruf ohne einen weiteren', ohneReleases.fehler === '503 releases' && ohneReleases.gefragt.join() === 'events-duenn.json', ohneReleases)

  const voll = { 'titles-core.json': [], 'releases.json': RELEASES, 'meta.json': { genres: [] }, ...BEIDE }
  const d = await lauf(voll, () => loadDataset())
  pruefe('der Datensatz holt jede Datei einmal und die volle Terminliste gar nicht', [...d.gefragt].sort().join() === 'events-duenn.json,meta.json,releases.json,titles-core.json', d.gefragt)
  const o = await lauf(voll, () => ohneDuenn.loadDataset())
  pruefe('kennt der Bau die dünne Datei nicht, wird sie nicht gefragt', o.gefragt.includes('events.json') && !o.gefragt.includes('events-duenn.json') && gleich(o.wert?.events, VOLL), o.gefragt)
  pruefe('seine Termine sind die vollen', gleich(d.wert?.events, VOLL), d.wert?.events)
  pruefe('auch der Termin, dessen Release nur Untertitel hat und darum nicht gezeigt wird', d.wert?.events[3]?.titleId === 900002 && !d.wert.releaseBySlug.has('b'))
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-termin-duenn: ok (Ausdünnen, Auffüllen, Wächter, Seitenbau, Vorladen, Laden)')
