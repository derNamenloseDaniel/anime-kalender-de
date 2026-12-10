/**
 * Test von `tools/daten-befund.mjs`: Das Werkzeug liest `public/data/` relativ zu seinem Ort (und `../shared/time.ts`). Der Test legt deshalb
 * eine Kopie in eine Wegwerf-Wurzel (`<wurzel>/tools/`, `shared` verknüpft) neben feste Dateien. Zwei Welten: eine saubere (jede Prüfung ✓)
 * und eine kaputte (jede Prüfung ✗ mit ihrem Fund). Jahre 2000 und 2999 stehen für „vergangen“ und „künftig“, damit keine Uhr zählt.
 * Aufruf: node tools/daten-befund.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'daten-befund-'))
mkdirSync(join(wurzel, 'tools'))
mkdirSync(join(wurzel, 'public/data'), { recursive: true })
symlinkSync(resolve(hier, '../shared'), join(wurzel, 'shared'), 'dir')
copyFileSync(resolve(hier, 'daten-befund.mjs'), join(wurzel, 'tools/daten-befund.mjs'))

// Feste Uhr im Prüfling: 01.12.2026 (Berlin), damit die Jahresgrenze der Cartoons nicht vom Tag der Ausführung abhängt.
writeFileSync(join(wurzel, 'uhr.mjs'), `import { festeUhr } from ${JSON.stringify(pathToFileURL(resolve(hier, 'feste-uhr.ts')).href)}\nfesteUhr('2026-12-01T10:00:00Z')\n`)

function lauf(welt) {
  // `titles-core.json` zählt nur zur Ladelast (gzip-Größe) und gehört zu jeder Welt.
  for (const [datei, inhalt] of Object.entries({ 'titles-core': [], ...welt })) writeFileSync(join(wurzel, 'public/data', `${datei}.json`), JSON.stringify(inhalt))
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(wurzel, 'uhr.mjs')).href, join(wurzel, 'tools/daten-befund.mjs')], { cwd: wurzel, encoding: 'utf8', timeout: 30000 })
  return { exit: r.status, zeilen: r.stdout.split('\n'), aus: r.stdout, fehlerAus: r.stderr }
}
const ev = (releaseSlug, episode, date, id) => ({ releaseSlug, episode, date, id })

// ── Saubere Welt ─────────────────────────────────────────────────────────────────────────────────────────
// Feste Zufallsfolge (LCG): 20000 Hexzeichen, gzip ≈ 8 KB, damit die Startdaten-Zeile eine messbare Größe hat.
let zufall = 12345
const HEX = Array.from({ length: 20000 }, () => ((zufall = (zufall * 1103515245 + 12345) % 2147483648) >> 16 & 15).toString(16)).join('')
const sauber = {
  titles: [
    { id: 1, titleDe: 'A', streams: [{ dub: true }], dubConfidence: 'high' },
    { id: 2, titleDe: 'B', streams: [], dubConfidence: 'low' },
    { id: 3, titleDe: 'C', streams: [], dubConfidence: 'medium', deErstausgabe: { synchro: false } },
    { id: 4, titleDe: 'D', streams: [], dubConfidence: 'medium', watchLinks: ['https://x.test'] },
    { id: 5, titleDe: 'E', streams: [], dubConfidence: 'medium', ankuendigung: true },
    { id: 6, titleDe: 'F', streams: [], dubConfidence: 'medium' },
    { id: 8, titleDe: 'G', streams: [], dubConfidence: 'medium', deErstausgabe: { synchro: true } },
    { id: 9, titleDe: 'H', streams: [{ dub: true }], dubConfidence: 'medium' }, // Beleg nur über den Stream
  ],
  releases: [
    { slug: 'a', titleId: 1, platform: 'crunchyroll', releaseType: 'stream', schedule: { firstEpisodeDate: '2999-01-01' } },
    { slug: 'd', titleId: 2, platform: 'disc', releaseType: 'disc', buyUrl: 'https://www.amazon.de/dp/B000', schedule: {} },
    { slug: 'n', titleId: 6, platform: 'netflix', releaseType: 'stream', schedule: { firstEpisodeDate: '2999-01-01' }, notiz: HEX },
    { slug: 'c50', titleId: 50, platform: 'netflix', releaseType: 'stream', schedule: { firstEpisodeDate: '2999-01-01' } }, // Titel steht nur in cartoons.json
  ],
  events: [ev('a', 1, '2000-01-01', 'e1'), ev('a', 2, '2999-01-08', 'e2'), ev('a', 3, '2999-01-08', 'e3')],
  cartoons: [{ id: 50, titleEn: 'Alt', jpYear: 1990, land: 'US' }],
  news: [{ titel: 'N', meldungen: [{ art: 'angekuendigt', datum: '2999-01-01', release: 'a' }] }],
  meta: { releaseCount: 4, eventCount: 3 },
}
const s = lauf(sauber)
const befundZeile = (l, muster) => l.zeilen.find((z) => z.includes(muster)) ?? ''
pruefe('sauber: Exit 0 (Messlauf)', s.exit === 0)
pruefe('sauber: Slugs eindeutig, Release-Titel da, Folgen ohne Doppel und Rückwärtssprung', befundZeile(s, 'Release-Slugs').startsWith('✓') && befundZeile(s, 'jedes Release').startsWith('✓') && befundZeile(s, 'Folgennummer doppelt').startsWith('✓') && befundZeile(s, 'spätere Folge').startsWith('✓'))
pruefe('sauber: Meta-Zahlen stimmen', befundZeile(s, 'releaseCount').startsWith('✓') && befundZeile(s, 'eventCount').startsWith('✓'))
pruefe('sauber: kein Titel ohne Beleg (Stream, Disc), Cartoons ohne Zukunftsjahr, Kaufadressen, News-Datum', ['ohne jeden Beleg', 'Zukunftsjahr', 'Disc-Kaufadressen', 'News-Datum'].every((m) => befundZeile(s, m).startsWith('✓')))
pruefe('sauber: Anteil vergangener Termine 33 % (1 von 3) ist unter der Grenze', befundZeile(s, 'Anteil vergangener Termine') === '✓ Anteil vergangener Termine in events.json: 33 % (1 von 3)')
pruefe('sauber: Zeile ohne Stream/Termin zählt 3 von 8 (Titel mit Marke, Termin, Disc, Stream ausgenommen) und nennt 1 low und 1 Cartoon', befundZeile(s, 'ohne Stream, Termin, Disc-Termin') === '✗ ohne Stream, Termin, Disc-Termin und aniSearch-Marke „Synchronisiert“: 3 von 8; dubConfidence=low insgesamt 1; Cartoons 1 (alle low)')
pruefe('sauber: Startdaten-Zeile in KB und genau 1 Befund (die Messzeile ist immer ✗)', /^ {2}Startdaten gzip: (8|9) KB /.test(befundZeile(s, 'Startdaten gzip')) && s.aus.includes('\n1 Befund(e).'))

// ── Kaputte Welt: jede Prüfung schlägt an ────────────────────────────────────────────────────────────────
const kaputt = {
  titles: [
    { id: 1, titleDe: 'A', streams: [{ dub: true }], dubConfidence: 'high' },
    { id: 3, titleDe: 'Ohne Beleg', streams: [], dubConfidence: 'medium' },
  ],
  releases: [
    { slug: 'a', titleId: 1, platform: 'crunchyroll', releaseType: 'stream', schedule: { firstEpisodeDate: '2000-01-01' } },
    { slug: 'a', titleId: 1, platform: 'netflix', releaseType: 'stream', schedule: { firstEpisodeDate: '2000-01-01' } },
    { slug: 'b', titleId: 99, platform: 'crunchyroll', releaseType: 'stream', schedule: { firstEpisodeDate: '2000-02-01' } },
    { slug: 'd', titleId: 1, platform: 'disc', releaseType: 'disc', buyUrl: 'https://www.amazon.de/s?k=anime', schedule: {} },
    { slug: 'c', titleId: 1, platform: 'crunchyroll', releaseType: 'stream', schedule: { firstEpisodeDate: '2000-03-01' } },
  ],
  events: [
    ev('a', 1, '2000-01-01', 'e1'), ev('a', 1, '2000-01-08', 'e2'), // Folge 1 doppelt
    ev('b', 1, '2000-02-01', 'e3'), ev('b', 2, '2000-01-15', 'e4'), // Folge 2 vor Folge 1
    ev('b', 3, '2000-01-01', 'e4b'), // Folge 3 noch früher: derselbe Release zählt nur einmal
    ev('d', 1, '2000-04-01', 'e5'), ev('d', 1, '2000-04-02', 'e6'), // Disc: wird übersprungen
    ev('c', null, '2000-03-05', 'e7'), ev('c', null, '2000-03-06', 'e7b'), ev('c', 1, '2000-03-02', 'e8'), ev('c', 2, '2000-03-09', 'e9'), // zwei ohne Nummer (später als Folge 1): zählen weder als doppelt noch als Rückwärtssprung
  ],
  cartoons: [{ id: 50, titleEn: 'Zukunft', jpYear: 2999, land: 'US' }],
  news: [
    {
      titel: 'Abweichung',
      meldungen: [
        { art: 'angekuendigt', datum: '2000-05-05', release: 'c' }, // Release sagt 2000-03-01
        { art: 'sonstiges', datum: '2000-05-05', release: 'c' }, // andere Art: ignoriert
        { art: 'disc', datum: '2000-03-02', release: 'c' }, // Abweichung (Art disc zählt)
        { art: 'kino', datum: '2000-05-06', release: 'c' }, // Abweichung (Art kino zählt)
        { art: 'disc', datum: '2000-03-01', release: 'c' }, // gleich: ok
        { art: 'kino', release: 'c' }, // ohne Datum: ignoriert
        { art: 'kino', datum: '2000-05-05', release: 'weg' }, // Release unbekannt: ignoriert
      ],
    },
  ],
  meta: { releaseCount: 4, eventCount: 8 },
}
const k = lauf(kaputt)
pruefe('kaputt: doppelter Slug wird gezählt und genannt', befundZeile(k, 'Release-Slugs') === '✗ Release-Slugs eindeutig (1 doppelt)' && k.aus.includes('     ["a",2]'))
pruefe('kaputt: Release ohne Titel wird mit Slug und Kennung genannt', befundZeile(k, 'jedes Release') === '✗ jedes Release hat einen Titel (1 ohne)' && k.aus.includes('     ["b",99]'))
pruefe('kaputt: Folge 1 doppelt im Release a (ein Release), Disc-Doppel zählt nicht', befundZeile(k, 'Folgennummer doppelt') === '✗ keine Folgennummer doppelt im Release (1 Releases)' && k.aus.includes('     ["a","1×2"]'))
pruefe('kaputt: Rückwärtssprung nur im Release b, Folge und Datum genannt', befundZeile(k, 'spätere Folge') === '✗ spätere Folge nie vor früherer (1 Releases)' && k.aus.includes('     ["b","Folge 1@2000-02-01 > Folge 2@2000-01-15"]'))
pruefe('kaputt: Meta-Zahlen weichen ab (4 gegen 5, 8 gegen 11)', befundZeile(k, 'releaseCount') === '✗ meta.releaseCount 4 = releases.json 5' && befundZeile(k, 'eventCount') === '✗ meta.eventCount 8 = events.json 11')
pruefe('kaputt: Titel ohne Beleg mit Name und Vertrauen', befundZeile(k, 'ohne jeden Beleg') === '✗ Titel ohne jeden Beleg, gezählt als „belegt“: 1 von 2' && k.aus.includes('     3 Ohne Beleg (medium)'))
pruefe('kaputt: Cartoon mit Zukunftsjahr', befundZeile(k, 'Zukunftsjahr') === '✗ Cartoons ohne Zukunftsjahr > +1 (1)' && k.aus.includes('     ["Zukunft",2999,"US"]'))
pruefe('kaputt: Disc-Kaufadresse ist eine Suchseite', befundZeile(k, 'Disc-Kaufadressen') === '✗ Disc-Kaufadressen sind keine Suchseiten (1 von 1)')
pruefe('kaputt: drei News-Abweichungen (angekuendigt, disc, kino), die vier anderen Meldungen zählen nicht', befundZeile(k, 'News-Datum') === '✗ News-Datum = Release-Datum (3 Abweichungen)' && k.aus.includes('     ["Abweichung","angekuendigt","2000-05-05","2000-03-01"]'))
pruefe('kaputt: die Abweichungen von disc und kino stehen mit beiden Daten in den Proben', k.aus.includes('     ["Abweichung","disc","2000-03-02","2000-03-01"]') && k.aus.includes('     ["Abweichung","kino","2000-05-06","2000-03-01"]'))

// Proben: höchstens fünf Zeilen je Fund, auch bei sechs doppelten Slugs.
const slugs = ['s1', 's2', 's3', 's4', 's5', 's6']
const viele = lauf({ ...sauber, releases: [...sauber.releases, ...slugs.flatMap((slug) => [0, 1].map(() => ({ slug, titleId: 1, platform: 'crunchyroll', releaseType: 'stream', schedule: { firstEpisodeDate: '2999-01-01' } })))], meta: { releaseCount: 15, eventCount: 3 } })
pruefe('Proben: sechs doppelte Slugs gezählt, aber nur fünf Zeilen gezeigt', befundZeile(viele, 'Release-Slugs') === '✗ Release-Slugs eindeutig (6 doppelt)' && viele.aus.includes('     ["s5",2]') && !viele.aus.includes('["s6",2]'))
pruefe('kaputt: alle Termine vergangen: 100 % (11 von 11)', befundZeile(k, 'Anteil vergangener Termine') === '✗ Anteil vergangener Termine in events.json: 100 % (11 von 11)')
pruefe('kaputt: Schlusszeile zählt 12 Befunde (11 Prüfungen und die Messzeile)', k.aus.includes('\n12 Befund(e).'))

// Grenze des Anteils: genau 50 % ist schon ✗ (Bedingung „< 0,5“).
const halb = lauf({ ...sauber, events: [ev('a', 1, '2000-01-01', 'e1'), ev('a', 2, '2026-12-01', 'e2')], meta: { releaseCount: 2, eventCount: 2 } })
pruefe('Grenze: genau 50 % vergangen ist ✗', befundZeile(halb, 'Anteil vergangener Termine') === '✗ Anteil vergangener Termine in events.json: 50 % (1 von 2)')

// Cartoon-Jahr: Obergrenze ist das Jahr des Stichtags + 1 (2026 + 1 = 2027).
const kante = (jpYear) => lauf({ ...sauber, cartoons: [{ id: 50, titleEn: 'K', jpYear, land: 'US' }] })
pruefe('Grenze Cartoon-Jahr: 2027 ist erlaubt, 2028 nicht', befundZeile(kante(2027), 'Zukunftsjahr').startsWith('✓') && befundZeile(kante(2028), 'Zukunftsjahr').startsWith('✗'))

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('daten-befund: ok')
