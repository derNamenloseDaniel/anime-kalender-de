/**
 * Der Sammler `fetch-freenet-sprache.ts` über seine echte Schleife (F166 A, 29.11.2026): `main(umgebung)` mit Kulisse für fetch und sleep, Wegwerf-Wurzel über AK_ROOT.
 * Prüft Projekt-User-Agent, Mindestabstand (300 s, bei größerem Crawl-delay der robots.txt dieser), den Actions-Riegel und das Verhalten ohne Bestand
 * (nichts geschrieben, Exit ≠ 0); dazu die Verdrahtung des Einstiegs in einem Kindprozess. Kein Netz.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { todayIso } from '../shared/time.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'freenet-sprache-main-'))
mkdirSync(join(wurzel, 'data'))
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
process.env.AK_ROOT = wurzel
const { main, UA, ZUSCHLAG_MS } = await import('./fetch-freenet-sprache.ts')
const { ABSTAND_MS } = await import('./lib/freenet-sprache.ts')

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const ZIEL = join(wurzel, 'data', 'freenet-sprache.json')
const TITEL = join(wurzel, 'public', 'data', 'titles.json')
const kennungen = ['mo1001', 'mo1002', 'mo1003', 'mo1004', 'mo1005', 'mo1006', 'mo1007']
const bestand = kennungen.map((k) => ({ watchLinks: [{ name: 'freenet meinVOD', url: `https://freenet-video.meinvod.de/film-${k}`, kind: 'buy' }] }))
const befundVom = (am: string) => ({ sprache: 'de', am, sprachen: ['Deutsch'] })
const lies = () => JSON.parse(readFileSync(ZIEL, 'utf8')) as { geholtAm: string; items: Record<string, { sprache: string; am: string }> }

/** Führt `f` aus und gibt zurück, was dabei über `console.log` ging (die Protokollzeilen des Sammlers). */
async function mitLog<T>(f: () => Promise<T>): Promise<{ ergebnis: T; zeilen: string[] }> {
  const zeilen: string[] = []
  const echt = console.log
  console.log = (...a: unknown[]) => { zeilen.push(a.join(' ')) }
  try {
    return { ergebnis: await f(), zeilen }
  } finally {
    console.log = echt
  }
}

/** `itemsStatus` und `sprachen` steuern die Antwort der GetItem-Abrufe (Standard: 200, Deutsch). `abgebrochen`: war die Zeitgrenze des Abrufs nach 25 ms schon abgelaufen; `stand`: Zahl der Befunde in der Datei beim Abruf. */
function kulisse(robots: string, itemsStatus = 200, sprachen = ['Deutsch']) {
  const aufrufe: { url: string; ua: string | null; accept: string | null; signal: boolean; abgebrochen: boolean; stand: number }[] = []
  const pausen: number[] = []
  const fetchKulisse = (async (url: string, init?: RequestInit) => {
    const h = new Headers(init?.headers)
    const stand = existsSync(ZIEL) ? Object.keys(lies().items).length : 0
    const a = { url, ua: h.get('user-agent'), accept: h.get('accept'), signal: init?.signal instanceof AbortSignal, abgebrochen: false, stand }
    aufrufe.push(a)
    await new Promise((r) => setTimeout(r, 25))
    a.abgebrochen = !!init?.signal?.aborted
    if (url.endsWith('/robots.txt')) return new Response(robots, { status: 200 })
    const ids = new URL(url).searchParams.get('id')!.split(',')
    return new Response(JSON.stringify({ items: ids.map((id) => ({ id, languages: sprachen })), Status: { Code: 0 } }), { status: itemsStatus })
  }) as unknown as typeof fetch
  return { aufrufe, pausen, umgebung: { fetch: fetchKulisse, sleep: async (ms: number) => { pausen.push(ms) }, inActions: true } }
}
const ROBOTS = 'User-agent: *\nCrawl-delay: 300\n'

