/**
 * **Montags früh startet der Kalender aus der Startdatei, auch wenn der letzte Bau vom Sonntag ist** (28.12.2026: bis zum ersten Bau der Woche lud jeder die vollen Dateien).
 * Gefahren werden der echte Seitenbau, das echte Vorlade-Skript, das echte Budget und der echte Start der App (`useStartdaten`), der Datenstand ist vom Sonntag, 27.12.2026:
 * 1. Der Bau legt die Woche 28.12. bis 03.01. dazu, geschnitten wie vom Datenbau, unter derselben Grenze.
 * 2. Das Skript wechselt um Mitternacht Berliner Zeit das Dateipaar und lädt nie beide; kennt der Stand keine der Wochen, bleibt es bei den vollen Dateien.
 * 3. Die App wählt genauso. Wechselt der Tag bei offener Seite, holt sie die vollen Dateien; fehlt das Paar offline, ohne Wartezeit.
 * Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-naechste-woche.ts`.
 */
import { randomBytes } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import vm from 'node:vm'
import { gzipSync } from 'node:zlib'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { addDays } from '../shared/time.ts'
import { baueWochenDatei, type WochenDatei } from '../shared/wochen-datei.ts'
import { entpackeKachel, packeKachel } from '../shared/wochen-packen.ts'
import { fuegeWoche, type WochenRest, type WochenTeil } from '../shared/wochen-teil.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, zeitscheibeSofort } from '../tools/mini-dom.ts'
import { eigeneKennungen, uebersetzteKopie } from '../tools/vite-kennungen.ts'
import { ohneKommentare, vorladeSkript } from '../tools/vite-vorladen.ts'
import { ergaenzeNaechsteWoche } from './lib/naechste-woche.ts'
import { TAGE, wochenKulisse } from './lib/wochen-kulisse.ts'

const { bewerte } = (await import('../tools/start-budget.mjs' as string)) as { bewerte: (dist: string) => { code: number; text: string } }

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const SONNTAG = TAGE[6]
const MONTAG = addDays(SONNTAG, 1)
const NEUE_TAGE = TAGE.map((t) => addDays(t, 7))
const HIER = process.cwd()
const gzip = (text: string): number => gzipSync(text, { level: 9 }).length

interface Bestand extends Pick<WochenDatei, 'titles' | 'releases' | 'events'> {
  woche: WochenDatei
}

/** Zwei Wochen mit denselben Titeln: In der zweiten läuft überall die nächste Folge. Ein Titel trägt im vollen Bestand Felder, die keine Kachel liest. */
function bestand(jeTag: number): Bestand {
  const woche = wochenKulisse(jeTag)
  const spaeter = woche.events.filter((e) => e.date >= TAGE[0]).map((e) => ({ ...e, date: addDays(e.date, 7), episode: e.episode! + 2, id: `${e.releaseSlug}@${addDays(e.date, 7)}#${e.episode! + 2}` }))
  const danach = woche.events.slice(-3).map((e) => ({ ...e, date: addDays(SONNTAG, 8), id: `${e.releaseSlug}@spaeter` }))
  return { woche, titles: woche.titles.map((t, i) => (i === 1 ? { ...t, titleDe: 'Name', synopsis: 'Text' } : t)), releases: woche.releases, events: [...woche.events, ...spaeter, ...danach] }
}

const NAMEN = ['woche-start', 'woche-rest', 'woche-start-naechste', 'woche-rest-naechste']

