/**
 * Test von `tools/tmdb-ohne-zahl-bilanz.ts`: Die Messung liest `public/data/titles.json` und `public/data/folgen/<id>.json` aus einem Commit
 * (`git cat-file --batch`) und `data/tmdb-folgen.json`, `data/tmdb-titles.json`, `data/tmdb-folgen-404.json` aus dem Arbeitsordner.
 * Der Test baut ein Wegwerf-Repo (echtes git, kein Netz) mit zehn Titeln, die je einen Grund der Lückenzählung abdecken (Film, Format, keine tmdbId,
 * TMDB 404, kein Eintrag, mit Eintrag), dazu drei Titel mit Eintrag und Folgenzahl für die Gegenprobe alt gegen neu: gleich, strenger (Reihenfolge der
 * vorhandenen Titel widerspricht, vom Vergleich abgewiesen) und nur neu (Folgenzahl 12, zwei TMDB-Staffeln). Die erwarteten Zahlen stehen als Zahl im Test.
 * Aufruf: node tools/tmdb-ohne-zahl-bilanz.test.mjs
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const TSX = import.meta.resolve('tsx')
const WERKZEUG = join(hier, 'tmdb-ohne-zahl-bilanz.ts')
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const DE = ['Der Anfang', 'Das Treffen', 'Die Reise', 'Der Streit', 'Die Rückkehr', 'Das Ende']
const EN = ['The Beginning', 'The Meeting', 'The Journey', 'The Quarrel', 'The Return', 'The End']
/** TMDB-Folgen: je Staffel sechs Folgen mit deutschem und englischem Titel, erster Sendetag im Monat `monate[s - 1]`. */
const tmdbFolgen = (monate) => monate.flatMap((monat, s) => DE.map((titel, i) => ({ s: s + 1, e: i + 1, titel, en: EN[i], datum: `2020-${monat}-0${i + 1}` })))
const tmdbEintrag = (monate) => ({ folgen: tmdbFolgen(monate) })
const leere = (von, bis, namen = {}) => ({ f: Array.from({ length: bis - von + 1 }, (_, i) => [von + i, namen[von + i] ?? '']), de: [[von, bis]] })

const titel = [
  { id: 1, format: 'TV', episodes: 6, jpYear: 2020, titleEn: 'Alpha Show' }, // gleich
  { id: 2, format: 'MOVIE', titleEn: 'Beta Film' }, // Film
  { id: 3, format: 'TV', episodes: 12, jpYear: 2020, titleEn: 'Gamma Serie' }, // keine tmdbId, mit episodes
  { id: 4, format: 'TV', jpYear: 2020, titleEn: 'Delta' }, // TMDB 404
  { id: 5, format: 'TV', jpYear: 2020, titleEn: 'Epsilon' }, // kein Eintrag
  { id: 6, format: 'OVA', jpYear: 2020, titleEn: 'Zeta' }, // Format
  { id: 7, format: 'TV', episodes: 6, jpYear: 2020, titleEn: 'Eta Reise' }, // strenger, abgewiesen
  { id: 8, format: 'TV', episodes: 12, jpYear: 2020, titleEn: 'Theta Sturm' }, // nur neu
  { id: 9, format: 'TV', episodes: 6, jpYear: 2020, titleEn: 'Iota' }, // ohne Folgendatei
  { id: 10, format: 'ONA', titleEn: 'Kappa' }, // keine tmdbId, ohne episodes
  { id: 11, format: 'TV', jpYear: 2020, titleEn: 'Lambda' }, // mit Eintrag, aber ohne episodes: zählt nicht zur Gegenprobe
]
const folgen = {
  1: leere(1, 6),
  2: { f: [[1, 'Episode 1']], de: [[1, 1]] },
  3: { f: [[1, ''], [2, ''], [3, '']], de: [[1, 2]] }, // Folge 3 liegt außerhalb des deutschen Bereichs
  4: { f: [[1, 'Folge'], [2, '']], de: [[1, 2]] },
  5: { f: [[1, '']], de: [[1, 1]] },
  6: { f: [[1, ''], [2, 'Eigener Titel']], de: [[1, 2]] }, // Folge 2 hat einen Titel: keine Lücke
  7: { f: [[1, 'Das Treffen'], [2, 'Der Anfang'], [3, ''], [4, ''], [5, ''], [6, '']], de: [[1, 6]] },
  8: leere(1, 12),
  10: { f: [[1, '']], de: [[1, 1]] },
  11: { f: [[1, '']], de: [[1, 1]] },
}
const tmdbTitel = {
  1: { nameDe: 'Alpha Show', tmdbId: 11 },
  3: { nameDe: 'Gamma Serie' },
  4: { nameDe: 'Delta', tmdbId: 44 },
  5: { nameDe: 'Epsilon', tmdbId: 55 },
  6: { nameDe: 'Zeta', tmdbId: 66 },
  7: { nameDe: 'Eta Reise', tmdbId: 77 },
  8: { nameDe: 'Theta Sturm', tmdbId: 88 },
  10: { nameDe: 'Kappa' },
  11: { nameDe: 'Lambda', tmdbId: 111 },
}
const tmdbFolgenDatei = { 1: tmdbEintrag(['01']), 7: tmdbEintrag(['01']), 8: tmdbEintrag(['01', '07']), 11: tmdbEintrag(['01']) }

