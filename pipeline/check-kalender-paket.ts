/**
 * Zusicherungen zum eigenen Paket des Kalenders (27.12.2026): Wer News, „Entdecken“ oder die Datenbank direkt öffnet, lädt ihn nicht mit.
 * 1. An den echten Quellen: Kein statischer Import führt vom Start (`main.tsx`) in den Kalender oder in die Rechnungen des Panels. Rutscht er zurück, nennt die Prüfung den Weg.
 * 2. Der Schnitt (`tools/vite-buendel-schnitt.ts`) an einem gebauten Graphen: welches Modul in welches Paket kommt, und der Abbruch des Baus.
 * 3. Der Kalender nennt nur Texte, die ohne `i18n-spaet.ts` da sind: Er lädt diese Tafel nicht.
 * Vorladen und Anzeige prüfen `check-ansicht-start.ts` und `check-ansicht-start-anzeige.ts`. Aufruf: `npm run check:logic`.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { buendelSchnitt, kalenderPaket, KLEIN, type Graph, type Modul } from '../tools/vite-buendel-schnitt.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const WURZEL = resolve(import.meta.dirname, '..').replaceAll('\\', '/')
const SRC = `${WURZEL}/web/src`

/** Ziel eines Imports als Datei; Pakete aus `node_modules` und alles außer TypeScript zählen nicht. */
function loese(von: string, ziel: string): string | undefined {
  const pfad = ziel.startsWith('@shared/') ? join(WURZEL, 'shared', ziel.slice(8)) : ziel.startsWith('@/') ? join(SRC, ziel.slice(2)) : ziel.startsWith('.') ? resolve(dirname(von), ziel) : undefined
  return pfad && /\.tsx?$/.test(pfad) && existsSync(pfad) ? pfad.replaceAll('\\', '/') : undefined
}

