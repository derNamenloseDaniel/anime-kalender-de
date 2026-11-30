/**
 * Der Slogan (Daniel, 30.11.2026) steht in den statischen Dateien wörtlich und überall sonst aus `shared/marke.ts`.
 * Prüft: Wortlaut der Konstante, Beschreibungen und Bildtext in `web/index.html`, Manifest, Startseiten-Unterzeile,
 * ICS-Beschreibung, Standard-Vorschaubild; `<title>` und `og:title` bleiben unverändert.
 * Aufruf: `npx tsx pipeline/check-slogan.ts`
 */
import { readFileSync } from 'node:fs'
import { SLOGAN } from '../shared/marke.ts'
import { ICS_BESCHREIBUNG } from '../shared/ics.ts'
import { startseiteInhalt } from './lib/startseite.ts'
import { standardKarte } from './lib/og-standard.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}`)
  if (!ok) verletzt++
}

const WORTLAUT = 'Alle Anbieter. Auf Deutsch.'
const html = readFileSync('web/index.html', 'utf8')
/** Inhalt eines Meta-Tags nach seinem Schlüssel (`name=` oder `property=`), auch über Zeilenumbrüche. */
function meta(schluessel: string): string {
  const treffer = new RegExp(`(?:name|property)="${schluessel}"\\s+content="([^"]*)"`).exec(html)
  return treffer?.[1] ?? ''
}

pruefe('Konstante hat den Wortlaut mit beiden Punkten', SLOGAN === WORTLAUT)
pruefe('meta description beginnt mit dem Slogan, höchstens 155 Zeichen', meta('description').startsWith(`${SLOGAN} `) && [...meta('description')].length <= 155)
pruefe('og:description beginnt mit dem Slogan', meta('og:description').startsWith(`${SLOGAN} `))
pruefe('twitter:description beginnt mit dem Slogan', meta('twitter:description').startsWith(`${SLOGAN} `))
pruefe('og:image:alt nennt Schriftzug und Slogan', meta('og:image:alt') === `anime·kalender – ${SLOGAN}`)
pruefe('og:title und twitter:title unverändert', meta('og:title') === 'Deutscher Anime-Kalender: Anime mit deutscher Synchro' && meta('twitter:title') === meta('og:title'))
pruefe('<title> unverändert', html.includes('<title>Deutscher Anime-Kalender: Anime mit deutscher Synchro</title>'))

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { name: string; short_name: string; description: string }
pruefe('Manifest: description beginnt mit dem Slogan', manifest.description.startsWith(`${SLOGAN} `))
pruefe('Manifest: name und short_name unverändert', manifest.name === 'Anime-Kalender DE' && manifest.short_name === 'Anime-Kalender')

const inhalt = startseiteInhalt('', 0, [])
pruefe('Startseite: h1 unverändert, Slogan als Unterzeile direkt darunter', inhalt.includes(`>Deutscher Anime-Kalender</h1>\n      <p style="margin:0 0 1rem;">${WORTLAUT}</p>`))
pruefe('ICS: Beschreibung beginnt mit dem Slogan', ICS_BESCHREIBUNG.startsWith(`${WORTLAUT} `))
pruefe('Vorschaubild: Claim ist der Slogan', standardKarte(100).claim === WORTLAUT)

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Slogan: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
