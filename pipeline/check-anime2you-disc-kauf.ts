/**
 * Zusicherungen zur Produktseite automatischer Disc-Termine (N147, 27.12.2026, `lib/anime2you-disc-kauf.ts`): Der Link der Tabellenzeile (HTML aus Artikel 1076257,
 * 1073198 und 1074234) wird der Kaufweg des Termins, und ein neuer Termin ohne Link wird zurückgehalten, ohne dass die Bestandswache den Titel zurückstellt.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import { claudeDiscDoppelteEntfernen, discsOhneKaufweg, termineAusClaude } from './bau/claude-termine.ts'
import { autoDiscsOhneKaufwegZurueckhalten, discLinksImArtikel, discProduktseite, mitDiscKauf } from './lib/anime2you-disc-kauf.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import type { DiscIndex } from './lib/disc-ean.ts'
import { bekannteDiscSlugs, discNeuGegenBekannt, discOhneProduktseite } from './lib/disc-ohne-produktseite.ts'
import type { readJson } from './lib/util.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const AKIBA = 'https://akibapassshop.de/products/'
const S1 = `${AKIBA}26pol057-infinite-stratos-season-1-komplette-staffel-softbox-bluray`
const S2 = `${AKIBA}26pol058-infinite-stratos-season-2-komplette-staffel-softbox-bluray`
const a = (url: string, text: string): string => `<a target="_blank" rel="noopener nofollow sponsored" href="${url}">${text}</a>`
const tr = (link: string, zusatz: string, tag: string): string => `<tr> <td>${link} <small>(${zusatz})</small></td> <td>${tag}</td> <td>Blu-ray</td> </tr>`
const JPC = 'https://partner.jpc.de/go.cgi?pid=434&#038;wmid=cc&#038;cpid=1&#038;target=https%3A%2F%2Fjpc.de%2Fx'
const tabelle = `<html><nav>${a(`${AKIBA}fremd`, 'Werbung')}</nav><article><p>${a('https://akibapassshop.de/?ref=ANIME2YOU', 'AKIBA PASS SHOP')}</p><table>${tr(a(`${S1}?ref=ANIME2YOU`, 'Infinite Stratos – Staffel 1'), 'Komplettbox', '29.01.')}${tr(a(`${S2}?ref=ANIME2YOU`, 'Infinite Stratos – Staffel 2'), 'Komplettbox', '29.01.')}${tr(a(JPC, 'Arte'), 'Komplettbox', '29.01.')}</table></article><table>${tr(a(`${AKIBA}fremd`, 'Werbung'), 'Komplettbox', '29.01.')}</table></html>`
const einzeln = (...punkte: string[]): string => `<article><p>Text</p><ul>${punkte.map((p) => `<li>${p}</li>`).join('')}</ul></article>`

console.log('\nProduktseite')
gleich('AKIBA PASS ohne Partner-Kennung', discProduktseite(`${S2}?ref=ANIME2YOU`), S2)
gleich('polyband', discProduktseite('https://shop.polyband.de/Arte-Die-komplette-Serie-Blu-ray/7736876POY?affiliateCode=anyoply26'), 'https://shop.polyband.de/Arte-Die-komplette-Serie-Blu-ray/7736876POY')
gleich('AniMoon', discProduktseite('https://animoon-publishing.de/products/bofuri-staffel-2-bundle?ref=a2y'), 'https://animoon-publishing.de/products/bofuri-staffel-2-bundle')
gleich('Amazon', discProduktseite('https://www.amazon.de/dp/B0HV8YL7Z6?tag=anim0f-21'), 'https://www.amazon.de/dp/B0HV8YL7Z6')
gleich(
  'Gegenproben: Startseite, Aktion, Amazon-Suche und -Hilfe, Umleitung, fremder Shop, http, keine Adresse',
  ['https://akibapassshop.de/?ref=ANIME2YOU', 'https://akibapassshop.de/collections/sales', 'https://www.amazon.de/s?k=Arte', 'https://www.amazon.de/gp/help/customer/display.html?nodeId=G4', 'https://partner.jpc.de/go.cgi?target=x', 'https://shop.example/products/arte', 'http://akibapassshop.de/products/arte', 'arte'].map(discProduktseite),
  Array(8).fill(null),
)

console.log('\nLinks des Artikels')
gleich('je Tabellenzeile Name, Tag und Seite; nur aus dem Artikel, ohne Umleitung', discLinksImArtikel(tabelle), {
  zeilen: [
    { name: 'Infinite Stratos – Staffel 1 (Komplettbox)', tag: '29.01.', url: S1 },
    { name: 'Infinite Stratos – Staffel 2 (Komplettbox)', tag: '29.01.', url: S2 },
  ],
})
const BD = 'https://www.amazon.de/dp/B0HS18QPFK'
const DVD = 'https://www.amazon.de/dp/B0HS18PSZN'
gleich('Einzelartikel: die Blu-ray vor der DVD', discLinksImArtikel(einzeln(`DVD (${a(DVD, 'Amazon')})`, `Blu-ray (${a(BD, 'Amazon')} | ${a(JPC, 'JPC')})`)).artikel, BD)
gleich('Einzelartikel: ein Punkt je Shop, der erste gilt', discLinksImArtikel(einzeln(a(S1, 'AKIBA PASS'), a(BD, 'Amazon'))).artikel, S1)
gleich('Prime Video im Punkt „Serie streamen“ ist keine Disc', discLinksImArtikel(einzeln(`Komplettbox vorbestellen (${a(BD, 'Amazon')})`, `Serie streamen (${a('https://www.amazon.de/dp/B0CHV4RD9Z', 'Prime Video')})`)).artikel, BD)
gleich('nur Prime Video: keine Produktseite', discLinksImArtikel(einzeln(`Serie streamen (${a('https://www.amazon.de/dp/B0CHV4RD9Z', 'Prime Video')})`)).artikel, undefined)
gleich('Gegenprobe: zwei Bände', discLinksImArtikel(einzeln(`Vol. 1 (${a(BD, 'Amazon')})`, `Vol. 2 (${a(DVD, 'Amazon')})`)).artikel, undefined)
gleich('Gegenprobe: eine Liste anderer Produkte', discLinksImArtikel(einzeln(a(S1, 'AKIBA PASS'), a(S2, 'Infinite Stratos – Staffel 2'))).artikel, undefined)
gleich('Seite ohne Artikel', discLinksImArtikel('<html></html>'), { zeilen: [] })

const QUELLE = 'https://www.anime2you.de/news/1076257/akiba-pass-shop-sechs-polyband-neuheiten/'
const lesung = (titel: string, zitat: string, extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag => ({
  titel,
  zitat,
  art: 'disc',
  sprache: 'unklar',
  plattform: 'disc',
  datum: '2027-01-29',
  uhrzeit: null,
  anbieter: 'polyband',
  sender: null,
  wochentage: null,
  folgen: null,
  unsicher: null,
  wochentag: null,
  warnungen: [],
  artikelId: '1076257',
  artikel: 'Sechs Neuheiten',
  quelle: QUELLE,
  veroeffentlicht: '2026-11-26',
  gelesenAm: '2026-11-26',
  ...extra,
})
const ZWEI = 'Infinite Stratos – Staffel 2 (Komplettbox) 29.01. Blu-ray'

console.log('\nLink am Vorschlag')
const links = discLinksImArtikel(tabelle)
const kauf = (v: GespeicherterVorschlag[], l = links) => mitDiscKauf(v, l).map((x) => x.kauf ?? null)
gleich('die Zeile des Zitats, nicht die der anderen Staffel', kauf([lesung('Infinite Stratos', ZWEI)]), [S2])
gleich('Zeile mit anderem Tag zählt nicht', kauf([lesung('Infinite Stratos', ZWEI.replace('29.01.', '05.02.'))]), [null])
gleich('Zeile eines anderen Titels zählt nicht', kauf([lesung('Arte', ZWEI)]), [null])
gleich('zwei Zeilen im Zitat mit verschiedenen Seiten: keine', kauf([lesung('Infinite Stratos', `Infinite Stratos – Staffel 1 (Komplettbox) 29.01. Blu-ray ${ZWEI}`)]), [null])
gleich('Streaming bekommt keinen Kaufweg', kauf([lesung('Infinite Stratos', ZWEI, { plattform: 'netflix' })]), [null])
const eins = { zeilen: [], artikel: BD }
gleich('Einzelartikel: beide Tage desselben Titels', kauf([lesung('Arte', 'Ab dem 22. Januar'), lesung('Arte', 'Ab dem 29. Januar')], eins), [BD, BD])
gleich('Einzelartikel mit zwei Titeln: keine', kauf([lesung('Arte', 'x'), lesung('Kill Blue', 'x')], eins), [null, null])
gleich('ohne gelesene Links bleibt der Vorschlag', kauf([lesung('Arte', 'x')], undefined as never), [null])

console.log('\nBau: mit Link, ohne Link')
const titel = [9041, 18247, 900001].map((id, i) => ({ id, titleDe: ['Infinite Stratos', 'Infinite Stratos 2', 'Virgin Road'][i], format: 'TV', jpYear: 2013 }) as Title)
const lies = (vorschlaege: GespeicherterVorschlag[], offen: Record<string, string> = {}): typeof readJson =>
  ((pfad: string, leer: unknown) => (pfad.includes('extraktion') ? { gelesen: {}, vorschlaege } : pfad.includes('produktseite-offen') ? offen : pfad.includes('detektiv') ? { 'DD-16': { 'auto-bekannt': {} } } : leer)) as typeof readJson
const LEER: DiscIndex = { ausgaben: {}, artikel: {} }
const disc = (slug: string, titleId: number, extra: Partial<Release> = {}): Release =>
  ({ slug, titleId, name: slug, platform: 'disc', releaseType: 'disc', automatisch: true, schedule: { firstEpisodeDate: '2027-01-29' }, year: 2027, sources: [QUELLE], ...extra }) as Release
/** Was Phase 08 tut: übernehmen, Doppelte entfernen, ohne Kaufweg zurückhalten; dazu das Urteil der Bestandswache über das Ergebnis. */
function bau(vorschlaege: GespeicherterVorschlag[], vorhanden: Release[] = [], offen = {}) {
  const l = lies(vorschlaege, offen)
  const releases = [...vorhanden]
  releases.push(...termineAusClaude(new Map(titel.map((t) => [t.id, t])), releases, l, new Set()).releases)
  claudeDiscDoppelteEntfernen(releases)
  const warnungen: string[] = []
  const bisher = console.warn
  console.warn = (...t: unknown[]) => void warnungen.push(t.join(' '))
  const liste = discsOhneKaufweg(releases, l, LEER)
  console.warn = bisher
  const wache = discNeuGegenBekannt(discOhneProduktseite(releases).treffer, bekannteDiscSlugs(l), {})
  return { releases: releases.map((r) => `${r.slug} ${r.buyUrl ?? '-'}`), liste, warnungen: warnungen.length, rot: wache.neu.map((t) => t.slug) }
}
const mit = bau([lesung('Infinite Stratos', ZWEI, { kauf: S2 })])
gleich('mit Link: der Termin trägt die Produktseite, die Wache bleibt grün', mit, { releases: [`auto-a2y-18247-disc-2027-01-29 ${S2}`], liste: [], warnungen: 0, rot: [] })
const stream = disc('auto-900001-netflix', 900001, { platform: 'netflix', releaseType: 'weekly', sources: ['https://x/'] })
const EINS = ZWEI.replace('Staffel 2', 'Staffel 1')
gleich('zwei Staffeln aus einem Artikel: jeder Termin trägt seine eigene Produktseite', bau([lesung('Infinite Stratos', EINS, { kauf: S1 }), lesung('Infinite Stratos', ZWEI, { kauf: S2 })]).releases, [`auto-a2y-9041-disc-2027-01-29 ${S1}`, `auto-a2y-18247-disc-2027-01-29 ${S2}`])
const ohne = bau([lesung('Virgin Road', 'Virgin Road – Vol. 2 29.01. Blu-ray')], [stream])
gleich('ohne Link: nur der Disc-Termin fehlt, die übrigen Termine des Titels bleiben, die Wache bleibt grün', [ohne.releases, ohne.rot, ohne.warnungen], [['auto-900001-netflix -'], [], 1])
gleich('ohne Link: der Termin steht mit Grund, Tag und Artikel in der Liste', ohne.liste.map((e) => [e.titel, e.tag, e.artikel, e.anbieter, e.grund!.split(':')[0]]), [['Virgin Road – Vol. 2', '2027-01-29', QUELLE, ['disc'], 'ohneKaufweg']])
gleich('schon bekannt (offene Liste, Detektiv): der Termin bleibt', bau([], [disc('auto-offen', 900001), disc('auto-bekannt', 900001)], { 'auto-offen': 'x' }).releases, ['auto-offen -', 'auto-bekannt -'])
const hand = bau([], [disc('hand', 900001, { automatisch: undefined })])
gleich('Handeintrag ohne Kaufweg bleibt stehen und bleibt der Wache gemeldet', [hand.releases, hand.rot], [['hand -'], ['hand']])
gleich('Feed-Termin bekommt den Link aus der Lesung seines Artikels', bau([lesung('Arte', 'x', { kauf: BD, datum: null })], [disc('auto-7-disc', 7)]).releases, [`auto-7-disc ${BD}`])
gleich('Feed-Termin: der Artikel nennt zwei Produkte, keines wird geraten', bau([lesung('Arte', 'x', { kauf: BD, datum: null }), lesung('Kill Blue', 'x', { kauf: DVD, datum: null })], [disc('auto-7-disc', 7)]).releases, [])
gleich('Feed-Termin: ein Produkt des Artikels ohne Link, keines wird geraten', bau([lesung('Arte', 'x', { kauf: BD, datum: null }), lesung('Kill Blue', 'x', { datum: null })], [disc('auto-7-disc', 7)]).releases, [])
gleich('Lesung und Feed-Termin am selben Tag: der Feed-Termin übernimmt ihren Link', bau([lesung('Infinite Stratos', ZWEI, { kauf: S2 })], [disc('auto-18247-disc', 18247, { schedule: { firstEpisodeDate: '2027-01-29' }, sources: ['https://x/'] }), disc('auto-a2y-18247-disc-2027-01-29', 18247, { buyUrl: S2 })]).releases, [`auto-18247-disc ${S2}`])
const index: DiscIndex = { ausgaben: { '7': [{ datum: '2027-01-29', url: 'https://x/article/1', format: 'Blu-ray' }] }, artikel: { '1': { ean: '4006381333931' } as never }, asin: { '4006381333931': 'B000000001' } }
const mitEan = [disc('auto-7-disc', 7), disc('auto-8-disc', 8)]
gleich('eine eindeutige EAN mit Amazon-Seite reicht, der andere Termin wird zurückgehalten', [autoDiscsOhneKaufwegZurueckhalten(mitEan, [], index, new Set()).map((r) => r.slug), mitEan.map((r) => r.slug)], [['auto-8-disc'], ['auto-7-disc']])

