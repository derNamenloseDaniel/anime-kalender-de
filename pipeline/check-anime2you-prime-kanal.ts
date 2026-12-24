/**
 * Zusicherung (Issue 8047): **Führt der Prime-Link eines Artikels auf einen Kanal, trägt der Termin den Kanal des Anbieters daneben**, und der Bau
 * gibt ihm keine Kaufseite ohne diesen Kanal. Ist der Kanal nicht eindeutig, wird gemeldet statt geraten. Läuft in `check:logic`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import { mitPrimeKanal, offenePrimeKanaele, primeKanaeleImArtikel } from './lib/anime2you-prime-kanal.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { uebernahmeAus } from './lib/anime2you-uebernahme.ts'
import { adresseDesWegs } from './bau/13-1-termin-adressen.ts'
import { mitFaelligen } from '../tools/prime-faellig.mjs'
import { kanalNameAusText } from './lib/amazon-adresse.ts'

const KANAL = 'https://www.amazon.de/gp/video/channel/9f4d3f61-da88-536c-12c4-3a21aebb1ed6?tag=x'
const link = (url: string, name: string) => `<a target="_blank" href="${url}">${name}</a>`
const zeile = (...links: string[]) => `<ul> <li><strong>Sprache:</strong> Deutsch</li> <li><strong>Stream:</strong> ${links.join(', ')}</li> </ul>`
const rtl = link('https://plus.rtl.de/x', 'RTL+')
const artikel = [
  `<h2 id="Heidi">»Heidi«</h2>${zeile(rtl, link(KANAL, 'Prime Video'))}`,
  `<h3>Handlung:</h3><p>…</p><h2>»Wickie und die starken Männer«</h2>${zeile(rtl, link(KANAL, 'Prime Video'))}`,
  `<h2>»Zwei«</h2>${zeile(rtl, link('https://a', 'ADN'), link(KANAL, 'Prime Video'))}`,
  `<h2>»Allein«</h2>${zeile(link(KANAL, 'Prime Video'))}`,
  `<h2>»Unbekannt«</h2>${zeile(link('https://b', 'Irgendwo'), link(KANAL, 'Prime Video'))}`,
  `<h2>»Gekauft«</h2>${zeile(rtl, link('https://www.amazon.de/dp/B000000001', 'Prime Video'))}`,
  `<ul><li>Jetzt bei ${link('https://c', 'ADN')} und ${link(KANAL, 'Prime Video')}</li></ul>`,
].join('')

const funde = primeKanaeleImArtikel(artikel)
assert.deepEqual(
  funde.map((f) => [f.titel, f.kanal]),
  [['»Heidi«', 'RTL+'], ['»Wickie und die starken Männer«', 'RTL+'], ['»Zwei«', undefined], ['»Allein«', undefined], ['»Unbekannt«', undefined], ['', undefined]],
)
assert.equal(funde.at(-1)!.ausserhalb, true, 'der Kanal-Link im Fließtext wird gemeldet')

const vorschlag = (titel: string, extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag => ({
  titel,
  zitat: `»${titel}« Verfügbar ab: 15. Dezember 2026 Sprache: Deutsch`,
  art: 'start',
  sprache: 'deutsch',
  plattform: 'primevideo',
  datum: '2026-12-15',
  uhrzeit: null,
  anbieter: 'Prime Video',
  sender: null,
  wochentage: null,
  folgen: '52 (komplett)',
  unsicher: null,
  wochentag: 'Dienstag',
  warnungen: [],
  artikelId: '1077491',
  artikel: 'RTL+',
  quelle: 'https://www.anime2you.de/news/1077491/x/',
  veroeffentlicht: '2026-11-27',
  gelesenAm: '2026-11-27',
  ...extra,
} as GespeicherterVorschlag)

/* Artikel schreiben „Aniverse“, der Bestand „aniverse“. */
assert.equal(kanalNameAusText(' Aniverse '), 'aniverse')
assert.equal(kanalNameAusText('Irgendwo'), undefined)

const heidi = mitPrimeKanal(vorschlag('Heidi'), funde)
assert.equal(heidi.kanal, 'RTL+')
assert.equal(mitPrimeKanal(vorschlag('Zwei'), funde).kanalUnklar, true)
assert.equal(mitPrimeKanal(vorschlag('Zwei'), funde).kanal, undefined)
assert.equal(mitPrimeKanal(vorschlag('Gekauft'), funde).kanal, undefined, 'ein Link auf eine Titelseite nennt keinen Kanal')
assert.equal(mitPrimeKanal(vorschlag('Heidi', { plattform: 'rtlplus' }), funde).kanal, undefined, 'nur der Prime-Vorschlag')
assert.deepEqual(offenePrimeKanaele(funde, [heidi, mitPrimeKanal(vorschlag('Wickie und die starken Männer'), funde)]), [
  '»Zwei«: daneben RTL+, ADN',
  '»Allein«: daneben kein Anbieter',
  '»Unbekannt«: daneben Irgendwo',
  'Kanal-Link außerhalb einer Stream-Zeile',
])

