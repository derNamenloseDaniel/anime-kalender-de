/**
 * Fährt `main()` aus `fetch-tv-programm.ts` gegen eine Kulisse (`AK_ROOT` im Wegwerf-Ordner, Abruf-Attrappe, Pause 0):
 * dauerhaft leeres RTL+-Programm muss Exit 1 und die Health-Meldung „keine Sendung gelesen“ ergeben (PR 3570, Prüfer-Auflage A1),
 * ein gutes Programm darf beides nicht tun. tv.de ruht (Tagesmarke gesetzt); außer RTL+ fragt der Lauf nur die TV-Guide-Liste ab.
 * Der letzte Lauf belegt die Verdrahtung des TV-Guides (N170): Sendung, gelesener Stand und Lesetag des Senders stehen in der Datei.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { todayIso } from '../shared/time.ts'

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

/* TV-Guide: eine Woche weit in der Zukunft, damit ihr Sender als gelesen zählt. */
const oeffentlich = join(wurzel, 'public', 'da' + 'ta')
mkdirSync(oeffentlich, { recursive: true })
writeFileSync(join(oeffentlich, 'titles.json'), JSON.stringify([{ id: 900042, titleDe: 'Kulissen-Serie', titleRomaji: 'Kulissen-Serie', format: 'TV' }]))
const karte =
  '<h2 class="sender-card__title">ProSieben MAXX</h2><h3 class="day-title">Montag</h3><ul><li class="schedule-item"><div class="schedule-time">17:15</div>' +
  '<div class="schedule-title">Kulissen-Serie</div><div class="schedule-meta">Folge 7</div></li></ul>'
const guideKopf = { id: 5, modified: 'a', title: { rendered: 'TV-Guide: Anime im deutschen Fernsehen in KW 1/2099' } }
const mitGuide = (async (url: string) => {
  if (!String(url).includes('anime2you.de')) return new Response(gut, { status: 200 })
  return Response.json(String(url).includes('/posts/5?') ? { link: 'https://www.anime2you.de/news/5/', content: { rendered: karte } } : [guideKopf])
}) as typeof fetch
zustand()
await main(mitGuide, async () => {}, async () => {})
const nachGuide = JSON.parse(readFileSync(join(ordner, 'tv-programm.json'), 'utf8')) as { sendungen: Record<string, { titleId: number; staffelFolge?: number; start: string }>; guides?: Record<string, string>; senderGelesen?: Record<string, string> }

console.log = log
console.warn = warnung
process.exitCode = 0
rmSync(wurzel, { recursive: true, force: true })

const ohneGuide = (urls: string[]) => urls.filter((u) => !u.startsWith('https://www.anime2you.de/wp-json/wp/v2/posts?'))
pruefe('leer: drei Abrufe von RTL+, sonst nur die Guide-Liste', ohneGuide(leerLauf.aufrufe()).length === 3 && ohneGuide(leerLauf.aufrufe()).every((u) => u.includes('plus.rtl.de')) && leerLauf.aufrufe().length === 4)
pruefe('leer: Exit 1', leerExit === 1)
pruefe('leer: Health nennt „keine Sendung gelesen“', leerHealth?.lastError?.startsWith('keine Sendung gelesen (HTTP 200') === true)
pruefe('gut: ein RTL+-Abruf und die Guide-Liste, Exit 0', ohneGuide(gutLauf.aufrufe()).length === 1 && gutLauf.aufrufe().length === 2 && gutExit === 0)
const [guideSendung] = Object.values(nachGuide.sendungen)
pruefe('Guide: Sendung mit Folge im geschriebenen Bestand', guideSendung?.titleId === 900042 && guideSendung.staffelFolge === 7 && guideSendung.start === '2098-12-29T17:15:00+01:00')
pruefe('Guide: gelesener Stand steht in der Datei', nachGuide.guides?.['5'] === 'a')
pruefe('Guide: ProSieben MAXX zählt als gelesen', nachGuide.senderGelesen?.['ProSieben MAXX'] === todayIso())
pruefe('gut: keine Fehlermeldung in der Health', gutHealth !== undefined && gutHealth.lastError === undefined)
pruefe('Bestand: maskierte Folge im geschriebenen Bestand dekodiert', geschrieben.k1?.folge === 'Spitzen / Laschok')
pruefe('Bestand: zweite maskierte Folge (\\u00-Zeichen) dekodiert', geschrieben.k2?.folge === 'Café Piñata')
pruefe('Bestand: das Log nennt die Zahl der dekodierten Sendungen (2)', ausgabe.includes('[pipeline] 2 maskiert gespeicherte Sendungen dekodiert.'))
pruefe('Bestand: saubere Folge bleibt', geschrieben.k3?.folge === 'Familienzuwachs!')

if (fehler) process.exit(1)
console.log('check-tv-rtl-main: 12 Zusicherungen ok')
