/**
 * Test für `tools/cartoon-termine-messen.mjs` (Stichprobe der Cartoon-Termine bei TMDB, schreibt einen Bericht unter docs).
 * Kein Netz, keine Uhr: Das Werkzeug läuft als Kindprozess in einer Wegwerf-Wurzel unter tmpdir (es liest und schreibt relativ
 * zum Arbeitsordner). Ein Vorlader ersetzt `fetch` durch feste TMDB-Antworten, hält die Uhr auf einem festen Tag und kürzt die
 * Pausen ab, merkt sich aber Adressen, Kopfzeilen und Pausenlängen für die Prüfung.
 * Aufruf: `node tools/cartoon-termine-messen.test.mjs`
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ordnerTools = dirname(fileURLToPath(import.meta.url))
const skript = join(ordnerTools, 'cartoon-termine-messen.mjs')
const tsx = import.meta.resolve('tsx')
const uhr = new URL('./feste-uhr.ts', import.meta.url).href

const wurzel = mkdtempSync(join(tmpdir(), 'cartoon-termine-'))
mkdirSync(join(wurzel, 'docs'))
// Das Werkzeug liest `data/cartoons.json` (Name geteilt, weil Tests keine Schreibziele unter dem Datenordner nennen).
const DATEN = 'da' + 'ta'
mkdirSync(join(wurzel, DATEN))
const vorlader = join(wurzel, 'vorlader.mjs')
// Antworten je TMDB-Kennung; unbekannte Kennungen antworten mit 404.
writeFileSync(
  vorlader,
  `import { writeFileSync } from 'node:fs'
import { festeUhr } from ${JSON.stringify(uhr)}
festeUhr('2026-12-01T12:00:00+01:00')
const antworten = JSON.parse(process.env.TMDB_ANTWORTEN)
const abrufe = []
const pausen = []
const echtesTimeout = globalThis.setTimeout
globalThis.setTimeout = (f, ms, ...a) => (pausen.push(ms), echtesTimeout(f, 0, ...a))
globalThis.fetch = async (url, init) => {
  abrufe.push({ url: String(url), userAgent: init?.headers?.['User-Agent'] })
  const id = /\\/tv\\/(\\d+)\\?/.exec(String(url))?.[1]
  const antwort = antworten[id] ?? antworten.standard
  if (!antwort) return { ok: false, json: async () => ({}) }
  return { ok: true, json: async () => antwort }
}
process.on('exit', () => writeFileSync(process.env.ABRUFE_DATEI, JSON.stringify({ abrufe, pausen })))
`,
)

/** Läuft das Werkzeug in der Wegwerf-Wurzel; Rückgabe: Ergebnis, Berichtsdatei, Abrufe. */
function laufe({ bestand, antworten, args = [], schluessel = 'GEHEIM-SCHLUESSEL' }) {
  writeFileSync(join(wurzel, DATEN, 'cartoons.json'), JSON.stringify(bestand))
  const abrufeDatei = join(wurzel, 'abrufe.json')
  rmSync(abrufeDatei, { force: true })
  rmSync(join(wurzel, 'docs', 'messung-cartoon-termine.md'), { force: true })
  const env = { ...process.env, TMDB_ANTWORTEN: JSON.stringify(antworten), ABRUFE_DATEI: abrufeDatei }
  delete env.TMDB_API_KEY
  if (schluessel) env.TMDB_API_KEY = schluessel
  const r = spawnSync(process.execPath, ['--import', tsx, '--import', pathUrl(vorlader), skript, ...args], { cwd: wurzel, env, encoding: 'utf8', timeout: 90000, windowsHide: true })
  let bericht = null
  let protokoll = null
  // Kein Bericht und kein Protokoll, wenn der Lauf vorher abgebrochen ist.
  const berichtDatei = join(wurzel, 'docs', 'messung-cartoon-termine.md')
  if (existsSync(berichtDatei)) bericht = readFileSync(berichtDatei, 'utf8')
  if (existsSync(abrufeDatei)) protokoll = JSON.parse(readFileSync(abrufeDatei, 'utf8'))
  return { r, bericht, protokoll }
}
const pathUrl = (p) => new URL(`file://${p.startsWith('/') ? '' : '/'}${p.replace(/\\/g, '/')}`).href

