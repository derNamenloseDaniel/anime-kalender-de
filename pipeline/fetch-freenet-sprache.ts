/**
 * Holt die Sprache der freenet-meinVOD-Filme aus `ajax/GetItem.json` (`lib/freenet-sprache.ts`), Ergebnis `data/freenet-sprache.json`.
 *
 * Nur in GitHub Actions. Höflich: robots.txt vorab, Projekt-User-Agent, mindestens 300 s zwischen zwei Abrufen (größer, wenn die robots.txt mehr als
 * `Crawl-delay: 300` verlangt), fünf Kennungen je Abruf, höchstens 58 Abrufe je Lauf (rund fünf Stunden); 403/429 beendet den Lauf, nichts wird als Befund
 * gewertet. Nie gelesene Kennungen zuerst, dann die ältesten; jede Antwort (auch „offen“) stempelt die Kennung mit dem Tag.
 */
import { readJson, writeJson, log, warn, sleep } from './lib/util.ts'
import { todayIso } from '../shared/time.ts'
import { type FreenetDatei, freenetFilmKennung, holeFreenetItems, istFreenetWeg, reihenfolge } from './lib/freenet-sprache.ts'

export const UA = 'anime-kalender-de (+https://anime-kalender.de)'
const HOST = 'https://freenet-video.meinvod.de'
const ZIEL = 'data/freenet-sprache.json'
const ABRUF_MS = 30_000
/** Zuschlag auf den Abstand, damit Uhr- und Netzschwankungen den Mindestabstand nie unterschreiten. */
export const ZUSCHLAG_MS = 2000

/** Was der Lauf von außen braucht; im Betrieb die echten Dinge, im Test eine Kulisse. */
export type Umgebung = { fetch: typeof fetch; sleep: (ms: number) => Promise<void>; inActions: boolean }

type Weg = { name: string; url: string }
type Titelliste = { watchLinks?: Weg[] }[]

/** Filmkennungen aller freenet-Wege des gebauten Bestands (ohne Doppelte). */
function aktuelleKennungen(): string[] {
  const roh = readJson<{ titles: Titelliste } | Titelliste>('public/data/titles.json', [])
  const titel = Array.isArray(roh) ? roh : roh.titles
  const alle = titel.flatMap((t) => (t.watchLinks ?? []).filter((w) => istFreenetWeg({ ...w, kind: 'stream' })).map((w) => freenetFilmKennung(w.url)))
  return [...new Set(alle.filter((k): k is string => !!k))]
}

/** Gibt den Exit-Code zurück: 0 gelesen oder nichts dran, 1 nicht in Actions oder kein Bestand zum Abgleichen (dann wird nichts geschrieben). */
export async function main(umgebung: Umgebung): Promise<number> {
  if (!umgebung.inActions) {
    warn('freenet-Sprache: nur in GitHub Actions, nie von diesem Rechner')
    return 1
  }
  const heute = todayIso()
  const aktuell = aktuelleKennungen()
  if (!aktuell.length) {
    warn('freenet-Sprache: keine freenet-Filmkennungen in public/data/titles.json (fehlt oder leer) — nichts geschrieben, die Befunde bleiben')
    return 1
  }
  const datei = readJson<FreenetDatei>(ZIEL, { items: {} })
  const dran = reihenfolge(aktuell, datei, heute)
  const speichere = (): void => {
    // Kennungen, die der Bestand nicht mehr führt, fallen heraus.
    datei.items = Object.fromEntries(Object.entries(datei.items).filter(([k]) => aktuell.includes(k)))
    datei.geholtAm = heute
    writeJson(ZIEL, datei, true)
  }
  const lauf = await holeFreenetItems(
    dran,
    {
      holeRobots: async () => {
        const a = await umgebung.fetch(`${HOST}/robots.txt`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(ABRUF_MS) })
        return { status: a.status, text: await a.text() }
      },
      holeItems: (k) => umgebung.fetch(`${HOST}/ajax/GetItem.json?id=${k.join(',')}`, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(ABRUF_MS) }),
      pause: (ms) => umgebung.sleep(ms + ZUSCHLAG_MS),
    },
    heute,
    warn,
    (b) => {
      Object.assign(datei.items, b)
      speichere()
    },
  )
  speichere()
  const zahl = (s: string) => Object.values(datei.items).filter((e) => e.sprache === s).length
  log(`freenet-Sprache: ${aktuell.length} Filmkennungen, ${dran.length} dran, ${lauf.abrufe} Abrufe, ${lauf.gelesen} gelesen${lauf.pausiert ? ' (pausiert wegen 403/429)' : ''}; de ${zahl('de')}, offen ${zahl('offen')}`)
  return 0
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('fetch-freenet-sprache.ts')) process.exitCode = await main({ fetch, sleep, inActions: !!process.env.GITHUB_ACTIONS })