const repo = mkdtempSync(join(tmpdir(), 'tmdb-bilanz-'))
const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8', timeout: 60000, windowsHide: true }).trim()
const schreibe = (pfad, inhalt) => {
  mkdirSync(dirname(join(repo, pfad)), { recursive: true })
  writeFileSync(join(repo, pfad), JSON.stringify(inhalt))
}
const lauf = (...args) => spawnSync(process.execPath, ['--import', TSX, WERKZEUG, ...args], { cwd: repo, encoding: 'utf8', timeout: 120000, windowsHide: true })

try {
  git('init', '-q')
  schreibe('data/tmdb-folgen.json', tmdbFolgenDatei)
  schreibe('data/tmdb-titles.json', tmdbTitel)
  schreibe('data/tmdb-folgen-404.json', { 4: { tmdbId: 44 }, 5: { tmdbId: 99 } })
  for (const [id, f] of Object.entries(folgen)) schreibe(`public/data/folgen/${id}.json`, f)
  /** Ein Commit je Form der Titeldatei: Liste, `{ titles: [...] }`, Objekt Kennung → Titel. */
  const stand = (titelDatei) => {
    schreibe('public/data/titles.json', titelDatei)
    git('add', 'public/data')
    git('commit', '-q', '-m', 'stand')
    return git('rev-parse', 'HEAD')
  }
  const liste = stand(titel)
  const mitSchluessel = stand({ titles: titel })
  const alsObjekt = stand(Object.fromEntries(titel.map((t) => [`t${t.id}`, t])))

  const r = lauf(liste)
  pruefe('Lauf endet mit Exit 0', r.status === 0, [r.status, r.stderr])
  const z = r.stdout.split('\n')
  pruefe('Stand-Zeile nennt den Commit', z[0] === `Stand ${liste}`, z[0])
  const luecken = z.filter((l) => l.startsWith('Lücke '))
  pruefe('Lücken je Grund, sortiert, mit Titel- und Folgenzahl (Titel 2 bis 10, ohne die Titel ohne Lücke und ohne Folgendatei)', JSON.stringify(luecken) === JSON.stringify([
    'Lücke Film, ohne episodes: 1 Titel, 1 Folgen im deutschen Bereich',
    'Lücke Format OVA, ohne episodes: 1 Titel, 1 Folgen im deutschen Bereich',
    'Lücke TMDB 404, ohne episodes: 1 Titel, 2 Folgen im deutschen Bereich',
    'Lücke kein Eintrag in tmdb-folgen.json, ohne episodes: 1 Titel, 1 Folgen im deutschen Bereich',
    'Lücke keine tmdbId, mit episodes: 1 Titel, 2 Folgen im deutschen Bereich',
    'Lücke keine tmdbId, ohne episodes: 1 Titel, 1 Folgen im deutschen Bereich',
    'Lücke mit Eintrag, mit episodes: 3 Titel, 22 Folgen im deutschen Bereich',
    'Lücke mit Eintrag, ohne episodes: 1 Titel, 1 Folgen im deutschen Bereich',
  ]), luecken)
  pruefe('Gegenprobe: 3 Titel, alt 2, neu 2, gleich 1, abweichend 0, strenger 1, nur neu 1 (Theta Sturm)', z.includes('Gegenprobe: 3 Titel mit Eintrag und episodes; alte Regel gibt bei 2, neue bei 2; gleich 1, abweichend 0, strenger 1, nur neu 1 ["8 Theta Sturm"]'), z.filter((l) => l.startsWith('Gegenprobe')))
  pruefe('abgewiesen: nur Titel 7 (Reihenfolge der vorhandenen Titel verschoben)', z.includes('Davon vom Vergleich mit vorhandenen Titeln abgewiesen: 1 [7]'), z.filter((l) => l.startsWith('Davon')))

  // Dieselbe Bilanz aus den anderen Formen der Titeldatei.
  for (const [name, sha] of [['{ titles: [...] }', mitSchluessel], ['Objekt Kennung → Titel', alsObjekt]]) {
    const s = lauf(sha)
    pruefe(`Titeldatei als ${name}: gleiche Bilanz`, s.status === 0 && s.stdout.split('\n').slice(1).join('\n') === z.slice(1).join('\n'), [s.status, s.stderr])
  }

  // Ohne Argument gilt HEAD; ohne die 404-Datei fällt TMDB 404 auf „kein Eintrag“ zurück.
  rmSync(join(repo, 'data/tmdb-folgen-404.json'))
  const ohne404 = lauf()
  const z2 = ohne404.stdout.split('\n')
  pruefe('ohne Argument: Stand HEAD', z2[0] === 'Stand HEAD', z2[0])
  pruefe('ohne 404-Datei: Titel 4 zählt als „kein Eintrag“ (2 Titel, 3 Folgen) und es gibt kein „TMDB 404“', z2.includes('Lücke kein Eintrag in tmdb-folgen.json, ohne episodes: 2 Titel, 3 Folgen im deutschen Bereich') && !z2.some((l) => l.includes('TMDB 404')), z2.filter((l) => l.startsWith('Lücke')))

  // Fehlende Folgendatei im Commit: still übersprungen; eine Titel-ID, die der Commit nicht kennt, ändert die Bilanz nicht.
  pruefe('Titel 9 ohne Folgendatei taucht nirgends auf', !r.stdout.includes('Iota'), r.stdout)
} finally {
  rmSync(repo, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('tmdb-ohne-zahl-bilanz: ok')