/** Der Seitenbau am Sonntagabend über diesem Bestand: die Dateien der übersetzten Kopie, ob `dist/data` dieselben ausliefert, und das Urteil des Budgets. */
function baue(b: Bestand, voll = true) {
  const wurzel = mkdtempSync(join(tmpdir(), 'naechste-woche-'))
  try {
    const quelle = join(wurzel, 'public', 'data')
    const dist = join(wurzel, 'dist')
    for (const d of [quelle, join(wurzel, 'data'), join(dist, 'data')]) mkdirSync(d, { recursive: true })
    const schreibe = (name: string, inhalt: unknown) => writeFileSync(join(quelle, `${name}.json`), JSON.stringify(inhalt))
    schreibe('meta', { generatedAt: `${SONNTAG}T21:20:00Z` })
    schreibe('woche-kacheln', packeKachel(b.woche))
    if (voll) for (const [n, inhalt] of [['titles-core', b.titles], ['releases', b.releases], ['events', b.events]] as const) schreibe(n, inhalt)
    writeFileSync(join(wurzel, 'data', 'kennungen.json'), JSON.stringify({ titel: b.titles.map((t) => [t.id, t.id, 0]) }))
    const kopie = uebersetzteKopie(wurzel)
    cpSync(quelle, join(dist, 'data'), { recursive: true })
    process.chdir(wurzel)
    const liefereAus = eigeneKennungen(kopie).closeBundle as () => void
    liefereAus()
    const text = (ordner: string, n: string) => (existsSync(join(ordner, `${n}.json`)) ? readFileSync(join(ordner, `${n}.json`), 'utf8') : undefined)
    const dateien = Object.fromEntries(NAMEN.map((n) => [n, text(kopie, n)]))
    const lies = (n: string) => (dateien[n] ? (JSON.parse(dateien[n]) as WochenTeil) : undefined)
    const naechste = lies('woche-start-naechste')
    const skript = vorladeSkript({ base: '/', kennungen: {}, ersatz: 'x', woche: { von: b.woche.von, bis: b.woche.bis }, wocheErst: lies('woche-start')?.erst, wocheNaechste: naechste })
    writeFileSync(join(dist, 'index.html'), `<script type="module" src="/a.js"></script><link rel="stylesheet" href="/a.css">${skript}`)
    writeFileSync(join(dist, 'a.js'), randomBytes(174 * 1024))
    writeFileSync(join(dist, 'a.css'), '')
    return { dateien, gleich: NAMEN.every((n) => text(kopie, n) === text(join(dist, 'data'), n)), budget: bewerte(dist), skript, start: lies('woche-start')!, rest: lies('woche-rest')!, naechste: naechste!, naechsteRest: lies('woche-rest-naechste') as unknown as WochenRest }
  } finally {
    process.chdir(HIER)
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const roh = <T>(x: T): T => structuredClone(x)
const VOLL = bestand(24)
const bau = baue(VOLL)

console.log('\nDer Seitenbau legt die Folgewoche dazu')
{
  const { naechste, naechsteRest } = bau
  pruefe('sie beginnt am Montag nach dem Stand und reicht über den Jahreswechsel', naechste?.von === MONTAG && naechste?.bis === '2027-01-03', [naechste?.von, naechste?.bis])
  pruefe('die Startdatei trägt den Montag ganz und bleibt unter 10 KB, obwohl die Woche nicht hineinpasst', naechste?.erst?.von === MONTAG && naechste.erst.bis >= MONTAG && gzip(bau.dateien['woche-start-naechste']!) <= 10240 && naechsteRest !== undefined, [naechste?.erst, gzip(bau.dateien['woche-start-naechste'] ?? '')])
  const ganz = naechste && naechsteRest ? fuegeWoche(entpackeKachel(roh(naechste)), entpackeKachel(roh(naechsteRest)) as WochenRest) : undefined
  const soll = baueWochenDatei(MONTAG, VOLL.titles, VOLL.releases, VOLL.events)
  pruefe('Start und Rest sind genau die Termine dieser Woche, samt der letzten Folge davor', isDeepStrictEqual(ganz?.events, soll.events) && NEUE_TAGE.every((t) => soll.events.some((e) => e.date === t)) && soll.events.some((e) => e.date < MONTAG) && !soll.events.some((e) => e.date > '2027-01-03'), ganz?.events.length)
  const [kachel, voll] = [ganz?.titles, VOLL.titles].map((l) => l?.find((t) => t.id === VOLL.titles[1]!.id))
  pruefe('ihre Titel tragen nur, was Kacheln lesen', voll?.titleDe === 'Name' && kachel !== undefined && !('titleDe' in kachel) && !('synopsis' in kachel))
  pruefe('die laufende Woche bleibt, wie sie war', bau.start.von === TAGE[0] && bau.start.erst?.von === SONNTAG && bau.rest !== undefined)
  pruefe('ausgeliefert werden die Dateien, an denen die Kennungen gerechnet sind', bau.gleich)
  const urteil = /Woche (\S+) von/.exec(bau.budget.text)?.[1]
  pruefe('das Budget zählt die größere der beiden Wochen und ist grün', bau.budget.code === 0 && urteil === (Math.max(...['woche-start', 'woche-start-naechste'].map((n) => gzip(bau.dateien[n] ?? ''))) / 1024).toFixed(1), bau.budget.text)
  const leicht = baue(bestand(2))
  pruefe('eine leichte Woche bleibt eine Datei', leicht.naechste?.erst === undefined && leicht.naechste?.von === MONTAG && leicht.dateien['woche-rest-naechste'] === undefined)
  pruefe('ohne die vollen Dateien entsteht keine', baue(bestand(2), false).dateien['woche-start-naechste'] === undefined)
  const leer = mkdtempSync(join(tmpdir(), 'naechste-woche-leer-'))
  try {
    for (const n of ['titles-core', 'releases', 'events']) writeFileSync(join(leer, `${n}.json`), '[]')
    pruefe('ohne Kachel-Datei auch nicht', ergaenzeNaechsteWoche(leer) === undefined && !existsSync(join(leer, 'woche-start-naechste.json')))
  } finally {
    rmSync(leer, { recursive: true, force: true })
  }
  const kaputt = bestand(2)
  kaputt.releases = kaputt.releases.map((r, i) => (i === 1 ? { ...r, ersteDeutsch: { 1: '2026-12-01~1' } } : r))
  let fehler = ''
  try { baue(kaputt) } catch (e) { fehler = (e as Error).message }
  pruefe('gibt die Packform einen Wert nicht zurück, bricht der Bau ab', fehler.startsWith('Woche ab 2026-12-28: Packform: Release r-900002'), fehler)
}

interface SkriptLage {
  skript?: string
  lager?: Record<string, string>
  pfad?: string
  titelStart?: number
}

/** Fährt das Skript im Kopf zu diesem Zeitpunkt: die vorgeladenen Datendateien und was es der App mitteilt. */
function skriptLauf(zeit: string, hash = '', opt: SkriptLage = {}): string {
  const links: string[] = []
  const marken: Record<string, unknown> = { __akTitelStart: opt.titelStart }
  vm.runInNewContext((opt.skript ?? bau.skript).replace(/^<script>/, '').replace(/<\/script>$/, ''), {
    location: { pathname: opt.pfad ?? '/', hash },
    document: { createElement: () => ({ setAttribute() {} }), head: { appendChild: (l: { as?: string; href: string }) => l.as === 'fetch' && links.push(l.href.replace(/^.*\/data\/|\.json.*$/g, '')) } },
    window: marken,
    URLSearchParams,
    localStorage: { getItem: (k: string) => opt.lager?.[k] ?? null },
    Date: class extends Date { constructor() { super(zeit) } },
  })
  return `${links.join()} ${marken.__akWoche}`
}

console.log('\nDas Skript im Kopf')
{
  const ALT = 'meta,woche-start true'
  const NEU = 'meta,woche-start-naechste true'
  const NEU_BEIDE = 'meta,woche-start-naechste,woche-rest-naechste true'
  const ALLES = 'meta,titles-core,releases,events false'
  const MONTAG_FRUEH = `${SONNTAG}T23:30:00Z`
  const ohneRest = baue(bestand(2)).skript
  const soll: [string, string, string][] = [
    ['Sonntag, 23:59 Uhr in Berlin: die alte Woche', skriptLauf(`${SONNTAG}T22:59:59Z`), ALT],
    ['Montag, 0 Uhr in Berlin: die neue', skriptLauf(`${SONNTAG}T23:00:00Z`), NEU],
    ['Montag früh unter `#/woche`: die neue', skriptLauf(MONTAG_FRUEH, '#/woche'), NEU],
    ['ein anderer Tag der neuen Woche in der Adresse ändert nichts', skriptLauf(MONTAG_FRUEH, '#/woche?d=2027-01-01'), NEU],
    ['montags ein Tag der alten Woche: alles', skriptLauf(MONTAG_FRUEH, `#/woche?d=${SONNTAG}`), ALLES],
    ['sonntags ein Tag der neuen Woche: alles', skriptLauf(`${SONNTAG}T12:00:00Z`, `#/woche?d=${MONTAG}`), ALLES],
    ['montags mit Filter beide Teile der neuen', skriptLauf(MONTAG_FRUEH, '#/woche?fav=1'), NEU_BEIDE],
    ['ohne neuen Bau bis zum 3. Januar: die neue, samt Rest', skriptLauf('2027-01-03T22:59:59Z'), NEU_BEIDE],
    ['ab dem 4. Januar kennt der Stand keine Woche mehr: alles', skriptLauf('2027-01-03T23:00:00Z'), ALLES],
    ['montags hinter dem Panel einer Titelseite: die neue', skriptLauf(MONTAG_FRUEH, '#/woche?t=21', { pfad: '/t/21/', titelStart: 21 }), `ak-umleitung,${NEU}`],
    ['montags eine andere Ansicht: wie immer', skriptLauf(MONTAG_FRUEH, '#/monat'), ALLES],
    ['passt die neue Woche in eine Datei, gibt es keinen Rest', skriptLauf(MONTAG_FRUEH, '#/woche?fav=1', { skript: ohneRest }), NEU],
  ]
  for (const [name, ist, s] of soll) pruefe(name, ist === s, ist)
  /* Auch umgekehrt: sonntags reicht die alte Datei, die neue ist geteilt. */
  const gemischt = vorladeSkript({ base: '/', kennungen: {}, ersatz: 'x', woche: { von: TAGE[0], bis: SONNTAG }, wocheNaechste: { von: MONTAG, bis: '2027-01-03', erst: { von: MONTAG, bis: MONTAG } } })
  pruefe('ist nur die neue geteilt, holt der Sonntag keinen Rest und der Dienstag schon', skriptLauf(`${SONNTAG}T12:00:00Z`, '#/woche?fav=1', { skript: gemischt }) === ALT && skriptLauf('2026-12-29T12:00:00Z', '', { skript: gemischt }) === NEU_BEIDE)
  pruefe('ein Bau ohne Folgewoche verhält sich wie vorher', skriptLauf(MONTAG_FRUEH, '', { skript: vorladeSkript({ base: '/', kennungen: {}, ersatz: 'x', woche: { von: TAGE[0], bis: SONNTAG } }) }) === ALLES)
}

console.log('\nDie Startseite geht ohne Quelltext-Kommentare hinaus')
{
  const seite = '<a>\n    <!-- eins\n      zwei -->\n    <b>\n    <!-- social:start\n  x -->\n    <c>\n    <!-- social:end -->\n    <!-- drei -->\n  </a>'
  pruefe('nur die Marken für die Titelseiten bleiben', ohneKommentare(seite) === '<a>\n    <b>\n    <!-- social:start\n  x -->\n    <c>\n    <!-- social:end -->\n  </a>', ohneKommentare(seite))
}

/* ---- Der Start der App ---- */
festeUhr(`${SONNTAG}T12:00:00Z`)
registerHooks({
  load: (url, kontext, weiter) => {
    const r = weiter(url, kontext)
    return url.includes('/web/src/') && r.source ? { ...r, source: `import.meta.env ??= { BASE_URL: '/' };${r.source}` } : r
  },
})
ignoriereCss()
zeitscheibeSofort()
const META = { generatedAt: `${SONNTAG}T21:20:00Z`, genres: ['Action'], keywords: [], titleCount: 1, releaseCount: 1, eventCount: 1, attribution: [], platforms: [] }
const DATEIEN: Record<string, unknown> = { 'meta.json': META, 'titles-core.json': VOLL.titles, 'releases.json': VOLL.releases, 'events.json': VOLL.events, ...Object.fromEntries(NAMEN.map((n) => [`${n}.json`, bau.dateien[n] && JSON.parse(bau.dateien[n])])) }
let offline: string[] = []
let gefragt: string[] = []
const pausen: number[] = []
const lager = { getItem: () => null, setItem() {}, removeItem() {} }
Object.assign(globalThis, {
  localStorage: lager,
  sessionStorage: lager,
  location: { hash: '#/woche', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' },
  history: { replaceState() {}, pushState() {}, state: null },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame() {},
  /** Der Montag, den `vite.config.ts` einkompiliert. */
  __NAECHSTE_WOCHE__: MONTAG,
  fetch: async (adresse: string) => {
    const name = String(adresse).split('/').pop()!.split('?')[0]!
    gefragt.push(name)
    if (offline.includes(name)) throw new TypeError('Failed to fetch')
    return { ok: DATEIEN[name] !== undefined, status: DATEIEN[name] ? 200 : 404, json: async () => structuredClone(DATEIEN[name]) }
  },
})
const uhr = attrappeUhr()
const echtesWarten = globalThis.setTimeout
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), localStorage: lager, setInterval: () => 0, clearInterval() {}, innerHeight: 800, scrollY: 0, scrollTo() {}, navigator: { userAgent: 'mini-dom' } } as never, () => ({}))
Object.assign(window, { addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 0 })
/* Die Pausen des Neuversuchs laufen über das globale `setTimeout`: Sie werden aufgeschrieben und übersprungen. */
globalThis.setTimeout = ((f: () => void, ms = 0) => { pausen.push(ms); return echtesWarten(f, 0) }) as never
Object.assign(document, { querySelectorAll: () => [] })
const ruhe = () => act(async () => { for (let i = 0; i < 12; i++) await new Promise((r) => echtesWarten(r, 0)) })

