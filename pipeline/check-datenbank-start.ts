/**
 * Zusicherungen zum Start der Datenbank aus der Kachel-Datei (A-78: Die Liste wartete auf `titles.json`, 889 KB gzip):
 * 1. Ablauf (`web/src/lib/datenbank-laden.ts`): erst die Kachel-Datei, die vollen Titel erst nach dem Plan; ohne Kachel-Datei sofort wie früher.
 * 2. Laden (`loadDatenbankStart`): fragt nur `datenbank-kacheln.json`, nie `titles.json`; Kern vor Kachel, Ecchi aus, Index unberührt.
 * 3. Gleiche Ansicht: Liste, Gruppen, Zähler und Fundstellen aus der Kachel-Datei sind mit denen aus `titles.json` Eintrag für Eintrag gleich,
 *    für die Vorgabe, Filter, Suche und alle Sortierungen (die Fixture trägt alle Felder der Abzugsliste).
 * 4. Verdrahtung: `app-ansicht.ts` zeigt die Liste schon mit den Kacheln und hält die großen Nachlader bis zum Plan zurück.
 * Aufruf: `npm run check:logic` (steckt darin) oder `tsx pipeline/check-datenbank-start.ts`.
 */
import { readFileSync } from 'node:fs'
import type { Title } from '../shared/types.ts'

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

const BASIS = JSON.parse(`{
  "slug": "x", "titleRomaji": "X", "format": "TV", "episodes": 12, "jpYear": 2020, "jpSeason": "SPRING", "jpEnd": "2020-06-30",
  "genres": ["Action"], "keywords": ["Schule"], "coverImage": "https://example.invalid/c.jpg", "bannerImage": "https://example.invalid/b.jpg",
  "bannerVon": 1, "trailer": {"site": "youtube", "id": "abc"}, "anisearchId": 1, "annId": 2, "malId": 3, "runtimeMin": 24,
  "scoreQuelle": "anilist", "genreQuelle": "anilist", "angebotSeit": "2026-01-01", "ausgabenOhneDe": [{"publisher": "x"}],
  "entfernteStreams": [{"platform": "netflix"}], "studios": ["MADHOUSE"], "dubConfidence": "high", "fsk": 12, "score": 70, "hasVoices": true,
  "streams": [{"platform": "netflix", "dub": true, "zugang": "abo", "url": "https://example.invalid/n", "herkunft": "tmdb"}],
  "watchLinks": [{"name": "aniSearch", "kind": "buy", "zugang": "kauf", "url": "https://example.invalid/w"}]
}`) as Record<string, unknown>
const GENRES = [['Action'], ['Drama', 'Horror'], ['Comedy'], ['Fantasy', 'Action'], ['Sport']]
const PLATTFORMEN = ['netflix', 'primevideo', 'crunchyroll', 'disneyplus']

function titel(i: number): Title {
  const reihe = 100 + Math.floor(i / 3)
  const stream = { ...(BASIS.streams as object[])[0], platform: PLATTFORMEN[i % PLATTFORMEN.length] }
  const erstausgabe = i % 10 === 0 ? { von: '2026-12-01', bis: '2027-01-01', synchro: true } : i % 10 === 1 ? { von: '2027-02-01', synchro: true } : undefined
  return {
    ...BASIS,
    id: i + 1,
    slug: `t-${i + 1}`,
    titleRomaji: `Titel ${String.fromCharCode(65 + (i % 26))}${i}`,
    titleDe: i % 4 === 0 ? `Deutscher Name ${i}` : undefined,
    franchiseId: reihe,
    jpYear: 2000 + (i % 27),
    score: 40 + ((i * 7) % 60),
    fsk: [0, 6, 12, 16, 18][i % 5],
    genres: GENRES[i % GENRES.length],
    keywords: i % 2 === 0 ? ['Schule'] : ['Magie', 'Krieg'],
    streams: i % 6 === 5 ? [] : [stream],
    deErstausgabe: erstausgabe,
    tr: i,
  } as unknown as Title
}

const ECCHI = { ...titel(47), genres: ['Ecchi'] } as Title
const TITEL: Title[] = [...Array.from({ length: 47 }, (_, i) => titel(i)), ECCHI]
const KERN = TITEL.slice(0, 8)
const dateien: Record<string, unknown> = {
  'titles-core.json': KERN,
  'releases.json': [],
  'events.json': [],
  'meta.json': { genres: ['Action', 'Comedy', 'Drama', 'Fantasy', 'Horror', 'Sport'], titleCount: TITEL.length },
}
const gefragt: string[] = []
g.fetch = async (url: string) => {
  const datei = String(url).split('?')[0].split('/').pop() ?? ''
  gefragt.push(datei)
  const inhalt = dateien[datei]
  return { ok: inhalt !== undefined, status: inhalt === undefined ? 404 : 200, json: async () => inhalt }
}