{
  writeFileSync(TITEL, JSON.stringify({ titles: bestand }))
  const k = kulisse(ROBOTS)
  const exit = await main({ ...k.umgebung, inActions: false })
  pruefe('außerhalb von Actions (Bestand vorhanden): Exit 1, kein Abruf, nichts geschrieben', exit === 1 && k.aufrufe.length === 0 && !existsSync(ZIEL), { exit, aufrufe: k.aufrufe })
  rmSync(TITEL)
}
{
  writeFileSync(ZIEL, JSON.stringify({ items: { mo1001: befundVom('2026-11-01') } }))
  const vorher = readFileSync(ZIEL, 'utf8')
  const k = kulisse(ROBOTS)
  const exit = await main(k.umgebung)
  pruefe('titles.json fehlt: Exit 1, kein Abruf, vorhandene Befunde bleiben unverändert', exit === 1 && k.aufrufe.length === 0 && readFileSync(ZIEL, 'utf8') === vorher, { exit, aufrufe: k.aufrufe })
  writeFileSync(TITEL, JSON.stringify([]))
  const leer = await main(kulisse('').umgebung)
  pruefe('titles.json ohne Titel: Exit 1, Befunde bleiben', leer === 1 && readFileSync(ZIEL, 'utf8') === vorher, leer)
  writeFileSync(TITEL, JSON.stringify([{ watchLinks: [{ name: 'maxdome', url: 'https://x.example/film-mo5', kind: 'buy' }] }]))
  const ohneFreenet = await main(kulisse('').umgebung)
  pruefe('Bestand ohne freenet-Wege: Exit 1, Befunde bleiben', ohneFreenet === 1 && readFileSync(ZIEL, 'utf8') === vorher, ohneFreenet)
}
{
  writeFileSync(TITEL, JSON.stringify({ titles: bestand }))
  rmSync(ZIEL)
  const k = kulisse(ROBOTS)
  const { ergebnis: exit, zeilen } = await mitLog(() => main(k.umgebung))
  const datei = lies()
  pruefe('Lauf: Protokollzeile mit Zahlen (7 Kennungen, 7 dran, 2 Abrufe, 7 gelesen, de 7, offen 0), ohne Hinweis auf Pause', zeilen.some((z) => z.endsWith('freenet-Sprache: 7 Filmkennungen, 7 dran, 2 Abrufe, 7 gelesen; de 7, offen 0')), zeilen)
  pruefe('Lauf: Zeitgrenze von 30 s ist nach 25 ms bei keinem Abruf (robots.txt, GetItem) abgelaufen', k.aufrufe.length === 3 && k.aufrufe.every((a) => a.abgebrochen === false), k.aufrufe)
  pruefe('Lauf: der Stand wird nach jedem Abruf geschrieben (beim ersten Abruf und bei robots.txt 0 Befunde, beim zweiten GetItem die 5 des ersten)', k.aufrufe.map((a) => a.stand).join() === '0,0,5', k.aufrufe.map((a) => a.stand))
  pruefe('Lauf ohne vorhandene Befund-Datei: Exit 0, alle sieben gelesen und mit dem Tag gestempelt', exit === 0 && Object.keys(datei.items).length === 7 && Object.values(datei.items).every((e) => e.sprache === 'de' && e.am === todayIso()) && datei.geholtAm === todayIso(), datei)
  pruefe('Lauf: robots.txt zuerst, dann zwei GetItem-Abrufe (5 + 2 Kennungen)', k.aufrufe.length === 3 && k.aufrufe[0].url.endsWith('/robots.txt') && k.aufrufe[1].url.endsWith('id=mo1001,mo1002,mo1003,mo1004,mo1005') && k.aufrufe[2].url.endsWith('id=mo1006,mo1007'), k.aufrufe)
  pruefe('Lauf: jeder Abruf mit dem Projekt-User-Agent', k.aufrufe.every((a) => a.ua === 'anime-kalender-de (+https://anime-kalender.de)') && UA === 'anime-kalender-de (+https://anime-kalender.de)', k.aufrufe)
  pruefe('Lauf: jeder Abruf an freenet-video.meinvod.de, mit Zeitgrenze, GetItem als JSON', k.aufrufe.every((a) => new URL(a.url).host === 'freenet-video.meinvod.de' && a.signal) && k.aufrufe.slice(1).every((a) => a.accept === 'application/json'), k.aufrufe)
  pruefe('Lauf: Pause nach robots.txt und zwischen den Abrufen, je 302 s (300 s Abstand plus Zuschlag)', k.pausen.length === 2 && k.pausen.every((ms) => ms === 302_000) && ABSTAND_MS + ZUSCHLAG_MS === 302_000, k.pausen)
  pruefe('Datei in lesbarer Form (eingerückt)', readFileSync(ZIEL, 'utf8').includes('\n  '))
}
{
  /* 429 beendet den Lauf mit Hinweis (nichts gelesen); ohne Deutsch zählt „offen“, nicht „de“. */
  rmSync(ZIEL)
  const gedrosselt = kulisse(ROBOTS, 429)
  const a = await mitLog(() => main(gedrosselt.umgebung))
  pruefe('HTTP 429: Protokollzeile nennt die Pause, 1 Abruf und nichts gelesen', a.zeilen.some((z) => z.endsWith('freenet-Sprache: 7 Filmkennungen, 7 dran, 1 Abrufe, 0 gelesen (pausiert wegen 403/429); de 0, offen 0')), a.zeilen)
  rmSync(ZIEL, { force: true })
  const japanisch = kulisse(ROBOTS, 200, ['Japanisch'])
  const b = await mitLog(() => main(japanisch.umgebung))
  pruefe('Nur Japanisch: Protokollzeile zählt 7 offen, 0 de', b.zeilen.some((z) => z.endsWith('7 gelesen; de 0, offen 7')), b.zeilen)
}
{
  /* Einstieg mit allem Nötigen im Kindprozess (Bestand da, fetch und Wartezeit per Vorlauf ersetzt): `fetch` und `sleep` kommen aus dem Einstieg, 2 Abrufe, 7 Befunde. */
  const kind = mkdtempSync(join(tmpdir(), 'freenet-sprache-kind2-'))
  mkdirSync(join(kind, 'public', 'data'), { recursive: true })
  writeFileSync(join(kind, 'public', 'data', 'titles.json'), JSON.stringify({ titles: bestand }))
  const vorlauf = join(kind, 'vorlauf.cjs')
  writeFileSync(vorlauf, [
    "const echt = globalThis.setTimeout",
    "globalThis.setTimeout = (f, ms, ...a) => echt(f, 0, ...a)",
    "globalThis.fetch = async (url) => {",
    "  if (String(url).endsWith('/robots.txt')) return new Response('User-agent: *\\nCrawl-delay: 300\\n', { status: 200 })",
    "  const ids = new URL(String(url)).searchParams.get('id').split(',')",
    "  return new Response(JSON.stringify({ items: ids.map((id) => ({ id, languages: ['Deutsch'] })), Status: { Code: 0 } }), { status: 200 })",
    "}",
  ].join('\n'))
  const lauf = spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'pipeline/fetch-freenet-sprache.ts'], {
    env: { ...process.env, AK_ROOT: kind, GITHUB_ACTIONS: 'true', NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --require ${vorlauf}` },
    encoding: 'utf8',
    timeout: 120_000,
  })
  const ziel = join(kind, 'data', 'freenet-sprache.json')
  pruefe('Einstieg mit Bestand: Exit 0, 2 Abrufe, 7 gelesen', lauf.status === 0 && lauf.stdout.includes('7 dran, 2 Abrufe, 7 gelesen; de 7, offen 0'), { s: lauf.status, o: lauf.stdout.slice(0, 300), e: lauf.stderr.slice(0, 300) })
  pruefe('Einstieg mit Bestand: sieben Befunde geschrieben', existsSync(ziel) && Object.keys(JSON.parse(readFileSync(ziel, 'utf8')).items).length === 7)
  rmSync(kind, { recursive: true, force: true })
}
{
  writeFileSync(ZIEL, JSON.stringify({ items: {} }))
  const k = kulisse('User-agent: *\nCrawl-delay: 600\n')
  await main(k.umgebung)
  pruefe('Crawl-delay 600 der robots.txt: Pausen mindestens 600 s', k.pausen.length === 2 && k.pausen.every((ms) => ms >= 600_000), k.pausen)
}
{
  const frisch = Object.fromEntries(kennungen.map((id) => [id, befundVom(todayIso())]))
  writeFileSync(ZIEL, JSON.stringify({ items: { ...frisch, mo9999: befundVom(todayIso()) } }))
  const k = kulisse('')
  const exit = await main(k.umgebung)
  const datei = lies()
  pruefe('alles frisch: nichts dran, kein Abruf, Exit 0', exit === 0 && k.aufrufe.length === 0, k.aufrufe)
  pruefe('Kennung, die der Bestand nicht mehr führt, fällt auch ohne Abruf heraus; die übrigen bleiben', !('mo9999' in datei.items) && Object.keys(datei.items).length === 7 && datei.geholtAm === todayIso(), datei)
}
{
  const alt = Object.fromEntries(kennungen.map((id) => [id, befundVom('2026-01-01')]))
  writeFileSync(ZIEL, JSON.stringify({ items: alt }))
  const k = kulisse(ROBOTS)
  await main(k.umgebung)
  pruefe('Befunde älter als 28 Tage werden neu gelesen und gestempelt', k.aufrufe.length === 3 && Object.values(lies().items).every((e) => e.am === todayIso()), k.aufrufe)
}
{
  /* Verdrahtung des Einstiegs: in einem Kindprozess, mit leerer Wurzel (kein Bestand) — Exit 1 heißt: der Aufruf läuft und sein Ergebnis wird Exit-Code */
  const leer = mkdtempSync(join(tmpdir(), 'freenet-sprache-kind-'))
  const lauf = (inActions: boolean) => spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'pipeline/fetch-freenet-sprache.ts'], { env: { ...process.env, AK_ROOT: leer, GITHUB_ACTIONS: inActions ? 'true' : '' }, encoding: 'utf8' })
  const ausserhalb = lauf(false)
  const innerhalb = lauf(true)
  pruefe('Einstieg ohne GITHUB_ACTIONS: Exit 1 mit Hinweis', ausserhalb.status === 1 && ausserhalb.stderr.includes('nur in GitHub Actions'), { s: ausserhalb.status, o: ausserhalb.stdout.slice(0, 200), e: ausserhalb.stderr.slice(0, 200) })
  pruefe('Einstieg in Actions ohne Bestand: Exit 1 mit Hinweis, nichts geschrieben', innerhalb.status === 1 && innerhalb.stderr.includes('keine freenet-Filmkennungen') && !existsSync(join(leer, 'data', 'freenet-sprache.json')), { s: innerhalb.status, o: innerhalb.stdout.slice(0, 200) })
}

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-freenet-sprache-main: ok')
