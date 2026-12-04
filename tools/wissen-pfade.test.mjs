/** Tests zu `tools/wissen-pfade.mjs`: Aufruf `node tools/wissen-pfade.test.mjs` (reine Logik, dazu ein Prozesslauf im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { istLokal, lokaleAusnahmen, pfadAusStueck, wissenPfade } from './wissen-pfade.mjs'

const repo = new Set(['tools/a.mjs', 'tools/b.test.mjs', 'pipeline/lib/x.ts', 'pipeline/lib/y.ts', 'docs/wissen/karte.md'])
const lokal = lokaleAusnahmen('# Kommentar\n**/.claude/worktrees/\n/docs/lokal-x\n')
const ausnahme = (p) => (istLokal(p, lokal) ? 'lokal' : p.startsWith('data/ign/') ? 'ignoriert' : null)
const text = [
  'Datei `tools/a.mjs` und `tools/b.test.mjs:12` stehen da.', // 1: zwei vorhandene Dateien (zweite mit :Zeile)
  'Ordner `pipeline/lib/` und `pipeline/lib` und `docs/wissen`.', // 2: Ordner mit und ohne Schrägstrich
  'Fehlt: `tools/weg.mjs` und `pipeline/lib/fehlt.ts.`', // 3: zwei fehlende
  'Ignoriert `data/ign/a.json` und `data/ign/b.json`.', // 4
  'Lokal `daniel-zum-abarbeiten/00-x.md` und `docs/lokal-x/y.md`.', // 5
  'Lokal2 `daniel-zum-abarbeiten/listen/a.md` und `.claude/worktrees/w/x`.', // 6
  'Platzhalter `tools/<name>.mjs` und `pipeline/check-*.ts` und `data/…`.', // 7
  '```',
  '`tools/im-zaun.mjs`', // 9: im Codezaun, nicht gezählt
  '```',
  'Befehl `node tools/a.mjs --x` und `tools/a.mjs --streng` und `tools/a.mjs --y=<z>` und `npm run x` und `tools/nach-zaun.mjs` und `https://x.de/tools/q`.', // 11
].join('\n')
const r = wissenPfade(text, repo, ausnahme)
const z = (l) => l.map((e) => `${e.zeile}:${e.pfad}`).join(' ')

assert.equal(z(r.fehlend), '3:tools/weg.mjs 3:pipeline/lib/fehlt.ts 11:tools/nach-zaun.mjs', 'fehlend: die drei, mit Zeile (auch nach dem Codezaun)')
assert.equal(z(r.ignoriert), '4:data/ign/a.json 4:data/ign/b.json', 'ignoriert: beide, nicht als fehlend')
assert.equal(z(r.lokal), '5:daniel-zum-abarbeiten/00-x.md 5:docs/lokal-x/y.md 6:daniel-zum-abarbeiten/listen/a.md 6:.claude/worktrees/w/x', 'lokal: feste Liste und Zeilen aus exclude')
assert.equal(z(r.platzhalter), '7:tools/<name>.mjs 7:pipeline/check-*.ts 7:data/…', 'Platzhalter: <…>, * und …')
console.log('  ✓ Fixture: fehlend, ignoriert, lokal, Platzhalter getrennt gezählt')

assert.equal(r.fehlend.length + r.ignoriert.length + r.lokal.length + r.platzhalter.length, 12, 'vorhandene Datei, Ordner, Zaun, Befehle zählen nirgends')
console.log('  ✓ vorhandene Dateien, Ordner, Codezaun und Befehlsreste fallen nicht in die Zähler')

// Ohne Prüfer ist ein ignorierter Pfad fehlend (der Prüfer macht den Unterschied).
assert.equal(wissenPfade('`data/ign/a.json` `daniel-zum-abarbeiten/a.md`', repo).fehlend.length, 2)
console.log('  ✓ ohne Ausnahme-Prüfer fehlen beide')

assert.equal(pfadAusStueck('tools/a.mjs:12-15'), 'tools/a.mjs')
assert.equal(pfadAusStueck('tools/a.mjs#abschnitt'), 'tools/a.mjs')
assert.equal(pfadAusStueck('node tools/a.mjs'), null)
assert.equal(pfadAusStueck('tools/x/'), 'tools/x')
console.log('  ✓ pfadAusStueck')

