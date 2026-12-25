/**
 * Zusicherung zum Link-Wächter des Seitenbaus (`lib/tote-links.ts`, N59, 25.12.2026): tote interne Links, tote oder gesperrte
 * Sitemap-Adressen und fehlende Feeds werden gemeldet, heile und fremde nicht. Dazu der echte Aufruf `check-tote-links.ts`
 * mit Exit-Code und die Verdrahtung in beide Bau-Skripte. Wegwerf-`dist/`, feste Daten. Aufruf: `npx tsx pipeline/check-tote-links-regeln.ts`
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { internesZiel, toteLinks, verweiseIn } from './lib/tote-links.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!ok) verletzt++
}

const R = { site: 'https://anime-kalender.de/', base: '/' }
const S = R.site
const ICS = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'
const PLATTFORMEN = ['adn', 'aniverse', 'crunchyroll', 'disc', 'disneyplus', 'joyn', 'kino', 'netflix', 'paramountplus', 'plutotv', 'primevideo', 'rtlplus', 'tv', 'wow', 'youtube']

const dist = mkdtempSync(join(tmpdir(), 'tote-links-'))
function schreibe(pfad: string, inhalt: string): void {
  mkdirSync(dirname(join(dist, pfad)), { recursive: true })
  writeFileSync(join(dist, pfad), inhalt)
}
const sitemap = (...locs: string[]) => schreibe('sitemap.xml', locs.map((l) => `<url><loc>${l}</loc></url>`).join(''))
const a = (ziel: string) => `<a href="${ziel}">x</a>`

/** Ein heiles `dist/`: jede Art Verweis, die die Seiten nutzen. */
function heil(): void {
  rmSync(dist, { recursive: true, force: true })
  schreibe('index.html', [a(`${S}t/1/`), a(`${S}t/2/#/woche`), a(S), a('/assets/a.css?v=1'), a('#/abo'), a('#/datenbank?t=2&amp;d=2099'), a(`${S}#/datenbank?t=-900001`), a('https://fremd.example/t/9/'), a('//fremd.example/x'), a('mailto:a@example.org'), a('webcal:x'), a('/t/1')].join(''))
  schreibe('t/1/index.html', `<meta property="og:url" content="${S}t/1/"><link rel="canonical" href="${S}t/1/">${a('../2/')}`)
  schreibe('t/2/index.html', a(`${S}t/1/`))
  schreibe('t/3/index.html', `<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${S}t/1/">`)
  schreibe('assets/a.css', '')
  schreibe('data/titles.json', '[{"id":1}]')
  schreibe('data/ohne-synchro.json', '[{"id":2}]')
  schreibe('data/cartoons.json', '[{"id":-900001}]')
  schreibe('data/meta.json', '{"platforms":["netflix","unbekannt"]}')
  for (const p of [...PLATTFORMEN, 'unbekannt']) schreibe(`data/feeds/platform-${p}.ics`, ICS)
  schreibe('data/feeds/all.ics', ICS.replaceAll('VEVENT', 'VTIMEZONE'))
  schreibe('data/feeds/news.xml', '<rss/>')
  sitemap(S, `${S}t/1/`, `${S}t/2/`)
}
const fehler = () => toteLinks(dist, R).fehler

heil()
const gut = toteLinks(dist, R)
pruefe('heiles dist: kein Befund', gut.fehler.length === 0, gut.fehler)
pruefe('Zählung: 4 Seiten, 3 Sitemap-Adressen, 18 Feeds', gut.seiten === 4 && gut.sitemap === 3 && gut.feeds === 18, gut)
pruefe('Verweise: 8 intern auf der Startseite, 3 + 1 + 1 auf den Titelseiten', gut.verweise === 13, gut.verweise)

