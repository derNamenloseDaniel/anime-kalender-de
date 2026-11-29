/**
 * Holt die Sprache der freenet-meinVOD-Filme aus `ajax/GetItem.json` (`lib/freenet-sprache.ts`), Ergebnis `data/freenet-sprache.json`.
 *
 * Nur in GitHub Actions. Höflich: robots.txt vorab, Projekt-User-Agent, `Crawl-delay: 300` = 300 s zwischen zwei Abrufen, fünf Kennungen je Abruf,
 * höchstens 58 Abrufe je Lauf (rund fünf Stunden); 403/429 beendet den Lauf, nichts wird als Befund gewertet. Nie gelesene Kennungen zuerst, dann die ältesten.
 */
import { readJson, writeJson, log, warn, sleep } from './lib/util.ts'
import { todayIso } from '../shared/time.ts'
import { ABSTAND_MS, type FreenetDatei, freenetFilmKennung, holeFreenetItems, istFreenetWeg, reihenfolge } from './lib/freenet-sprache.ts'

const UA = 'anime-kalender-de (+https://anime-kalender.de)'
const HOST = 'https://freenet-video.meinvod.de'
const ZIEL = 'data/freenet-sprache.json'
const ABRUF_MS = 30_000

async function main(): Promise<void> {
  if (!process.env.GITHUB_ACTIONS) {
    warn('freenet-Sprache: nur in GitHub Actions, nie von diesem Rechner')
    process.exit(1)
  }
  const heute = todayIso()
  const roh = readJson<{ titles: { watchLinks?: { name: string; url: string }[] }[] } | { watchLinks?: { name: string; url: string }[] }[]>('public/data/titles.json', [])
  const titel = Array.isArray(roh) ? roh : roh.titles
  const aktuell = [...new Set(titel.flatMap((t) => (t.watchLinks ?? []).filter((w) => istFreenetWeg({ ...w, kind: 'stream' })).map((w) => freenetFilmKennung(w.url))).filter((k): k is string => !!k))]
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
        const a = await fetch(`${HOST}/robots.txt`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(ABRUF_MS) })
        return { status: a.status, text: await a.text() }
      },
      holeItems: (k) => fetch(`${HOST}/ajax/GetItem.json?id=${k.join(',')}`, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(ABRUF_MS) }),
      pause: () => sleep(ABSTAND_MS + 2000),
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
  log(`freenet-Sprache: ${aktuell.length} Filmkennungen, ${dran.length} dran, ${lauf.abrufe} Abrufe, ${lauf.gelesen} gelesen${lauf.pausiert ? ' (pausiert wegen 403/429)' : ''}; de ${zahl('de')}, ohne Deutsch ${zahl('ohne-deutsch')}`)
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('fetch-freenet-sprache.ts')) await main()
