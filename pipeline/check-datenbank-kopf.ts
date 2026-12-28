/**
 * Zusicherungen zur Kopfdatei der Datenbank (`shared/datenbank-kopf.ts`, Datei `datenbank-kopf.json`, Bau-Phase `13-14-1-datenbank-kopf.ts`, N-591):
 * 1. Schnitt: Die Kopfdatei trägt die ersten Karten der Liste in der Reihenfolge, die die Seite zeigt (Relevanz-Gruppen, Cartoons nach den Anime ihrer Gruppe),
 *    mit dem Kern verschmolzen, ohne Titel ohne Synchro und ohne Ecchi; dazu ihre Releases (auch die nur mit Untertiteln) und die Zahlen der ganzen Liste.
 * 2. Gleiche erste Seite: Die Seite rechnet aus der Kopfdatei allein dieselbe Liste wie aus Kachel-Datei, Cartoons und vollen Releases (Fixture: acht Anime,
 *    drei Cartoons, ein Titel ohne Synchro, ein Ecchi-Titel; die Kopfdatei trägt zehn Karten, darunter zwei Cartoons).
 * 3. Prüfung: Widersprüche zwischen Kopfdatei und Liste fallen auf. Gültigkeit: nur an dem Tag, für den die Seite geordnet ist; die Vorgabe der Datenbank.
 *    Folgetag: Die Datei trägt auch die erste Seite des Tags nach dem Bau (Fixture: ein Titel läuft aus, zwei starten über Nacht).
 * 4. Verdrahtung: Bau, Übersetzung der Kennungen, Vorladen im Kopf der Seite, Start der App.
 * Aufruf: `npm run check:logic` (steckt darin) oder `tsx pipeline/check-datenbank-kopf.ts`.
 */
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { DB_KOPF_DATEI, DB_SEITE, baueDatenbankKopf, kopfGiltHeute, kopfSeite, pruefeDatenbankKopf, type DatenbankKopf } from '../shared/datenbank-kopf.ts'
import { uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'
import { vorladeSkript } from '../tools/vite-vorladen.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

const g = globalThis as Record<string, unknown>
const speicher = new Map<string, string>()
g.localStorage = {
  getItem: (k: string) => speicher.get(k) ?? null,
  setItem: (k: string, v: string) => void speicher.set(k, v),
  removeItem: (k: string) => void speicher.delete(k),
}
g.window = { localStorage: g.localStorage, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true }

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-18'
const ERSTAUSGABE = {
  laeuft: { von: '2026-12-01', bis: '2027-01-01', synchro: true },
  bald: { von: '2027-02-01', synchro: true },
  erschienen: { von: '2020-01-01', bis: '2020-06-01', synchro: true },
}
const BASIS = JSON.parse(`{
  "format": "TV", "episodes": 12, "jpSeason": "SPRING", "genres": ["Action"], "keywords": ["Schule"], "coverImage": "https://example.invalid/c.jpg", "dubConfidence": "high",
  "streams": [], "trailer": {"site": "youtube", "id": "abc"}, "bannerImage": "https://example.invalid/b.jpg"
}`) as Record<string, unknown>
/* Anime 1 bis 8: 1 und 5 laufen, 2 und 6 kommen bald, die übrigen sind erschienen (Wertung sortiert sie: 7 vor 3 vor 4 vor 8 bei gleichem Jahr). */
const ART = ['laeuft', 'bald', 'erschienen', 'erschienen', 'laeuft', 'bald', 'erschienen', 'erschienen'] as const
const SCORE = [50, 50, 70, 60, 50, 50, 80, 50]
const anime = (i: number): Title => ({ ...BASIS, id: i + 1, slug: `t-${i + 1}`, titleRomaji: `Titel ${i + 1}`, jpYear: 2020, score: SCORE[i], deErstausgabe: ERSTAUSGABE[ART[i]!], tr: i }) as unknown as Title
const cartoon = (n: number): Title => ({ id: -n, slug: `c-${n}`, titleEn: `Cartoon ${n}`, format: 'TV', jpYear: 2021, jpStart: '2021-05-01', genres: ['Animation'], keywords: ['Cartoon'], coverImage: 'https://example.invalid/w.jpg', streams: [], dubConfidence: 'low', westlich: true, score: 90 - n * 10, studios: [] }) as unknown as Title
const ohneSynchro = { ...BASIS, id: 20, slug: 't-20', titleRomaji: 'Titel 20', jpYear: 2020, os: true, deErstausgabe: ERSTAUSGABE.laeuft } as unknown as Title
const ecchi = { ...BASIS, id: 21, slug: 't-21', titleRomaji: 'Titel 21', jpYear: 2020, genres: ['Ecchi'], deErstausgabe: ERSTAUSGABE.laeuft } as unknown as Title
/* Die Kachel-Datei trägt nicht alles (kein Trailer, kein Banner); der Kern (Titel 1 und 2) ergänzt es und geht vor. */
const kachel = (t: Title): Title => { const { trailer: _t, bannerImage: _b, ...rest } = t as unknown as Record<string, unknown>; return rest as unknown as Title }
const KACHELN = [...Array.from({ length: 8 }, (_, i) => kachel(anime(i))), kachel(ohneSynchro), kachel(ecchi)]
const KERN = [{ ...anime(0), titleDe: 'Kern-Name 1' }, anime(1)] as Title[]
const CARTOONS = [cartoon(1), cartoon(2), { ...cartoon(3), ohneSynchro: true } as Title]
const release = (titleId: number, extra: object = {}): Release => ({ slug: `r-${titleId}`, titleId, name: `R ${titleId}`, platform: 'netflix', releaseType: 'batch', dateMeaning: 'available-from', schedule: { firstEpisodeDate: '2026-11-01', episodeCount: 12 }, ...extra }) as unknown as Release
const RELEASES = [release(1), release(3), release(1, { slug: 'r-1-omu', sprache: 'omu' }), release(12), release(5)]

const { vorgabeListe } = await import('../web/src/lib/datenbank-vorgabe.ts')
const { istVorgabe } = await import('../web/src/lib/datenbank-kopf-start.ts')
const { EMPTY_FILTERS, titelFuerAnsichtGen } = await import('../web/src/lib/filters.ts')
const { titelQuelle } = await import('../web/src/lib/titel-quelle.ts')
const { ordneListe } = await import('../web/src/lib/db-liste.ts')
const { loadDatenbankKopfStart } = await import('../web/src/lib/data.ts')
const { datenbankStartMoeglich, holeDatenbankKopf, DB_KOPF_FRIST_MS } = await import('../web/src/lib/start-daten.ts')

const K = 10
const { liste, gesamt } = vorgabeListe(KACHELN, CARTOONS, KERN, RELEASES, HEUTE)
const kopf = baueDatenbankKopf(liste, RELEASES, gesamt, HEUTE, K)
const ids = (l: { id: number }[]) => l.map((t) => t.id).join()

console.log('\nSchnitt: erste Karten der Liste')
pruefe('die Liste ordnet laufend, demnächst, erschienen (Anime vor Cartoons, Wertung absteigend); Ecchi und Titel ohne Synchro fehlen', ids(liste) === '1,5,2,6,7,3,4,8,-1,-2,-3', ids(liste))
pruefe('die Kopfdatei trägt die ersten zehn Karten in dieser Reihenfolge, darunter zwei Cartoons', ids(kopf.titles) === '1,5,2,6,7,3,4,8,-1,-2', ids(kopf.titles))
pruefe('ein Kern-Titel trägt seine vollen Felder (Kern geht vor), ein anderer nicht', 'trailer' in kopf.titles[0]! && kopf.titles[0]!.titleDe === 'Kern-Name 1' && !('trailer' in kopf.titles[4]!), Object.keys(kopf.titles[4]!))
pruefe('die Seitengröße der Kopfdatei ist die der Datenbank-Ansicht (60)', DB_SEITE === 60 && /const PAGE_SIZE = DB_SEITE/.test(readFileSync(new URL('../web/src/components/DatabaseView.tsx', import.meta.url), 'utf8')))
pruefe('die Zahlen nennen die ganze Liste: 11 Ergebnisse, 10 mit Synchro (ein Cartoon ohne belegte Synchro), Gruppen 2 / 2 / 7, die zwei unter „Demnächst“ ohne Ort', JSON.stringify(gesamt) === '{"ergebnisse":11,"mitSynchro":10,"zahlen":{"laeuft":2,"bald":2,"offen":2,"erschienen":7}}', gesamt)
pruefe('die Releases der Kopf-Titel stehen dabei (auch die nur mit Untertiteln), fremde nicht', kopf.releases.map((r) => r.slug).join() === 'r-1,r-3,r-1-omu,r-5', kopf.releases.map((r) => r.slug))
pruefe('ohne Angabe schneidet baueDatenbankKopf die erste Seite (60)', baueDatenbankKopf(Array.from({ length: 70 }, (_, i) => anime(i % 8)), [], gesamt, HEUTE).titles.length === 60)
pruefe('eine kurze Liste bleibt ganz', baueDatenbankKopf(liste.slice(0, 3), RELEASES, gesamt, HEUTE).titles.length === 3)

/* Die Seite aus der Kopfdatei allein (kleiner Datensatz, nur ihre Releases) und aus allem (Kachel-Datei, Cartoons, volle Releases). */
function seite(quelle: Title[], releases: Release[], tag = HEUTE): string {
  const releasesByTitle = new Map<number, Release[]>()
  for (const r of releases.filter((x) => (x as { sprache?: string }).sprache !== 'omu')) releasesByTitle.set(r.titleId, [...(releasesByTitle.get(r.titleId) ?? []), r])
  const data = { releasesByTitle } as never
  const lauf = titelFuerAnsichtGen(quelle, data, EMPTY_FILTERS, tag, new Set(), false)
  let schritt = lauf.next()
  while (!schritt.done) schritt = lauf.next()
  const o = ordneListe(schritt.value.liste.map((t) => ({ main: t, members: [t] })), 'relevanz', '', releasesByTitle, tag)
  return JSON.stringify(o.liste.map((e) => [e.main.id, e.art, e.titelId, e.ab]))
}
const ausKopf = JSON.parse(seite(titelQuelle([], kopf.titles, undefined, false, undefined), kopf.releases)) as unknown[][]
const ausAllem = JSON.parse(seite(titelQuelle([], KACHELN.map((t) => ({ ...t, ...(KERN.find((k) => k.id === t.id) ?? {}) })).filter((t) => !(t.genres ?? []).includes('Ecchi')), undefined, false, CARTOONS), RELEASES)) as unknown[][]

console.log('\nGleiche erste Seite: Kopfdatei und volle Liste')
pruefe('die Seite aus der Kopfdatei allein ist die erste Seite der vollen Liste (Kennung, Gruppe, Staffel, Start; zwei Anime-Gruppen, zwei Cartoons)', JSON.stringify(ausKopf) === JSON.stringify(ausAllem.slice(0, K)), ausKopf.map((z) => z[0]))
pruefe('die volle Liste hat mehr Karten als die Kopfdatei', ausAllem.length === 11 && ausKopf.length === 10)
pruefe('die Gruppen der Kopfdatei sind die der vollen Liste', ausKopf.map((z) => z[1]).join() === 'laeuft,laeuft,bald,bald,erschienen,erschienen,erschienen,erschienen,erschienen,erschienen', ausKopf.map((z) => z[1]))
pruefe('die Fixture führt zwei Cartoons in der Kopfdatei (Rolle Cartoon) und acht Anime (Rolle Titel)', kopf.titles.filter((t) => t.westlich).length === 2 && kopf.titles.filter((t) => !t.westlich).length === 8)

console.log('\nPrüfung: Widersprüche fallen auf')
const gut = () => pruefeDatenbankKopf(JSON.parse(JSON.stringify(kopf)), liste.slice(0, K), RELEASES, gesamt, HEUTE)
pruefe('die gebaute Kopfdatei besteht die Prüfung', gut().length === 0, gut())
const mit = (f: (k: typeof kopf) => void): string[] => {
  const k = JSON.parse(JSON.stringify(kopf)) as typeof kopf
  f(k)
  return pruefeDatenbankKopf(k, liste.slice(0, K), RELEASES, gesamt, HEUTE)
}
pruefe('ein fehlender Titel fällt auf', mit((k) => void k.titles.pop()).length > 0)
pruefe('vertauschte Reihenfolge fällt auf', mit((k) => void k.titles.reverse()).length > 0)
pruefe('ein geänderter Wert fällt auf', mit((k) => void (k.titles[0]!.score = 1)).some((f) => f.includes('weicht')))
pruefe('ein fehlendes Release fällt auf', mit((k) => void k.releases.pop()).length > 0)
pruefe('ein fremdes Release fällt auf', mit((k) => void k.releases.push(release(12))).length > 0)
pruefe('falsche Zahlen fallen auf', mit((k) => void (k.gesamt.ergebnisse = 5)).some((f) => f.includes('Zahlen')))
pruefe('ein anderer Stand fällt auf', mit((k) => void (k.stand = '2026-12-17')).some((f) => f.includes('Stand')))
pruefe('zu viele Titel in der Liste: die Kopfdatei trägt genau die erste Seite', pruefeDatenbankKopf(baueDatenbankKopf(liste, RELEASES, gesamt, HEUTE, 3), liste, RELEASES, gesamt, HEUTE).length > 0)

console.log('\nGültigkeit: der Tag, für den die Seite geordnet ist, nur die Vorgabe')
pruefe('am eigenen Tag gilt sie', kopfGiltHeute({ stand: '2026-12-18' }, '2026-12-18'))
pruefe('eine Seite von gestern gilt nicht (ihre erste Karte kann heute eine andere sein), eine von morgen auch nicht', !kopfGiltHeute({ stand: '2026-12-18' }, '2026-12-19') && !kopfGiltHeute({ stand: '2026-12-18' }, '2026-12-17'))

/* Über Nacht: 31 läuft am Bautag aus, 34 und 37 starten am Folgetag. Erste Seite mit drei Karten: am Bautag 33, 31, 32, am Folgetag 34, 37, 33. */
const MORGEN = '2026-12-19'
const spanne = (id: number, von: string, bis?: string): Title => ({ ...anime(0), id, slug: `t-${id}`, titleRomaji: `Titel ${id}`, deErstausgabe: { von, ...(bis ? { bis } : {}), synchro: true } }) as unknown as Title
const NACHT = [spanne(31, '2026-12-01', '2026-12-18'), spanne(32, '2026-12-01', '2027-01-01'), spanne(33, '2026-12-02', '2027-01-01'), spanne(34, MORGEN, '2027-02-01'), spanne(35, '2027-03-01'), spanne(36, '2020-01-01', '2020-06-01'), spanne(37, MORGEN, '2027-02-01')]
const NACHT_RELEASES = [31, 32, 33, 34, 35, 37].map((id) => release(id, { schedule: { episodeCount: 12 } }))
const amTag = (tag: string) => vorgabeListe(NACHT, [], [], NACHT_RELEASES, tag)
const [bautag, folgetag] = [amTag(HEUTE), amTag(MORGEN)]
const nacht = baueDatenbankKopf(bautag.liste, NACHT_RELEASES, bautag.gesamt, HEUTE, 3, folgetag)
{
  console.log('\nFolgetag: die erste Seite des Tags nach dem Bau')
  pruefe('Fixture: über Nacht stehen zwei Titel neu vorn, einer fällt zurück', ids(bautag.liste) === '33,31,32,34,37,35,36' && ids(folgetag.liste) === '34,37,33,32,35,31,36', [ids(bautag.liste), ids(folgetag.liste)])
  pruefe('die Datei trägt die drei Karten des Bautags, dahinter die zwei neuen, keine doppelt', ids(nacht.titles) === '33,31,32,34,37', ids(nacht.titles))
  pruefe('der Folgetag nennt Tag, Plätze (keine Kennungen) und eigene Zahlen', JSON.stringify(nacht.morgen) === '{"tag":"2026-12-19","folge":[3,4,0],"gesamt":{"ergebnisse":7,"mitSynchro":7,"zahlen":{"laeuft":4,"bald":1,"offen":1,"erschienen":2}}}', nacht.morgen)
  pruefe('die Releases der neuen Titel stehen dabei, fremde nicht', nacht.releases.map((r) => r.titleId).join() === '31,32,33,34,37', nacht.releases.map((r) => r.titleId))
  pruefe('am Bautag zeigt die Seite nur die Karten des Bautags mit deren Zahlen', ids(kopfSeite(nacht, HEUTE).titles) === '33,31,32' && kopfSeite(nacht, HEUTE).stand === HEUTE && kopfSeite(nacht, HEUTE).gesamt.zahlen.laeuft === 3, kopfSeite(nacht, HEUTE).stand)
  const s = kopfSeite(nacht, MORGEN)
  pruefe('am Folgetag zeigt sie dessen Karten mit dessen Zahlen und gilt', ids(s.titles) === '34,37,33' && s.gesamt.zahlen.laeuft === 4 && kopfGiltHeute(s, MORGEN), [ids(s.titles), s.stand])
  pruefe('zwei Tage danach und am Tag davor gilt keine der beiden Seiten', !kopfGiltHeute(kopfSeite(nacht, '2026-12-20'), '2026-12-20') && !kopfGiltHeute(kopfSeite(nacht, '2026-12-17'), '2026-12-17'))
  pruefe('eine Datei ohne Folgetag (Bau von vor dem 25.12.2026) gilt nur am Bautag', kopfGiltHeute(kopfSeite(kopf, HEUTE), HEUTE) && ids(kopfSeite(kopf, HEUTE).titles) === ids(kopf.titles) && !kopfGiltHeute(kopfSeite(kopf, MORGEN), MORGEN))
  pruefe('über den Jahreswechsel', baueDatenbankKopf(bautag.liste, [], gesamt, '2026-12-31', 3, folgetag).morgen?.tag === '2027-01-01')
  const vorn = (tag: string) => JSON.stringify((JSON.parse(seite(NACHT, NACHT_RELEASES, tag)) as unknown[]).slice(0, 3))
  pruefe('an beiden Tagen ordnet die Seite die Karten der Kopfdatei wie den Anfang der vollen Liste (keine Karte rückt beim Nachladen)', [HEUTE, MORGEN].every((tag) => seite(kopfSeite(nacht, tag).titles, nacht.releases, tag) === vorn(tag)))

  const pruefung = (f: (k: DatenbankKopf) => void): string[] => {
    const k = JSON.parse(JSON.stringify(nacht)) as DatenbankKopf
    f(k)
    return pruefeDatenbankKopf(k, bautag.liste.slice(0, 3), NACHT_RELEASES, bautag.gesamt, HEUTE, { ...folgetag, liste: folgetag.liste.slice(0, 3) })
  }
  pruefe('Prüfung: die gebaute Datei besteht', pruefung(() => {}).length === 0, pruefung(() => {}))
  pruefe('Prüfung: ein fehlender Folgetag fällt auf', pruefung((k) => void delete k.morgen).join() === 'Kopfdatei: die erste Seite des Folgetags weicht von der Liste ab', pruefung((k) => void delete k.morgen))
  pruefe('Prüfung: eine andere Folge und andere Zahlen des Folgetags fallen auf', pruefung((k) => void k.morgen!.folge.reverse()).length === 1 && pruefung((k) => void (k.morgen!.gesamt.ergebnisse = 5)).length === 1)
  pruefe('Prüfung: ein fehlender Titel des Folgetags fällt auf', pruefung((k) => void k.titles.pop()).some((f) => f.includes('4 Titel statt 5')))
}
const lage = { view: 'datenbank', filters: EMPTY_FILTERS, grouped: false, zeigeOhneSynchro: false, ecchiZeigen: false } as const
pruefe('die Vorgabe: Datenbank, kein Filter, Relevanz (auch ausdrücklich), Staffeln einzeln, ohne Synchro-Lose, Ecchi aus', istVorgabe(lage) && istVorgabe({ ...lage, sort: 'relevanz' }))
pruefe('eine andere Sortierung ist keine Vorgabe', !istVorgabe({ ...lage, sort: 'titel' }) && !istVorgabe({ ...lage, sort: 'jahr' }) && !istVorgabe({ ...lage, sort: 'score' }))
pruefe('Suche, Genre-Filter und Ausschluss sind keine Vorgabe', !istVorgabe({ ...lage, filters: { ...EMPTY_FILTERS, search: 'x' } }) && !istVorgabe({ ...lage, filters: { ...EMPTY_FILTERS, genres: ['Action'] } }) && !istVorgabe({ ...lage, filters: { ...EMPTY_FILTERS, excluded: { ...EMPTY_FILTERS.excluded, genres: ['Action'] } } }))
pruefe('Staffeln zusammengefasst, Titel ohne Synchro, Ecchi an und eine andere Ansicht sind keine Vorgabe', !istVorgabe({ ...lage, grouped: true }) && !istVorgabe({ ...lage, zeigeOhneSynchro: true }) && !istVorgabe({ ...lage, ecchiZeigen: true }) && !istVorgabe({ ...lage, view: 'woche' }))

console.log('\nStart: nur die Datenbank in der Vorgabe, ohne Titel, mit vorgeladener Kopfdatei')
{
  const fenster = g.window as { __akDbKopf?: boolean }
  const route = (teil: object = {}) => ({ view: 'datenbank', filters: EMPTY_FILTERS, title: undefined, ...teil }) as never
  const aus = { grouped: false, zeigeOhneSynchro: false }
  pruefe('Datenbank in der Vorgabe startet aus der Kopfdatei', datenbankStartMoeglich(route(), aus) === true)
  pruefe('ein Titel im Link braucht die vollen Daten (das Panel wartet auf sie)', datenbankStartMoeglich(route({ title: 21 }), aus) === false)
  pruefe('Staffeln zusammengefasst, Titel ohne Synchro oder eine andere Sortierung: nicht aus der Kopfdatei', !datenbankStartMoeglich(route(), { ...aus, grouped: true }) && !datenbankStartMoeglich(route(), { ...aus, zeigeOhneSynchro: true }) && !datenbankStartMoeglich(route({ sort: 'jahr' }), aus))
  pruefe('eine andere Ansicht startet nicht aus der Kopfdatei', datenbankStartMoeglich(route({ view: 'woche' }), aus) === false)
  fenster.__akDbKopf = false
  pruefe('hat das Skript im Kopf der Seite die vollen Dateien vorgeladen (__akDbKopf false), bleibt es dabei', datenbankStartMoeglich(route(), aus) === false)
  fenster.__akDbKopf = true
  pruefe('hat es die Kopfdatei vorgeladen, gilt sie', datenbankStartMoeglich(route(), aus) === true)
  delete fenster.__akDbKopf
}

console.log('\nHolen: Kopfdatei mit Frist')
{
  /* Zeitgeber der Seite als Attrappe: Die Fristen stehen in der Liste, die Probe feuert sie von Hand. */
  const fenster = g.window as Record<string, unknown>
  const zeitgeber: { f: () => void; ms: number; weg: boolean }[] = []
  fenster.setTimeout = (f: () => void, ms: number) => zeitgeber.push({ f, ms, weg: false }) - 1
  fenster.clearTimeout = (id: number) => void (zeitgeber[id]!.weg = true)
  const warte = () => new Promise((fertig) => setTimeout(fertig, 5))
  const start = (stand: string) => ({ data: {}, stand, gesamt }) as never
  const lauf = async (lade: () => Promise<never>) => {
    zeitgeber.length = 0
    const ereignis: string[] = []
    const abbau = holeDatenbankKopf(HEUTE, () => void ereignis.push('setze'), () => void ereignis.push('voll'), lade)
    await warte()
    return { ereignis, abbau, zeitgeber }
  }
  pruefe('die Frist ist 4000 ms', DB_KOPF_FRIST_MS === 4000)
  const gilt = await lauf(async () => start(HEUTE))
  pruefe('eine heutige Kopfdatei wird gesetzt, der volle Weg startet nicht, die Frist ist weg', gilt.ereignis.join() === 'setze' && gilt.zeitgeber.length === 1 && gilt.zeitgeber[0]!.ms === 4000 && gilt.zeitgeber[0]!.weg, [gilt.ereignis, gilt.zeitgeber])
  const gestern = await lauf(async () => start('2026-12-17'))
  pruefe('eine Seite vom Vortag wird nicht gesetzt, der volle Weg startet', gestern.ereignis.join() === 'voll', gestern.ereignis)
  const alt = await lauf(async () => start('2026-12-10'))
  pruefe('eine alte Kopfdatei wird nicht gesetzt, der volle Weg startet', alt.ereignis.join() === 'voll', alt.ereignis)
  const fehler = await lauf(async () => Promise.reject(new Error('404')))
  pruefe('ein Fehler startet den vollen Weg, die Frist ist weg', fehler.ereignis.join() === 'voll' && fehler.zeitgeber[0]!.weg, [fehler.ereignis, fehler.zeitgeber])
  const haengt = await lauf(() => new Promise<never>(() => {}))
  pruefe('hängt die Kopfdatei, steht die Frist (4000 ms) und startet nach Ablauf den vollen Weg', haengt.ereignis.length === 0 && haengt.zeitgeber.length === 1 && haengt.zeitgeber[0]!.ms === 4000 && !haengt.zeitgeber[0]!.weg, [haengt.ereignis, haengt.zeitgeber])
  haengt.zeitgeber[0]!.f()
  pruefe('nach der Frist ist der volle Weg gestartet', haengt.ereignis.join() === 'voll', haengt.ereignis)
  const abgebaut = await lauf(() => new Promise<never>(() => {}))
  abgebaut.abbau()
  pruefe('die Aufräumfunktion nimmt die Frist zurück', abgebaut.zeitgeber[0]!.weg === true)
}

console.log('\nLaden: nur die Kopfdatei und meta.json, die Seite für den Berliner Tag')
{
  /* 00:30 Uhr in Berlin am Folgetag des Baus, in UTC noch der Bautag. */
  const uhrZurueck = festeUhr('2026-12-18T23:30:00Z')
  const mitUntertiteln = { ...nacht, releases: [...nacht.releases, release(34, { slug: 'r-34-omu', sprache: 'omu' })] }
  const dateien: Record<string, unknown> = { [`${DB_KOPF_DATEI}.json`]: mitUntertiteln, 'meta.json': { genres: ['Action'], titleCount: 11 } }
  const gefragt: string[] = []
  g.fetch = async (url: string) => {
    const datei = String(url).split('?')[0]!.split('/').pop() ?? ''
    gefragt.push(datei)
    const inhalt = dateien[datei]
    return { ok: inhalt !== undefined, status: inhalt === undefined ? 404 : 200, json: async () => inhalt }
  }
  const start = await loadDatenbankKopfStart()
  pruefe('gefragt werden nur die Kopfdatei und meta.json', [...gefragt].sort().join() === 'datenbank-kopf.json,meta.json', gefragt)
  pruefe('der Datensatz trägt die Karten des Folgetags in seiner Reihenfolge, die Releases (ohne die mit Untertiteln allein) und keine Termine', ids(start.data.titles) === '34,37,33' && start.data.releases.length === 5 && start.data.events.length === 0, [ids(start.data.titles), start.data.releases.length])
  pruefe('Stand und Zahlen des Folgetags reisen mit', start.stand === MORGEN && JSON.stringify(start.gesamt) === JSON.stringify(folgetag.gesamt), [start.stand, start.gesamt])
  pruefe('die Kopf-Titel stehen im Index (Karten, Panel nach dem vollen Datensatz)', start.data.titleById.has(34) && start.data.titleById.has(33))
  gefragt.length = 0
  await loadDatenbankKopfStart()
  pruefe('ein zweiter Aufruf fragt nicht noch einmal', gefragt.length === 0, gefragt)
  uhrZurueck()
}

console.log('\nVerdrahtung')
{
  const quelltext = readFileSync(new URL('./build.ts', import.meta.url), 'utf8')
  const aufrufe = unbedingteAufrufe(quelltext, 'liefereAus').map((a) => a.name)
  pruefe('liefereAus() ruft schreibeDatenbankKopf unbedingt auf, nach der Kachel-Datei', aufrufe.indexOf('schreibeDatenbankKopf') > aufrufe.indexOf('schreibeDatenbankKacheln') && aufrufe.indexOf('schreibeDatenbankKacheln') >= 0, aufrufe)
  const schritt = readFileSync(new URL('./bau/13-14-1-datenbank-kopf.ts', import.meta.url), 'utf8')
  const inner = unbedingteAufrufe(schritt, 'schreibeDatenbankKopf')
  const namen = inner.map((a) => a.name)
  pruefe('der Schritt prüft vor dem Schreiben und bricht bei Widerspruch ab', namen.indexOf('brichAbBeiWiderspruch') >= 0 && namen.indexOf('brichAbBeiWiderspruch') < namen.indexOf('writeJson'), namen)
  pruefe('der Abbruch hängt an der Prüfung der Kopfdatei gegen die Liste', inner.find((a) => a.name === 'brichAbBeiWiderspruch')?.args[0] === 'pruefeDatenbankKopf(kopf, liste, releases, gesamt, heute, morgen)')
  pruefe('der Schritt rechnet den Folgetag mit derselben Liste und gibt ihn in die Datei', schritt.includes('const morgen = vorgabeListe(kacheln, cartoons, kern, releases, addDays(heute, 1))') && schritt.includes('baueDatenbankKopf(liste, releases, gesamt, heute, DB_SEITE, morgen)'))
  pruefe('geschrieben wird die Kopfdatei, nicht die Kachel-Datei', inner.find((a) => a.name === 'writeJson')?.args[1] === 'kopf')
  pruefe('der Schritt liest Kachel-Datei, Cartoons, Kern und Releases und schreibt die Kopfdatei', ['${OUT}/${DB_KACHEL_DATEI}.json', 'const cartoons = liesWestliche()', '${OUT}/titles-core.json', '${OUT}/releases.json', '${OUT}/${DB_KOPF_DATEI}.json'].every((s) => schritt.includes(s)))
  pruefe('der Bau rechnet mit dem Tag aus shared/time.ts (Berliner Tag)', schritt.includes('const heute = todayIso()'))
  const ak = (n: number) => n + 1000
  const aus = uebersetzeDatei(`${DB_KOPF_DATEI}.json`, kopf, ak) as typeof kopf
  pruefe('Kennungen: Titel und Releases laufen auf ak, Cartoons (negativ) und Zahlen bleiben', aus.titles[0]!.id === 1001 && aus.titles[0]!.slug === '1001' && aus.titles[8]!.id === -1 && aus.releases[0]!.titleId === 1001 && aus.releases[3]!.titleId === 1005 && JSON.stringify(aus.gesamt) === JSON.stringify(gesamt) && aus.stand === HEUTE, [aus.titles[0], aus.releases[0]])

  const kennungen = { 'meta.json': 'bbbbbbbb', [`${DB_KOPF_DATEI}.json`]: 'kkkkkkkk' }
  const mitKopf = vorladeSkript({ base: '/', kennungen, ersatz: 'ersatz', datenbank: { von: '2026-12-18', bis: '2026-12-19' } })
  pruefe('Vorladen: die Kopfdatei und meta.json haben ihre Adresse mit Kennung', mitKopf.includes('"datenbank-kopf":"/data/datenbank-kopf.json?v=kkkkkkkk"') && mitKopf.includes('"meta":"/data/meta.json?v=bbbbbbbb"'))
  pruefe('Vorladen: das Skript wählt sie nur für die Datenbank ohne Zusatz in der Adresse, ohne gemerkte Zusammenfassung und ohne Ecchi, am Tag des Baus oder danach', mitKopf.includes("h[0] === 'datenbank' && !h[1] && heute >= K.von && heute <= K.bis") && mitKopf.includes("localStorage.getItem('groupSeasons') !== '1'") && mitKopf.includes("localStorage.getItem('ecchiZeigen') !== '1'"))
  pruefe('Vorladen: die App erfährt es als __akDbKopf', mitKopf.includes('window.__akDbKopf = nimm === db;'))
  pruefe('Vorladen: ohne Kopfdatei im Bau bleibt es bei den vollen Dateien', vorladeSkript({ base: '/', kennungen, ersatz: 'ersatz' }).includes('K = null'))
  /* `tools/kachel-felder-messen.mjs` setzt die Woche des Laufs mit genau diesem Muster ein; fände es `var W = {…};` nicht mehr, bliebe die Bauwoche stehen und der Wochenpfad würde nie gewählt (N-603). */
  const mitWoche = vorladeSkript({ base: '/', kennungen, ersatz: 'ersatz', woche: { von: '2026-12-14', bis: '2026-12-20' }, datenbank: { von: '2026-12-18', bis: '2026-12-19' } })
  pruefe('Vorladen: `var W = {…};` steht als eigene Anweisung (das Muster der Kachel-Felder-Probe trifft es)', /var W = \{[^}]*\};/.test(mitWoche) && /var K = \{[^}]*\};/.test(mitWoche), mitWoche.match(/var W =[^\n]*/)?.[0])

  const start = readFileSync(new URL('../web/src/lib/start-daten.ts', import.meta.url), 'utf8')
  pruefe('start-daten: der Start der Datenbank in der Vorgabe geht über holeDatenbankKopf (Kopfdatei mit Frist)', start.includes('return holeDatenbankKopf(heute, setDbTeil, starteVoll)'))
  pruefe('start-daten: ein offener Titel, andere Filter, Sortierung oder Schalter verlangen sofort die vollen Dateien', start.includes('(dbTeil !== undefined && (route.title === undefined ? !dbGueltig : !titel.gueltig))') && start.includes('datenbankVorgabe(route, schalter)'))
  pruefe('start-daten: das Nachladen der vollen Dateien wartet auf die Bilder der Karten der Datenbank', start.includes("planeNachladen(starteVoll, dbTeil ? 'main img' : undefined)"))
  pruefe('start-daten: bis der volle Datensatz da ist, ist die Kopfdatei der Datensatz der Ansicht', start.includes('voll ?? (teilGueltig ? teil.data : dbAnsicht ? dbTeil.data : undefined)'))
  pruefe('start-daten: die Kopfdatei steht für Kopf und Leiste nur in der Datenbank-Ansicht (sonst wartet die Seite auf den vollen Datensatz)', start.includes("const dbAnsicht = dbTeil !== undefined && kopfGiltHeute(dbTeil, heute) && route.view === 'datenbank'"))
  const app = readFileSync(new URL('../web/src/lib/app-ansicht.ts', import.meta.url), 'utf8')
  pruefe('app-ansicht: kein Kachel-Start, solange nur die Kopfdatei steht', app.includes("route.view !== 'datenbank' || nurKopf) return"))
  pruefe('app-ansicht: die Karten und Zahlen der Kopfdatei stehen, bis die Kachel-Datei oder die vollen Titel da sind', app.includes('const ausKopf = !allTitles && !startTitel && kopfMerk !== undefined') && app.includes('teil: ausKopf ? kopfMerk.gesamt : undefined'))
  pruefe('app-ansicht: andere Filter, Sortierung oder Schalter nehmen die Kopfdatei aus der Quelle', app.includes('const startTitel = kopfPasst ? e.nachgeladen.startTitel : undefined') && app.includes('istVorgabe({ view:'))
  const app2 = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8')
  pruefe('App: Schalter gehen in den Start, die Kopfdatei und die Sortierung in die Ansicht', app2.includes('useStartdaten(route, today, { grouped, zeigeOhneSynchro })') && app2.includes('useNachladeTitel(ohneTermine ? undefined : data, voll, route, zeigeOhneSynchro, dbStart, { heute: today, grouped })') && app2.includes('nachgeladen, sort: route.sort'))
  const db = readFileSync(new URL('../web/src/components/DatabaseView.tsx', import.meta.url), 'utf8')
  pruefe('Ansicht: Kopfzeile und Gruppenköpfe nennen die Zahlen der ganzen Liste, solange nur die Kopfdatei da ist', db.includes('ergebnisse={teil?.ergebnisse ?? liste.length}') && db.includes('zahlen={teil?.zahlen ?? zahlen}') && db.includes('teil?.mitSynchro ?? zaehleMitSynchro(liste)'))
  const bereich = readFileSync(new URL('../web/src/components/DatenbankBereich.tsx', import.meta.url), 'utf8')
  pruefe('Bereich: ohne alle Titel keine Herkunftszahlen und keine Zähler am Filter (sie wären falsch)', bereich.includes('teilweise ? undefined : zaehleHerkunft(p.quelle)') && bereich.includes('teilweise ? undefined : { titel: p.quelle'))
}

