/**
 * Der Sammler `fetch-freenet-sprache.ts` über seine echte Schleife (F166 A, 29.11.2026): `main(umgebung)` mit Kulisse für fetch und sleep, Wegwerf-Wurzel über AK_ROOT.
 * Prüft Projekt-User-Agent, Mindestabstand (300 s, bei größerem Crawl-delay der robots.txt dieser), den Actions-Riegel und das Verhalten ohne Bestand
 * (nichts geschrieben, Exit ≠ 0). Kein Netz.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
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

function kulisse(robots: string) {
  const aufrufe: { url: string; ua: string | null }[] = []
  const pausen: number[] = []
  const fetchKulisse = (async (url: string, init?: RequestInit) => {
    aufrufe.push({ url, ua: new Headers(init?.headers).get('user-agent') })
    if (url.endsWith('/robots.txt')) return new Response(robots, { status: 200 })
    const ids = new URL(url).searchParams.get('id')!.split(',')
    return new Response(JSON.stringify({ items: ids.map((id) => ({ id, languages: ['Deutsch'] })), Status: { Code: 0 } }), { status: 200 })
  }) as unknown as typeof fetch
  return { aufrufe, pausen, umgebung: { fetch: fetchKulisse, sleep: async (ms: number) => { pausen.push(ms) }, inActions: true } }
}

{
  const k = kulisse('User-agent: *\nCrawl-delay: 300\n')
  const exit = await main({ ...k.umgebung, inActions: false })
  pruefe('außerhalb von Actions: Exit 1, kein Abruf, nichts geschrieben', exit === 1 && k.aufrufe.length === 0 && !existsSync(ZIEL), { exit, aufrufe: k.aufrufe })
}
{
  writeFileSync(ZIEL, JSON.stringify({ items: { mo1001: { sprache: 'de', am: '2026-11-01', sprachen: ['Deutsch'] } } }))
  const vorher = readFileSync(ZIEL, 'utf8')
  const k = kulisse('User-agent: *\nCrawl-delay: 300\n')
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
  writeFileSync(ZIEL, JSON.stringify({ items: {} }))
  const k = kulisse('User-agent: *\nCrawl-delay: 300\n')
  const exit = await main(k.umgebung)
  const datei = JSON.parse(readFileSync(ZIEL, 'utf8')) as { geholtAm: string; items: Record<string, { sprache: string; am: string }> }
  pruefe('Lauf: Exit 0, alle sieben gelesen und mit dem Tag gestempelt', exit === 0 && Object.keys(datei.items).length === 7 && Object.values(datei.items).every((e) => e.sprache === 'de' && e.am === todayIso()) && datei.geholtAm === todayIso(), datei)
  pruefe('Lauf: robots.txt zuerst, dann zwei GetItem-Abrufe (5 + 2 Kennungen)', k.aufrufe.length === 3 && k.aufrufe[0].url.endsWith('/robots.txt') && k.aufrufe[1].url.endsWith('id=mo1001,mo1002,mo1003,mo1004,mo1005') && k.aufrufe[2].url.endsWith('id=mo1006,mo1007'), k.aufrufe)
  pruefe('Lauf: jeder Abruf mit dem Projekt-User-Agent', k.aufrufe.every((a) => a.ua === 'anime-kalender-de (+https://anime-kalender.de)') && UA === 'anime-kalender-de (+https://anime-kalender.de)', k.aufrufe)
  pruefe('Lauf: jeder Abruf an freenet-video.meinvod.de', k.aufrufe.every((a) => new URL(a.url).host === 'freenet-video.meinvod.de'), k.aufrufe)
  pruefe('Lauf: Pause nach robots.txt und zwischen den Abrufen, je mindestens 300 s', k.pausen.length === 2 && k.pausen.every((ms) => ms >= ABSTAND_MS && ms === ABSTAND_MS + ZUSCHLAG_MS), k.pausen)
}
{
  writeFileSync(ZIEL, JSON.stringify({ items: {} }))
  const k = kulisse('User-agent: *\nCrawl-delay: 600\n')
  await main(k.umgebung)
  pruefe('Crawl-delay 600 der robots.txt: Pausen mindestens 600 s', k.pausen.length === 2 && k.pausen.every((ms) => ms >= 600_000), k.pausen)
}
{
  const frisch = Object.fromEntries(kennungen.map((id) => [id, { sprache: 'de', am: todayIso(), sprachen: ['Deutsch'] }]))
  writeFileSync(ZIEL, JSON.stringify({ items: frisch }))
  const k = kulisse('')
  const exit = await main(k.umgebung)
  pruefe('alles frisch: nichts dran, kein Abruf, Befunde bleiben, Exit 0', exit === 0 && k.aufrufe.length === 0 && Object.keys(JSON.parse(readFileSync(ZIEL, 'utf8')).items).length === 7, k.aufrufe)
}

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-freenet-sprache-main: ok')
