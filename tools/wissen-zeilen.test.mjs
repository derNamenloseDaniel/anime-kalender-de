/** Tests zu `tools/wissen-zeilen.mjs`: Aufruf `node tools/wissen-zeilen.test.mjs` (reine Logik, dazu ein Prozesslauf im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync as lies, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { basisFehler, bereiche, nachbar, neueGrenze, pruefDateien, urteil, wissenZeilen } from './wissen-zeilen.mjs'

// Fixture-Dateien: a.ts hat 10 Zeilen, `alpha` steht in Zeile 3, `beta` in Zeile 8; b.ts hat 2 Zeilen.
const a = ['x', 'x', 'function alpha() {', 'x', 'x', 'x', 'x', 'const beta = 1', 'x', 'x']
const dateien = { 'tools/a.ts': a, 'tools/b.ts': ['x', 'const gamma = 2'], 'tools/c.ts': ['x', 'function alphabet() {', 'const prealpha = 1'] }
const zeilenVon = (p) => dateien[p] ?? null
const z = (l) => l.map((e) => `${e.zeile}:${e.beleg}${e.name ? `(${e.name})` : ''}`).join(' ')

const text = [
  'Gültig `tools/a.ts:3` und `tools/a.ts:10` und `tools/b.ts:1-2`.', // 1: Zeile 10 = letzte Zeile, Bereich bis zum Ende
  'Tot `tools/a.ts:11` und `tools/b.ts:3` und `tools/a.ts:5-12`.', // 2: erste Zeile hinter dem Ende, Bereichsende hinter dem Ende
  'Fehlt `tools/weg.ts:4` und `tools/a.ts:0`.', // 3: Datei fehlt (eigene Klasse); Zeile 0 ist tot
  'Gut `alpha` (`tools/a.ts:3`) und `beta` in `tools/a.ts:8-8` und `tools/a.ts:5` `alpha`.', // 4: Bezeichner ±2: Zeile 3 trägt alpha; 5 liegt innerhalb ±2 von 3
  'Weg `alpha` (`tools/a.ts:6`) und `beta` in `tools/a.ts:1` und `tools/a.ts:10` `gamma`.', // 5: 6 liegt 3 von alpha; 1 liegt 7 von beta; gamma nie in a.ts
  'Zwei `alpha` `tools/a.ts:10` `beta` ohne Urteil, `foo.bar` (`tools/a.ts:10`) und `x` (`tools/a.ts:1`) und `beta`, `tools/a.ts:1`.', // 6: Nachbar beidseits / nicht eindeutig / kein reiner Bezeichner / Komma
  'Liste `tools/a.ts:3,8` und `alpha` (`tools/a.ts:3,10`).', // 7: Liste: beide Teile gültig; zweiter Teil ohne alpha
  '```',
  '`tools/a.ts:99`', // 9: im Zaun
  '```',
  'Kein Repo-Ordner `foo/a.ts:99` und Befehl `node tools/a.ts:99` und `tools/a.ts:12abc`.', // 11
].join('\n')
const r = wissenZeilen(text, zeilenVon)
assert.equal(z(r.tot), '2:tools/a.ts:11 2:tools/b.ts:3 2:tools/a.ts:5-12 3:tools/a.ts:0', 'tot: hinter dem Dateiende, Bereichsende zählt, Zeile 0')
assert.equal(z(r.fehlt), '3:tools/weg.ts:4', 'Datei fehlt: eigene Klasse, nicht tot')
assert.equal(z(r.verrutscht), '5:tools/a.ts:6(alpha) 5:tools/a.ts:1(beta) 5:tools/a.ts:10(gamma) 7:tools/a.ts:3,10(alpha)', 'verrutscht: Bezeichner nicht in Zeile ±2')
console.log('  ✓ Fixture: tot, Datei fehlt und verrutscht getrennt; gültige Belege, Zaun und Nicht-Belege zählen nirgends')

// Grenzen: Zeile 3 vs. alpha in Zeile 3 (±0), 5 (±2) gut, 6 (±3) verrutscht; Bereich 8-8 ±2 sieht Zeile 8.
const eins = (spec, name, dateiname = 'tools/a.ts') => wissenZeilen(`\`${name}\` in \`${dateiname}:${spec}\``, zeilenVon)
assert.equal(eins('5', 'alpha').verrutscht.length, 0, '2 Zeilen entfernt: in Ordnung')
assert.equal(eins('1', 'alpha').verrutscht.length, 0, '2 Zeilen davor: in Ordnung')
assert.equal(eins('6', 'alpha').verrutscht.length, 1, '3 Zeilen dahinter: verrutscht')
assert.equal(eins('10', 'beta').verrutscht.length, 0, '2 Zeilen dahinter bei Zeile 8: in Ordnung')
assert.equal(eins('1-4', 'alpha').verrutscht.length, 0, 'Bereich: Bezeichner im Bereich')
assert.equal(eins('10', 'alphabet').verrutscht.length, 1, 'alphabet steht nicht in a.ts')
assert.equal(eins('2', 'alpha', 'tools/c.ts').verrutscht.length, 1, 'ganzes Wort: alphabet in der Zeile ist nicht alpha')
assert.equal(eins('3', 'alpha', 'tools/c.ts').verrutscht.length, 1, 'ganzes Wort: prealpha ist nicht alpha')
assert.equal(eins('8-5', 'beta').tot.length, 1, 'umgekehrter Bereich ist tot')
assert.equal(eins('2', 'alpha()').verrutscht.length, 0, 'Klammern am Namen entfallen')
assert.deepEqual([eins('2', 'alpha', 'tools/b.ts').tot.length, eins('2', 'alpha', 'tools/b.ts').verrutscht.length], [0, 1], 'Zeile 2 gibt es in b.ts (nicht tot), alpha fehlt dort (verrutscht)')
assert.equal(wissenZeilen('`tools/b.ts:3`', zeilenVon).tot.length, 1, 'b.ts hat nur 2 Zeilen')
console.log('  ✓ Grenzen: ±2 Zeilen, Bereich, ganzes Wort, letzte Zeile')

assert.deepEqual(bereiche('12'), [[12, 12]])
assert.deepEqual(bereiche('12–15'), [[12, 15]])
assert.deepEqual(bereiche('260, 362'), [[260, 260], [362, 362]])
const zl = '`x` in `tools/a.ts:3` `y`'
assert.equal(nachbar(zl, 7, 21), null, 'davor und danach: nicht eindeutig')
assert.equal(nachbar('`x` (`tools/a.ts:3`)', 5, 19), 'x')
assert.equal(nachbar('`tools/a.ts:3` `y()`', 0, 14), 'y')
console.log('  ✓ Bereiche und Nachbar-Bezeichner')

assert.deepEqual(pruefDateien(new Set(['docs/wissen/b.md', 'docs/wissen/a.md', 'docs/wissen/u/c.md', 'docs/konzept/k.md', 'status.md'])), ['docs/wissen/a.md', 'docs/wissen/b.md'])
assert.ok(lies(join(dirname(fileURLToPath(import.meta.url)), 'check-logic-liste.txt'), 'utf8').split(/\r?\n/).includes('tools/wissen-zeilen.mjs'), 'in check-logic-liste.txt')
console.log('  ✓ Umfang und Verdrahtung in check:logic')

// Ratsche: je Klasse einzeln.
assert.deepEqual(urteil({ tot: 2, verrutscht: 6 }, { tot: 2, verrutscht: 6 }), { rot: false, senkbar: false })
assert.deepEqual(urteil({ tot: 3, verrutscht: 1 }, { tot: 2, verrutscht: 6 }), { rot: true, senkbar: false }, 'eine Klasse darüber ist rot, auch wenn die andere sinkt')
assert.deepEqual(urteil({ tot: 2, verrutscht: 7 }, { tot: 2, verrutscht: 6 }), { rot: true, senkbar: false })
assert.deepEqual(urteil({ tot: 1, verrutscht: 6 }, { tot: 2, verrutscht: 6 }), { rot: false, senkbar: true })
assert.deepEqual(neueGrenze({ tot: 1, verrutscht: 9 }, { tot: 2, verrutscht: 6 }), { tot: 1, verrutscht: 6 })
assert.match(basisFehler({ tot: 3, verrutscht: 6 }, { tot: 2, verrutscht: 6 }), /tot 3 > Basis 2/)
assert.equal(basisFehler({ tot: 2, verrutscht: 5 }, { tot: 2, verrutscht: 6 }), null)
assert.equal(basisFehler({ tot: 9, verrutscht: 9 }, null), null)
console.log('  ✓ Ratsche: Urteil je Klasse, Festschreiben, Vergleich mit der Basis')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT).
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-zeilen.mjs')
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel, GITHUB_EVENT_NAME: '' } })
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-zeilen-'))
try {
  const dat = {
    'tools/a.ts': a.join('\n') + '\n',
    'docs/wissen/x.md': 'Tot `tools/a.ts:11`, tot `tools/a.ts:12`.\nWeg `alpha` (`tools/a.ts:9`), gut `beta` (`tools/a.ts:8`).\nFehlt `tools/weg.ts:1`.\n',
    'docs/wissen/unter/y.md': '`tools/a.ts:99`\n',
  }
  for (const [n, inhalt] of Object.entries(dat)) {
    mkdirSync(dirname(join(wegwerf, n)), { recursive: true })
    writeFileSync(join(wegwerf, n), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', wegwerf, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', wegwerf, 'add', '-A'], { timeout: 60000 }).status, 0)
  const bericht = lauf(wegwerf, '--bericht')
  assert.equal(bericht.status, 0, `--bericht Exit 0 (${bericht.stderr})`)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('  docs/wissen/x.md:1 tot tools/a.ts:11') && zeilen.includes('  docs/wissen/x.md:1 tot tools/a.ts:12'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/x.md:2 verrutscht tools/a.ts:9 (alpha)'), bericht.stdout)
  assert.ok(zeilen.includes('Summe: tot 2, verrutscht 1, Datei fehlt 1 (nicht gezählt, das meldet wissen-pfade)'), bericht.stdout)
  assert.ok(!bericht.stdout.includes('unter'), 'Unterordner von docs/wissen nicht geprüft')
  const grenzDatei = join(wegwerf, 'tools', 'wissen-zeilen-grenze.json')
  const ohne = lauf(wegwerf)
  assert.equal(ohne.status, 1, 'ohne Grenzdatei: 0/0, rot')
  assert.ok(ohne.stderr.includes('tot 2 (erlaubt 0), verrutscht 1 (erlaubt 0)'), ohne.stderr)
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 1 }\n')
  assert.equal(lauf(wegwerf).status, 0, 'an der Grenze grün')
  writeFileSync(grenzDatei, '{ "tot": 1, "verrutscht": 9 }\n')
  assert.equal(lauf(wegwerf).status, 1, 'tot über der Grenze: rot, auch bei viel Luft bei verrutscht')
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 0 }\n')
  assert.equal(lauf(wegwerf).status, 1, 'verrutscht über der Grenze: rot')
  writeFileSync(grenzDatei, '{ "tot": 5, "verrutscht": 4 }\n')
  assert.ok(lauf(wegwerf).stdout.includes('Die Grenze kann sinken'), 'darunter: Hinweis')
  assert.equal(lauf(wegwerf, '--festschreiben').status, 0)
  const fest = JSON.parse(lies(grenzDatei, 'utf8'))
  assert.deepEqual([fest.tot, fest.verrutscht], [2, 1], 'festschreiben senkt auf den Stand')
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 1 }\n')
  writeFileSync(join(wegwerf, 'docs/wissen/x.md'), lies(join(wegwerf, 'docs/wissen/x.md'), 'utf8') + '`tools/a.ts:13`\n')
  assert.equal(lauf(wegwerf, '--festschreiben').status, 0)
  assert.deepEqual(JSON.parse(lies(grenzDatei, 'utf8')).tot, 2, 'festschreiben hebt nie')
  console.log('  ✓ Prozess: Bericht, Gate gegen die Grenzdatei je Klasse, Festschreiben')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wissen-zeilen: alle Tests grün')