/* N-843: Kachelbilder der Datenbank im Kopf der Seite (`kopfBilder`, `bilderSkript`). Das Skript läuft hier wirklich, gegen Attrappen für Adresse, Speicher und Kopf. */
{
  const { kopfBilder } = await import('../tools/vite-vorladen-bilder.ts')
  const { kachelCover, KACHEL_BILD_HOCH } = await import('../web/src/lib/kachel-bild.ts')
  const tmdb = (n: string) => `https://image.tmdb.org/t/p/w500/${n}.jpg`
  const anilist = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1-a.jpg'
  const titel = [{ coverImage: tmdb('a') }, { coverImage: anilist }, { coverImage: tmdb('c') }]
  const bilder = kopfBilder(titel)
  pruefe('Bilder: die ersten KACHEL_BILD_HOCH Titel, in der Reihenfolge der Liste', bilder.length === KACHEL_BILD_HOCH && bilder[0]!.src.includes('/a.jpg') && bilder[1]!.src.includes('/bx1-a.jpg'), bilder)
  pruefe('Bilder: src, srcset und sizes sind die der Kachel (sonst lädt der Browser das Bild doppelt)', JSON.stringify(bilder) === JSON.stringify(titel.slice(0, KACHEL_BILD_HOCH).map((t) => kachelCover(t.coverImage))))
  pruefe('Bilder: TMDB w500 wird zu w342 mit vier Stufen, AniList large zu medium', bilder[0]!.src.includes('/w342/a.jpg') && bilder[0]!.srcSet?.split(', ').length === 4 && bilder[1]!.src.includes('/cover/medium/'), bilder)
  pruefe('Bilder: ein Titel ohne Cover zählt nicht mit, ohne Titel keine Bilder', kopfBilder([{}, { coverImage: tmdb('b') }]).length === 1 && kopfBilder([]).length === 0)

  const lauf = (bilderOpt: typeof bilder | undefined, hash: string, ls: Record<string, string> = {}, tage: Partial<Parameters<typeof vorladeSkript>[0]> = {}): string[] => {
    const skript = vorladeSkript({ base: '/', kennungen: { 'meta.json': 'bbbbbbbb', [`${DB_KOPF_DATEI}.json`]: 'kkkkkkkk' }, ersatz: 'ersatz', datenbank: { von: '0000-01-01', bis: '9999-12-31' }, ...(bilderOpt ? { bilder: bilderOpt } : {}), ...tage })
    const links: string[] = []
    const knoten = () => { const a: Record<string, string> = {}; return { setAttribute: (k: string, v: string) => { a[k] = v }, a, set rel(v: string) { a.rel = v }, set as(v: string) { a.as = v }, set href(v: string) { a.href = v }, set crossOrigin(v: string) { a.crossOrigin = v } } }
    const el: ReturnType<typeof knoten>[] = []
    const doc = { createElement: () => { const k = knoten(); el.push(k); return k }, head: { appendChild: (k: ReturnType<typeof knoten>) => links.push(`${k.a.as ?? k.a.rel}|${k.a.href}|${k.a.imagesrcset ?? ''}|${k.a.imagesizes ?? ''}|${k.a.fetchpriority ?? ''}`) } }
    const speicherLauf = { getItem: (k: string) => ls[k] ?? null }
    new Function('document', 'location', 'localStorage', 'window', skript.replace(/^<script>|<\/script>$/g, ''))(doc, { hash, pathname: '/' }, speicherLauf, {})
    return links
  }
  const bildLinks = (l: string[]) => l.filter((x) => x.startsWith('image|'))
  const mit = bildLinks(lauf(bilder, '#/datenbank'))
  pruefe('Vorladen: die Datenbank in der Vorgabe holt das erste Bild mit hohem Vorrang, mit srcset und sizes der Kachel', mit.length === 1 && mit[0] === `image|${bilder[0]!.src}|${bilder[0]!.srcSet}|${bilder[0]!.sizes}|high`, mit)
  const verbunden = (l: string[]) => l.filter((x) => x.startsWith('preconnect|')).map((x) => x.split('|')[1]).join()
  pruefe('Vorladen: zum Rechner des zweiten steht nur die Verbindung (zwei Bilder nähmen dem Bündel die Leitung)', verbunden(lauf(bilder, '#/datenbank')) === 'https://s4.anilist.co' && verbunden(lauf(bilder, '#/datenbank', { hidden: '[1]' })) === '' && verbunden(lauf(bilder, '#/woche')) === '', lauf(bilder, '#/datenbank'))
  {
    const zwei = { datenbank: { von: HEUTE, bis: MORGEN }, bilderMorgen: kopfBilder([{ coverImage: tmdb('m') }, { coverImage: tmdb('a') }]) }
    const am = (iso: string, tage = {}) => {
      const zurueck = festeUhr(iso)
      const l = lauf(bilder, '#/datenbank', {}, { ...zwei, ...tage })
      zurueck()
      return [bildLinks(l).length, l.some((x) => x.includes('datenbank-kopf')), bildLinks(l).map((x) => /\/([^/|]+)\.jpg\|/.exec(x)?.[1]).join()] as const
    }
    pruefe('Vorladen: am Bautag die Bilder des Bautags, am Folgetag (00:30 Berlin) die des Folgetags', am('2026-12-18T12:00:00Z').join() === '1,true,a' && am('2026-12-18T23:30:00Z').join() === '1,true,m', [am('2026-12-18T12:00:00Z'), am('2026-12-18T23:30:00Z')])
    pruefe('Vorladen: zwei Tage danach weder Kopfdatei noch Bilder', am('2026-12-20T12:00:00Z').join() === '0,false,', am('2026-12-20T12:00:00Z'))
    pruefe('Vorladen: gleiche Bilder an beiden Tagen stehen nur einmal im Skript', am('2026-12-18T23:30:00Z', { bilderMorgen: bilder })[2] === 'a' && vorladeSkript({ base: '/', kennungen: {}, ersatz: 'e', bilder, bilderMorgen: bilder }) === vorladeSkript({ base: '/', kennungen: {}, ersatz: 'e', bilder }))
  }
  pruefe('Vorladen: dazu weiter die Kopfdatei und meta.json (die Bilder ersetzen nichts)', lauf(bilder, '#/datenbank').filter((x) => x.startsWith('fetch|')).length === 2)
  pruefe('Vorladen: ohne Bilder im Bau kein Bild-Link und das Skript bleibt gültig', bildLinks(lauf(undefined, '#/datenbank')).length === 0 && lauf(undefined, '#/datenbank').length === 2)
  pruefe('Vorladen: der Kalender holt keine Datenbank-Bilder', bildLinks(lauf(bilder, '')).length === 0 && bildLinks(lauf(bilder, '#/woche')).length === 0)
  pruefe('Vorladen: Datenbank mit Zusatz in der Adresse (Suche, Titel) holt keine Bilder', bildLinks(lauf(bilder, '#/datenbank?q=x')).length === 0 && bildLinks(lauf(bilder, '#/datenbank?t=21')).length === 0)
  pruefe('Vorladen: gemerkte versteckte Titel oder Favoriten (andere erste Karte) holen keine Bilder', bildLinks(lauf(bilder, '#/datenbank', { hidden: '[1]' })).length === 0 && bildLinks(lauf(bilder, '#/datenbank', { favorites: '[1]' })).length === 0)
  pruefe('Vorladen: Staffeln zusammengefasst oder Ecchi an (nicht die Vorgabe) holen keine Bilder', bildLinks(lauf(bilder, '#/datenbank', { groupSeasons: '1' })).length === 0 && bildLinks(lauf(bilder, '#/datenbank', { ecchiZeigen: '1' })).length === 0)
  pruefe('Vorladen: ein `<` in einer Bildadresse bricht das Skript nicht aus (als \\u003c)', !vorladeSkript({ base: '/', kennungen: {}, ersatz: 'e', bilder: [{ src: 'https://x/</script>.jpg' }] }).slice(8, -9).includes('</script>'))
  const bau = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
  pruefe('Verdrahtung: der Bau gibt die ersten Titel der Kopfdatei als Bilder ins Skript', bau.includes('bilder = kopfBilder(k.titles)') && bau.includes('woche, datenbank, saison, bilder, bilderMorgen, pakete, kopfBilder: kopfAnsicht, panel, newsErst: news?.erst, wocheErst: '))
  pruefe('Verdrahtung: der Folgetag zählt nur, wenn die Datei ihn trägt, und bringt seine eigenen Bilder mit', bau.includes('datenbank = { von: k.stand, bis: k.morgen?.tag ?? k.stand }') && bau.includes('if (k?.morgen) bilderMorgen = kopfBilder(kopfSeite(k, k.morgen.tag).titles)'))
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-datenbank-kopf: ok (Schnitt, gleiche erste Seite, Prüfung, Gültigkeit, Laden, Verdrahtung)')
