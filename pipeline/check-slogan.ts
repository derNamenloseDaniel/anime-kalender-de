/**
 * Der Slogan (Daniel, 30.11.2026) steht in den statischen Dateien wörtlich und überall sonst aus `shared/marke.ts`.
 * Prüft den Wortlaut der Konstante, `web/index.html` und Manifest (samt Fehlerfällen: jede Zusicherung schlägt bei
 * entferntem Slogan an), Startseiten-Unterzeile und JSON-LD, ICS-Beschreibung, Standard-Vorschaubild, die gerenderte
 * Newsletter-Fußzeile (HTML und Text) sowie Schriftzug und Fußzeile der Seite. `<title>` und `og:title` bleiben unverändert.
 * Aufruf: `npx tsx pipeline/check-slogan.ts`
 */
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SLOGAN } from '../shared/marke.ts'
import { ICS_BESCHREIBUNG } from '../shared/ics.ts'
import { startseiteInhalt, startseiteJsonLd } from './lib/startseite.ts'
import { standardKarte } from './lib/og-standard.ts'
import { digestMail } from '../worker/src/templates.ts'
import { Footer } from '../web/src/components/Footer.tsx'
import { SchriftzugMitSlogan } from '../web/src/components/SchriftzugMitSlogan.tsx'
import type { DataMeta } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}`)
  if (!ok) verletzt++
}

const WORTLAUT = 'Alle Anbieter. Auf Deutsch.'
const TITEL = 'Deutscher Anime-Kalender: Anime mit deutscher Synchro'

/** Inhalt eines Meta-Tags nach seinem Schlüssel (`name=` oder `property=`), auch über Zeilenumbrüche. */
function meta(html: string, schluessel: string): string {
  const treffer = new RegExp(`(?:name|property)="${schluessel}"\\s+content="([^"]*)"`).exec(html)
  return treffer?.[1] ?? ''
}

/** Namen der verletzten Zusicherungen an `index.html` und Manifest; leer = alles in Ordnung. */
export function statischeFehler(html: string, manifestText: string): string[] {
  const f: string[] = []
  const beginntMit = (k: string) => meta(html, k).startsWith(`${WORTLAUT} `)
  if (!beginntMit('description') || [...meta(html, 'description')].length > 155) f.push('description')
  if (!beginntMit('og:description')) f.push('og:description')
  if (!beginntMit('twitter:description')) f.push('twitter:description')
  if (meta(html, 'og:image:alt') !== `anime·kalender – ${WORTLAUT}`) f.push('og:image:alt')
  if (meta(html, 'og:title') !== TITEL || meta(html, 'twitter:title') !== TITEL) f.push('og:title')
  if (!html.includes(`<title>${TITEL}</title>`)) f.push('title')
  const manifest = JSON.parse(manifestText) as { name: string; short_name: string; description: string }
  if (!manifest.description.startsWith(`${WORTLAUT} `)) f.push('manifest description')
  if (manifest.name !== 'Anime-Kalender DE' || manifest.short_name !== 'Anime-Kalender') f.push('manifest name')
  return f
}

const html = readFileSync('web/index.html', 'utf8')
const manifestText = readFileSync('public/manifest.webmanifest', 'utf8')

pruefe('Konstante hat den Wortlaut mit beiden Punkten', SLOGAN === WORTLAUT)
pruefe('index.html und Manifest: alle Zusicherungen halten', statischeFehler(html, manifestText).length === 0)

/* Fehlerfälle: jede Zusicherung muss bei entferntem oder geändertem Text anschlagen. */
function ohneSlogan(schluessel: string): string {
  const muster = new RegExp(`((?:name|property)="${schluessel}"\\s+content=")${WORTLAUT.replaceAll('.', '\\.')} `)
  return html.replace(muster, (_t, kopf: string) => kopf)
}
for (const k of ['description', 'og:description', 'twitter:description']) {
  pruefe(`Fehlerfall: ${k} ohne Slogan schlägt an`, statischeFehler(ohneSlogan(k), manifestText).join() === k)
}
pruefe('Fehlerfall: og:image:alt mit altem Text schlägt an', statischeFehler(html.replace(`anime·kalender – ${WORTLAUT}`, 'Anime-Kalender DE'), manifestText).join() === 'og:image:alt')
pruefe('Fehlerfall: geänderter og:title schlägt an', statischeFehler(html.replace(`property="og:title" content="${TITEL}"`, 'property="og:title" content="Anders"'), manifestText).join() === 'og:title')
pruefe('Fehlerfall: geänderter <title> schlägt an', statischeFehler(html.replace(`<title>${TITEL}</title>`, '<title>Anders</title>'), manifestText).join() === 'title')
pruefe('Fehlerfall: Manifest ohne Slogan schlägt an', statischeFehler(html, manifestText.replace(`${WORTLAUT} `, '')).join() === 'manifest description')
pruefe('Fehlerfall: zu lange description schlägt an', statischeFehler(html.replace(/(name="description"\s+content="[^"]*)"/, (_t, k: string) => `${k}${' x'.repeat(30)}"`), manifestText).join() === 'description')

const inhalt = startseiteInhalt('', 0, [])
pruefe('Startseite: h1 unverändert, Slogan als Unterzeile direkt darunter', inhalt.includes(`>Deutscher Anime-Kalender</h1>\n      <p style="margin:0 0 1rem;">${WORTLAUT}</p>`))
const jsonLd = startseiteJsonLd()
pruefe('Startseite: JSON-LD description beginnt mit dem Slogan, Name unverändert', jsonLd.description.startsWith(`${WORTLAUT} `) && jsonLd.name === 'Anime-Kalender DE')
pruefe('ICS: Beschreibung beginnt mit dem Slogan', ICS_BESCHREIBUNG.startsWith(`${WORTLAUT} `))
pruefe('Vorschaubild: Claim ist der Slogan', standardKarte(100).claim === WORTLAUT)

const mail = digestMail([], 'daily', 'https://anime-kalender.de/', 'https://x/u')
pruefe('Newsletter: Fußzeile (HTML) und Text nennen den Slogan', mail.html.includes(`${WORTLAUT}<br>`) && mail.text.includes(`\n${WORTLAUT}\n`))

const meta5 = { generatedAt: '2026-11-30T10:00:00Z', titleCount: 3, belegtCount: 2, releaseCount: 1, eventCount: 1 } as unknown as DataMeta
pruefe('Fußzeile der Seite nennt den Slogan', renderToStaticMarkup(createElement(Footer, { meta: meta5 })).includes(WORTLAUT))
const schriftzug = renderToStaticMarkup(createElement(SchriftzugMitSlogan))
pruefe('Schriftzug: Slogan unter dem Namen, bei 768 bis 819 px ausgeblendet', schriftzug.includes('kalender</span><span') && schriftzug.includes(`md:max-[819px]:hidden">${WORTLAUT}</span>`))

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Slogan: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