assert.ok(istLokal('daniel-zum-abarbeiten/a.md', ['daniel-zum-abarbeiten/']))
assert.ok(!istLokal('daniel-zum-abarbeiten-neu/a.md', ['daniel-zum-abarbeiten/']))
assert.ok(istLokal('lokal-datei.md', ['lokal-datei.md']))
assert.ok(!istLokal('lokal-datei.mdx', ['lokal-datei.md']))
assert.deepEqual(lokaleAusnahmen(null), ['daniel-zum-abarbeiten/'])
assert.deepEqual(lokaleAusnahmen('#c\nfoo/\n**/x\na*b\n'), ['daniel-zum-abarbeiten/', 'foo/', 'x'])
console.log('  ✓ lokale Ausnahmen: Grenze, feste Liste, führendes **/ entfällt, a*b bleibt ungelesen')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT), Exit 0 im Bericht, Exit 1 nur mit --streng bei fehlend > 0.
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-pfade.mjs')
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel } })
const baue = (wurzel, dateien, exclude) => {
  for (const [name, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(wurzel, name)), { recursive: true })
    writeFileSync(join(wurzel, name), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', wurzel, 'init', '-q'], { timeout: 60000 }).status, 0)
  writeFileSync(join(wurzel, '.git', 'info', 'exclude'), exclude)
  assert.equal(spawnSync('git', ['-C', wurzel, 'add', '-A'], { timeout: 60000 }).status, 0)
}
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-pfade-'))
try {
  const rot = join(wegwerf, 'rot')
  const sauber = join(wegwerf, 'sauber')
  baue(rot, {
    '.gitignore': 'data/ign/\ndata/roh/\n',
    'tools/da.mjs': 'x\n',
    'tools/auch.mjs': 'x\n',
    'docs/wissen/a.md': 'Eins `tools/da.mjs` `tools/auch.mjs`\nZwei `tools/weg.mjs`\nDrei `data/ign/x.json` `data/ign/y.json`\nVier `docs/lokal-x/a.md` `daniel-zum-abarbeiten/l.md`\nFünf `tools/<n>.mjs` `tools/*.mjs`\nSechs `data/ign` `data/roh`\n',
    'docs/wissen/b.md': '`tools/weg2.mjs` und `tools/weg3.mjs`\n',
  }, '/docs/lokal-x\n')
  baue(sauber, { 'tools/da.mjs': 'x\n', 'docs/wissen/a.md': '`tools/da.mjs` `tools/`\n' }, '')
  const bericht = lauf(rot)
  assert.equal(bericht.status, 0, `Bericht ohne --streng: Exit 0 (${bericht.stderr})`)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('docs/wissen/a.md: fehlend 1, ausgenommen (ignoriert) 4, ausgenommen (lokal) 2, Platzhalter 2'), bericht.stdout)
  assert.ok(zeilen.includes('docs/wissen/b.md: fehlend 2, ausgenommen (ignoriert) 0, ausgenommen (lokal) 0, Platzhalter 0'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/a.md:2 tools/weg.mjs') && zeilen.includes('  docs/wissen/b.md:1 tools/weg2.mjs'), 'Datei:Zeile und Pfad')
  assert.deepEqual(zeilen.slice(-5, -1), ['Summe: fehlend 3', 'ausgenommen (ignoriert) 4', 'ausgenommen (lokal) 2', 'Platzhalter 2'])
  assert.equal(lauf(rot, '--streng').status, 1, '--streng bei fehlend > 0: Exit 1')
  const gruen = lauf(sauber, '--streng')
  assert.equal(gruen.status, 0, `--streng ohne fehlende: Exit 0 (${gruen.stderr})`)
  assert.ok(gruen.stdout.includes('Summe: fehlend 0'), gruen.stdout)
  console.log('  ✓ Prozess: Zählzeilen je Rolle, Datei:Zeile, Exit 0 / --streng 1 / --streng 0')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wissen-pfade.test: grün')
