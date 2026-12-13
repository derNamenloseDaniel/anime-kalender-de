/** Test für `tools/merge-verlust-probe.mjs` in Wegwerf-Repos unter os.tmpdir(). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { basisWaehlen, istMutationsliste, ohneZeilenwert } from './merge-verlust-probe.mjs'

const probe = join(import.meta.dirname, 'merge-verlust-probe.mjs')

function git(cwd, ...args) {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', timeout: 30_000, windowsHide: true })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
}

/** Repo mit Basis-Stand (Branch main) und einem Kopf-Commit auf Zweig pr; liefert den Probe-Lauf. */
function lauf(basis, aenderungen) {
  const dir = mkdtempSync(join(tmpdir(), 'verlustprobe-'))
  try {
    git(dir, 'init', '-q', '-b', 'main')
    for (const [name, text] of Object.entries(basis)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true })
      writeFileSync(join(dir, name), text)
    }
    git(dir, 'add', '.')
    git(dir, 'commit', '-q', '-m', 'basis')
    git(dir, 'checkout', '-q', '-b', 'pr')
    for (const [name, text] of Object.entries(aenderungen)) {
      if (text === null) unlinkSync(join(dir, name))
      else {
        mkdirSync(dirname(join(dir, name)), { recursive: true })
        writeFileSync(join(dir, name), text)
      }
    }
    git(dir, 'add', '-A')
    git(dir, 'commit', '-q', '-m', 'kopf')
    const r = spawnSync(process.execPath, [probe, 'main', 'pr'], { cwd: dir, encoding: 'utf8', timeout: 30_000, windowsHide: true })
    return { status: r.status, out: r.stdout + r.stderr }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// (a) Zeile von main fehlt im Kopf: Exit 1 mit genau dieser Zeile
const a = lauf({ 'a.md': 'eins\nWichtiger Satz von main.\nzwei\n' }, { 'a.md': 'eins\nzwei\n' })
assert.equal(a.status, 1, a.out)
assert.match(a.out, /^a\.md: 1 verloren$/m)
assert.match(a.out, /^ {2}- Wichtiger Satz von main\.$/m)
assert.match(a.out, /1 Zeilen verloren, 0 Dateien gelöscht/)

// (b) nur Hinzufügen: Exit 0 (auch Zeile mit Anfang "--" im Inhalt ist kein Kopf)
const b = lauf({ 'b.md': 'eins\n' }, { 'b.md': 'eins\nzwei\n' })
assert.equal(b.status, 0, b.out)
assert.match(b.out, /0 Zeilen verloren, 0 Dateien gelöscht/)

// (c) Ersetzung durch längere Zeile, die den alten Text enthält: Exit 0
const c = lauf({ 'c.md': 'alter Satz\n' }, { 'c.md': '  Der alter Satz, jetzt länger.\n' })
assert.equal(c.status, 0, c.out)

// (d) gewollte echte Ersetzung wird trotzdem gemeldet
const d = lauf({ 'd.md': 'x\nalter Satz\ny\n' }, { 'd.md': 'x\nganz anderer Text\ny\n' })
assert.equal(d.status, 1, d.out)
assert.match(d.out, /^d\.md: 1 verloren$/m)
assert.match(d.out, /alter Satz/)

// (e) gelöschte Datei wird gemeldet
const e = lauf({ 'e.md': 'inhalt\n', 'f.md': 'bleibt\n' }, { 'e.md': null })
assert.equal(e.status, 1, e.out)
assert.match(e.out, /^e\.md: gelöscht$/m)
assert.match(e.out, /0 Zeilen verloren, 1 Dateien gelöscht/)

// (f) Zeile mit führendem "--" im Inhalt zählt als normale Zeile, 120-Zeichen-Kürzung, Randleerzeichen und Leerzeile
const lang = 'L'.repeat(200)
const f = lauf({ 'g.md': `-- Satz mit Strichen\n\n   ${lang}\nrest\n` }, { 'g.md': 'rest\n' })
assert.equal(f.status, 1, f.out)
assert.match(f.out, /^g\.md: 2 verloren$/m)
assert.match(f.out, /^ {2}- -- Satz mit Strichen$/m)
assert.ok(f.out.includes(`  - ${'L'.repeat(120)}\n`), f.out)
assert.ok(!f.out.includes('L'.repeat(121)), 'auf 120 Zeichen gekürzt')

// ---- Verschobene zeile-Anker in Mutationslisten (N-351) ----
const anker = (name, suche, zeile) => `  { "name": "${name}", "aenderungen": [{ "datei": "x.mjs", "suche": "${suche}", "ersetze": "y", "zeile": ${zeile} }] },\n`
const LISTE = 'tools/mutationen/probe.json'
const zweiAnker = (zeile1, zeile2) => `  { "name": "m", "aenderungen": [{ "datei": "x", "suche": "s1", "zeile": ${zeile1} }, { "datei": "y", "suche": "s2", "zeile": ${zeile2} }] },\n`