const { useStartdaten } = await import('../web/src/lib/start-daten.ts')
const { wochenPaar } = await import('../web/src/lib/data.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')

type Lage = ReturnType<typeof useStartdaten>
/** Öffnet die Wochenansicht an diesem Tag; `wechsle` lässt den Tag weiterlaufen, während sie offen ist. */
async function oeffne(heute: string, mitSkript = true) {
  let lage!: Lage
  const route = { view: 'woche', date: heute, filters: EMPTY_FILTERS } as never
  const App = ({ tag }: { tag: string }) => {
    lage = useStartdaten(route, tag)
    return null
  }
  Object.assign(window, { __akWoche: mitSkript ? skriptLauf(`${heute}T12:00:00Z`).endsWith('true') : undefined })
  gefragt = []
  pausen.length = 0
  const wurzel = createRoot(dom.wurzel as never)
  const zeige = (tag: string) => act(async () => wurzel.render(h(App, { tag })))
  await zeige(heute)
  await ruhe()
  return { lage: () => lage, wechsle: async (tag: string) => { await zeige(tag); await ruhe() }, schliesse: () => act(async () => wurzel.unmount()) }
}
const tage = (l: Lage) => [...new Set((l.data?.events ?? []).map((e) => e.date))].sort()
const VOLLE = ['titles-core.json', 'releases.json', 'events.json']

