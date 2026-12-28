/**
 * Reiter mit eigener Seite (`/verpasst/`, 07.12.2026): Der Bau schreibt sie mit eigener Vorschau und eigenem Bild je Reiter (`og-ansicht.ts`, 16.12.2026; vorher das Markenbild der Startseite für alle), ohne Hash-Skript (16.12.2026:
 * der Pfad nennt den Reiter, die Raute nicht noch einmal); die Wache (`ansichtSeitenMaengel`, auch in `check-teilseiten.ts` nach dem echten Bau) erkennt jeden Mangel.
 * Ohne Bestand, in einem leeren Ordner. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ANSICHT_SEITEN, ansichtPfad } from '../shared/ansicht-seiten.ts'
import { ansichtBilderDoppelt, ansichtSeitenMaengel, schreibeAnsichtSeiten } from './lib/ansicht-seiten.ts'
import sharp from 'sharp'
import { ANSICHT_KENNUNG_DATEI, ansichtBildAdresse, ansichtBildName, ansichtKarte, ansichtKennung } from './lib/og-ansicht.ts'
import { baueAnsichtBilder, zeichneAnsicht } from './lib/og-ansicht-bild.ts'

const SITE = 'https://anime-kalender.de/'
const HEUTE = '2026-12-16'
const BILD = `og/ansicht-verpasst.jpg?v=${ansichtKennung(ansichtKarte('verpasst', HEUTE))}`
let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const dist = mkdtempSync(join(tmpdir(), 'ansicht-seiten-'))
try {
  mkdirSync(join(dist, 'og'))
  for (const a of ANSICHT_SEITEN) writeFileSync(join(dist, 'og', ansichtBildName(a)), `bild-${a}`)
  writeFileSync(join(dist, 'og', 'default.jpg'), 'markenbild')
  const geschrieben = schreibeAnsichtSeiten(dist, '<html><head>\n', '\n</head><body><div id="root"></div></body></html>', SITE, HEUTE)
  const html = readFileSync(join(dist, 'verpasst', 'index.html'), 'utf8')

  console.log('\nBau: /verpasst/ mit eigener Vorschau')
  pruefe('Geschrieben wird eine Seite je Reiter', JSON.stringify(geschrieben) === JSON.stringify(ANSICHT_SEITEN.map((a) => `${a}/`)), geschrieben)
  pruefe('Wache auf der gebauten Seite ohne Mangel', ansichtSeitenMaengel(dist, SITE).length === 0, ansichtSeitenMaengel(dist, SITE))
  pruefe('og:url und canonical nennen /verpasst/', html.includes('property="og:url" content="https://anime-kalender.de/verpasst/"') && html.includes('rel="canonical" href="https://anime-kalender.de/verpasst/"'))
  pruefe('Bild ist das eigene Bild des Reiters mit Kennung', html.includes(`property="og:image" content="${SITE}${BILD}"`) && ansichtBildAdresse(SITE, 'verpasst', HEUTE) === `${SITE}${BILD}`)
  pruefe('Titel nennt den Reiter', /<title>Verpasst\?[^<]*<\/title>/.test(html))
  pruefe('Die Seite setzt keinen Hash (der Pfad nennt den Reiter, kein /verpasst/#/verpasst)', !/location\.hash/.test(html) && !html.includes('<script>'))
  pruefe('Hülle bleibt um den Kopf (App startet)', html.startsWith('<html><head>\n') && html.endsWith('<div id="root"></div></body></html>'))

  console.log('\nWache: Gegenproben')
  const verpasst = join(dist, 'verpasst', 'index.html')
  const mit = (alt: string, neu: string) => {
    writeFileSync(verpasst, html.replace(alt, neu))
    return ansichtSeitenMaengel(dist, SITE).join('; ')
  }
  pruefe('Tagesbild statt Markenbild fällt auf', mit(BILD + '"', 'og/tag-2026-12-07-psyren.jpg"').includes('Tagesbild'))
  pruefe('Bild ohne Datei im dist fällt auf', mit(BILD + '"', 'og/fehlt.jpg"').includes('og:image-Datei'))
  pruefe('Relatives Bild fällt auf', mit(`content="${SITE}${BILD}"`, 'content="/og/ansicht-verpasst.jpg"').includes('og:image-Datei'))
  pruefe('og:url der Startseite fällt auf', mit('property="og:url" content="https://anime-kalender.de/verpasst/"', 'property="og:url" content="https://anime-kalender.de/"').includes('og:url'))
  pruefe('Ein wieder eingebautes Hash-Skript fällt auf', mit('<meta name="robots"', '<script>if (!location.hash) location.hash = "#/verpasst";</script><meta name="robots"').includes('setzt einen Hash'))
  pruefe('Falsche Maße fallen auf', mit('content="630"', 'content="600"').includes('1200×630'))
  pruefe('Kleine Karte fällt auf', mit('content="summary_large_image"', 'content="summary"').includes('twitter:card'))
  pruefe('Das allgemeine Markenbild der Startseite fällt auf (alle Reiter zeigten es vor dem 16.12.2026)', mit(BILD + '"', 'og/default.jpg?v=k1"').includes('eigenes og:image'))
  pruefe('Bild eines anderen Reiters fällt auf', mit(BILD + '"', 'og/ansicht-news.jpg"').includes('eigenes og:image'))

  console.log('\nWache: zwei Reiter, ein Bild')
  writeFileSync(verpasst, html)
  pruefe('Verschiedene Bilder: kein Doppelfund', !ansichtSeitenMaengel(dist, SITE).join().includes('dasselbe'))
  pruefe('ansichtBilderDoppelt allein: kein Fund bei verschiedenen Bildern', ansichtBilderDoppelt(dist, SITE).length === 0)
  writeFileSync(join(dist, 'og', 'ansicht-news.jpg'), 'bild-verpasst')
  pruefe('Gleicher Bildinhalt unter zwei Reitern fällt auf, beide genannt', /\/news\/ und \/verpasst\/ tragen dasselbe og:image/.test(ansichtSeitenMaengel(dist, SITE).join()), ansichtSeitenMaengel(dist, SITE))
  writeFileSync(join(dist, 'og', 'ansicht-news.jpg'), 'bild-news')
  const news = join(dist, 'news', 'index.html')
  const newsHtml = readFileSync(news, 'utf8')
  writeFileSync(news, newsHtml.replace(/og\/ansicht-news\.jpg\?v=[0-9a-f]+/, BILD))
  pruefe('Dieselbe Bilddatei unter zwei Adressen fällt auf', ansichtSeitenMaengel(dist, SITE).join().includes('dasselbe'))
  writeFileSync(news, newsHtml)

  console.log('\nKurzbefehle der installierten App')
  /* Unter der Raute liefert der Server die Startseite aus; was der Bau nur in die Seite des Reiters schreibt (erste Karten im HTML), fehlt dann. */
  const kurzbefehle = (JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8')) as { shortcuts: { name: string; url: string }[] }).shortcuts
  const ueberRaute = kurzbefehle.filter((k) => ansichtPfad(/#\/(\w+)/.exec(k.url)?.[1]) !== undefined)
  pruefe('Reiter mit eigener Seite öffnen über ihren Pfad, nicht über die Raute', ueberRaute.length === 0, ueberRaute)
  pruefe('„Datenbank“ öffnet /datenbank/', kurzbefehle.find((k) => k.name === 'Datenbank')?.url === '/datenbank/', kurzbefehle)

  console.log('\nBildkennung')
  const kennung = (a: Parameters<typeof ansichtKarte>[0], heute = HEUTE) => ansichtKennung(ansichtKarte(a, heute))
  pruefe('Gleiche Eingaben, gleiche Kennung', kennung('news') === kennung('news'))
  pruefe('Jeder Reiter hat eine andere Kennung', new Set(ANSICHT_SEITEN.map((a) => kennung(a))).size === ANSICHT_SEITEN.length)
  pruefe('Ein anderer Text ändert die Kennung (Bild wird neu gezeichnet)', ansichtKennung({ ...ansichtKarte('news', HEUTE), beschreibung: 'anders' }) !== kennung('news'))
  pruefe('Eine andere Gestaltungsfassung ändert die Kennung', ansichtKennung(ansichtKarte('news', HEUTE), 'neu-1') !== kennung('news'))
  pruefe('Der Saisonname im Bild folgt dem Datum', ansichtKarte('saison', '2026-12-16').zusatz === 'Herbst 2026' && ansichtKarte('saison', '2027-01-02').zusatz === 'Winter 2027')
  pruefe('Saison: neue Saison, neue Kennung', kennung('saison', '2027-01-02') !== kennung('saison'))
  pruefe('Andere Reiter hängen nicht vom Tag ab', kennung('news', '2027-01-02') === kennung('news') && ansichtKarte('news', HEUTE).zusatz === '')
  console.log('\nBildlauf (build-og): zeichnen nur bei fehlendem Bild oder anderer Kennung')
  const og = join(dist, 'bilder')
  mkdirSync(og)
  pruefe('Erster Lauf zeichnet ein Bild je Reiter', (await baueAnsichtBilder(og, HEUTE, false)) === ANSICHT_SEITEN.length)
  const jpg = (a: Parameters<typeof ansichtBildName>[0]) => sharp(join(og, ansichtBildName(a))).metadata()
  const masse = await Promise.all(ANSICHT_SEITEN.map(jpg))
  pruefe('Alle Bilder sind JPEG, 1200×630', masse.every((m) => m.format === 'jpeg' && m.width === 1200 && m.height === 630), masse.map((m) => [m.format, m.width, m.height]))
  pruefe('Die Bilder sind verschieden', new Set(ANSICHT_SEITEN.map((a) => readFileSync(join(og, ansichtBildName(a))).toString('base64'))).size === ANSICHT_SEITEN.length)
  pruefe('Die Kennungsdatei nennt jeden Reiter mit seiner Kennung', readFileSync(join(og, ANSICHT_KENNUNG_DATEI), 'utf8').split('\n').includes(`news ${kennung('news')}`))
  await zeichneAnsicht(ansichtKarte('abo', HEUTE), join(og, 'einzeln.jpg'))
  pruefe('zeichneAnsicht schreibt dasselbe Bild wie der Lauf', readFileSync(join(og, 'einzeln.jpg')).equals(readFileSync(join(og, ansichtBildName('abo')))))
  pruefe('Zweiter Lauf, nichts geändert: nichts neu gezeichnet', (await baueAnsichtBilder(og, HEUTE, false)) === 0)
  pruefe('Neue Saison: nur das Saisonbild wird neu gezeichnet', (await baueAnsichtBilder(og, '2027-01-02', false)) === 1)
  rmSync(join(og, ansichtBildName('quellen')))
  pruefe('Fehlendes Bild wird nachgezeichnet', (await baueAnsichtBilder(og, '2027-01-02', false)) === 1)
  pruefe('--force zeichnet alle neu', (await baueAnsichtBilder(og, '2027-01-02', true)) === ANSICHT_SEITEN.length)

  rmSync(verpasst)
  pruefe('Fehlende Seite fällt auf', ansichtSeitenMaengel(dist, SITE).join().includes('fehlt'))

  console.log('\nZuordnung Ansicht → Pfad')
  pruefe('verpasst hat eine Seite', ansichtPfad('verpasst') === 'verpasst')
  pruefe('Datenbank, News, Saison und die übrigen Reiter haben eine Seite', ['monat', 'datenbank', 'news', 'saison', 'abo', 'newsletter', 'quellen', 'entdecken', 'impressum', 'datenschutz'].every((a) => ansichtPfad(a) === a))
  pruefe('woche hat keine (Startseite mit Tagesbild)', ansichtPfad('woche') === undefined && ansichtPfad(undefined) === undefined)
} finally {
  rmSync(dist, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