const { starteDatenbankLaden } = await import('../web/src/lib/datenbank-laden.ts')
const { loadDataset, loadDatenbankStart } = await import('../web/src/lib/data.ts')
const { baueDatenbankKacheln } = await import('../shared/datenbank-kacheln.ts')
const { titelQuelle, stabileQuelle } = await import('../web/src/lib/titel-quelle.ts')
const { titelFuerAnsichtGen, EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
const { groupByFranchise } = await import('../web/src/lib/db-gruppen.ts')
const { ordneListe } = await import('../web/src/lib/db-liste.ts')
const { ohneEcchi } = await import('../web/src/lib/ecchi.ts')

console.log('\nAblauf: erst die Kacheln, dann die vollen Titel')
{
  const ereignis: string[] = []
  let plan: (() => void) | undefined
  let abgebaut = 0
  let fertig!: (t: Title[]) => void
  const start = new Promise<Title[]>((f) => (fertig = f))
  starteDatenbankLaden({
    start: () => start,
    voll: async () => {
      ereignis.push('voll')
      return [TITEL[0]!]
    },
    planen: (los) => {
      ereignis.push('geplant')
      plan = los
      return () => void abgebaut++
    },
    zeigeStart: (t) => void ereignis.push(`start ${t.length}`),
    zeigeVoll: (t) => void ereignis.push(`zeigeVoll ${t.length}`),
    nachladenFrei: () => void ereignis.push('frei'),
  })
  pruefe('vor der Antwort der Kachel-Datei geschieht nichts', ereignis.length === 0, ereignis)
  fertig(TITEL)
  await new Promise((f) => setTimeout(f, 5))
  pruefe('die Kacheln werden gezeigt und das Nachladen nur geplant', ereignis.join() === 'start 48,geplant', ereignis)
  plan!()
  await new Promise((f) => setTimeout(f, 5))
  pruefe('nach dem Plan: Nachlader frei, volle Titel geladen und gezeigt', ereignis.join() === 'start 48,geplant,frei,voll,zeigeVoll 1', ereignis)
  pruefe('ohne Abbruch wird nichts abgebaut', abgebaut === 0)
}
{
  const ereignis: string[] = []
  starteDatenbankLaden({
    start: () => Promise.reject(new Error('404')),
    voll: async () => {
      ereignis.push('voll')
      return TITEL
    },
    planen: () => {
      ereignis.push('geplant')
      return () => {}
    },
    zeigeStart: () => void ereignis.push('start'),
    zeigeVoll: (t) => void ereignis.push(`zeigeVoll ${t.length}`),
    nachladenFrei: () => void ereignis.push('frei'),
  })
  await new Promise((f) => setTimeout(f, 5))
  pruefe('ohne Kachel-Datei: sofort die volle Datei, ohne Plan und ohne Kacheln', ereignis.join() === 'frei,voll,zeigeVoll 48', ereignis)
}
{
  /* Offenes Panel: kein Kachel-Start; die volle Datei wartet (nach dem Kopfbild, check-kopf-bild-lcp.ts) auf den Plan, also auf die Bilder der Liste (N-640). */
  const ereignis: string[] = []
  let plan: (() => void) | undefined
  let abgebaut = 0
  const abbau = starteDatenbankLaden({
    voll: async () => {
      ereignis.push('voll')
      return TITEL
    },
    planen: (los) => {
      ereignis.push('geplant')
      plan = los
      return () => void abgebaut++
    },
    zeigeStart: () => void ereignis.push('start'),
    zeigeVoll: (t) => void ereignis.push(`zeigeVoll ${t.length}`),
    nachladenFrei: () => void ereignis.push('frei'),
  })
  await new Promise((f) => setTimeout(f, 5))
  pruefe('ohne `start` (Panel offen): nur geplant, die volle Datei wartet auf die Bilder', ereignis.join() === 'geplant', ereignis)
  plan!()
  await new Promise((f) => setTimeout(f, 5))
  pruefe('ohne `start`: nach dem Plan Nachlader frei, volle Titel geladen und gezeigt, ohne Kacheln', ereignis.join() === 'geplant,frei,voll,zeigeVoll 48', ereignis)
  abbau()
  pruefe('ohne `start`: der Abbruch baut den Plan ab', abgebaut === 1, abgebaut)
}
{
  const ereignis: string[] = []
  let abgebaut = 0
  const abbruch = starteDatenbankLaden({
    start: async () => TITEL,
    voll: async () => {
      ereignis.push('voll')
      return TITEL
    },
    planen: () => () => void abgebaut++,
    zeigeStart: () => void ereignis.push('start'),
    zeigeVoll: () => void ereignis.push('zeigeVoll'),
    nachladenFrei: () => void ereignis.push('frei'),
  })
  await new Promise((f) => setTimeout(f, 5))
  abbruch()
  pruefe('Abbruch nach dem Plan baut den Plan ab, die vollen Titel starten nie', abgebaut === 1 && ereignis.join() === 'start', [abgebaut, ereignis])
}
{
  const ereignis: string[] = []
  let fertig!: (t: Title[]) => void
  const abbruch = starteDatenbankLaden({
    start: () => new Promise<Title[]>((f) => (fertig = f)),
    voll: async () => [],
    planen: () => () => {},
    zeigeStart: () => void ereignis.push('start'),
    zeigeVoll: () => void ereignis.push('zeigeVoll'),
    nachladenFrei: () => void ereignis.push('frei'),
  })
  abbruch()
  fertig(TITEL)
  await new Promise((f) => setTimeout(f, 5))
  pruefe('Abbruch vor der Antwort: nichts wird gezeigt', ereignis.length === 0, ereignis)
}
{
  const ereignis: string[] = []
  let plan: (() => void) | undefined
  const abbruch = starteDatenbankLaden({
    start: async () => TITEL,
    voll: async () => {
      ereignis.push('voll')
      return TITEL
    },
    planen: (los) => {
      plan = los
      return () => {}
    },
    zeigeStart: () => {},
    zeigeVoll: () => void ereignis.push('zeigeVoll'),
    nachladenFrei: () => void ereignis.push('frei'),
  })
  await new Promise((f) => setTimeout(f, 5))
  abbruch()
  plan!()
  await new Promise((f) => setTimeout(f, 5))
  pruefe('ein Plan, der nach dem Abbruch noch feuert, lädt nichts', ereignis.length === 0, ereignis)
}
{
  const ereignis: string[] = []
  let plan: (() => void) | undefined
  let fertig!: (t: Title[]) => void
  const abbruch = starteDatenbankLaden({
    start: async () => TITEL,
    voll: () => new Promise<Title[]>((f) => (fertig = f)),
    planen: (los) => {
      plan = los
      return () => {}
    },
    zeigeStart: () => {},
    zeigeVoll: () => void ereignis.push('zeigeVoll'),
    nachladenFrei: () => {},
  })
  await new Promise((f) => setTimeout(f, 5))
  plan!()
  abbruch()
  fertig(TITEL)
  await new Promise((f) => setTimeout(f, 5))
  pruefe('eine späte Antwort der vollen Titel nach dem Abbruch wird nicht mehr gezeigt', ereignis.length === 0, ereignis)
}

console.log('\nLaden: nur die Kachel-Datei')
dateien['datenbank-kacheln.json'] = baueDatenbankKacheln(TITEL)
const data = await loadDataset()
gefragt.length = 0
const start = await loadDatenbankStart(data)
pruefe('gefragt wird nur datenbank-kacheln.json, nie titles.json', gefragt.join() === 'datenbank-kacheln.json', gefragt)
pruefe('alle Titel in der Reihenfolge der Datei, nur der Ecchi-Titel ist ausgeblendet', start.map((t) => t.id).join() === TITEL.slice(0, 47).map((t) => t.id).join(), start.length)
pruefe('ein Kern-Titel behält seine vollen Felder (Trailer, Banner)', 'trailer' in start[0]! && 'bannerImage' in start[0]!, Object.keys(start[0]!))
pruefe('ein Titel außerhalb des Kerns trägt sie nicht', !('trailer' in start[20]!) && !('bannerImage' in start[20]!), Object.keys(start[20]!))
pruefe('der Index bleibt unberührt: Kachel-Titel stehen nicht in titleById', !data.titleById.has(21) && data.titleById.size === KERN.length, data.titleById.size)
gefragt.length = 0
await loadDatenbankStart(data)
pruefe('ein zweiter Aufruf fragt nicht noch einmal', gefragt.length === 0, gefragt)

console.log('\nGleiche Ansicht: Kacheln und titles.json')
const HEUTE = '2026-12-17'
const vollListe = ohneEcchi(TITEL.map((t) => ({ ...t, ...(data.titleById.get(t.id) ?? {}) }) as Title))
function ansicht(quelleListe: Title[], filter: typeof EMPTY_FILTERS, sort: string, gruppiert: boolean): string {
  const quelle = titelQuelle(data.titles, quelleListe, undefined, false, undefined)
  const lauf = titelFuerAnsichtGen(quelle, data, filter, HEUTE, new Set(), gruppiert)
  let schritt = lauf.next()
  while (!schritt.done) schritt = lauf.next()
  const liste = schritt.value.liste
  const basis = gruppiert ? groupByFranchise(liste) : liste.map((t) => ({ main: t, members: [t] }))
  const o = ordneListe(basis, sort, filter.search, data.releasesByTitle, HEUTE)
  const zeilen = o.liste.map((e) => [e.main.id, e.art, e.titelId, e.staffel, e.ab])
  return JSON.stringify([zeilen, o.zahlen, [...schritt.value.fundstellen.keys()]])
}
const F = (teil: object) => ({ ...EMPTY_FILTERS, ...teil }) as typeof EMPTY_FILTERS
const faelle: [string, typeof EMPTY_FILTERS][] = [
  ['Vorgabe', EMPTY_FILTERS],
  ['Genre', F({ genres: ['Action'] })],
  ['Schlagwort', F({ keywords: ['Magie'] })],
  ['Plattform', F({ platforms: ['netflix'] })],
  ['ohne Plattform', F({ excluded: { ...EMPTY_FILTERS.excluded, platforms: ['primevideo'] } })],
  ['FSK', F({ fsk: [12] })],
  ['Jahr', F({ years: [2005] })],
  ['Wertung', F({ minScore: 70 })],
  ['verfügbar', F({ availableOnly: true })],
  ['Suche Name', F({ search: 'Titel B' })],
  ['Suche deutscher Name', F({ search: 'Deutscher Name 4' })],
]
let abweichend = 0
let anzahl = 0
for (const [name, f] of faelle) {
  for (const [sort, gruppiert] of [['relevanz', true], ['relevanz', false], ['titel', true], ['jahr', false], ['score', true]] as const) {
    anzahl++
    if (ansicht(vollListe, f, sort, gruppiert) !== ansicht(start, f, sort, gruppiert)) {
      abweichend++
      console.error(`    abweichend: ${name}, ${sort}, ${gruppiert ? 'gruppiert' : 'einzeln'}`)
    }
  }
}
pruefe(`${anzahl} Ansichten (Vorgabe, Filter, Suche, Sortierungen) sind aus Kacheln und aus titles.json gleich`, abweichend === 0, abweichend)
const vorgabe = JSON.parse(ansicht(start, EMPTY_FILTERS, 'relevanz', true)) as [unknown[], Record<string, number>, string[]]
pruefe('die Fixture deckt laufend, demnächst und erschienen ab', (vorgabe[1].laeuft ?? 0) > 0 && (vorgabe[1].bald ?? 0) > 0 && (vorgabe[1].erschienen ?? 0) > 0, vorgabe[1])
pruefe('die Suche der Fixture findet etwas', (JSON.parse(ansicht(start, F({ search: 'Titel B' }), 'relevanz', true)) as unknown[][])[0]!.length > 0)

console.log('\nStabile Quelle: dieselbe Kennungsfolge, dieselbe Liste (N-614)')
{
  const kachelQuelle = titelQuelle(data.titles, start, undefined, false, undefined)
  const vollQuelle = titelQuelle(data.titles, vollListe, undefined, false, undefined)
  pruefe('Fixture: Kachel- und Volllisten sind verschiedene Listen mit gleicher Kennungsfolge', kachelQuelle !== vollQuelle && kachelQuelle.map((t) => t.id).join() === vollQuelle.map((t) => t.id).join())
  pruefe('ohne Suche bleibt die Kachel-Liste stehen, wenn die vollen Titel kommen', stabileQuelle(kachelQuelle, vollQuelle, false) === kachelQuelle)
  pruefe('mit Suche gilt die volle Liste (die Synonyme kommen mit ihr)', stabileQuelle(kachelQuelle, vollQuelle, true) === vollQuelle)
  pruefe('der erste Aufruf (noch keine Liste) nimmt die neue', stabileQuelle(undefined, vollQuelle, false) === vollQuelle)
  pruefe('dieselbe Liste bleibt dieselbe', stabileQuelle(vollQuelle, vollQuelle, false) === vollQuelle)
  pruefe('eine Liste mit anderer Länge (Cartoons oder Titel ohne Synchro kommen) gilt neu', stabileQuelle(kachelQuelle, vollQuelle.slice(1), false) !== kachelQuelle)
  const kuerzer = vollQuelle.slice(0, -1)
  pruefe('eine kürzere Liste mit gleichem Anfang gilt neu (Länge zählt)', stabileQuelle(kachelQuelle, kuerzer, false) === kuerzer)
  const laenger = [...vollQuelle, { ...vollQuelle[0]!, id: 987654 }]
  pruefe('eine längere Liste mit gleichem Anfang gilt neu (Länge zählt)', stabileQuelle(kachelQuelle, laenger, false) === laenger)
  const vertauscht = [vollQuelle[1]!, vollQuelle[0]!, ...vollQuelle.slice(2)]
  pruefe('gleich lang, aber eine andere Reihenfolge gilt neu', stabileQuelle(kachelQuelle, vertauscht, false) === vertauscht)
  const andere = vollQuelle.map((t, i) => (i === vollQuelle.length - 1 ? { ...t, id: t.id + 9000 } : t))
  pruefe('gleich lang, aber eine andere Kennung am Ende gilt neu', stabileQuelle(kachelQuelle, andere, false) === andere)
}

console.log('\nVerdrahtung: app-ansicht.ts')
{
  const quelltext = readFileSync(new URL('../web/src/lib/app-ansicht.ts', import.meta.url), 'utf8')
  pruefe('die Liste steht mit den Kacheln (geladen und Quelle fallen auf startTitel zurück)', quelltext.includes('listeSteht.current = !!(allTitles ?? startTitel)') && quelltext.includes('allTitles ?? startTitel, ohneSynchro'))
  pruefe('die Liste der Datenbank läuft durch stabileQuelle (kein zweites Rechnen, wenn die vollen Titel dieselbe Kennungsfolge haben; Suche: neu)', quelltext.includes('stabileQuelle(letzteQuelle.current, neueQuelle, filters.search.trim() !== \'\')') && quelltext.includes('letzteQuelle.current = quelle'))
  pruefe('die Kalendertermine rechnen nur in Woche und Monat (aktiv; sonst stehen die Eingaben des letzten Besuchs still)', quelltext.includes('if (aktiv) letzte.current = [') && quelltext.includes('tvAus: boolean, aktiv: boolean)') && readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8').includes('tvAus, kalenderOffen)'))
  pruefe('der Ablauf startet aus loadDatenbankStart und plant das Nachladen nach den Bildern der Karten', quelltext.includes('start: kopfZuerst ? undefined : () => Promise.all([loadDatenbankStart(data), ladeDatenbankCartoons(data, false)])') && quelltext.includes("const nachBildern = (los: () => void) => planeNachladen(los, 'main img')") && quelltext.includes('planen: (los) => (kopfZuerst ? planeNachListe(liste, los, nachBildern) : nachBildern(los))'))
  pruefe('die Cartoons stehen im selben Zug wie die Kacheln in der Liste (ein Sprung der Karten, nicht zwei; CLS der Seite „Titel“, PR 7166)', quelltext.includes('setCartoons(cartoonsZumStart)') && quelltext.indexOf('setCartoons(cartoonsZumStart)') < quelltext.indexOf('setStartTitel(kacheln)'))
  pruefe('die vollen Titel kommen mit den Synonymen und ersetzen die Kacheln', readFileSync(new URL('../web/src/lib/datenbank-nach-kopf.ts', import.meta.url), 'utf8').includes('Promise.all([loadAllTitles(data), loadSynonyme()])') && quelltext.includes('voll: () => ladeDatenbankTitel(data, kopfZuerst)') && quelltext.includes('zeigeVoll: setAllTitles'))
  pruefe('Cartoons der Datenbank warten auf das freie Nachladen (der Direktaufruf eines Cartoons nicht)', quelltext.includes("(route.view === 'datenbank' && nachladenFrei) || (route.title !== undefined"))
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-datenbank-start: ok (Ablauf, Laden, gleiche Ansicht, Verdrahtung)')
