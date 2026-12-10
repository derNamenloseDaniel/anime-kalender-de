/**
 * Test von `tools/crunchyroll-woche-poc.mjs`: Das Werkzeug liest seine Dateien relativ zu seinem eigenen Ort; der Test legt deshalb eine
 * Kopie des Werkzeugs in eine Wegwerf-Wurzel (`<wurzel>/tools/`) neben feste Wochen-, Titel- und Release-Dateien und liest die Ausgabe.
 * Geprüft: Zuordnung über die Kennung, Staffelwahl bei mehreren Kandidaten (Film ausgenommen), „offen“ statt Raten, bekannt/neu/kein
 * Termin, nur deutsche Zeilen, Schlusszeile mit den Zählern.
 * Aufruf: node tools/crunchyroll-woche-poc.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

const cr = (kennung) => [{ platform: 'crunchyroll', url: `https://www.crunchyroll.com/de/series/${kennung}/x` }]
const titel = [
  { id: 1, titleDe: 'Einzelserie', format: 'TV', streams: [...cr('AAA'), ...cr('AAA')] },
  { id: 10, titleDe: 'Show', format: 'TV', streams: cr('BBB') },
  { id: 11, titleDe: 'Show Staffel 2', format: 'TV', streams: cr('BBB') },
  { id: 12, titleEn: 'Show Season 2: Der Film', format: 'MOVIE', streams: cr('BBB') },
  { id: 20, titleDe: 'Zwilling', format: 'TV', streams: cr('CCC') },
  { id: 21, titleEn: 'Zwilling Two', format: 'TV', streams: cr('CCC') },
  { id: 30, titleDe: 'Ohne Termin Serie mit einem sehr langen Titel hinten dran', format: 'TV', streams: cr('DDD') },
  { id: 40, titleDe: 'Anime', format: 'TV', streams: cr('EEE') },
  { id: 41, titleDe: 'Anime Part 2', titleEn: 'Anime', format: 'TV', streams: cr('EEE') },
  { id: 42, titleEn: 'Anime 3rd Season', format: 'TV', streams: cr('EEE') },
  { id: 60, titleDe: 'Reihe', format: 'TV', streams: cr('FFF') },
  { id: 61, titleDe: 'Reihe 2nd Season', format: 'TV', streams: cr('FFF') },
  { id: 62, titleDe: 'Reihe 4th Season', format: 'TV', streams: cr('FFF') },
  { id: 43, titleDe: 'Anime', format: 'OVA', streams: cr('EEE') },
  { id: 44, titleDe: 'Anime', format: 'SPECIAL', streams: cr('EEE') },
  { id: 50, titleDe: 'Fremder Anbieter', format: 'TV', streams: [{ platform: 'netflix', url: 'https://x.test/series/AAA' }, { platform: 'crunchyroll' }] },
]
const release = (titleId, platform, observed) => ({ titleId, platform, schedule: { observed } })
const releases = [release(1, 'crunchyroll', { 1: 'x', 2: 'x' }), release(1, 'crunchyroll', { 3: 'x' }), release(1, 'netflix', { 3: 'x', 4: 'x' }), release(10, 'crunchyroll', { 5: 'x' }), release(11, 'crunchyroll', { 1: 'x' }), release(41, 'crunchyroll', { 2: 'x' })]
const eintrag = (seriesId, titelText, von, bis, extra = {}) => ({ sprache: 'de', seriesId, titel: titelText, datum: '2026-12-01', von, bis, ...extra })
const LANG = 'Ohne Termin mit einer sehr langen Ueberschrift die abgeschnitten wird'
const woche = {
  eintraege: [
    eintrag('AAA', 'Einzelserie', 1, 2), // bekannt
    eintrag('AAA', 'Einzelserie', 3, 4, { abweichend: true }), // neu, netflix-Beobachtung zählt nicht
    eintrag('BBB', 'Show Season 2', 1, 1), // Staffel 2: Titel 11 (der Film scheidet aus)
    eintrag('BBB', 'Show', 5, 5), // Staffel 1: Titel 10
    eintrag('CCC', 'Zwilling', 1, 1), // zwei passende Kandidaten
    eintrag('ZZZ', 'Unbekannte Serie', 1, 1),
    eintrag('DDD', LANG, 1, 1),
    eintrag('EEE', 'Anime Teil 2', 1, 2), // Staffel 2 aus „Teil“: Titel 41
    eintrag('EEE', 'Anime 3rd Season', 1, 1), // Staffel 3 aus „3rd Season“: Titel 42
    eintrag('FFF', 'Reihe 2nd Season', 1, 1), // Staffel 2 aus „2nd Season“: Titel 61
    eintrag('FFF', 'Reihe 4th Season', 1, 1), // Staffel 4 aus „4th Season“: Titel 62
    eintrag('EEE', 'Anime', 1, 1), // Staffel 1: nur Titel 40 (OVA und Special scheiden aus)
    { ...eintrag('AAA', 'Japanische Zeile', 9, 9), sprache: 'ja' },
  ],
}

const wurzel = mkdtempSync(join(tmpdir(), 'cr-woche-poc-'))
mkdirSync(join(wurzel, 'tools'))
mkdirSync(join(wurzel, 'data'))
mkdirSync(join(wurzel, 'public/data'), { recursive: true })
copyFileSync(resolve(hier, 'crunchyroll-woche-poc.mjs'), join(wurzel, 'tools/crunchyroll-woche-poc.mjs'))
writeFileSync(join(wurzel, 'data/crunchyroll-woche.json'), JSON.stringify(woche))
writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titel))
const lauf = (releasesText) => {
  writeFileSync(join(wurzel, 'public/data/releases.json'), releasesText)
  return spawnSync(process.execPath, [join(wurzel, 'tools/crunchyroll-woche-poc.mjs')], { cwd: wurzel, encoding: 'utf8', timeout: 30000 })
}

const r = lauf(JSON.stringify(releases))
const zeilen = r.stdout.split('\n')
const zeile = (muster) => zeilen.find((z) => z.includes(muster)) ?? ''
pruefe('Exit 0', r.status === 0)
pruefe('bekannt: Kennung eindeutig, Folgen 1-2 beobachtet', zeilen[0] === `2026-12-01 ${'Einzelserie'.padEnd(44)} F1-2 → 1 Einzelserie (Kennung) · bekannt`)
pruefe('neu: Folge 4 fehlt (3 steht im zweiten Release, Netflix-Beobachtung zählt nicht), Stern bei abweichend', zeilen[1] === `2026-12-01 ${'Einzelserie'.padEnd(44)} F3-4* → 1 Einzelserie (Kennung) · neu: Folge 4`)
pruefe('Staffel 2 im Artikeltitel wählt Titel 11, der Film mit gleicher Staffel scheidet aus', zeile('Show Season 2').includes('→ 11 Show Staffel 2 (Kennung + Staffel 2) ·') && zeile('Show Season 2').endsWith('bekannt'))
pruefe('ohne Staffelangabe gilt Staffel 1: Titel 10, Einzelfolge ohne Bereich, Folge 5 bekannt', zeile('Show   ').includes('F5 → 10 Show (Kennung + Staffel 1) · bekannt'))
pruefe('zwei passende Kandidaten: offen, nie geraten', zeile('Zwilling').includes('→ offen (2 Kandidaten, Staffel 1: 2 passend) · —'))
pruefe('unbekannte Kennung: offen', zeile('Unbekannte Serie').includes('→ offen (Kennung unbekannt) · —'))
pruefe('Titel ohne Release: kein Termin bei uns, Titelname auf 30 Zeichen gekürzt', zeile('Ohne Termin').includes('→ 30 Ohne Termin Serie mit einem se (Kennung) · kein Termin bei uns'))
pruefe('Artikeltitel auf 44 Zeichen gekürzt, ohne Rest', zeilen.some((z) => z.startsWith(`2026-12-01 ${LANG.slice(0, 44)} F1 → `)) && !r.stdout.includes(LANG.slice(0, 45)))
pruefe('„Teil 2“ im Artikeltitel wählt Titel 41 („Part 2“)', zeile('Anime Teil 2').includes('→ 41 Anime Part 2 (Kennung + Staffel 2)'))
pruefe('„Teil 2“ mit Folgen 1-2: nur Folge 2 beobachtet, Folge 1 ist neu', zeile('Anime Teil 2').endsWith('neu: Folge 1'))
pruefe('„2nd Season“ und „4th Season“ wählen die Titel 61 und 62', zeile('Reihe 2nd Season').includes('→ 61 Reihe 2nd Season (Kennung + Staffel 2)') && zeile('Reihe 4th Season').includes('→ 62 Reihe 4th Season (Kennung + Staffel 4)'))
pruefe('„3rd Season“ im Artikeltitel wählt Titel 42', zeile('Anime 3rd Season').includes('→ 42 Anime 3rd Season (Kennung + Staffel 3)'))
pruefe('Staffel 1: OVA und Special gleichen Namens scheiden aus, Titel 40 bleibt', zeilen.some((z) => z.startsWith(`2026-12-01 ${'Anime'.padEnd(44)} `) && z.includes('→ 40 Anime (Kennung + Staffel 1)')))
pruefe('Netflix-Weg mit Serienadresse und Weg ohne Adresse machen die Kennung nicht mehrdeutig', zeile('Einzelserie').includes('→ 1 Einzelserie (Kennung)'))
pruefe('japanische Zeile entfällt', !r.stdout.includes('Japanische Zeile') && zeilen.filter((z) => z.startsWith('2026-')).length === 12)
pruefe('Schlusszeile: 12 Zeilen, 10 eindeutig zugeordnet, 2 mit unbekannten Folgen', r.stdout.includes('12 Synchro-Zeilen · 10 eindeutig zugeordnet · 2 mit Folgen, die unser Bestand nicht kennt'))

const r2 = lauf(JSON.stringify({ releases }))
pruefe('releases.json als Objekt mit releases-Feld ergibt dieselbe Ausgabe', r2.stdout === r.stdout)

const lang = lauf(JSON.stringify([])).stdout
pruefe('ohne Releases: jeder zugeordnete Titel „kein Termin bei uns“, 0 mit neuen Folgen', (lang.match(/kein Termin bei uns/g) ?? []).length === 10 && lang.includes('· 0 mit Folgen'))

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('crunchyroll-woche-poc: ok')