console.log('\nLauf: --auswahl liest den Link, --uebernehmen hängt ihn an')
const tmp = mkdtempSync(join(tmpdir(), 'a2y-disc-'))
try {
  const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
  const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
  const satz = 'Infinite Stratos – Staffel 2 (Komplettbox) 29.01. Blu-ray'
  const feed = `<rss><channel><item><title>Infinite Stratos auf Blu-ray</title><link>${QUELLE}</link><pubDate>Thu, 26 Nov 2026 12:00:00 +0100</pubDate><description>x</description></item></channel></rss>`
  /* Der Zusatz „streaming“ hält den Leser der reinen Tabellen heraus, damit die Antwortdatei des Tests gilt. */
  const html = tabelle.replace('<table>', '<p>»Infinite Stratos« läuft bei Crunchyroll mit deutscher Synchronisation.</p><h3>polyband anime:</h3><table>')
  const mock = join(tmp, 'mock.mjs')
  writeFileSync(mock, `const feed = ${JSON.stringify(feed)}\nconst html = ${JSON.stringify(html)}\nglobalThis.fetch = async (u) => new Response(String(u).includes('/news/') ? html : String(u).includes('paged=') ? '<rss><channel></channel></rss>' : feed, { status: 200 })\n`)
  const ak = join(tmp, 'wurzel')
  mkdirSync(ak)
  const ordner = join(tmp, 'lauf')
  const lauf = (modus: string) =>
    spawnSync(process.execPath, [tsx, join(wurzel, 'pipeline', 'anime2you-extraktion.ts'), modus, '--verzeichnis', ordner], {
      cwd: ak,
      env: { ...process.env, AK_ROOT: ak, LAUF_TOKEN: '', GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '', NODE_OPTIONS: `--import ${pathToFileURL(mock).href}` },
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
    })
  gleich('--auswahl endet mit 0', lauf('--auswahl').status, 0)
  writeFileSync(join(ordner, 'ergebnis', '1076257.json'), JSON.stringify({ gelesen: true, vorschlaege: [{ titel: 'Infinite Stratos', zitat: satz, art: 'disc', sprache: 'unklar', plattform: 'disc', anbieter: 'AKIBA PASS SHOP', datum: '2027-01-29', uhrzeit: null }] }))
  gleich('--uebernehmen endet mit 0', lauf('--uebernehmen').status, 0)
  const abgelegt = JSON.parse(readFileSync(join(ak, 'data', 'proposals', `anime2you-${'extraktion'}.json`), 'utf8')) as { vorschlaege: GespeicherterVorschlag[] }
  gleich('der gespeicherte Vorschlag trägt die Produktseite seiner Zeile', abgelegt.vorschlaege.map((v) => v.kauf), [S2])
  const verlage = JSON.parse(readFileSync(join(ak, 'data', 'proposals', 'anime2you-disc-verlage.json'), 'utf8')) as Record<string, { zeilen?: string[][] }>
  gleich('die Verlagsüberschrift ist je Artikel gemerkt', [Object.keys(verlage), verlage[QUELLE]?.zeilen?.every((z) => z[1] === 'polyband anime')], [[QUELLE], true])
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nProduktseite automatischer Discs: alle Zusicherungen erfüllt')
