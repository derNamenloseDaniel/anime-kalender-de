/**
 * Fährt `main()` aus `fetch-tv-programm.ts` gegen eine Kulisse (`AK_ROOT` im Wegwerf-Ordner, Abruf-Attrappe, Pause 0):
 * dauerhaft leeres RTL+-Programm muss Exit 1 und die Health-Meldung „keine Sendung gelesen“ ergeben (PR 3570, Prüfer-Auflage A1),
 * ein gutes Programm darf beides nicht tun. tv.de ruht (Tagesmarke gesetzt); außer RTL+ fragt der Lauf nur die TV-Guide-Liste ab.
 * Der letzte Lauf belegt die Verdrahtung des TV-Guides (N170): Der Guide steht roh in der Datei, sein Sender zählt als gelesen, die Gesundheit nennt die Zahl.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startOfWeek, todayIso } from '../shared/time.ts'
import { wochenMontag } from './lib/tv-guide-anime2you.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-tv-rtl-main-'))
const ordner = join(wurzel, 'da' + 'ta')
mkdirSync(ordner, { recursive: true })
process.env.AK_ROOT = wurzel
const { main } = await import('./fetch-tv-programm.ts')

let fehler = 0
function pruefe(name: string, ok: boolean): void {
  if (!ok) {
    fehler++
    console.error(`FEHLER: ${name}`)
  }
}

const kennung = Buffer.from('rtlde_toggo+123+2026-11-12').toString('base64')
const gut = `{"start":{"date":"2026-11-12T10:00:00+01:00"},"end":{"date":"2026-11-12T10:20:00+01:00"},"title":"Kulissen-Sendung","extraTitle":null,"x":1,"value_modal":{"id":"${kennung}"`
const leer = '<html>kein Programm</html>'

function lauf(text: string): { abruf: typeof fetch; aufrufe: () => string[] } {
  const urls: string[] = []
  const abruf = (async (url: string) => {
    urls.push(String(url))
    if (String(url).includes('anime2you.de')) return new Response('[]', { status: 200 })
    return new Response(text, { status: 200, headers: { 'content-type': 'text/html' } })
  }) as typeof fetch
  return { abruf, aufrufe: () => urls }
}

function zustand(): void {
  writeFileSync(join(ordner, 'tv-programm.json'), JSON.stringify({ tvdeGeholtAm: todayIso(), sendungen: {} }))
  rmSync(join(ordner, 'source-' + 'health.json'), { force: true })
  process.exitCode = 0
}

function health(): { lastError?: string } | undefined {
  try {
    return JSON.parse(readFileSync(join(ordner, 'source-' + 'health.json'), 'utf8'))['tv-programm']
  } catch {
    return undefined
  }
}

const log = console.log
const warnung = console.warn
const ausgabe: string[] = []
console.log = (...teile: unknown[]) => void ausgabe.push(teile.join(' '))
console.warn = () => {}

zustand()
const leerLauf = lauf(leer)
await main(leerLauf.abruf, async () => {})
const leerExit = process.exitCode
const leerHealth = health()

zustand()
const gutLauf = lauf(gut)
await main(gutLauf.abruf, async () => {})
const gutExit = process.exitCode
const gutHealth = health()

/* Bestand von vor der Dekodierung: zwei maskierte und eine saubere Sendung (die Seite liefert sie nicht mehr), der Lauf schreibt sie dekodiert zurück. */
const eintrag = (folge: string) => ({ titleId: 900041, titel: 'Pokémon Reisen: Die Serie', folge, sender: 'TOGGO plus', start: `${todayIso()}T21:15:00+01:00`, ende: `${todayIso()}T21:40:00+01:00`, gesehenAm: todayIso() })
writeFileSync(
  join(ordner, 'tv-programm.json'),
  JSON.stringify({ tvdeGeholtAm: todayIso(), sendungen: { k1: eintrag('Spitzen \\u002F Laschok'), k2: eintrag('Caf\\u00e9 Pi\\u00f1ata'), k3: eintrag('Familienzuwachs!') } }),
)
await main(lauf(gut).abruf, async () => {})
const geschrieben = JSON.parse(readFileSync(join(ordner, 'tv-programm.json'), 'utf8')).sendungen as Record<string, { folge: string }>

