/**
 * Zusicherung zum Link-Wächter des Seitenbaus (`lib/tote-links.ts`, N59, 25.12.2026): tote interne Links, tote oder gesperrte
 * Sitemap-Adressen und fehlende Feeds werden gemeldet, heile und fremde nicht. Dazu der echte Aufruf `check-tote-links.ts`
 * mit Exit-Code und die Verdrahtung in beide Bau-Skripte. Wegwerf-`dist/`, feste Daten. Aufruf: `npx tsx pipeline/check-tote-links-regeln.ts`
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { DEPLOY_DULDET, haeltAn, internesZiel, toteLinks, verweiseIn } from './lib/tote-links.ts'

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
/** Pfad unter `dist/data/`: als Teile geschrieben, sonst läse `check-workflows` ein Schreibziel im Repo. */
const daten = (name: string) => join('data', name)
function schreibe(pfad: string, inhalt: string): void {
  mkdirSync(dirname(join(dist, pfad)), { recursive: true })
  writeFileSync(join(dist, pfad), inhalt)
}
const sitemap = (...locs: string[]) => schreibe('sitemap.xml', locs.map((l) => `<url><loc>${l}</loc></url>`).join(''))
const a = (ziel: string) => `<a href="${ziel}">x</a>`

/** Ein heiles `dist/`: jede Art Verweis, die die Seiten nutzen. */
function heil(): void {
  rmSync(dist, { recursive: true, force: true })
  schreibe('index.html', [a(`${S}t/1/`), a(`${S}t/2/#/woche`), a(S), a('/assets/a.css?v=1'), a('#/abo'), a('#/datenbank?t=2&amp;d=2099'), a(`${S}#/datenbank?t=-900001`), a(`${S}#/woche?t=-100900001`), a('https://fremd.example/t/9/'), a('//fremd.example/x'), a('mailto:a@example.org'), a('webcal:x'), a('/t/1')].join(''))
  schreibe('t/1/index.html', `<meta property="og:url" content="${S}t/1/"><link rel="canonical" href="${S}t/1/">${a('../2/')}`)
  schreibe('t/2/index.html', a(`${S}t/1/`))
  schreibe('t/3/index.html', `<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${S}t/1/">`)
  schreibe('assets/a.css', '')
  schreibe(daten('titles.json'), '[{"id":1}]')
  schreibe(daten('ohne-synchro.json'), '[{"id":2}]')
  schreibe(daten('cartoons.json'), '[{"id":-900001}]')
  schreibe(daten('animationsfilme.json'), '[{"id":-100900001}]')
  schreibe(daten('meta.json'), '{"platforms":["netflix","unbekannt"]}')
  for (const p of [...PLATTFORMEN, 'unbekannt']) schreibe(daten(`feeds/platform-${p}.ics`), ICS)
  schreibe(daten('feeds/all.ics'), ICS.replaceAll('VEVENT', 'VTIMEZONE'))
  schreibe(daten('feeds/news.xml'), '<rss/>')
  sitemap(S, `${S}t/1/`, `${S}t/2/`)
}
const fehler = () => toteLinks(dist, R).fehler

heil()
const gut = toteLinks(dist, R)
pruefe('heiles dist: kein Befund', gut.fehler.length === 0, gut.fehler)
pruefe('Zählung: 4 Seiten, 3 Sitemap-Adressen, 18 Feeds', gut.seiten === 4 && gut.sitemap === 3 && gut.feeds === 18, gut)
pruefe('Verweise: 9 intern auf der Startseite, 3 + 1 + 1 auf den Titelseiten', gut.verweise === 14, gut.verweise)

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
pruefe('Sitemap: tot, fremd und noindex werden gemeldet', fehler().length === 3 && fehler()[0] === `sitemap.xml: ${S}t/9/ gibt es nicht` && fehler()[2]!.includes('noindex'), fehler())
sitemap()
pruefe('leere Sitemap ist rot', fehler().join() === 'sitemap.xml ohne Adressen', fehler())
rmSync(join(dist, 'sitemap.xml'))
pruefe('fehlende Sitemap ist rot', fehler().join() === 'sitemap.xml fehlt', fehler())