// (l) nur zeile geändert (zwei Anker, beide verschoben; dazu eine Zeile mit zwei Ankern): kein Verlust, Exit 0
const l = lauf(
  { [LISTE]: '[\n' + anker('a', 'eins', 10) + anker('b', 'zwei', 20) + zweiAnker(5, 6) + ']\n' },
  { [LISTE]: '[\n' + anker('a', 'eins', 14) + anker('b', 'zwei', 1234) + zweiAnker(7, 62) + ']\n' },
)
assert.equal(l.status, 0, l.out)
assert.match(l.out, /0 Zeilen verloren, 0 Dateien gelöscht/)

// (m) zeile und suche geändert (zwei Anker): beide gelten als verloren
const m = lauf({ [LISTE]: '[\n' + anker('a', 'eins', 10) + anker('b', 'zwei', 20) + ']\n' }, { [LISTE]: '[\n' + anker('a', 'EINS', 14) + anker('b', 'ZWEI', 21) + ']\n' })
assert.equal(m.status, 1, m.out)
assert.match(m.out, /^tools\/mutationen\/probe\.json: 2 verloren$/m)

// (n) Zeile wirklich weg (ein Anker bleibt verschoben, einer entfällt, ein weiterer verliert nur den Namen): zwei verloren
const n = lauf(
  { [LISTE]: '[\n' + anker('a', 'eins', 10) + anker('b', 'zwei', 20) + anker('c', 'drei', 30) + ']\n' },
  { [LISTE]: '[\n' + anker('a', 'eins', 11) + anker('c-neu', 'drei', 31) + ']\n' },
)
assert.equal(n.status, 1, n.out)
assert.match(n.out, /^tools\/mutationen\/probe\.json: 2 verloren$/m)
assert.match(n.out, /"name": "b"/)

// (o) andere Datei mit derselben Lage (nur Zahl geändert): bleibt verloren, auch unter tools/mutationen/ in einem Unterordner und neben der Liste
for (const datei of ['tools/andere/probe.json', 'tools/mutationen/unter/probe.json', 'tools/mutationen/probe.md', 'probe.json']) {
  const o = lauf({ [datei]: '[\n' + anker('a', 'eins', 10) + ']\n' }, { [datei]: '[\n' + anker('a', 'eins', 14) + ']\n' })
  assert.equal(o.status, 1, `${datei}: ${o.out}`)
  assert.match(o.out, /: 1 verloren$/m)
}

// (p) reine Funktionen: Wert egal, Rest wörtlich; Pfadregel
assert.equal(ohneZeilenwert('"zeile": 5, "a": 7'), ohneZeilenwert('"zeile":123, "a": 7'))
assert.notEqual(ohneZeilenwert('"zeile": 5, "a": 7'), ohneZeilenwert('"zeile": 5, "a": 8'))
assert.equal(istMutationsliste('tools/mutationen/x.json'), true)
assert.equal(istMutationsliste('tools/mutationen/u/x.json'), false)
assert.equal(istMutationsliste('x/tools/mutationen/x.json'), false)

// ---- Standardbasis (N-212): Fixture-Repo mit origin/main und origin/zug ----
/**
 * Repo: M0 (z.md "alt"); zug = M0 + Z1 (z.md "neu"); main = M0 oder M0 + M1 (m.md).
 * Zweig `pr` zweigt von `von` ab ('zug' oder 'main') und fügt p.md hinzu. Ohne Argument ruft die Probe die Standardbasis.
 */
