/** Tests zu `tools/wissen-npm-skripte.mjs`: Aufruf `node tools/wissen-npm-skripte.test.mjs` (reine Logik, dazu ein Prozesslauf im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { basisFehler, istPruefDatei, namenBereinigt, neueGrenze, npmSkripte, urteil } from './wissen-npm-skripte.mjs'

const skripte = new Set(['check:logic', 'data:build', 'test'])
const z = (l) => l.map((e) => `${e.zeile}:${e.name}`).join(' ')

const text = [
  'Fahre `npm run check:logic` und `npm run test`.', // 1: zwei vorhandene
  'Leise `npm run -s data:build` und `npm run --silent check:logic`.', // 2: mit Option, vorhanden
  'Mit Rest `npm run data:build -- --x` und `npm run check:herkunftsland -- --y`.', // 3: vorhanden, fehlend
  'Fehlt: `npm run check:invarianten` und `npm run -s data:weg`.', // 4: zwei fehlende (zweite mit Option)
  'Satzende npm run check:logic. und npm run check:weg1, und „npm run check:weg2“ und \'npm run check:weg3\' und npm run check:weg4:.', // 5: Satzzeichen, Anführung und Hochkomma ab
  'Platzhalter `npm run <name>` und `npm run check:*` und `npm run …` und `npm run X` und `npm run $NAME` und `npm run check:{a,b}` und `npm run data:...build`.', // 6: sieben Platzhalter
  'Alt `npm run check:alt1` überholt, `npm run check:alt2` auch.', // 7: überholt
  'Entfernt: `npm run check:alt3`; `npm run data:build` bleibt.', // 8: überholt + vorhanden
  'Flexion `npm run check:flex1` überholte Annahme, Vorsilbe unentfernt.', // 9: kein ganzes Wort, bleibt fehlend
  'Anderes Paket `npm run build --prefix worker`.', // 10: fremd
  '`npm run lint -w web`.', // 11
  '`npm run check:fremd --workspace=x`.', // 12
  '```',
  'npm run check:im-zaun', // 14: im Zaun zählt (Befehle stehen dort)
  '```',
  'Kein Befehl: npm runner, npm install, `npm test`, `pnpm run check:pnpm`.', // 16: nichts
  '`npm run check:weg9` neben foo-w bar und baz--prefix q.', // 17: -w im Wort ist keine Option, bleibt fehlend
].join('\n')
const r = npmSkripte(text, skripte)

assert.equal(z(r.fehlend), '3:check:herkunftsland 4:check:invarianten 4:data:weg 5:check:weg1 5:check:weg2 5:check:weg3 5:check:weg4 9:check:flex1 14:check:im-zaun 17:check:weg9', 'fehlend: Namen mit Zeile, Option und Rest ab')
assert.equal(z(r.platzhalter), '6:<name> 6:check:* 6:… 6:X 6:$NAME 6:check:{a,b} 6:data:...build', 'Platzhalter: <…>, *, …, einzelner Großbuchstabe, $')
assert.equal(z(r.ueberholt), '7:check:alt1 7:check:alt2 8:check:alt3', 'überholt/entfernt in derselben Zeile: eigene Rolle')
assert.equal(z(r.fremd), '10:build 11:lint 12:check:fremd', '--prefix und -w: anderes Paket, nicht gegen die Wurzel')
assert.equal(z(r.ok), '1:check:logic 1:test 2:data:build 2:check:logic 3:data:build 5:check:logic 8:data:build', 'vorhanden: auch mit Option, Rest und Satzende')
console.log('  ✓ Fixture: fehlend, Platzhalter, überholt, fremdes Paket, vorhanden getrennt gezählt')

assert.equal(namenBereinigt('check:x.'), 'check:x')
assert.equal(namenBereinigt('check:x:'), 'check:x')
assert.equal(namenBereinigt('check:x'), 'check:x')
assert.equal(namenBereinigt('.'), '')
assert.equal(npmSkripte('npm run .', skripte).fehlend.length, 0, 'bloßes Satzzeichen ist kein Name')
console.log('  ✓ namenBereinigt')

// Umfang: genau die genannten Dateien.
const dateien = ['CLAUDE.md', 'docs/wissen/a.md', 'docs/wissen/u/b.md', 'docs/konzept/c.md', '.claude/agents/bauer.md', '.claude/agents/x/y.md', '.claude/baum/a/b/c.md', '.claude/baum/a.txt',
  '.claude/skills/s/SKILL.md', '.claude/skills/s/anlaesse.md', '.claude/skills/s/t/SKILL.md', 'README.md', 'status.md']
assert.deepEqual(dateien.filter(istPruefDatei), ['CLAUDE.md', 'docs/wissen/a.md', 'docs/wissen/u/b.md', '.claude/agents/bauer.md', '.claude/baum/a/b/c.md', '.claude/skills/s/SKILL.md'])
console.log('  ✓ Umfang der geprüften Dateien')

// Verdrahtung: der Wächter läuft als Gate in check:logic.
const hier = dirname(fileURLToPath(import.meta.url))
assert.ok(readFileSync(join(hier, 'check-logic-liste.txt'), 'utf8').split(/\r?\n/).includes('tools/wissen-npm-skripte.mjs'), 'in check-logic-liste.txt')
console.log('  ✓ Verdrahtung in check:logic')

// Ratsche.
assert.deepEqual(urteil(3, 3), { rot: false, senkbar: false })
assert.deepEqual(urteil(4, 3), { rot: true, senkbar: false })
assert.deepEqual(urteil(2, 3), { rot: false, senkbar: true })
assert.equal(neueGrenze(2, 3), 2)
assert.equal(neueGrenze(4, 3), 3)
assert.equal(basisFehler(3, 2), 'tools/wissen-npm-skripte-grenze.json: Grenze 3 ist höher als auf der Basis (2), sie darf nur sinken.')
assert.equal(basisFehler(2, 2), null)
assert.equal(basisFehler(1, 2), null)
assert.equal(basisFehler(5, null), null, 'ohne Basis: kein Vergleich')
console.log('  ✓ Ratsche: Urteil, Festschreiben, Vergleich mit der Basis')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT).
const werkzeug = join(hier, 'wissen-npm-skripte.mjs')
let ereignis = ''
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel, GITHUB_EVENT_NAME: ereignis, LC_ALL: 'C', LANGUAGE: '' } })
const baue = (wurzel, dateien2) => {
  for (const [name, inhalt] of Object.entries(dateien2)) {
    mkdirSync(dirname(join(wurzel, name)), { recursive: true })
    writeFileSync(join(wurzel, name), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', wurzel, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', wurzel, 'add', '-A'], { timeout: 60000 }).status, 0)
}
const paket = `${JSON.stringify({ scripts: { 'check:logic': 'x', test: 'y' } })}\n`
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-npm-skripte-'))
try {
  const rot = join(wegwerf, 'rot')
  const sauber = join(wegwerf, 'sauber')
  baue(rot, {
    'package.json': paket,
    'CLAUDE.md': '`npm run check:logic` und `npm run check:weg1`\n',
    'docs/wissen/a.md': 'Eins `npm run test`\nZwei `npm run check:weg2` und `npm run check:weg3`\nDrei `npm run <n>` `npm run X`\n',
    'docs/wissen/b.md': 'Alt `npm run check:alt` entfernt\n',
    '.claude/baum/k/x.md': '`npm run check:weg4`\n',
    '.claude/skills/s/SKILL.md': '`npm run check:weg5` und `npm run test`\n',
    'README.md': '`npm run check:readme-nicht-geprueft`\n',
    'docs/wissen/u/tief.md': 'ohne Skript (liegt in einem Unterordner, aufgeteilte Wissensdateien)\n',
  })
  baue(sauber, { 'package.json': paket, 'CLAUDE.md': '`npm run check:logic`\n' })
  const bericht = lauf(rot, '--bericht')
  assert.equal(bericht.status, 0, `--bericht: Exit 0 (${bericht.stderr})`)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('CLAUDE.md: fehlend 1') && zeilen.includes('docs/wissen/a.md: fehlend 2') && zeilen.includes('.claude/baum/k/x.md: fehlend 1') && zeilen.includes('.claude/skills/s/SKILL.md: fehlend 1'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/a.md:2 npm run check:weg2') && zeilen.includes('  CLAUDE.md:1 npm run check:weg1'), 'Datei:Zeile und Name')
  assert.ok(!bericht.stdout.includes('README'), 'Wurzel-README nicht geprüft')
  assert.deepEqual(zeilen.slice(-6, -1), ['Summe: fehlend 5', 'vorhanden 3', 'Platzhalter 2', 'überholt vermerkt 1', 'fremdes Paket 0'])
  const gruen = lauf(sauber)
  assert.equal(gruen.status, 0, `ohne fehlende: Exit 0 (${gruen.stderr})`)
  // Gate: ohne Grenzdatei gilt 0; an der Grenze grün; darüber rot; festschreiben senkt, hebt nie.
  const grenzDatei = join(rot, 'tools', 'wissen-npm-skripte-grenze.json')
  const ohne = lauf(rot)
  assert.equal(ohne.status, 1, 'ohne Grenzdatei: Grenze 0, rot')
  assert.ok(ohne.stderr.includes('5 fehlend, höchstens 0 erlaubt'), ohne.stderr)
  mkdirSync(dirname(grenzDatei), { recursive: true })
  writeFileSync(grenzDatei, '{ "fehlend": 5 }\n')
  assert.equal(lauf(rot).status, 0, 'an der Grenze grün')
  writeFileSync(grenzDatei, '{ "fehlend": 4 }\n')
  assert.equal(lauf(rot).status, 1, 'über der Grenze rot')
  assert.equal(lauf(rot, '--festschreiben').status, 0)
  assert.equal(JSON.parse(readFileSync(grenzDatei, 'utf8')).fehlend, 4, 'festschreiben hebt nie')
  assert.equal(readFileSync(grenzDatei, 'utf8'), '{ "fehlend": 4 }\n', 'festschreiben ohne Senkung lässt die Datei unberührt')
  writeFileSync(grenzDatei, '{ "fehlend": 7 }\n')
  assert.ok(lauf(rot).stdout.includes('Die Grenze kann sinken'), 'unter der Grenze: Hinweis')
  const senkung = lauf(rot, '--festschreiben')
  assert.equal(senkung.status, 0)
  assert.ok(senkung.stdout.includes('Grenze 7 → 5.'), senkung.stdout)
  assert.equal(JSON.parse(readFileSync(grenzDatei, 'utf8')).fehlend, 5, 'festschreiben senkt auf den Stand')
  const roh = readFileSync(grenzDatei, 'utf8')
  assert.ok(roh.startsWith('{\n  "_hinweis": "Nur durch --festschreiben gesenkt, nie von Hand erhöht.') && roh.endsWith('  "fehlend": 5\n}\n'), roh)
  // Kaputte Grenze (keine ganze Zahl ≥ 0) ist kein Grün.
  for (const kaputt of ['{ "fehlend": "x" }', '{ "fehlend": -1 }', '{ "fehlend": 1.5 }']) {
    writeFileSync(grenzDatei, `${kaputt}\n`)
    const k = lauf(rot)
    assert.notEqual(k.status, 0, `kaputte Grenze ${kaputt}`)
    assert.ok(k.stderr.includes('keine ganze Zahl ≥ 0'), `${kaputt}: ${k.stderr}`)
  }
  writeFileSync(grenzDatei, '{ "fehlend": 0 }\n')
  const nullGrenze = lauf(rot)
  assert.ok(nullGrenze.stderr.includes('5 fehlend, höchstens 0 erlaubt'), `Grenze 0 ist gültig: ${nullGrenze.stderr}`)
  // PR-Ereignis in einem Verzeichnis ohne git: der git-Fehler selbst wird gemeldet.
  const ohneGit = join(wegwerf, 'ohne-git')
  mkdirSync(ohneGit)
  writeFileSync(join(ohneGit, 'package.json'), paket)
  ereignis = 'pull_request'
  const keinGit = lauf(ohneGit)
  assert.equal(keinGit.status, 1)
  assert.ok(/Basis nicht lesbar \(.*(fatal|not a git)/i.test(keinGit.stderr), keinGit.stderr)
  ereignis = ''
  // PR-Ereignis: Basis ist der erste Elternteil des Merge-Commits; eine höhere Grenze als dort ist rot, auch wenn der Stand darunter liegt.
  const pr = join(wegwerf, 'pr')
  const g = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', pr, ...a], { timeout: 60000 }).status, 0, a.join(' '))
  baue(pr, { 'package.json': paket, 'docs/wissen/a.md': '`npm run weg`\n', 'tools/wissen-npm-skripte-grenze.json': '{ "fehlend": 1 }\n' })
  g('commit', '-q', '-m', 'basis')
  g('checkout', '-q', '-b', 'seite')
  writeFileSync(join(pr, 'tools', 'wissen-npm-skripte-grenze.json'), '{ "fehlend": 5 }\n')
  g('commit', '-q', '-am', 'seite')
  g('checkout', '-q', '-')
  writeFileSync(join(pr, 'README.md'), 'x\n')
  g('add', '-A')
  g('commit', '-q', '-m', 'basis weiter')
  g('merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  ereignis = 'pull_request'
  const hoeher = lauf(pr)
  assert.equal(hoeher.status, 1, `höhere Grenze als auf der Basis: rot (${hoeher.stdout}${hoeher.stderr})`)
  assert.ok(hoeher.stderr.includes('Grenze 5 ist höher als auf der Basis (1)'), hoeher.stderr)
  const unlesbar = lauf(sauber)
  assert.equal(unlesbar.status, 1, `ohne Merge-Commit im PR-Ereignis: kein Grün (${unlesbar.stdout})`)
  assert.ok(unlesbar.stderr.includes('Basis nicht lesbar'), unlesbar.stderr)
  ereignis = ''
  assert.equal(lauf(pr).status, 0, 'ohne PR-Ereignis gilt nur die Grenzdatei')
  console.log('  ✓ Prozess: Zählzeilen, Datei:Zeile, Umfang, --bericht 0, Gate mit Ratsche, Basis im PR-Ereignis')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wissen-npm-skripte.test: grün')