/* Jeder tote Verweis einzeln, je Art einer. */
for (const [name, html] of [
  ['volle Adresse ohne Datei', a(`${S}r/probe/`)],
  ['Wurzelpfad ohne Datei', a('/assets/b.css')],
  ['relativer Pfad ohne Datei', a('../9/')],
  ['Datei mit Schrägstrich dahinter', a('/assets/a.css/')],
  ['Ordner ohne index.html', a('/data/')],
  ['Weiterleitung ins Leere', `<meta http-equiv="refresh" content="0; url=${S}t/9/">`],
  ['og:url ins Leere', `<meta property="og:url" content="${S}t/9/">`],
  ['Bild ohne Datei', '<img src="/bild.png">'],
  ['unbekannte Kennung im Panel-Link', a(`${S}#/datenbank?t=9`)],
  ['unbekannte Kennung hinter anderem Parameter', a('#/woche?d=1&amp;t=9')],
] as const) {
  heil()
  schreibe('t/2/index.html', html)
  const f = fehler()
  pruefe(`${name}: genau ein Befund`, f.length === 1 && f[0]!.startsWith('t/2/index.html: '), f)
}

heil()
sitemap(`${S}t/1/`, `${S}t/9/`, 'https://fremd.example/t/1/', `${S}t/3/`)
pruefe('Sitemap: tot, fremd und noindex werden gemeldet', fehler().length === 3 && fehler()[2]!.includes('noindex'), fehler())
sitemap()
pruefe('leere Sitemap ist rot', fehler().join() === 'sitemap.xml ohne Adressen', fehler())
rmSync(join(dist, 'sitemap.xml'))
pruefe('fehlende Sitemap ist rot', fehler().join() === 'sitemap.xml fehlt', fehler())

heil()
rmSync(join(dist, 'data/feeds/platform-aniverse.ics'))
rmSync(join(dist, 'data/feeds/platform-unbekannt.ics'))
rmSync(join(dist, 'data/feeds/news.xml'))
pruefe('fehlende Feeds: bekannt, angeboten und News', fehler().sort().join() === 'data/feeds/news.xml fehlt,data/feeds/platform-aniverse.ics fehlt,data/feeds/platform-unbekannt.ics fehlt', fehler())
heil()
schreibe('data/feeds/all.ics', 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n')
schreibe('data/feeds/platform-tv.ics', '<!doctype html>')
pruefe('Kalender ohne Komponente und HTML statt Kalender sind rot', fehler().length === 2 && fehler().every((f) => f.endsWith('ist kein gültiger Kalender')), fehler())
heil()
rmSync(join(dist, 'data/meta.json'))
pruefe('ohne Angebotsliste ist der Lauf rot', fehler().join() === 'data/meta.json nennt keine Plattformen', fehler())

pruefe('Basis-Pfad: Wurzelverweis neben der Basis liegt nicht in dist/', internesZiel('/x', 'index.html', { site: S, base: '/seite/' })?.pfad === '../x' && internesZiel('/seite/x', 'index.html', { site: S, base: '/seite/' })?.pfad === 'x')
pruefe('kodierte Pfade werden gelesen', internesZiel(`${S}t/h%C3%A4/`, 'index.html', R)?.pfad === 't/hä/')
pruefe('verweiseIn löst &amp; auf', verweiseIn(a('a?b=1&amp;c=2')).join() === 'a?b=1&c=2')

/* Der echte Aufruf: Exit-Code und Schlusszeile. */
const lauf = () => spawnSync('node_modules/.bin/tsx', ['pipeline/check-tote-links.ts', dist], { encoding: 'utf8', timeout: 60_000, windowsHide: true })
heil()
const ok = lauf()
pruefe('Lauf über heiles dist: Exit 0', ok.status === 0 && ok.stdout.includes(': 0 tot'), ok.stdout + ok.stderr)
schreibe('t/2/index.html', a(`${S}t/9/`))
const rot = lauf()
pruefe('Lauf mit totem Link: Exit 1, Zeile nennt ihn', rot.status === 1 && rot.stderr.includes(`${S}t/9/ gibt es nicht`), rot.stdout + rot.stderr)
rmSync(dist, { recursive: true, force: true })
mkdirSync(dist)
schreibe('sitemap.xml', '')
pruefe('leeres dist ist nie grün', lauf().status === 1)

const skripte = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts
for (const name of ['build', 'build:schlank']) {
  pruefe(`${name}: der Wächter läuft nach dem Seitenbau`, /build-share-pages\.ts .*&& tsx pipeline\/check-tote-links\.ts /.test(skripte[name]!), skripte[name])
}

rmSync(dist, { recursive: true, force: true })
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Link-Wächter: meldet Totes, lässt Heiles stehen.')
process.exit(verletzt ? 1 : 0)
