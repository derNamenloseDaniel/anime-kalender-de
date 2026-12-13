/** Tests zu `tools/wissen-namen.mjs`: Aufruf `node tools/wissen-namen.test.mjs` (reine Logik, dazu ein Prozesslauf im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync as lies, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { basisFehler, istCodeName, neueGrenze, pruefDateien, saetze, satzBelegt, urteil, wissenNamen } from './wissen-namen.mjs'

// Fixture-Dateien: a.ts kennt alphaEins und beta_zwei, c.ts nur alphaEinsBis (anderer Name, gleicher Anfang); d.ts kennt gammaDrei.
const dateien = {
  'tools/a.ts': 'export function alphaEins() {}\nconst beta_zwei = 1\n',
  'tools/c.ts': 'export function alphaEinsBis() {}\nconst prealphaEins = 1\n',
  'tools/d.ts': 'export const gammaDrei = 3\nconst $deltaX = 4\n',
}
const inhaltVon = (p) => dateien[p] ?? null
assert.equal(process.exitCode, undefined, 'der Import startet main() nicht')
const z = (r) => r.veraltet.map((e) => `${e.zeile}:${e.pfad}(${e.name})${e.datiert ? '*' : ''}`).join(' ')

assert.equal(istCodeName('alphaEins'), true)
assert.equal(istCodeName('beta_zwei'), true)
assert.equal(istCodeName('GRENZE_PFAD'), true)
assert.equal(istCodeName('ANFAENGE'), true)
assert.equal(istCodeName('ladeBasis()'), true)
assert.equal(istCodeName('Daten'), false, 'ein Wort ist kein Code-Name')
assert.equal(istCodeName('check'), false)
assert.equal(istCodeName('ok()'), false, 'zu kurz')
assert.equal(istCodeName('ABC'), false)
assert.equal(istCodeName('tools/a.ts'), false, 'Pfad')
assert.equal(istCodeName('--bericht'), false)
assert.equal(istCodeName('a.bC'), false, 'Punkt')
assert.equal(istCodeName('init()'), true, 'Klammern ab sechs Zeichen')
assert.equal(istCodeName('run()'), false, 'Klammern: fünf Zeichen sind ein Wort der Sprache')
assert.equal(istCodeName('a_b'), false, 'unter vier Zeichen')
assert.equal(istCodeName('fooB'), true, 'vier Zeichen genügen')
assert.equal(istCodeName('ABCDE'), true, 'KONSTANTE ab fünf Zeichen')
assert.equal(istCodeName('ABCD'), false, 'vier Großbuchstaben sind ein Kürzel')
assert.equal(istCodeName('$deltaX'), true)
console.log('  ✓ Code-Name: camelCase, snake_case, KONSTANTE, mit Klammern; kein Wort, kein Pfad')

assert.deepEqual(saetze('Eins `a.b` zwei. Zwei `c`. Drei.'), ['Eins `a.b` zwei.', 'Zwei `c`.', 'Drei.'], 'Punkt im Backtick trennt nicht')
assert.deepEqual(saetze('Das gilt z. B. für `x` und bzw. `y`. Ende.'), ['Das gilt z. B. für `x` und bzw. `y`.', 'Ende.'], 'Abkürzungen trennen nicht')
assert.deepEqual(saetze('Wie `a`? Dann `b`! Ende.'), ['Wie `a`?', 'Dann `b`!', 'Ende.'], 'Fragezeichen und Ausrufezeichen')
assert.deepEqual(saetze('Das `ab. Cd` bleibt. Dann `z`.'), ['Das `ab. Cd` bleibt.', 'Dann `z`.'], 'Satzende im Backtick trennt nicht')
assert.deepEqual(saetze('Eins `a.b`. `c` zwei.'), ['Eins `a.b`.', '`c` zwei.'], 'Satzende vor einem Backtick')
for (const k of ['bzw', 'ggf', 'vgl', 'ca', 'Nr', 'usw', 'inkl', 'evtl', 'bspw', 'Abb']) assert.equal(saetze(`Das ${k}. \`x\` gilt.`).length, 1, `Abkürzung ${k}.`)
assert.deepEqual(saetze('| `alphaEins` | `tools/a.ts` | a | b |'), ['`alphaEins`', '`tools/a.ts`', 'a', 'b'], 'Tabellenzeile: je Zelle')
assert.deepEqual(saetze('| `a|b` | x |'), ['`a|b`', 'x'], 'Strich im Backtick trennt keine Zelle')
console.log('  ✓ Sätze: Backtick-Punkte, Abkürzungen, Tabellenzellen')

// Urteil je Satz: Formen mit Verbindung, sonst kein Urteil.
const belegt = (s) => satzBelegt(s)
const ja = { name: 'alphaEins', pfad: 'tools/a.ts' }
assert.deepEqual(belegt('`alphaEins` in `tools/a.ts` macht das.'), ja)
assert.deepEqual(belegt('`alphaEins()` aus `tools/a.ts` macht das.'), ja)
assert.deepEqual(belegt('`alphaEins` steht in `tools/a.ts`.'), ja)
assert.deepEqual(belegt('Die Funktion `alphaEins` in `tools/a.ts`.'), ja, 'ein Wort dazwischen')
assert.deepEqual(belegt('`alphaEins` in der Datei `tools/a.ts` macht das.'), ja)
assert.deepEqual(belegt('`alphaEins` (`tools/a.ts`) macht das.'), ja)
assert.deepEqual(belegt('`tools/a.ts` (`alphaEins`) macht das.'), ja)
assert.deepEqual(belegt('`tools/a.ts`: `alphaEins` macht das.'), ja)
assert.deepEqual(belegt('`tools/a.ts` `alphaEins` macht das.'), ja)
assert.equal(belegt('`alphaEins` in `tools/a.ts:12` macht das.'), null, 'Pfad mit Zeilennummer: das prüft wissen-zeilen')
assert.equal(belegt('`alphaEins` in `tools/a.ts` und `tools/c.ts`.'), null, 'zwei Pfade')
assert.equal(belegt('`alphaEins` und `beta_zwei` in `tools/a.ts`.'), null, 'zwei Namen')
assert.equal(belegt('`alphaEins`, `tools/a.ts`.'), null, 'Komma verbindet nicht')
assert.equal(belegt('`tools/a.ts` in `alphaEins`.'), null, 'Pfad vor Name mit „in“: der Name ist dort das Ziel')
assert.equal(belegt('`alphaEins` ruft `tools/a.ts` auf.'), null, 'keine Verbindung')
assert.equal(belegt('`alphaEins` in `tools/a.json`.'), null, 'keine Code-Datei')
assert.deepEqual(belegt('`alphaEins` in `a.ts`.'), { name: 'alphaEins', pfad: 'a.ts' }, 'reiner Dateiname: wird erst beim Lesen aufgelöst')
assert.equal(belegt('`alphaEins` in `foo/a.ts`.'), null, 'Pfad ohne Repo-Ordner')
assert.equal(belegt('`alphaEins` in `a.ts` und `c.ts`.'), null, 'zwei Dateinamen')
assert.equal(belegt('`alphaEins` in `a.b`.'), null, 'ein Punkt ist kein Dateiname')
assert.equal(belegt('`alphaEins` stand früher in `tools/a.ts`.'), null, 'Vermerkwort der Vergangenheit')
assert.equal(belegt('`alphaEins` ist nicht mehr in `tools/a.ts`.'), null, 'nicht mehr')
assert.equal(belegt('`Daten` in `tools/a.ts`.'), null, 'kein Code-Name')
assert.deepEqual(belegt('`alphaEins` in `tools/a.ts`, nicht in `tools/`.'), ja, 'ein Ordner ist kein zweiter Pfad')
assert.deepEqual(belegt('`alphaEins` in `tools/alt/a.ts`.'), { name: 'alphaEins', pfad: 'tools/alt/a.ts' }, 'Vermerkwort zählt nur außerhalb von Backticks')
assert.equal(belegt('Nur `alphaEins` steht da.'), null, 'kein Pfad')
assert.equal(belegt('Nur `tools/a.ts` steht da.'), null, 'kein Name')
assert.equal(belegt('`alphaEins` in `tools/`.'), null, 'Ordner, keine Datei')
assert.deepEqual(belegt('`$deltaX` in `tools/d.ts`.'), { name: '$deltaX', pfad: 'tools/d.ts' })
for (const w of ['früher', 'zuvor', 'vormals', 'ehemals', 'bisher', 'vorher', 'ersetzt', 'entfernt', 'gelöscht', 'überholt', 'umbenannt', 'verschoben', 'ausgelagert', 'nicht mehr', 'entfällt', 'entfallen', 'alt', 'alte', 'alten', 'Früher'])
  assert.equal(belegt(`Das ${w} \`alphaEins\` in \`tools/a.ts\`.`), null, `Vermerkwort ${w}`)
assert.deepEqual(belegt('Der Alternativweg `alphaEins` in `tools/a.ts`.'), ja, 'ein Wort, das nur mit „alt“ beginnt, ist kein Vermerk')
console.log('  ✓ Satz: Formen mit Verbindung; zwei Pfade, zwei Namen, Zeilennummer, Komma, Vermerkwort ohne Urteil')

const text = [
  '# Titel (Stand 01.10.2026)', // 1: Datum nur auf Ebene 1: erbt nicht
  '',
  'Gut `alphaEins` in `tools/a.ts` und weiter.', // 3: steht in a.ts
  'Weg `gammaDrei` in `tools/a.ts` und weiter.', // 4: nur in d.ts: veraltet
  'Ganzes Wort: `alphaEins` in `tools/c.ts`.', // 5: c.ts hat nur alphaEinsBis und prealphaEins: veraltet
  'Zwei Pfade `gammaDrei` in `tools/a.ts` und `tools/d.ts`.', // 6: kein Urteil
  'Fehlt `gammaDrei` in `tools/weg.ts`.', // 7: Datei fehlt: das meldet wissen-pfade
  '| Tabelle | `gammaDrei` | `tools/a.ts` |', // 8: andere Zelle: kein Urteil
  '| `gammaDrei` in `tools/a.ts` | x |', // 9: gleiche Zelle: veraltet
  '```',
  'Zaun `gammaDrei` in `tools/a.ts`', // 11
  '```',
  '## Lehre (12.11.2026)', // 13
  'Datiert `gammaDrei` in `tools/a.ts`.', // 14: veraltet, datiert
  '### Unterpunkt ohne Datum',
  'Erbt `gammaDrei` in `tools/a.ts`.', // 16: datiert (Überschrift darüber trägt Datum)
  '## Neuer Abschnitt',
  'Undatiert `gammaDrei` in `tools/a.ts`.', // 18: veraltet, nicht datiert
  'Ein Satz. Der zweite `gammaDrei` in `tools/a.ts`.', // 19: zweiter Satz zählt allein
  '~~~',
  'Zaun `gammaDrei` in `tools/a.ts`', // 21
  '~~~',
  'Mit Dollar `$deltaX` in `tools/d.ts` gut, `$deltaX` in `tools/a.ts` weg.', // 23: zwei Pfade: kein Urteil
  'Mit Dollar `$deltaX` in `tools/d.ts` gut.', // 24: steht in d.ts
  '# Neu',
  '## ISO (2026-12-01)',
  'ISO `gammaDrei` in `tools/a.ts`.', // 27: datiert
  '## Kürzel (3.12.)',
  'Kurz `gammaDrei` in `tools/a.ts`.', // 29: datiert
  '## Version 3.12 ohne Datum',
  'Version `gammaDrei` in `tools/a.ts`.', // 31: nicht datiert
  '## Überschrift mit `gammaDrei` in `tools/a.ts`', // 32: eine Überschrift ist kein Satz
].join('\n')
assert.equal(
  z(wissenNamen(text, inhaltVon)),
  '4:tools/a.ts(gammaDrei) 5:tools/c.ts(alphaEins) 9:tools/a.ts(gammaDrei) 14:tools/a.ts(gammaDrei)* 16:tools/a.ts(gammaDrei)* 18:tools/a.ts(gammaDrei) 19:tools/a.ts(gammaDrei) 27:tools/a.ts(gammaDrei)* 29:tools/a.ts(gammaDrei)* 31:tools/a.ts(gammaDrei)',
)
console.log('  ✓ Text: Treffer, Gegenfall, ganzes Wort, Zelle, Zaun, datierter Abschnitt getrennt ausgewiesen, Datei fehlt ohne Urteil')

assert.deepEqual(pruefDateien(new Set(['docs/wissen/b.md', 'docs/wissen/a.md', 'docs/wissen/u/c.md', 'docs/konzept/k.md', 'status.md'])), ['docs/wissen/a.md', 'docs/wissen/b.md'])
const liste = lies(join(dirname(fileURLToPath(import.meta.url)), 'check-logic-liste.txt'), 'utf8').split(/\r?\n/)
assert.ok(liste.includes('tools/wissen-namen.mjs'), 'in check-logic-liste.txt')
console.log('  ✓ Umfang und Verdrahtung in check:logic')

assert.deepEqual(urteil(4, 4), { rot: false, senkbar: false })
assert.deepEqual(urteil(5, 4), { rot: true, senkbar: false })
assert.deepEqual(urteil(3, 4), { rot: false, senkbar: true })
assert.equal(neueGrenze(3, 4), 3)
assert.equal(neueGrenze(9, 4), 4, 'festschreiben hebt nie')
assert.match(basisFehler(5, { veraltet: 4 }), /veraltet 5 > Basis 4/)
assert.equal(basisFehler(4, { veraltet: 4 }), null)
assert.equal(basisFehler(3, { veraltet: 4 }), null)
assert.equal(basisFehler(9, null), null)
assert.equal(basisFehler(9, {}), null, 'Basis ohne Zahl: kein Vergleich')
console.log('  ✓ Ratsche: Urteil, Festschreiben, Vergleich mit der Basis')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT).
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-namen.mjs')
let ereignis = ''
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel, GITHUB_EVENT_NAME: ereignis } })
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-namen-'))
try {
  const dat = {
    'tools/a.ts': dateien['tools/a.ts'],
    'tools/c.ts': dateien['tools/c.ts'],
    'tools/d.ts': dateien['tools/d.ts'],
    'tools/unter/d.ts': dateien['tools/d.ts'],
    'tools/abc.ts': dateien['tools/d.ts'],
    'extra/tools/z.ts': dateien['tools/d.ts'],
    'docs/wissen/x.md': 'Weg `gammaDrei` in `tools/a.ts`.\nGut `alphaEins` in `tools/a.ts`.\n## Lehre (01.12.2026)\nWeg `deltaVier` in `tools/a.ts`.\nLokal `gammaDrei` in `tools/lokal.ts`.\nKurz `gammaDrei` in `c.ts`.\nZwei Dateien `alphaEins` in `d.ts`.\nAnderswo `alphaEins` in `tools/z.ts`.\n',
    'docs/wissen/unter/y.md': 'Weg `gammaDrei` in `tools/a.ts`.\n',
  }
  for (const [n, inhalt] of Object.entries(dat)) {
    mkdirSync(dirname(join(wegwerf, n)), { recursive: true })
    writeFileSync(join(wegwerf, n), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', wegwerf, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', wegwerf, 'add', '-A'], { timeout: 60000 }).status, 0)
  writeFileSync(join(wegwerf, 'tools/lokal.ts'), 'export {}\n') // nicht versioniert: kein Urteil
  const bericht = lauf(wegwerf, '--bericht')
  assert.equal(bericht.status, 0, `--bericht Exit 0 (${bericht.stderr})`)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('  docs/wissen/x.md:1 veraltet tools/a.ts (gammaDrei)'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/x.md:4 veraltet tools/a.ts (deltaVier) [datierter Abschnitt]'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/x.md:6 veraltet c.ts (gammaDrei) [datierter Abschnitt]'), `reiner Dateiname, genau eine Datei: ${bericht.stdout}`)
  assert.ok(zeilen.includes('docs/wissen/x.md: veraltet 3'), bericht.stdout)
  assert.ok(!bericht.stdout.includes('z.ts') && !bericht.stdout.includes('d.ts') && !bericht.stdout.includes('lokal'), `kein Urteil: mehrdeutiger Name, fremder Ordner, nicht versioniert (${bericht.stdout})`)
  assert.ok(zeilen.includes('Summe: veraltet 3, davon in datierten Abschnitten 2'), bericht.stdout)
  assert.ok(!bericht.stdout.includes('unter'), 'Unterordner von docs/wissen nicht geprüft')
  const grenzDatei = join(wegwerf, 'tools', 'wissen-namen-grenze.json')
  const ohne = lauf(wegwerf)
  assert.equal(ohne.status, 1, 'ohne Grenzdatei: 0, rot')
  assert.ok(ohne.stderr.includes('3 (erlaubt 0)'), ohne.stderr)
  writeFileSync(grenzDatei, '{ "veraltet": 3 }\n')
  assert.equal(lauf(wegwerf).status, 0, 'an der Grenze grün')
  writeFileSync(grenzDatei, '{ "veraltet": 1 }\n')
  assert.equal(lauf(wegwerf).status, 1, 'über der Grenze rot')
  writeFileSync(grenzDatei, '{ "veraltet": 5 }\n')
  assert.ok(lauf(wegwerf).stdout.includes('Die Grenze kann sinken'), 'darunter: Hinweis')
  assert.equal(lauf(wegwerf, '--festschreiben').status, 0)
  assert.equal(JSON.parse(lies(grenzDatei, 'utf8')).veraltet, 3, 'festschreiben senkt auf den Stand')
  assert.match(lies(grenzDatei, 'utf8'), /^\{\n {2}"_hinweis": "Nur durch --festschreiben gesenkt[^"]*",\n {2}"veraltet": 3\n\}\n$/, 'Format der Grenzdatei')
  writeFileSync(join(wegwerf, 'docs/wissen/x.md'), lies(join(wegwerf, 'docs/wissen/x.md'), 'utf8') + 'Noch `epsilonFuenf` in `tools/a.ts`.\n')
  writeFileSync(grenzDatei, '{ "veraltet": 3 }\n')
  const nie = lauf(wegwerf, '--festschreiben')
  assert.equal(nie.status, 0)
  assert.equal(lies(grenzDatei, 'utf8'), '{ "veraltet": 3 }\n', 'festschreiben hebt nie und schreibt bei gleichem Stand nichts')
  assert.ok(nie.stdout.includes('Grenze veraltet 3 → 3.'), nie.stdout)
  for (const kaputt of ['{ "veraltet": "x" }', '{ "veraltet": -1 }', '{ "veraltet": 1.5 }']) {
    writeFileSync(grenzDatei, `${kaputt}\n`)
    const k = lauf(wegwerf)
    assert.notEqual(k.status, 0, `kaputte Grenze ${kaputt} ist kein Grün`)
    assert.ok(k.stderr.includes('„veraltet“ ist keine ganze Zahl ≥ 0'), k.stderr)
  }
  // Ohne AK_ROOT gilt die Wurzel des Werkzeugs: ihre Grenzdatei wird gelesen (der Stand selbst gehört dem Wächter in der Kette).
  const echt = JSON.parse(lies(join(dirname(werkzeug), 'wissen-namen-grenze.json'), 'utf8')).veraltet
  const standard = spawnSync('node', [werkzeug], { encoding: 'utf8', timeout: 60000, env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'AK_ROOT')) })
  assert.match(standard.stdout + standard.stderr, new RegExp(`(?:/${echt}\\.|erlaubt ${echt}\\))`), `ohne AK_ROOT: die Grenze des Werkzeugs (${standard.stdout}${standard.stderr})`)
  console.log('  ✓ Prozess: Bericht, Gate gegen die Grenzdatei, Festschreiben')
  // PR-Ereignis: Basis ist der erste Elternteil des Merge-Commits; eine höhere Grenze als dort ist rot, auch wenn der Stand darunter liegt.
  const pr = join(wegwerf, 'pr')
  const g = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', pr, ...a], { timeout: 60000 }).status, 0, a.join(' '))
  for (const [n, inhalt] of Object.entries({ 'tools/a.ts': dat['tools/a.ts'], 'docs/wissen/x.md': 'Weg `gammaDrei` in `tools/a.ts`.\n', 'tools/wissen-namen-grenze.json': '{ "veraltet": 1 }\n' })) {
    mkdirSync(dirname(join(pr, n)), { recursive: true })
    writeFileSync(join(pr, n), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', pr, 'init', '-q'], { timeout: 60000 }).status, 0)
  g('add', '-A')
  g('commit', '-q', '-m', 'basis')
  g('checkout', '-q', '-b', 'seite')
  writeFileSync(join(pr, 'tools', 'wissen-namen-grenze.json'), '{ "veraltet": 5 }\n')
  g('commit', '-q', '-am', 'seite')
  g('checkout', '-q', '-')
  writeFileSync(join(pr, 'README.md'), 'x\n')
  g('add', '-A')
  g('commit', '-q', '-m', 'basis weiter')
  g('merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  ereignis = 'pull_request'
  const hoeher = lauf(pr)
  assert.equal(hoeher.status, 1, `höhere Grenze als auf der Basis: rot (${hoeher.stdout}${hoeher.stderr})`)
  assert.ok(hoeher.stderr.includes('veraltet 5 > Basis 1'), hoeher.stderr)
  // Ohne Merge-Commit (kein Treffer, Grenze 0): kein Grün, weil die Basis fehlt.
  const leer = join(wegwerf, 'leer')
  for (const [n, inhalt] of Object.entries({ 'docs/wissen/x.md': 'Nichts.\n', 'tools/wissen-namen-grenze.json': '{ "veraltet": 0 }\n' })) {
    mkdirSync(dirname(join(leer, n)), { recursive: true })
    writeFileSync(join(leer, n), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', leer, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', leer, 'add', '-A'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', leer, 'commit', '-q', '-m', 'eins'], { timeout: 60000 }).status, 0)
  ereignis = ''
  assert.equal(lauf(leer).status, 0, 'Grenze 0 ohne Treffer ist grün')
  ereignis = 'pull_request'
  const unlesbar = lauf(leer)
  assert.equal(unlesbar.status, 1, `ohne Merge-Commit im PR-Ereignis: kein Grün (${unlesbar.stdout})`)
  assert.ok(unlesbar.stderr.includes('Basis nicht lesbar (PR-Basis: HEAD ist kein Merge-Commit (0 Elternteil(e)); das PR-Ereignis prüft den Merge-Commit.): kein Urteil möglich.'), unlesbar.stderr)
  // Kein Git-Verzeichnis: der Fehler von git steht in der Meldung.
  const kein = mkdtempSync(join(tmpdir(), 'wissen-namen-kein-'))
  try {
    const ohneGit = spawnSync('node', [werkzeug], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: kein, GITHUB_EVENT_NAME: 'pull_request', LC_ALL: 'C', LANGUAGE: '', GIT_CEILING_DIRECTORIES: tmpdir() } })
    assert.equal(ohneGit.status, 1)
    assert.ok(ohneGit.stderr.includes('not a git repository'), ohneGit.stderr)
    assert.equal(ohneGit.stderr.trim().split('\n').length, 1, `nur die erste Zeile des Git-Fehlers: ${ohneGit.stderr}`)
  } finally {
    rmSync(kein, { recursive: true, force: true })
  }
  // Die Basis hat keine Grenzdatei (der PR legt sie an): kein Vergleich, es gilt nur die Grenzdatei.
  const neu = join(wegwerf, 'neu')
  const gn = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', neu, ...a], { timeout: 60000 }).status, 0, a.join(' '))
  mkdirSync(join(neu, 'docs/wissen'), { recursive: true })
  writeFileSync(join(neu, 'docs/wissen/x.md'), 'Nichts.\n')
  assert.equal(spawnSync('git', ['-C', neu, 'init', '-q'], { timeout: 60000 }).status, 0)
  gn('add', '-A')
  gn('commit', '-q', '-m', 'basis')
  gn('checkout', '-q', '-b', 'seite')
  mkdirSync(join(neu, 'tools'), { recursive: true })
  writeFileSync(join(neu, 'tools', 'wissen-namen-grenze.json'), '{ "veraltet": 5 }\n')
  gn('add', '-A')
  gn('commit', '-q', '-m', 'seite')
  gn('checkout', '-q', '-')
  writeFileSync(join(neu, 'README.md'), 'x\n')
  gn('add', '-A')
  gn('commit', '-q', '-m', 'basis weiter')
  gn('merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  const neueDatei = lauf(neu)
  assert.equal(neueDatei.status, 0, `Basis ohne Grenzdatei: grün (${neueDatei.stderr})`)
  ereignis = ''
  // Versioniert, aber von der Platte gelöscht: kein Absturz, kein Urteil.
  const weg = join(wegwerf, 'weg')
  for (const [n, inhalt] of Object.entries({ 'tools/a.ts': dat['tools/a.ts'], 'docs/wissen/x.md': 'Weg `gammaDrei` in `tools/a.ts`.\n' })) {
    mkdirSync(dirname(join(weg, n)), { recursive: true })
    writeFileSync(join(weg, n), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', weg, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', weg, 'add', '-A'], { timeout: 60000 }).status, 0)
  rmSync(join(weg, 'tools/a.ts'))
  const geloescht = lauf(weg, '--bericht')
  assert.equal(geloescht.status, 0, geloescht.stderr)
  assert.ok(geloescht.stdout.includes('Summe: veraltet 0,'), geloescht.stdout)
  assert.equal(lauf(pr).status, 0, 'ohne PR-Ereignis gilt nur die Grenzdatei')
  console.log('  ✓ Prozess: Basisvergleich im PR-Ereignis')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wissen-namen: alle Tests grün')
