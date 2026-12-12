/** Tests zu `tools/wissen-hook-pfade.mjs`: Aufruf `node tools/wissen-hook-pfade.test.mjs` (reine Logik, dazu Prozessläufe im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync as lies, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { basisFehler, neueGrenze, pruefDateien, urteil, veralteteHookPfade } from './wissen-hook-pfade.mjs'

const repo = new Set(['.claude/hooks/stand-prs.js', '.claude/hooks/guard.js', 'tools/a.mjs'])
const z = (l) => l.map((e) => `${e.zeile}:${e.alt}>${e.richtig}`).join(' ')
const text = [
  'Alt `C:/Users/ih/.claude/hooks/stand-prs.js` im Satz.', // 1: veraltet, Backtick
  '  "args": ["C:/Users/xy/.claude/hooks/guard.js", "z"],', // 2: veraltet, in JSON (Codezaun-Inhalt)
  'Global `C:/Users/ih/.claude/hooks/nur-bei-mir.js` bleibt.', // 3: nicht im Repo: kein Fund
  'Richtig `.claude/hooks/stand-prs.js` steht schon da.', // 4: schon richtig
  'Zwei `C:/Users/a/.claude/hooks/guard.js` und `D:\\Users\\b\\.claude\\hooks\\stand-prs.js`.', // 5: beide Laufwerke und Schrägstriche
  'Andere Ordner `C:/Users/ih/.claude/settings.json` und `C:/Users/ih/.claude/hooks-alt/guard.js`.', // 6: kein Hook-Ordner
  'Zweiter Name `C:/Users/ih/.claude/hooks/guard.json` gibt es nicht.', // 7: Dateiname vollständig gelesen: guard.json fehlt im Repo
  'Satzende steht C:/Users/ih/.claude/hooks/guard.js.', // 8: Schlusspunkt gehört nicht zum Namen
].join('\n')
assert.equal(
  z(veralteteHookPfade(text, repo)),
  '1:C:/Users/ih/.claude/hooks/stand-prs.js>.claude/hooks/stand-prs.js 2:C:/Users/xy/.claude/hooks/guard.js>.claude/hooks/guard.js 5:C:/Users/a/.claude/hooks/guard.js>.claude/hooks/guard.js 5:D:\\Users\\b\\.claude\\hooks\\stand-prs.js>.claude/hooks/stand-prs.js 8:C:/Users/ih/.claude/hooks/guard.js>.claude/hooks/guard.js',
)
assert.equal(veralteteHookPfade('', repo).length, 0)
console.log('  ✓ Text: veraltet (auch im Zaun, beide Schrägstriche), nicht im Repo, schon richtig, anderer Ordner ohne Fund')

assert.deepEqual(
  pruefDateien(new Set(['docs/wissen/b.md', 'docs/wissen/a.md', 'docs/konzept/k.md', '.claude/baum/x/y.md', '.claude/rules/r.md', '.claude/skills/s/SKILL.md', 'CLAUDE.md', 'status.md', 'tools/a.mjs', '.claude/agents/bauer.md'])),
  ['.claude/baum/x/y.md', '.claude/rules/r.md', '.claude/skills/s/SKILL.md', 'CLAUDE.md', 'docs/wissen/a.md', 'docs/wissen/b.md'],
)
const liste = lies(join(dirname(fileURLToPath(import.meta.url)), 'check-logic-liste.txt'), 'utf8').split(/\r?\n/)
assert.ok(liste.includes('tools/wissen-hook-pfade.mjs'), 'in check-logic-liste.txt')
console.log('  ✓ Umfang (fünf Orte) und Verdrahtung in check:logic')

assert.deepEqual(urteil(4, 4), { rot: false, senkbar: false })
assert.deepEqual(urteil(5, 4), { rot: true, senkbar: false })
assert.deepEqual(urteil(3, 4), { rot: false, senkbar: true })
assert.equal(neueGrenze(3, 4), 3)
assert.equal(neueGrenze(9, 4), 4, 'festschreiben hebt nie')
assert.match(basisFehler(5, 4), /Grenze 5 ist höher als auf der Basis \(4\)/)
assert.equal(basisFehler(4, 4), null)
assert.equal(basisFehler(3, 4), null)
assert.equal(basisFehler(9, null), null)
console.log('  ✓ Ratsche: Urteil, Festschreiben, Vergleich mit der Basis')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT).
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-hook-pfade.mjs')
let ereignis = ''
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel, GITHUB_EVENT_NAME: ereignis } })
const git = (wurzel, ...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', wurzel, ...a], { timeout: 60000 }).status, 0, a.join(' '))
const schreibe = (wurzel, dateien) => {
  for (const [n, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(wurzel, n)), { recursive: true })
    writeFileSync(join(wurzel, n), inhalt)
  }
}
const GRENZE = 'tools/wissen-hook-pfade-grenze.json'
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-hook-pfade-'))
try {
  schreibe(wegwerf, {
    '.claude/hooks/stand-prs.js': 'x\n',
    'docs/wissen/x.md': 'Alt `C:/Users/ih/.claude/hooks/stand-prs.js` und `C:/Users/ih/.claude/hooks/global.js`.\n```\n"C:/Users/ih/.claude/hooks/stand-prs.js"\n```\n',
    'docs/archiv/y.md': 'Archiv `C:/Users/ih/.claude/hooks/stand-prs.js`.\n',
  })
  assert.equal(spawnSync('git', ['-C', wegwerf, 'init', '-q'], { timeout: 60000 }).status, 0)
  writeFileSync(join(wegwerf, 'docs/wissen/weg.md'), 'Versioniert, dann von der Platte gelöscht.\n')
  git(wegwerf, 'add', '-A')
  rmSync(join(wegwerf, 'docs/wissen/weg.md')) // kein Absturz, kein Urteil
  const bericht = lauf(wegwerf, '--bericht')
  assert.equal(bericht.status, 0, bericht.stderr)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('docs/wissen/x.md:1 veraltet C:/Users/ih/.claude/hooks/stand-prs.js → .claude/hooks/stand-prs.js'), bericht.stdout)
  assert.ok(zeilen.includes('docs/wissen/x.md:3 veraltet C:/Users/ih/.claude/hooks/stand-prs.js → .claude/hooks/stand-prs.js'), bericht.stdout)
  assert.ok(zeilen.includes('Summe: veraltet 2'), `Archiv und globaler Hook zählen nicht: ${bericht.stdout}`)
  const grenzDatei = join(wegwerf, GRENZE)
  mkdirSync(dirname(grenzDatei), { recursive: true })
  const ohne = lauf(wegwerf)
  assert.equal(ohne.status, 1, 'ohne Grenzdatei: Grenze 0, rot')
  assert.ok(ohne.stderr.includes('2 (erlaubt 0)') && ohne.stderr.includes('.claude/hooks/'), ohne.stderr)
  writeFileSync(grenzDatei, '{ "veraltet": 2 }\n')
  assert.equal(lauf(wegwerf).status, 0, 'an der Grenze grün')
  writeFileSync(grenzDatei, '{ "veraltet": 1 }\n')
  assert.equal(lauf(wegwerf).status, 1, 'über der Grenze rot')
  writeFileSync(grenzDatei, '{ "veraltet": 5 }\n')
  assert.ok(lauf(wegwerf).stdout.includes('Die Grenze kann sinken'), 'darunter: Hinweis')
  assert.equal(lauf(wegwerf, '--festschreiben').status, 0)
  assert.match(lies(grenzDatei, 'utf8'), /^\{\n {2}"_hinweis": "Nur durch --festschreiben gesenkt[^"]*",\n {2}"veraltet": 2\n\}\n$/, 'festschreiben senkt auf den Stand, Format')
  writeFileSync(join(wegwerf, 'docs/wissen/x.md'), `${lies(join(wegwerf, 'docs/wissen/x.md'), 'utf8')}Noch \`C:/Users/ih/.claude/hooks/stand-prs.js\`.\n`)
  writeFileSync(grenzDatei, '{ "veraltet": 2 }\n')
  const nie = lauf(wegwerf, '--festschreiben')
  assert.equal(nie.status, 0)
  assert.equal(lies(grenzDatei, 'utf8'), '{ "veraltet": 2 }\n', 'festschreiben hebt nie')
  assert.ok(nie.stdout.includes('Grenze veraltet 2 → 2.'), nie.stdout)
  for (const kaputt of ['{ "veraltet": "x" }', '{ "veraltet": -1 }', '{ "veraltet": 1.5 }']) {
    writeFileSync(grenzDatei, `${kaputt}\n`)
    const k = lauf(wegwerf)
    assert.notEqual(k.status, 0, `kaputte Grenze ${kaputt} ist kein Grün`)
    assert.ok(k.stderr.includes('„veraltet“ ist keine ganze Zahl ≥ 0'), k.stderr)
  }
  console.log('  ✓ Prozess: Bericht, Gate gegen die Grenzdatei, Festschreiben')

  // PR-Ereignis: Basis ist der erste Elternteil des Merge-Commits; eine höhere Grenze als dort ist rot.
  const pr = join(wegwerf, 'pr')
  schreibe(pr, { [GRENZE]: '{ "veraltet": 1 }\n', 'docs/wissen/x.md': 'Nichts.\n' })
  assert.equal(spawnSync('git', ['-C', pr, 'init', '-q'], { timeout: 60000 }).status, 0)
  git(pr, 'add', '-A')
  git(pr, 'commit', '-q', '-m', 'basis')
  git(pr, 'checkout', '-q', '-b', 'seite')
  writeFileSync(join(pr, GRENZE), '{ "veraltet": 5 }\n')
  git(pr, 'commit', '-q', '-am', 'seite')
  git(pr, 'checkout', '-q', '-')
  writeFileSync(join(pr, 'README.md'), 'x\n')
  git(pr, 'add', '-A')
  git(pr, 'commit', '-q', '-m', 'basis weiter')
  git(pr, 'merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  ereignis = 'pull_request'
  const hoeher = lauf(pr)
  assert.equal(hoeher.status, 1, `höhere Grenze als auf der Basis: rot (${hoeher.stdout}${hoeher.stderr})`)
  assert.ok(hoeher.stderr.includes('Grenze 5 ist höher als auf der Basis (1)'), hoeher.stderr)
  // Kein Merge-Commit: kein Urteil, kein Grün.
  const leer = join(wegwerf, 'leer')
  schreibe(leer, { [GRENZE]: '{ "veraltet": 0 }\n', 'docs/wissen/x.md': 'Nichts.\n' })
  assert.equal(spawnSync('git', ['-C', leer, 'init', '-q'], { timeout: 60000 }).status, 0)
  git(leer, 'add', '-A')
  git(leer, 'commit', '-q', '-m', 'eins')
  const unlesbar = lauf(leer)
  assert.equal(unlesbar.status, 1, `ohne Merge-Commit im PR-Ereignis: kein Grün (${unlesbar.stdout})`)
  assert.ok(unlesbar.stderr.includes('wissen-hook-pfade: Basis nicht lesbar (PR-Basis: HEAD ist kein Merge-Commit'), unlesbar.stderr)
  // Die Basis hat keine Grenzdatei (der PR legt sie an): kein Vergleich, es gilt nur die Grenzdatei.
  const neu = join(wegwerf, 'neu')
  schreibe(neu, { 'docs/wissen/x.md': 'Nichts.\n' })
  assert.equal(spawnSync('git', ['-C', neu, 'init', '-q'], { timeout: 60000 }).status, 0)
  git(neu, 'add', '-A')
  git(neu, 'commit', '-q', '-m', 'basis')
  git(neu, 'checkout', '-q', '-b', 'seite')
  schreibe(neu, { [GRENZE]: '{ "veraltet": 5 }\n' })
  git(neu, 'add', '-A')
  git(neu, 'commit', '-q', '-m', 'seite')
  git(neu, 'checkout', '-q', '-')
  writeFileSync(join(neu, 'README.md'), 'x\n')
  git(neu, 'add', '-A')
  git(neu, 'commit', '-q', '-m', 'basis weiter')
  git(neu, 'merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  const neueDatei = lauf(neu)
  assert.equal(neueDatei.status, 0, `Basis ohne Grenzdatei: grün (${neueDatei.stderr})`)
  ereignis = ''
  assert.equal(lauf(leer).status, 0, 'außerhalb des PR-Ereignisses ohne Fund grün')
  console.log('  ✓ Prozess: PR-Ereignis, Basisgrenze')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wissen-hook-pfade.test: alle Fälle grün')