/** Die Importe eines Quelltexts, ohne reine Typen: statische und nachgeladene. */
export function importe(text: string): { statisch: string[]; spaeter: string[] } {
  const statisch = [...text.matchAll(/^(?:import|export)\s+(?!type\b)(?:([^'"(=]*?)\sfrom\s+)?'([^']+)'/gm)].filter(([, was]) => !/^\{(\s*type [^,}]+,?)+\s*\}$/.test(was ?? '')).map((m) => m[2]!)
  return { statisch, spaeter: [...text.matchAll(/(?<!typeof )import\('([^']+)'\)/g)].map((m) => m[1]!) }
}

/** Der Modulgraph der Seite aus den Quellen, in der Form, die Rollup dem Schnitt gibt. Der Web-Bau tauscht `i18n-knoten.ts` gegen eine leere Datei. */
function quellGraph(): Graph {
  const module = new Map<string, Modul & { dynamicImporters: string[] }>()
  const nachgeladen: [von: string, ziel: string][] = []
  const besuche = (id: string): void => {
    if (module.has(id)) return
    const code = id.endsWith('/i18n-knoten.ts') ? '' : readFileSync(id, 'utf8')
    const { statisch, spaeter } = importe(code)
    const ziele = statisch.map((z) => loese(id, z)).filter((z): z is string => z !== undefined)
    module.set(id, { isEntry: id === `${SRC}/main.tsx`, importedIds: ziele, dynamicImporters: [], code })
    ziele.forEach(besuche)
    for (const z of spaeter.map((s) => loese(id, s))) if (z) (nachgeladen.push([id, z]), besuche(z))
  }
  besuche(`${SRC}/main.tsx`)
  for (const [von, z] of nachgeladen) module.get(z)!.dynamicImporters.push(von)
  return { getModuleIds: () => module.keys(), getModuleInfo: (id) => module.get(id) ?? null }
}

/** Alles, was `wurzel` statisch lädt, je mit dem, der es importiert. */
function huelle(graph: Graph, wurzel: string): Map<string, string | undefined> {
  const in_ = new Map<string, string | undefined>([[wurzel, undefined]])
  for (const [id] of in_) for (const i of graph.getModuleInfo(id)?.importedIds ?? []) if (!in_.has(i)) in_.set(i, id)
  return in_
}
const kurz = (id: string): string => id.replace(`${SRC}/`, '').replace(`${WURZEL}/`, '')
function wegZu(in_: Map<string, string | undefined>, id: string): string {
  const weg: string[] = []
  for (let i: string | undefined = id; i; i = in_.get(i)) weg.unshift(kurz(i))
  return weg.join(' > ')
}

console.log('\nStart-Bündel: der Kalender liegt nicht darin')
const graph = quellGraph()
const start = huelle(graph, `${SRC}/main.tsx`)
const kalender = huelle(graph, `${SRC}/components/kalender/KalenderBereich.tsx`)
{
  const NUR_NACHGELADEN = [
    'components/WeekView.tsx', 'components/DatumSprung.tsx', 'components/Suchtreffer.tsx', 'components/filter/KalenderSteuerung.tsx', 'components/filter/Werkzeugleiste.tsx',
    ...['KalenderBereich', 'KalenderFilter', 'KalenderKopf', 'KinoBuehne', 'Marken', 'PosterKarte', 'TvKasten', 'ZweitanbieterZeilen'].map((n) => `components/kalender/${n}.tsx`),
  ]
  for (const d of NUR_NACHGELADEN) pruefe(`${d} lädt erst mit dem Kalender`, kalender.has(`${SRC}/${d}`) && !start.has(`${SRC}/${d}`), start.has(`${SRC}/${d}`) ? wegZu(start, `${SRC}/${d}`) : 'gehört nicht mehr zum Kalender')
  const PANEL = ['components/detail/titelwechsel.ts', 'components/detail/stream-bereiche.ts', 'components/detail/antwort-regeln.ts', 'lib/i18n-zeilen.ts', 'lib/i18n-sprecher.ts', 'lib/i18n-filter.ts', 'lib/i18n-herkunft.ts']
  for (const d of PANEL) pruefe(`${d} lädt erst mit seiner Ansicht`, existsSync(join(SRC, d)) && !start.has(`${SRC}/${d}`), wegZu(start, `${SRC}/${d}`))
  pruefe('der Graph sieht den Start wirklich', start.size > 80 && ['App.tsx', 'components/AppBereiche.tsx', 'components/kalender/KalenderBereichLazy.tsx', 'lib/start-daten.ts'].every((d) => start.has(`${SRC}/${d}`)), start.size)
}

console.log('\nPaket der Datenbank: Filter und Kopf des Kalenders liegen nicht darin')
{
  const datenbank = huelle(graph, `${SRC}/components/DatenbankBereich.tsx`)
  const filter = huelle(graph, `${SRC}/components/filter/DbFilter.tsx`)
  for (const d of ['components/FilterDetails.tsx', 'components/SprecherFilter.tsx', 'components/filter/AktiveChips.tsx', 'lib/i18n-spaet.ts']) pruefe(`${d} lädt erst mit ihrem Filterpaket`, filter.has(`${SRC}/${d}`) && !datenbank.has(`${SRC}/${d}`), wegZu(datenbank, `${SRC}/${d}`))
  for (const d of ['components/kalender/KalenderKopf.tsx', 'components/DatumSprung.tsx']) pruefe(`${d} lädt sie nicht mit`, kalender.has(`${SRC}/${d}`) && !datenbank.has(`${SRC}/${d}`), wegZu(datenbank, `${SRC}/${d}`))
}

console.log('\nSchnitt an den echten Quellen')
{
  const ziel = buendelSchnitt(graph)
  const in_ = (paket: string) => [...ziel].filter(([, z]) => z === paket).map(([id]) => kurz(id))
  pruefe('Woche, Karte und TV-Kasten im Paket des Kalenders', ['components/WeekView.tsx', 'components/kalender/PosterKarte.tsx', 'components/kalender/TvKasten.tsx'].every((d) => in_('KalenderBereich').includes(d)), in_('KalenderBereich'))
  pruefe('die Werkzeugleiste teilt er sich mit der Datenbank', in_('Werkzeug').includes('components/filter/Werkzeugleiste.tsx'), in_('Werkzeug'))
  const zusaetzlich = in_('index').filter((d) => !start.has(`${SRC}/${d}`) && !start.has(`${WURZEL}/${d}`))
  const laenge = zusaetzlich.reduce((s, d) => s + (graph.getModuleInfo(`${SRC}/${d}`)?.code?.length ?? 0), 0)
  pruefe('dazu im Start-Bündel nur eine Handvoll kleiner Bausteine (zusammen unter 12.000 Zeichen)', zusaetzlich.length > 0 && laenge < 12000, [zusaetzlich, laenge])
}

console.log('\nSchnitt an einem gebauten Graphen')
{
  const K = '/x/web/src/components/kalender/KalenderBereich.tsx'
  const D = '/x/web/src/components/DatenbankBereich.tsx'
  const F = '/x/web/src/components/filter/DbFilter.tsx'
  type Zeile = [id: string, importe: string[], nachgeladenVon?: string[], laenge?: number]
  const baue = (zeilen: Zeile[], einstieg = '/main'): Graph => {
    const m = new Map(zeilen.map(([id, importedIds, dynamicImporters = [], laenge = 10]) => [id, { isEntry: id === einstieg, importedIds, dynamicImporters, code: 'x'.repeat(laenge) }]))
    return { getModuleIds: () => m.keys(), getModuleInfo: (id) => m.get(id) ?? null }
  }
  const VORWAERMEN = '/x/web/src/lib/nachlade-vorwaermen.ts'
  const zeilen: Zeile[] = [
    ['/main', ['/kern', VORWAERMEN]], ['/kern', ['/main']], [VORWAERMEN, []],
    [K, ['/nur-kalender', '/kern', '/mit-datenbank', '/mit-news-klein', '/mit-news-gross', '/mit-monat', '/mit-beiden', '/mit-filter', '/mit-datenbank-und-filter'], ['/main']], ['/nur-kalender', ['/tief', K]], ['/tief', []],
    [F, ['/mit-filter', '/mit-datenbank-und-filter'], [D]], ['/mit-filter', []], ['/mit-datenbank-und-filter', []],
    [D, ['/mit-datenbank', '/mit-beiden', '/nur-datenbank', '/mit-datenbank-und-filter'], ['/main']], ['/nur-datenbank', []], ['/mit-datenbank', []], ['/mit-beiden', []],
    ['/news', ['/mit-news-klein', '/mit-news-gross', '/mit-beiden', '/nur-news'], ['/main']], ['/mit-news-klein', [], [], KLEIN], ['/mit-news-gross', [], [], KLEIN + 1], ['/nur-news', []],
    ['/monat', ['/mit-monat', '/nur-monat'], ['/nur-kalender', VORWAERMEN]], ['/mit-monat', []], ['/nur-monat', []],
  ]
  const ziel = buendelSchnitt(baue(zeilen))
  const soll: [string, string | undefined, string][] = [
    ['/tief', 'KalenderBereich', 'nur vom Kalender gebraucht, auch mittelbar und im Kreis'], [K, 'KalenderBereich', 'die Wurzel selbst'],
    ['/mit-monat', 'KalenderBereich', 'mit dem Monat geteilt, den nur der Kalender nachlädt'], ['/mit-datenbank', 'Werkzeug', 'nur mit der Datenbank geteilt'],
    ['/mit-filter', 'Werkzeug', 'nur mit deren Filterpaket geteilt'], ['/mit-datenbank-und-filter', 'Werkzeug', 'mit Datenbank und Filterpaket geteilt'],
    ['/mit-news-klein', 'index', 'mit einer anderen Ansicht geteilt und klein'], ['/mit-beiden', 'index', 'mit Datenbank und News geteilt'], ['/mit-news-gross', undefined, 'mit einer anderen Ansicht geteilt und groß: Rollup entscheidet'],
    ['/kern', 'index', 'aus dem Start'], ['/nur-news', undefined, 'ohne Bezug zum Kalender'], ['/nur-datenbank', undefined, 'nur in der Datenbank'], ['/nur-monat', undefined, 'nur im Monat'],
  ]
  for (const [id, paket, was] of soll) pruefe(`${was}: ${paket ?? 'keine Vorgabe'}`, ziel.get(id) === paket, ziel.get(id))
  const fehler = (z: Zeile[]): string => { try { buendelSchnitt(baue(z)); return '' } catch (e) { return (e as Error).message } }
  const zurueck = fehler(zeilen.map((z) => (z[0] === '/kern' ? ['/kern', ['/main', K]] : z)))
  pruefe('ein statischer Import des Kalenders bricht den Bau ab und nennt den Weg', zurueck.includes('wieder im Start-Bündel') && zurueck.endsWith('main > kern > KalenderBereich.tsx'), zurueck)
  pruefe('fehlt der Kalender ganz (umbenannt), auch', fehler(zeilen.filter(([id]) => id !== K)).includes('KalenderBereich.tsx fehlt'), fehler(zeilen.filter(([id]) => id !== K)))
  let gefragt = 0
  const g = baue(zeilen)
  const frage = kalenderPaket()
  const zaehlend: Graph = { ...g, getModuleIds: () => (gefragt++, g.getModuleIds()) }
  pruefe('`manualChunks` gibt denselben Schnitt und rechnet ihn einmal', frage(K, zaehlend) === 'KalenderBereich' && frage('/mit-datenbank', zaehlend) === 'Werkzeug' && frage('/nur-news', zaehlend) === undefined && gefragt === 1, gefragt)
}

console.log('\nTexte')
{
  const LIB = join(SRC, 'lib')
  const schluessel = (datei: string): string[] => [...readFileSync(join(LIB, datei), 'utf8').matchAll(/^ {2}'([^']+)':/gm)].map((m) => m[1]!)
  /* Früh ist, was `i18n.tsx` statisch lädt; alles andere kommt erst mit `i18n-spaet.ts`. */
  const spaet = readdirSync(LIB).filter((n) => /^i18n-[a-z-]+\.ts$/.test(n) && !start.has(`${SRC}/lib/${n}`)).flatMap(schluessel)
  const texte = [...kalender.keys()].filter((id) => !/\/i18n[^/]*\.tsx?$/.test(id)).map((id) => [kurz(id), readFileSync(id, 'utf8')] as const)
  const genannt = texte.flatMap(([datei, text]) => {
    const anfaenge = [...text.matchAll(/`([a-zA-Z]+\.[\w.]*)\$\{/g)].map((m) => m[1]!)
    return spaet.filter((k) => text.includes(`'${k}'`) || anfaenge.some((a) => k.startsWith(a))).map((k) => `${datei}: ${k}`)
  })
  pruefe('es gibt späte Texte', spaet.length > 600, spaet.length)
  /* Fiele eine der eigenen Tafeln aus `i18n-spaet.ts`, stünden im Panel und in den Filtern rohe Schlüssel. */
  const { TEXTE_SPAET } = await import('../web/src/lib/i18n-spaet.ts')
  const tafeln = readdirSync(LIB).filter((n) => /^i18n-[a-z-]+\.ts$/.test(n) && !start.has(`${SRC}/lib/${n}`) && schluessel(n).length > 0)
  pruefe(`${tafeln.length} späte Tafeln kommen alle mit i18n-spaet.ts an`, tafeln.length >= 6 && spaet.every((k) => k in TEXTE_SPAET), [tafeln, spaet.filter((k) => !(k in TEXTE_SPAET))])
  /* `ui.tsx` zeigt die Zahl der Filterpille nur im Filterfeld, das seine Texte selbst mitbringt. */
  const erlaubt = genannt.filter((g) => g.startsWith('components/ui.tsx: '))
  pruefe('der Kalender nennt keinen, sonst stünde dort der rohe Schlüssel', genannt.length === erlaubt.length, genannt.filter((g) => !erlaubt.includes(g)))
  pruefe('Fall: Typen zählen nicht als Import, `typeof import` nicht als nachgeladen', JSON.stringify(importe("import type { A } from './a.ts'\nimport { type B } from './b.ts'\nimport { c, type D } from './c.ts'\nimport './e.ts'\nexport { f } from './f.ts'\nexport const G = [() => import('./g.ts')]\ntype H = typeof import('./h.ts')")) === '{"statisch":["./c.ts","./e.ts","./f.ts"],"spaeter":["./g.ts"]}', importe("import { type B } from './b.ts'"))
}

if (verletzt) {
  console.error(`check-kalender-paket: ${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('check-kalender-paket: ok')
