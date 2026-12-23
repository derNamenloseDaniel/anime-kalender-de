/**
 * Lauf `kalenderLauf` aus `fetch-adn.ts` gegen eine Kulisse (AK_ROOT im Wegwerf-Ordner, fetch-Attrappe, Wegwerf-Archiv): belegt die
 * Verdrahtung des Urteils aus `lib/adn-kalender.ts` (Prüfer zu #6480). Leerer Kalender plus deutsche Folge im Archiv → Fehler in
 * `source-health.json`; ohne deutsche Folge im Archiv → ok; Antwort ohne `videos` → Formfehler; Treffer → ok mit Zahl.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { festeUhr } from '../tools/feste-uhr.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'adn-kalender-lauf-'))
process.env.AK_ROOT = wurzel
process.argv = [process.argv[0], process.argv[1], '--from', '-1', '--to', '1']
mkdirSync(join(wurzel, 'data', 'adn-raw'), { recursive: true })
/* Beim Laden liest `bau/grundlagen.ts` diese Handdatei (Kette über fetch-adn.ts); leer genügt. */
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')

/* Feste Uhr: `kalenderLauf` liest `todayIso()` selbst; ohne sie hinge der Test am Tageswechsel. */
const heute = '2026-12-10'
const uhrZurueck = festeUhr(`${heute}T12:00:00Z`)
const video = (sprachen: string[]) => ({
  id: 1,
  title: 'ERFUNDEN - Folge 1',
  name: 'Erfunden',
  number: 'Folge 1',
  type: 'EPS',
  releaseDate: `${heute}T16:00:00Z`,
  url: 'https://animationdigitalnetwork.com/de/video/9-erfunden/1-folge-1',
  languages: sprachen,
  show: { id: 9, title: 'ERFUNDEN', languages: sprachen },
})

let antwort: unknown = { videos: [] }
globalThis.fetch = (async (url: string | URL) =>
  String(url).includes('/video/calendar') ? new Response(JSON.stringify(antwort), { status: 200 }) : new Response('[]', { status: 200 })) as typeof fetch

const archiv = (sprachen: string[]) => writeFileSync(join(wurzel, 'data', 'adn-raw', '9.json.gz'), gzipSync(JSON.stringify({ showId: 9, videos: [video(sprachen)] })))
const gesundheit = () => (JSON.parse(readFileSync(join(wurzel, 'data', 'source-health.json'), 'utf8')) as Record<string, { lastOk?: string; lastError?: string; leerSeit?: string; lastCount: number }>).adn
const stumm = console.log
const warnung = console.warn
const lauf = async () => {
  console.log = () => {}
  console.warn = () => {}
  try {
    const { main } = await import('./fetch-adn.ts')
    await main([])
  } finally {
    console.log = stumm
    console.warn = warnung
  }
  return gesundheit()
}

try {
  archiv(['vde'])
  antwort = { videos: [] }
  let s = await lauf()
  assert.equal(s.lastOk, undefined, 'leer, Archiv kennt vde: kein lastOk')
  assert.match(s.lastError ?? '', /Archiv kennt 1 deutsche Folgen/)
  assert.match(s.lastError ?? '', /Kalender nannte: keine Videos$/)

  /* Französische Sicht des Kalenders (Vermutung zum Ausfall seit 02.12.2026): die Fehlerzeile nennt die Kürzel, 3 Tage × 1 Video. */
  antwort = { videos: [video(['vostf', 'vf'])] }
  s = await lauf()
  assert.equal(s.lastOk, undefined, 'französischer Kalender, Archiv kennt vde: kein lastOk')
  assert.match(s.lastError ?? '', /Kalender nannte: vf 3, vostf 3$/)

  /* Stand seit 02.12.2026: deutsche Sicht ohne vde. Führt der Katalog die Archivfolge, fehlt nichts; fehlt sie dort, bleibt es ein Fehler. */
  antwort = { videos: [video(['vostde'])] }
  s = await lauf()
  assert.equal(s.lastOk, undefined, 'Kalender ohne vde, Katalog kennt die Folge nicht: kein lastOk')
  assert.match(s.lastError ?? '', /1 deutsche Folgen im Fenster, 1 davon nicht im Katalog .*Kalender nannte: vostde 3$/)
  writeFileSync(join(wurzel, 'data', 'adn-catalog.json'), JSON.stringify({ scrapedAt: '', window: { from: '', to: '' }, shows: [{ showId: 9, title: 'ERFUNDEN', url: 'u', batch: false, episodes: [{ date: heute, time: '17:00', url: video([]).url }] }] }))
  s = await lauf()
  assert.ok(s.lastOk, 'Kalender ohne vde, Katalog führt die Folge: ok')
  assert.equal(s.leerSeit, undefined, 'nichts offen: zählt nicht als „grün, aber leer“')
  antwort = { videos: [video(['vostf', 'vf'])] }
  rmSync(join(wurzel, 'data', 'source-health.json'))
  s = await lauf()
  assert.equal(s.lastOk, undefined, 'französische Sicht bleibt ein Fehler, auch wenn der Katalog alles führt')

  archiv(['vostde'])
  s = await lauf()
  assert.ok(s.lastOk, 'leer, Archiv ohne vde: erreichbar, aber leer = ok')
  assert.equal(s.lastError, undefined)
  assert.equal(s.lastCount, 0)

  archiv(['vde'])
  antwort = { items: [] }
  rmSync(join(wurzel, 'data', 'source-health.json'))
  s = await lauf()
  assert.equal(s.lastOk, undefined, 'Antwort ohne videos: kein Tag, kein lastOk')
  assert.match(s.lastError ?? '', /ohne videos-Liste/)

  antwort = { videos: [video(['vostde', 'vde'])] }
  s = await lauf()
  assert.ok(s.lastOk)
  assert.equal(s.lastCount, 1)
  assert.equal(s.lastError, undefined)
} finally {
  console.log = stumm
  console.warn = warnung
  uhrZurueck()
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('check-adn-kalender-lauf: Urteil ist im Kalenderlauf verdrahtet (8 Fälle)')