console.log('\nDie App')
{
  pruefe('sie wechselt am selben Tag wie das Skript', [SONNTAG, MONTAG, '2027-01-03'].map((t) => wochenPaar(t).start).join() === 'woche-start,woche-start-naechste,woche-start-naechste' && wochenPaar(MONTAG).rest === 'woche-rest-naechste' && wochenPaar(SONNTAG).rest === 'woche-rest')
  const so = await oeffne(SONNTAG)
  pruefe('Sonntag: die alte Woche, sonst nichts', gefragt.join() === 'woche-start.json,meta.json' && so.lage().voll === undefined && tage(so.lage()).includes(SONNTAG), [gefragt, tage(so.lage())])
  gefragt = []
  await so.wechsle(MONTAG)
  pruefe('wechselt der Tag bei offener Seite, kommen die vollen Dateien, nicht noch eine Startdatei', VOLLE.every((d) => gefragt.filter((x) => x === d).length === 1) && gefragt.length === 3 && so.lage().voll !== undefined && tage(so.lage()).includes('2027-01-03'), gefragt)
  await so.schliesse()
}
{
  offline = ['woche-start-naechste.json']
  const mo = await oeffne(MONTAG)
  pruefe('fehlt das Paar offline, kommt alles aus dem Cache, ohne Wartezeit', VOLLE.every((d) => gefragt.includes(d)) && mo.lage().voll !== undefined && pausen.every((p) => p === 0 || p === 4000), [gefragt, pausen])
  await mo.schliesse()
  offline = []
}
for (const mitSkript of [true, false]) {
  const mo = await oeffne(MONTAG, mitSkript)
  const l = mo.lage()
  const nur = gefragt.filter((n) => n !== 'meta.json').join()
  pruefe(`Montag mit dem Stand vom Sonntag${mitSkript ? '' : ' (ohne Skript im Kopf)'}: die neue Woche, keine volle Datei`, (mitSkript ? nur === 'woche-start-naechste.json' : nur === '') && l.voll === undefined && l.data?.events.some((e) => e.date === MONTAG) === true && l.data.wocheErst?.von === MONTAG, [gefragt, tage(l)])
  if (mitSkript) {
    gefragt = []
    await act(async () => { await uhr.schiebe(1500, async (f) => f()) })
    await ruhe()
    pruefe('danach ihr Rest: alle sieben Tage bis zum 3. Januar', gefragt.join() === 'woche-rest-naechste.json' && NEUE_TAGE.every((t) => tage(mo.lage()).includes(t)) && mo.lage().data?.wocheErst === undefined && mo.lage().voll === undefined, [gefragt, tage(mo.lage())])
  }
  await mo.schliesse()
}
for (const mitSkript of [true, false]) {
  const spaet = await oeffne('2027-01-05', mitSkript)
  pruefe(`kennt der Stand die Woche nicht${mitSkript ? '' : ' (ohne Skript im Kopf)'}, startet der Kalender wie bisher aus den vollen Dateien`, VOLLE.every((d) => gefragt.includes(d)) && !gefragt.some((n) => n.startsWith('woche-')) && spaet.lage().voll !== undefined, gefragt)
  await spaet.schliesse()
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) zur Folgewoche verletzt.` : '\nFolgewoche: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
