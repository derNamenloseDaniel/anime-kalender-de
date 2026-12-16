/**
 * Reiter mit eigener Seite (`/verpasst/`, 07.12.2026): Der Bau schreibt sie mit eigener Vorschau und Markenbild, ohne Hash-Skript (16.12.2026:
 * der Pfad nennt den Reiter, die Raute nicht noch einmal); die Wache (`ansichtSeitenMaengel`, auch in `check-teilseiten.ts` nach dem echten Bau) erkennt jeden Mangel.
 * Ohne Bestand, in einem leeren Ordner. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ansichtPfad } from '../shared/ansicht-seiten.ts'
import { ansichtSeitenMaengel, schreibeAnsichtSeiten } from './lib/ansicht-seiten.ts'

const SITE = 'https://anime-kalender.de/'
let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const dist = mkdtempSync(join(tmpdir(), 'ansicht-seiten-'))
try {
  mkdirSync(join(dist, 'og'))
  writeFileSync(join(dist, 'og', 'default.jpg'), 'bild')
  const geschrieben = schreibeAnsichtSeiten(dist, '<html><head>\n', '\n</head><body><div id="root"></div></body></html>', SITE, 'k1')
  const html = readFileSync(join(dist, 'verpasst', 'index.html'), 'utf8')

  console.log('\nBau: /verpasst/ mit eigener Vorschau')
  pruefe('Geschrieben wird verpasst/', JSON.stringify(geschrieben) === '["verpasst/"]', geschrieben)
  pruefe('Wache auf der gebauten Seite ohne Mangel', ansichtSeitenMaengel(dist, SITE).length === 0, ansichtSeitenMaengel(dist, SITE))
  pruefe('og:url und canonical nennen /verpasst/', html.includes('property="og:url" content="https://anime-kalender.de/verpasst/"') && html.includes('rel="canonical" href="https://anime-kalender.de/verpasst/"'))
  pruefe('Bild ist das Markenbild mit Kennung', html.includes('property="og:image" content="https://anime-kalender.de/og/default.jpg?v=k1"'))
  pruefe('Titel nennt den Reiter', /<title>Verpasst\?[^<]*<\/title>/.test(html))
  pruefe('Die Seite setzt keinen Hash (der Pfad nennt den Reiter, kein /verpasst/#/verpasst)', !/location\.hash/.test(html) && !html.includes('<script>'))
  pruefe('Hülle bleibt um den Kopf (App startet)', html.startsWith('<html><head>\n') && html.endsWith('<div id="root"></div></body></html>'))

  console.log('\nWache: Gegenproben')
  const verpasst = join(dist, 'verpasst', 'index.html')
  const mit = (alt: string, neu: string) => {
    writeFileSync(verpasst, html.replace(alt, neu))
    return ansichtSeitenMaengel(dist, SITE).join('; ')
  }
  pruefe('Tagesbild statt Markenbild fällt auf', mit('og/default.jpg?v=k1"', 'og/tag-2026-12-07-psyren.jpg"').includes('Tagesbild'))
  pruefe('Bild ohne Datei im dist fällt auf', mit('og/default.jpg?v=k1"', 'og/fehlt.jpg"').includes('og:image-Datei'))
  pruefe('Relatives Bild fällt auf', mit('content="https://anime-kalender.de/og/default.jpg?v=k1"', 'content="/og/default.jpg"').includes('og:image-Datei'))
  pruefe('og:url der Startseite fällt auf', mit('property="og:url" content="https://anime-kalender.de/verpasst/"', 'property="og:url" content="https://anime-kalender.de/"').includes('og:url'))
  pruefe('Ein wieder eingebautes Hash-Skript fällt auf', mit('<meta name="robots"', '<script>if (!location.hash) location.hash = "#/verpasst";</script><meta name="robots"').includes('setzt einen Hash'))
  pruefe('Falsche Maße fallen auf', mit('content="630"', 'content="600"').includes('1200×630'))
  pruefe('Kleine Karte fällt auf', mit('content="summary_large_image"', 'content="summary"').includes('twitter:card'))
  rmSync(verpasst)
  pruefe('Fehlende Seite fällt auf', ansichtSeitenMaengel(dist, SITE).join().includes('fehlt'))

  console.log('\nZuordnung Ansicht → Pfad')
  pruefe('verpasst hat eine Seite', ansichtPfad('verpasst') === 'verpasst')
  pruefe('woche hat keine (Startseite mit Tagesbild)', ansichtPfad('woche') === undefined && ansichtPfad(undefined) === undefined)
} finally {
  rmSync(dist, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