function standardLauf({ von, aktiv, args = [], mainVoraus = false }) {
  const dir = mkdtempSync(join(tmpdir(), 'verlustprobe-basis-'))
  try {
    git(dir, 'init', '-q', '-b', 'main')
    writeFileSync(join(dir, 'z.md'), 'alt\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-q', '-m', 'M0')
    git(dir, 'checkout', '-q', '-b', 'zug')
    writeFileSync(join(dir, 'z.md'), 'neu\n')
    git(dir, 'commit', '-q', '-am', 'Z1')
    git(dir, 'checkout', '-q', 'main')
    if (mainVoraus) {
      writeFileSync(join(dir, 'm.md'), 'main weiter\n')
      git(dir, 'add', '.')
      git(dir, 'commit', '-q', '-m', 'M1')
    }
    git(dir, 'update-ref', 'refs/remotes/origin/main', 'main')
    git(dir, 'update-ref', 'refs/remotes/origin/zug', 'zug')
    git(dir, 'checkout', '-q', '-b', 'pr', von)
    writeFileSync(join(dir, 'p.md'), 'pr\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-q', '-m', 'kopf')
    const schalter = join(dir, '..', `schalter-${process.pid}-${Math.random().toString(36).slice(2)}.json`)
    writeFileSync(schalter, JSON.stringify({ aktiv }))
    try {
      const env = { ...process.env, ZUG_SCHALTER_DATEI: schalter }
      const r = spawnSync(process.execPath, [probe, ...args], { cwd: dir, env, encoding: 'utf8', timeout: 30_000, windowsHide: true })
      return { status: r.status, out: r.stdout + r.stderr }
    } finally {
      rmSync(schalter, { force: true })
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

// (g) Sammelzug aktiv, Kopf von zug (zwei Fälle: main = Vorfahr von zug, main weiter): Basis zug, Exit 0
for (const mainVoraus of [false, true]) {
  const g = standardLauf({ von: 'zug', aktiv: true, mainVoraus })
  assert.equal(g.status, 0, g.out)
  assert.match(g.out, /^Merge-Verlust-Probe: Basis origin\/zug \(Kopf stammt von zug\)$/m)
  assert.match(g.out, /0 Zeilen verloren, 0 Dateien gelöscht/)
}

// (h) Sammelzug aktiv, Kopf von main (zwei Fälle: zug hinter main nie abgezweigt / main weiter): Basis main, zug-Änderung gilt als verloren
for (const mainVoraus of [false, true]) {
  const h = standardLauf({ von: 'main', aktiv: true, mainVoraus })
  assert.match(h.out, /^Merge-Verlust-Probe: Basis origin\/main \(Standard, Kopf stammt nicht von zug\)$/m)
  assert.match(h.out, /0 Zeilen verloren, 0 Dateien gelöscht/)
  assert.equal(h.status, 0, h.out)
}

// (i) Sammelzug aus, Kopf von zug (zwei Fälle): Basis main, "alt" in z.md gilt als verloren, Exit 1
for (const mainVoraus of [false, true]) {
  const i = standardLauf({ von: 'zug', aktiv: false, mainVoraus })
  assert.equal(i.status, 1, i.out)
  assert.match(i.out, /^Merge-Verlust-Probe: Basis origin\/main \(Standard, Sammelzug aus\)$/m)
  assert.match(i.out, /^z\.md: 1 verloren$/m)
}

// (j) Ausdrückliches Argument gewinnt: gegen origin/main trotz aktivem Zug (Exit 1), gegen origin/zug trotz ausgeschaltetem Zug (Exit 0)
const j1 = standardLauf({ von: 'zug', aktiv: true, args: ['origin/main'] })
assert.equal(j1.status, 1, j1.out)
assert.match(j1.out, /^Merge-Verlust-Probe: Basis origin\/main \(Argument\)$/m)
const j2 = standardLauf({ von: 'zug', aktiv: false, args: ['origin/zug'], mainVoraus: true })
assert.equal(j2.status, 0, j2.out)
assert.match(j2.out, /^Merge-Verlust-Probe: Basis origin\/zug \(Argument\)$/m)

// (k) basisWaehlen als reine Funktion: Fehler von git (null) und gleiche Merge-Basis fallen auf main zurück
const gitMit = (tabelle) => (args) => (args.join(' ') in tabelle ? tabelle[args.join(' ')] : null)
const zugKopf = { 'merge-base origin/zug HEAD': 'bbb', 'merge-base origin/main HEAD': 'aaa', 'merge-base --is-ancestor aaa bbb': '' }
assert.deepEqual(basisWaehlen(undefined, 'HEAD', true, gitMit(zugKopf)), { ref: 'origin/zug', grund: 'Kopf stammt von zug' })
assert.equal(basisWaehlen(undefined, 'HEAD', true, gitMit({ ...zugKopf, 'merge-base --is-ancestor aaa bbb': null })).ref, 'origin/main', 'main-Basis kein Vorfahr')
assert.equal(basisWaehlen(undefined, 'HEAD', true, gitMit({ ...zugKopf, 'merge-base origin/zug HEAD': 'aaa' })).ref, 'origin/main', 'gleiche Merge-Basis')
assert.equal(basisWaehlen(undefined, 'HEAD', true, gitMit({ ...zugKopf, 'merge-base origin/zug HEAD': null })).ref, 'origin/main', 'kein origin/zug')
assert.equal(basisWaehlen(undefined, 'HEAD', true, gitMit({ ...zugKopf, 'merge-base origin/main HEAD': null })).ref, 'origin/main', 'kein origin/main')
assert.equal(basisWaehlen('x', 'HEAD', false, gitMit({})).ref, 'x')

console.log('merge-verlust-probe.test: 6 Fälle grün (a Verlust, b Zusatz, c Erweiterung, d Ersetzung, e gelöscht, f Sonderformen); zeile-Anker l-p grün; Standardbasis g-k grün')