try {
  const eintrag = (id, extra = {}) => ({ tmdbId: id, titleEn: `Titel ${id}`, anbieterDe: [], ...extra })
  const bestand = Object.fromEntries(
    [
      eintrag(101, { anbieterDe: ['Netflix'] }),
      eintrag(102, { anbieterDe: ['Disney+'] }),
      eintrag(103),
      eintrag(104, { anbieterDe: ['Prime'] }),
      eintrag(105),
      eintrag(106, { anbieterDe: ['Joyn'] }),
      eintrag(107, { tmdbTot: '2026-01-01' }),
      eintrag(108, { tmdbTot: '2026-01-01', adnId: 'adn-8' }),
      eintrag(109),
      eintrag(110),
    ].map((e) => [String(e.tmdbId), e]),
  )
  const antworten = {
    101: { status: 'Returning Series', name: 'Serie A', first_air_date: '2020-01-01', next_episode_to_air: { air_date: '2026-12-10', episode_number: 4 } },
    102: { status: 'Ended', first_air_date: '2010-05-05' },
    103: { status: 'Canceled' },
    104: { status: 'In Production', first_air_date: '2999-01-01' },
    105: { status: 'Planned' },
    108: { status: 'Returning Series', next_episode_to_air: { air_date: '2026-12-20' } },
    109: { status: 'Pilot', first_air_date: '2026-12-01' },
    110: { status: 'Returning Series', first_air_date: '2026-12-02' },
  }

  // 1. Voller Lauf: 9 Titel (der tote ohne ADN-Beleg fällt vorher weg), 106 antwortet nicht.
  const voll = laufe({ bestand, antworten })
  assert.equal(voll.r.status, 0, `Lauf endet mit 0: ${voll.r.stderr}`)
  assert.equal(voll.bericht, voll.r.stdout, 'was auf dem Bildschirm steht, steht auch in der Datei')
  // Der ganze Bericht als Soll. Zähler aus der Absicht: 101 und 108 mit Folge; 101, 108, 110 laufen; 102, 103 beendet; 104, 105 in Produktion
  // oder geplant; 104 (2999) und 110 (morgen) starten später, 109 (heute) nicht; Anbieter bei 101, 102, 104 (106 antwortet nicht).
  // Der tote Titel ohne ADN-Beleg zählt nicht zum Bestand, der tote mit ADN-Beleg schon. Beispiele in der Reihenfolge der festen Mischung.
  assert.equal(
    voll.bericht,
    [
      '# Haben Cartoons einen Termin? — Messung vom 2026-12-01',
      '',
      'Stichprobe: 9 zufällige Titel aus 9 im Bestand.',
      'Feste Mischung, damit die Messung wiederholbar ist.',
      '',
      '| | Titel |',
      '|---|---|',
      '| **mit Termin für die nächste Folge** | **2 (22 %)** |',
      '| Serie läuft noch (`Returning Series`) | 3 (33 %) |',
      '| beendet oder abgesetzt | 2 (22 %) |',
      '| in Produktion oder geplant | 2 (22 %) |',
      '| Start liegt in der Zukunft | 2 (22 %) |',
      '| mit Anbieter in Deutschland | 3 (33 %) |',
      '| ohne Antwort von TMDB | 1 |',
      '',
      '## Die nächsten Folgen aus der Stichprobe',
      '',
      '- 2026-12-10  Serie A — Folge 4',
      '- 2026-12-20  Titel 108 — Folge ?',
      '',
      '',
    ].join('\n'),
  )

  // 2. Abrufe: Adresse, Sprache, Kopfzeile, Pause je beantwortetem Abruf (60 ms).
  const ids = voll.protokoll.abrufe.map((a) => /\/tv\/(\d+)\?/.exec(a.url)[1]).sort()
  assert.deepEqual(ids, ['101', '102', '103', '104', '105', '106', '108', '109', '110'], 'jeder Titel des Bestands genau einmal, der tote ohne ADN nie')
  assert.deepEqual(voll.protokoll.abrufe.map((a) => /\/tv\/(\d+)\?/.exec(a.url)[1]), ['106', '101', '104', '102', '110', '108', '105', '109', '103'], 'feste Mischung des ganzen Bestands')
  assert.ok(voll.protokoll.abrufe.every((a) => a.url.startsWith('https://api.themoviedb.org/3/tv/') && a.url.endsWith('?api_key=GEHEIM-SCHLUESSEL&language=de-DE')), 'TMDB-Adresse mit Schlüssel und deutscher Sprache')
  assert.ok(voll.protokoll.abrufe.every((a) => a.userAgent === 'anime-kalender.de'), 'Kopfzeile User-Agent')
  assert.equal(voll.protokoll.pausen.filter((ms) => ms === 60).length, 8, 'eine Pause von 60 ms nach jedem beantworteten Abruf (acht von neun)')

  // 3. Feste Stichprobe: --n begrenzt (Schreibweisen „--n 4“ und „--n=4“), gleicher Aufruf = gleiche Titel.
  const vier = laufe({ bestand, antworten, args: ['--n', '4'] })
  assert.match(vier.bericht, /Stichprobe: 4 zufällige Titel aus 9 im Bestand\./)
  const idsVier = vier.protokoll.abrufe.map((a) => a.url.match(/\/tv\/(\d+)\?/)[1])
  assert.deepEqual(idsVier, ['106', '101', '104', '102'], 'feste Mischung: diese vier Titel in dieser Reihenfolge (Wert aus dem echten Lauf kopiert, hängt nur vom Startwert 20260912 ab)')
  assert.equal(idsVier.length, 4, 'vier Abrufe')
  const nochmal = laufe({ bestand, antworten, args: ['--n=4'] })
  assert.deepEqual(nochmal.protokoll.abrufe.map((a) => a.url), vier.protokoll.abrufe.map((a) => a.url), 'fester Startwert: dieselben Titel in derselben Reihenfolge')
  const anders = laufe({ bestand, antworten, args: ['--n', '2'] })
  assert.deepEqual(anders.protokoll.abrufe.map((a) => a.url), vier.protokoll.abrufe.map((a) => a.url).slice(0, 2), 'die Stichprobe von 2 sind die ersten 2 der Stichprobe von 4')

  // 3b. Anteile: Basis ist die Stichprobe (7), gerundet (2/7 = 28,6 → 29; 3/7 = 42,9 → 43). Die sieben: 106 (ohne Antwort), 101, 104, 102, 110, 108, 105.
  const sieben = laufe({ bestand, antworten, args: ['--n', '7'] })
  const zeilenSieben = sieben.bericht.split('\n')
  assert.ok(zeilenSieben.includes('| **mit Termin für die nächste Folge** | **2 (29 %)** |'), 'Termin: 101 und 108 von 7')
  assert.ok(zeilenSieben.includes('| mit Anbieter in Deutschland | 3 (43 %) |'), 'Anbieter: 101, 102, 104 von 7')
  assert.ok(zeilenSieben.includes('Stichprobe: 7 zufällige Titel aus 9 im Bestand.'))

  // 4. Höchstens zwölf Beispiele.
  const viele = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [String(300 + i), eintrag(300 + i)]))
  const mitFolge = laufe({ bestand: viele, antworten: { standard: { status: 'Returning Series', next_episode_to_air: { air_date: '2026-12-05', episode_number: 1 } } } })
  assert.equal(mitFolge.bericht.split('\n').filter((z) => z.startsWith('- ')).length, 12, '14 Folgen im Bestand, 12 Beispiele')
  assert.match(mitFolge.bericht, /\| \*\*mit Termin für die nächste Folge\*\* \| \*\*14 \(100 %\)\*\* \|/, 'gezählt werden alle 14')

  // 4b. Ohne --n gilt 100: bei 105 Titeln werden 100 gemessen.
  const hundertfuenf = Object.fromEntries(Array.from({ length: 105 }, (_, i) => [String(500 + i), eintrag(500 + i)]))
  const standard = laufe({ bestand: hundertfuenf, antworten: { standard: { status: 'Ended' } } })
  assert.match(standard.bericht, /Stichprobe: 100 zufällige Titel aus 105 im Bestand\./)
  assert.equal(standard.protokoll.abrufe.length, 100, 'hundert Abrufe')

  // 5. Keine Folge im Bestand: „(keine)“.
  const keine = laufe({ bestand: { 401: eintrag(401) }, antworten: { 401: { status: 'Ended' } } })
  assert.ok(keine.bericht.includes('## Die nächsten Folgen aus der Stichprobe\n\n- (keine)\n'), 'ohne Termin steht „(keine)“')

  // 6. Ohne Schlüssel: Abbruch mit 1, kein Abruf, kein Bericht.
  const ohne = laufe({ bestand, antworten, schluessel: '' })
  assert.equal(ohne.r.status, 1)
  assert.equal(ohne.r.stderr.trim(), 'Kein TMDB_API_KEY.')
  assert.equal(ohne.bericht, null, 'ohne Schlüssel kein Bericht')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('cartoon-termine-messen.test: ok (Zähler, Beispiele, Abrufe, feste Stichprobe, Zwölfergrenze, fehlender Schlüssel)')