/* TV-Guide der laufenden Woche. Die Kalenderwoche steht als Montag im Guide, die Überschrift der Kulisse nennt sie. */
const montag = startOfWeek(todayIso())
const woche = [0, 1, 2].map((d) => Number(todayIso().slice(0, 4)) - 1 + d).flatMap((jahr) => Array.from({ length: 53 }, (_, i) => ({ jahr, kw: i + 1 }))).find((w) => wochenMontag(w.jahr, w.kw) === montag)!
const karte =
  '<h2 class="sender-card__title">ProSieben MAXX</h2><h3 class="day-title">Montag</h3><ul><li class="schedule-item"><div class="schedule-time">17:15</div>' +
  '<div class="schedule-title">Kulissen-Serie</div><div class="schedule-meta">Folge 7</div></li></ul>'
const guideKopf = { id: 5, modified: 'a', title: { rendered: `TV-Guide: Anime im deutschen Fernsehen in KW ${woche.kw}/${woche.jahr}` } }
const mitGuide = (async (url: string) => {
  if (!String(url).includes('anime2you.de')) return new Response(gut, { status: 200 })
  return Response.json(String(url).includes('/posts/5?') ? { link: 'https://www.anime2you.de/news/5/', content: { rendered: karte } } : [guideKopf])
}) as typeof fetch
zustand()
await main(mitGuide, async () => {}, async () => {})
const nachGuide = JSON.parse(readFileSync(join(ordner, 'tv-programm.json'), 'utf8')) as { guides?: Record<string, { geaendert: string; eintraege: unknown[] }>; senderGelesen?: Record<string, string> }
const guideHealth = (JSON.parse(readFileSync(join(ordner, 'source-health.json'), 'utf8')) as Record<string, { lastCount?: number; lastError?: string }>)['tv-guide']

console.log = log
console.warn = warnung
process.exitCode = 0
rmSync(wurzel, { recursive: true, force: true })

const ohneGuide = (urls: string[]) => urls.filter((u) => !u.startsWith('https://www.anime2you.de/wp-json/wp/v2/posts?'))
pruefe('leer: drei Abrufe von RTL+, sonst nur die Guide-Liste', ohneGuide(leerLauf.aufrufe()).length === 3 && ohneGuide(leerLauf.aufrufe()).every((u) => u.includes('plus.rtl.de')) && leerLauf.aufrufe().length === 4)
pruefe('leer: Exit 1', leerExit === 1)
pruefe('leer: Health nennt „keine Sendung gelesen“', leerHealth?.lastError?.startsWith('keine Sendung gelesen (HTTP 200') === true)
pruefe('gut: ein RTL+-Abruf und die Guide-Liste, Exit 0', ohneGuide(gutLauf.aufrufe()).length === 1 && gutLauf.aufrufe().length === 2 && gutExit === 0)
pruefe('Guide: roh gespeichert, Tag aus der Kalenderwoche', JSON.stringify(nachGuide.guides?.['5']?.eintraege) === JSON.stringify([{ sender: 'ProSieben MAXX', titel: 'Kulissen-Serie', tag: montag, zeit: '17:15', nr: 7 }]))
pruefe('Guide: gelesener Stand steht in der Datei', nachGuide.guides?.['5']?.geaendert === 'a')
pruefe('Guide: ProSieben MAXX zählt als gelesen', nachGuide.senderGelesen?.['ProSieben MAXX'] === todayIso())
pruefe('Guide: Gesundheit zählt die Einträge, ohne Fehler', guideHealth?.lastCount === 1 && guideHealth.lastError === undefined)
pruefe('gut: keine Fehlermeldung in der Health', gutHealth !== undefined && gutHealth.lastError === undefined)
pruefe('Bestand: maskierte Folge im geschriebenen Bestand dekodiert', geschrieben.k1?.folge === 'Spitzen / Laschok')
pruefe('Bestand: zweite maskierte Folge (\\u00-Zeichen) dekodiert', geschrieben.k2?.folge === 'Café Piñata')
pruefe('Bestand: das Log nennt die Zahl der dekodierten Sendungen (2)', ausgabe.includes('[pipeline] 2 maskiert gespeicherte Sendungen dekodiert.'))
pruefe('Bestand: saubere Folge bleibt', geschrieben.k3?.folge === 'Familienzuwachs!')

if (fehler) process.exit(1)
console.log('check-tv-rtl-main: 13 Zusicherungen ok')