const titel = {
  id: 2225,
  slug: 'heidi',
  titleDe: 'Heidi',
  format: 'TV',
  episodes: 52,
  streams: [
    {
      platform: 'primevideo',
      url: 'https://www.amazon.de/gp/video/detail/B0F6Y9H5Q4',
      zugang: 'kauf',
      dub: true,
    },
  ],
} as unknown as Title
const termin = (v: GespeicherterVorschlag): Release => uebernahmeAus({ vorschlaege: [v], titel: [titel], vorhanden: [], heute: '2026-12-01' }).releases[0]!
const mitKanal = termin(heidi)
assert.equal(mitKanal.kanal, 'RTL+')
assert.equal(adresseDesWegs(mitKanal, titel), undefined, 'keine Kaufseite am Kanal-Termin')
/* Ohne Seite des Kanals im Bestand öffnet die Prüfliste nichts, auch keine Kaufseite. */
const liste = (r: Release) => mitFaelligen({}, [], [r], '2026-12-24').liste
assert.deepEqual(liste(mitKanal), {})
const ohne = termin(vorschlag('Heidi'))
assert.deepEqual(Object.keys(liste({ ...ohne, platformUrl: titel.streams[0]!.url })), ['B0F6Y9H5Q4'], 'Gegenprobe: mit der Kaufseite stünde er dort')
assert.equal(ohne.kanal, undefined)
assert.equal(adresseDesWegs(ohne, titel), titel.streams[0]!.url, 'Gegenprobe: ohne Kanal nimmt der Termin die Seite des Weges')


/* Der echte Lauf als Prozess: `--auswahl` liest die Stream-Zeile aus dem HTML, `--uebernehmen` hängt den Kanal an den Prime-Vorschlag. */
const tmp = mkdtempSync(join(tmpdir(), 'a2y-kanal-'))
try {
  const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
  const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
  const satz = '»Heidi« ab dem 15. Dezember 2026 mit deutscher Sprachausgabe bei Prime Video.'
  const link1077491 = 'https://www.anime2you.de/news/1077491/x/'
  const feed = `<rss><channel><item><title>Heidi kommt zu RTL+ und Prime Video</title><link>${link1077491}</link><pubDate>Fri, 27 Nov 2026 12:00:00 +0100</pubDate><description>x</description></item></channel></rss>`
  const html = `<html><body><article><h2>»Heidi«</h2><p>${satz}</p>${zeile(rtl, link(KANAL, 'Prime Video'))}<h2>»Rest«</h2>${zeile(link(KANAL, 'Prime Video'))}</article></body></html>`
  const mock = join(tmp, 'mock.mjs')
  writeFileSync(
    mock,
    `const feed = ${JSON.stringify(feed)}\nconst html = ${JSON.stringify(html)}\n` +
      `globalThis.fetch = async (u) => new Response(String(u).includes('/news/') ? html : String(u).includes('paged=') ? '<rss><channel></channel></rss>' : feed, { status: 200 })\n`,
  )
  const ak = join(tmp, 'wurzel')
  mkdirSync(ak, { recursive: true })
  const ordner = join(tmp, 'lauf')
  const lauf = (modus: string) =>
    spawnSync(process.execPath, [tsx, join(wurzel, 'pipeline', 'anime2you-extraktion.ts'), modus, '--verzeichnis', ordner], {
      cwd: ak,
      env: { ...process.env, AK_ROOT: ak, LAUF_TOKEN: '', GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '', NODE_OPTIONS: `--import ${pathToFileURL(mock).href}` },
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
    })
  const erster = lauf('--auswahl')
  assert.equal(erster.status, 0, erster.stderr)
  const prime = {
    titel: 'Heidi',
    zitat: satz,
    art: 'start',
    sprache: 'deutsch',
    plattform: 'primevideo',
    anbieter: 'Prime Video',
    datum: '2026-12-15',
    uhrzeit: null,
  }
  writeFileSync(join(ordner, 'ergebnis', '1077491.json'), JSON.stringify({ gelesen: true, vorschlaege: [prime] }))
  const zweiter = lauf('--uebernehmen')
  assert.equal(zweiter.status, 0, zweiter.stderr)
  const abgelegt = JSON.parse(readFileSync(join(ak, 'data', 'proposals', `anime2you-${'extraktion'}.json`), 'utf8')) as { vorschlaege: GespeicherterVorschlag[] }
  assert.equal(abgelegt.vorschlaege[0]?.kanal, 'RTL+', `${zweiter.stdout}${zweiter.stderr}`)
  assert.match(`${zweiter.stdout}${zweiter.stderr}`, /Artikel 1077491: Prime-Kanal-Link ohne Kanal am Termin – »Rest«: daneben kein Anbieter/)
  assert.doesNotMatch(`${zweiter.stdout}${zweiter.stderr}`, /ohne Kanal am Termin – »Heidi«: daneben RTL/, 'der vergebene Kanal ist nicht offen')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

console.log('check-anime2you-prime-kanal: Prozesslauf ok')