heil()
rmSync(join(dist, daten('feeds/platform-aniverse.ics')))
rmSync(join(dist, daten('feeds/platform-unbekannt.ics')))
rmSync(join(dist, daten('feeds/news.xml')))
pruefe('fehlende Feeds: bekannt, angeboten und News', fehler().sort().join() === 'Feed news.xml fehlt,Feed platform-aniverse.ics fehlt,Feed platform-unbekannt.ics fehlt', fehler())
heil()
schreibe(daten('feeds/all.ics'), 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n')
schreibe(daten('feeds/platform-tv.ics'), '<!doctype html>')
pruefe('Kalender ohne Komponente und HTML statt Kalender sind rot', fehler().length === 2 && fehler().every((f) => f.endsWith('ist kein gültiger Kalender')), fehler())
heil()
rmSync(join(dist, daten('meta.json')))
pruefe('ohne Angebotsliste ist der Lauf rot', fehler().join() === 'meta.json nennt keine Plattformen', fehler())

pruefe('Basis-Pfad: Wurzelverweis neben der Basis liegt nicht in dist/', internesZiel('/x', 'index.html', { site: S, base: '/seite/' })?.pfad === '../x' && internesZiel('/seite/x', 'index.html', { site: S, base: '/seite/' })?.pfad === 'x')
for (const [verweis, pfad, hash] of [['#/abo', 't/1/index.html', '#/abo'], ['?a=1', 't/1/index.html', ''], ['', 't/1/index.html', ''], ['../2/?v=3#/x', 't/2/', '#/x'], [`${S}t/2/#/woche?t=1`, 't/2/', '#/woche?t=1']] as const) {
  const z = internesZiel(verweis, 't/1/index.html', R)
  pruefe(`Ziel von „${verweis}“ auf einer Unterseite`, z?.pfad === pfad && z.hash === hash, z)
}
pruefe('fremde Adressen haben kein Ziel', ['https://fremd.example/', '//fremd.example/', 'mailto:a@example.org', 'data:text/plain,x'].every((v) => internesZiel(v, 'index.html', R) === undefined))

/* Ein Verweis, der aus dist/ hinausführt, ist tot, auch wenn dort zufällig eine Datei liegt. */
heil()
writeFileSync(`${dist}-daneben`, '')
schreibe('t/2/index.html', a(`../../../${basename(dist)}-daneben`))
pruefe('Verweis aus dist/ hinaus ist tot', fehler().length === 1, fehler())
rmSync(`${dist}-daneben`)

pruefe('ein einzelnes % bricht den Lauf nicht ab', internesZiel(`${S}t/100%/`, 'index.html', R)?.pfad === 't/100%/')
pruefe('kodierte Pfade werden gelesen', internesZiel(`${S}t/h%C3%A4/`, 'index.html', R)?.pfad === 't/hä/')
pruefe('verweiseIn löst &amp; auf', verweiseIn(a('a?b=1&amp;c=2')).join() === 'a?b=1&c=2')

/* Der echte Aufruf: Exit-Code und Schlusszeile. */
const PR = { CI: 'true', GITHUB_EVENT_NAME: 'pull_request' }
const DEPLOY = { CI: 'true', GITHUB_EVENT_NAME: 'push' }
const lauf = (env = PR) => spawnSync(process.execPath, ['--import', 'tsx', 'pipeline/check-tote-links.ts', dist], { encoding: 'utf8', timeout: 60_000, windowsHide: true, env: { ...process.env, ...env } })
heil()
const ok = lauf()
pruefe('Lauf über heiles dist: Exit 0', ok.status === 0 && ok.stdout.includes(': 0 tot'), ok.stdout + ok.stderr)
schreibe('t/2/index.html', a(`${S}t/9/`))
const rot = lauf()
pruefe('Lauf mit totem Link: Exit 1, Zeile nennt ihn', rot.status === 1 && rot.stderr.includes(`${S}t/9/ gibt es nicht`), rot.stdout + rot.stderr)
const geduldet = lauf(DEPLOY)
pruefe('Deploy mit einem toten Link: Exit 0 mit Warnung, Zeile nennt ihn', geduldet.status === 0 && /^::warning title=Tote interne Links::1 .*t\/9\/ gibt es nicht$/m.test(geduldet.stdout) && !ok.stdout.includes('::warning') && !rot.stdout.includes('::warning'), geduldet.stdout + geduldet.stderr)
rmSync(join(dist, daten('feeds/news.xml')))
pruefe('Deploy mit fehlendem Feed: Exit 1', lauf(DEPLOY).status === 1)

const mit = (einzelne: number, ganze = 0, seiten = 1) => ({ fehler: Array<string>(einzelne + ganze).fill('x'), einzelne, seiten, verweise: 1, sitemap: 1, feeds: 1 })
pruefe('Deploy hält erst über der Duldung an', DEPLOY_DULDET === 20 && !haeltAn(mit(20), DEPLOY) && haeltAn(mit(21), DEPLOY) && haeltAn(mit(1, 1), DEPLOY) && haeltAn(mit(0, 0, 0), DEPLOY))
pruefe('PR und lokaler Bau halten beim ersten Befund an', haeltAn(mit(1), PR) && haeltAn(mit(1), {}) && haeltAn(mit(1), { GITHUB_EVENT_NAME: 'push' }) && !haeltAn(mit(0), PR) && !haeltAn(mit(0), {}))
heil()
sitemap(`${S}t/9/`, `${S}t/3/`)
schreibe('t/2/index.html', a('/x') + a('#/abo?t=9'))
pruefe('tote Verweise und Sitemap-Adressen zählen einzeln', toteLinks(dist, R).einzelne === 4, toteLinks(dist, R))

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist)
schreibe('sitemap.xml', '')
pruefe('leeres dist ist nie grün', lauf().status === 1)

const skripte = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts
for (const name of ['build', 'build:schlank']) {
  pruefe(`${name}: der Wächter läuft nach dem Seitenbau`, /build-share-pages\.ts .*&& tsx pipeline\/check-tote-links\.ts(?![\w-])/.test(skripte[name]!), skripte[name])
}

rmSync(dist, { recursive: true, force: true })
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Link-Wächter: meldet Totes, lässt Heiles stehen.')
process.exit(verletzt ? 1 : 0)
