/**
 * Test zu tools/pr-nur-doku.mjs: reine Regel (istNurDoku) und der echte Aufruf gegen Wegwerf-Repos
 * (auch im flachen Klon, so klont die CI). Je Ordner des Doku-Bereichs mindestens zwei Glieder, dazu Gegenproben mit Code, Hooks, Regeln, Seite.
 * Aufruf: node tools/pr-nur-doku.test.mjs
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { listenEintraege, listenFehler } from './liste-pruefen.mjs'
import { leseRaw } from './pr-nur-mod.mjs'
import { DOKU_AUSNAHMEN, DOKU_PRUEFUNGEN, istNurDoku } from './pr-nur-doku.mjs'

const f = (pfad, extra = {}) => ({ pfad, ...extra })
const DOKU_A = 'docs/wissen/betrieb.md'
const DOKU_B = 'docs/konzept/idee.md'
const SKILL_A = '.claude/skills/daniel-dateien-pflegen/SKILL.md'
const SKILL_B = '.claude/skills/pruef-technik/anlaesse.md'
const BAUM_A = '.claude/baum/bauen/INDEX.md'
const BAUM_B = '.claude/baum/dirigent/delegieren.md'
const HAND_A = '.claude/handgriffe/INDEX.md'
const HAND_B = '.claude/handgriffe/d1-abfragen.md'
const AGENT_A = '.claude/agents/bauer.md'
const AGENT_B = '.claude/agents/pruefer.md'
const DIRI_A = '.claude/dirigent/stand.md'
const DIRI_B = '.claude/dirigent/nacht/ablauf.md'

// Regel: jeder Ordner für sich (zwei Glieder je Ordner)
for (const [name, a, b] of [['docs', DOKU_A, DOKU_B], ['skills', SKILL_A, SKILL_B], ['baum', BAUM_A, BAUM_B], ['handgriffe', HAND_A, HAND_B], ['agents', AGENT_A, AGENT_B], ['dirigent', DIRI_A, DIRI_B]]) {
  assert.equal(istNurDoku([f(a)]), true, `nur ${name} (erste Datei)`)
  assert.equal(istNurDoku([f(b)]), true, `nur ${name} (zweite Datei)`)
}
assert.equal(istNurDoku([f(DOKU_A), f(SKILL_A), f(BAUM_A), f(HAND_A), f(AGENT_A), f(DIRI_A)]), true, 'alle sechs Ordner zusammen')

// Gegenproben: eine fremde Datei kippt es, in jeder Reihenfolge
assert.equal(istNurDoku([f(DOKU_A), f('pipeline/x.ts')]), false, 'Doku + Code (.ts)')
assert.equal(istNurDoku([f('pipeline/x.ts'), f(DOKU_A)]), false, 'Code + Doku (Reihenfolge egal)')
assert.equal(istNurDoku([f(BAUM_A), f('tools/x.mjs')]), false, 'Baum + Werkzeug (.mjs)')
assert.equal(istNurDoku([f(SKILL_A), f('web/src/App.tsx')]), false, 'Skill-Markdown + Seite')
assert.equal(istNurDoku([f(DOKU_A), f('.claude/hooks/guard.js')]), false, 'Doku + Hook')
assert.equal(istNurDoku([f('.claude/hooks/README.md')]), false, '.md unter .claude/hooks ist keine Doku')
assert.equal(istNurDoku([f('.claude/mods/arbeitsliste/README.md')]), false, '.md unter .claude/mods ist keine Doku (eigener Schnellweg)')
assert.equal(istNurDoku([f('.claude/commands/neu.md')]), false, '.md unter .claude/commands ist keine Doku')
assert.equal(istNurDoku([f('web/README.md')]), false, '.md unter web/ ist keine Doku')
assert.equal(istNurDoku([f('web/src/hilfe.md')]), false, '.md unter web/src ist keine Doku')
assert.equal(istNurDoku([f('.claude/skills/x/werkzeug.mjs')]), false, 'Skill-Code ist keine Doku')
assert.equal(istNurDoku([f('.claude/skills/x/daten.json')]), false, 'Skill-Datei ohne .md')
assert.equal(istNurDoku([f(DOKU_A), f('.claude/skills/x/werkzeug.mjs')]), false, 'Doku + Skill-Code')
assert.equal(istNurDoku([f('docs/mockups/index.html')]), false, 'Seitencode unter docs/ ist keine Doku')
assert.equal(istNurDoku([f('docs/ansicht-woche.png')]), false, 'Bild unter docs/ ist keine Doku (nur .md)')
assert.equal(istNurDoku([f('docs/wissen/lighthouse-laeufe.tsv')]), false, 'Messtabelle unter docs/ ist keine Doku (nur .md)')
assert.equal(istNurDoku([f('docs/wissen/a.MD')]), false, 'Endung groß geschrieben')
assert.equal(istNurDoku([f('data/patchnotes/neue-ansicht.yaml')]), false, 'Patchnotes gehen in den Bau: volle Kette')
assert.equal(istNurDoku([f(DOKU_A), f('data/patchnotes/neue-ansicht.yaml')]), false, 'Doku + Patchnotes')
assert.equal(istNurDoku([f('CLAUDE.md')]), false, 'Wurzel-Markdown ist nicht Teil der Weiche')
assert.equal(istNurDoku([f('.claude/rules/00-wurzel.md')]), false, 'Regeldatei ist nicht Teil der Weiche')
assert.equal(istNurDoku([f('.github/workflows/pr-pruefung.yml')]), false, 'Workflow')
assert.equal(istNurDoku([f('docsx/a.md')]), false, 'Namenspräfix docsx')
assert.equal(istNurDoku([f('.claude/baumhaus/a.md')]), false, 'Namenspräfix baumhaus')
assert.equal(istNurDoku([f('.claude/agents-alt/a.md')]), false, 'Namenspräfix agents-alt')
assert.equal(istNurDoku([f('.claude/dirigent/')]), false, 'Ordnername allein ist keine Datei darunter')
assert.equal(istNurDoku([f('.claude/dirigent.md')]), false, 'Datei neben dem Ordner')
assert.equal(istNurDoku([f('docs/.md')]), false, 'Dateiname nur .md: mindestens ein Zeichen vor der Endung')
assert.equal(istNurDoku([f('docs/a.md/b')]), false, 'Ordner namens a.md mit Datei darunter')
assert.equal(istNurDoku([f('web/docs/a.md')]), false, 'verschachteltes docs: Muster ist am Anfang verankert')
assert.equal(istNurDoku([f('pipeline/.claude/skills/x/SKILL.md')]), false, 'verschachtelter Skill-Pfad: Muster ist am Anfang verankert')
assert.equal(istNurDoku([f('web/.claude/baum/a.md')]), false, 'verschachtelter Baum-Pfad: Muster ist am Anfang verankert')

// Sicherheitsregeln wie bei istNurMod
assert.equal(istNurDoku([]), false, 'leerer Diff')
assert.equal(istNurDoku([f('docs/../pipeline/x.md')]), false, 'Pfadsprung aus docs')
assert.equal(istNurDoku([f('.claude/baum/../hooks/guard.md')]), false, 'Pfadsprung aus dem Baum')
assert.equal(istNurDoku([f(DOKU_A, { symlink: true })]), false, 'Symlink')
assert.equal(istNurDoku([f(DOKU_A), f(DOKU_B, { symlink: true })]), false, 'Symlink als zweite Datei')
assert.equal(istNurDoku([f(DOKU_A, { modus: true })]), false, 'Moduswechsel')
assert.equal(istNurDoku([f(BAUM_A, { modus: true })]), false, 'Moduswechsel im Baum')
assert.equal(istNurDoku([f(DOKU_A, { unlesbar: true })]), false, 'unlesbar')
assert.equal(istNurDoku([f(DOKU_A, { quelle: 'pipeline/a.ts' })]), false, 'Umbenennung von außerhalb nach docs')
assert.equal(istNurDoku([f('pipeline/a.ts', { quelle: DOKU_A })]), false, 'Umbenennung von docs nach außen')
assert.equal(istNurDoku([f(DOKU_A, { quelle: '.claude/hooks/guard.md' })]), false, 'Umbenennung aus .claude/hooks nach docs')
assert.equal(istNurDoku([f(DOKU_A, { quelle: DOKU_B })]), true, 'Umbenennung innerhalb docs')
assert.equal(istNurDoku([f(BAUM_A, { quelle: SKILL_A })]), true, 'Umbenennung von Skills in den Baum (beides Doku)')
assert.equal(istNurDoku([f('docs/"x.md')]), false, 'Anführungszeichen im Pfad')
assert.equal(istNurDoku([f('docs/a\\b.md')]), false, 'Rückstrich im Pfad')
// Typwechsel Symlink -> Datei: nur der alte Modus verrät den Symlink
assert.equal(istNurDoku(leseRaw(':120000 100644 aaaaaaa bbbbbbb T\0docs/x.md\0')), false, 'Typwechsel Symlink -> Datei')
assert.equal(istNurDoku(leseRaw(':100644 100644 aaaaaaa bbbbbbb M\0docs/x.md\0:000000 100644 0000000 ccccccc A\0.claude/baum/n.md\0')), true, 'echtes Rohformat, zwei Dateien')
assert.equal(istNurDoku(leseRaw(':100644 100644 aaaaaaa bbbbbbb M\0docs/x.md\0:000000 100644 0000000 ccccccc A\0data/patchnotes/n.yaml\0')), false, 'echtes Rohformat, Patchnotes dabei')

// Listen: Form und Eindeutigkeit (die Vollständigkeit gegen den Baum prüft pr-nur-doku-inventar.test.mjs)
const alle = [...DOKU_PRUEFUNGEN, ...DOKU_AUSNAHMEN]
assert.ok(DOKU_PRUEFUNGEN.length >= 10 && DOKU_AUSNAHMEN.length >= 10, 'beide Listen sind gefüllt')
assert.equal(new Set(alle.map((e) => e.pfad)).size, alle.length, 'ein Pfad steht in genau einer Liste, einmal')
for (const e of alle) assert.ok(typeof e.grund === 'string' && e.grund.length >= 20 && e.grund.includes(' '), `Begründung fehlt oder ist kein Satz: ${e.pfad}`)
assert.ok(alle.every((e) => /^[\w.-]+(\/[\w.-]+)+$/.test(e.pfad)), 'jeder Eintrag nennt einen Dateipfad, kein Sammler-Argument ist verrutscht')
for (const e of DOKU_PRUEFUNGEN) assert.ok(['docs', 'patchnotes', 'skills', 'baum', 'alles'].includes(e.liest), `liest unbekannt: ${e.pfad}`)

// Prüfliste des Schnellwegs: tools/check-doku-liste.txt trägt genau die Pfade von DOKU_PRUEFUNGEN, jeden einmal, und jede Datei gibt es
const listeText = readFileSync(join(import.meta.dirname, 'check-doku-liste.txt'), 'utf8')
const listePfade = listenEintraege(listeText)
assert.deepEqual([...listePfade].sort(), DOKU_PRUEFUNGEN.map((e) => e.pfad).sort(), 'check-doku-liste.txt und DOKU_PRUEFUNGEN nennen dieselben Prüfungen')
assert.deepEqual(listenFehler(listePfade, 'check-doku-liste.txt'), [], 'keine Dublette in der Prüfliste')
for (const pfad of listePfade) assert.ok(existsSync(join(import.meta.dirname, '..', pfad)), `Prüfung der Liste gibt es nicht: ${pfad}`)
// Pflichtmitglieder: die Prüfungen, die die Wissens- und Rollenordner am härtesten lesen (Spur 16.12.2026), dürfen nie still aus der Liste fallen
for (const pflicht of ['tools/wissen-pfade.mjs', 'tools/wissen-hook-pfade.mjs', 'tools/wissensbaum-pruefen.mjs', 'tools/wissensbaum-erhalt.test.mjs', 'tools/mutationsanker-alle.test.mjs', 'tools/claude-global-privat.test.mjs', 'pipeline/check-privatkennungen.ts']) {
  assert.ok(listePfade.includes(pflicht), `Pflichtmitglied fehlt in der Prüfliste: ${pflicht}`)
}

// Echter Aufruf gegen Wegwerf-Repos
const wurzel = mkdtempSync(join(tmpdir(), 'pr-nur-doku-'))
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8', windowsHide: true, timeout: 60_000 })
const skript = join(import.meta.dirname, 'pr-nur-doku.mjs')
const laufRoh = (cwd, a = 'HEAD^1', b = 'HEAD') => {
  const r = spawnSync(process.execPath, [skript, a, b], { cwd, encoding: 'utf8', windowsHide: true, timeout: 60_000 })
  assert.equal(r.status, 0, `Exit 0 erwartet: ${r.stderr}`)
  return r
}
const lauf = (...args) => laufRoh(...args).stdout.trim()
const schreibe = (ordner, pfad, inhalt) => {
  mkdirSync(join(ordner, pfad, '..'), { recursive: true })
  writeFileSync(join(ordner, pfad), inhalt)
}
/** Repo mit Basis-Commit und einem Änderungs-Commit; `aendere(ordner)` schreibt die Änderung. */
function repo(name, aendere) {
  const ordner = join(wurzel, name)
  mkdirSync(ordner, { recursive: true })
  schreibe(ordner, 'docs/wissen/a.md', 'a\n')
  schreibe(ordner, 'data/patchnotes/p.yaml', 'a\n')
  schreibe(ordner, '.claude/skills/s/SKILL.md', 'a\n')
  schreibe(ordner, '.claude/skills/s/werkzeug.mjs', 'a\n')
  schreibe(ordner, '.claude/baum/b/blatt.md', 'a\n')
  schreibe(ordner, '.claude/hooks/guard.js', 'a\n')
  schreibe(ordner, '.claude/hooks/README.md', 'a\n')
  schreibe(ordner, 'web/README.md', 'a\n')
  schreibe(ordner, 'pipeline/x.ts', 'a\n')
  git(ordner, 'init', '-q')
  git(ordner, 'add', '-A')
  git(ordner, 'commit', '-q', '-m', 'basis')
  if (aendere(ordner) !== 'gestaged') git(ordner, 'add', '-A')
  git(ordner, 'commit', '-q', '--allow-empty', '-m', 'pr')
  return ordner
}
try {
  const nurDoku = repo('doku', (o) => schreibe(o, 'docs/wissen/a.md', 'b\n'))
  assert.equal(lauf(nurDoku), 'nur_doku=1', 'nur Doku-Datei')
  assert.equal(lauf(repo('doku-neu', (o) => { schreibe(o, 'docs/wissen/neu.md', 'x\n'); schreibe(o, 'docs/konzept/n.md', 'x\n') })), 'nur_doku=1', 'zwei neue Doku-Dateien')
  assert.equal(lauf(repo('skill-md', (o) => schreibe(o, '.claude/skills/s/SKILL.md', 'b\n'))), 'nur_doku=1', 'nur Skill-Markdown')
  assert.equal(lauf(repo('baum-md', (o) => schreibe(o, '.claude/baum/b/blatt.md', 'b\n'))), 'nur_doku=1', 'nur Baum-Markdown')
  assert.equal(lauf(repo('handgriff-agent-dirigent', (o) => { schreibe(o, '.claude/handgriffe/h.md', 'x\n'); schreibe(o, '.claude/agents/a.md', 'x\n'); schreibe(o, '.claude/dirigent/d.md', 'x\n') })), 'nur_doku=1', 'Handgriff, Agent, Dirigent')
  assert.equal(lauf(repo('patchnotes', (o) => schreibe(o, 'data/patchnotes/p.yaml', 'b\n'))), 'nur_doku=0', 'nur Patchnotes: volle Kette')
  assert.equal(lauf(repo('gemischt', (o) => { schreibe(o, 'docs/wissen/a.md', 'b\n'); schreibe(o, 'pipeline/x.ts', 'b\n') })), 'nur_doku=0', 'Doku + pipeline (.ts)')
  assert.equal(lauf(repo('hook', (o) => { schreibe(o, 'docs/wissen/a.md', 'b\n'); schreibe(o, '.claude/hooks/guard.js', 'b\n') })), 'nur_doku=0', 'Doku + Datei unter .claude/hooks')
  assert.equal(lauf(repo('hook-md', (o) => schreibe(o, '.claude/hooks/README.md', 'b\n'))), 'nur_doku=0', '.md unter .claude/hooks')
  assert.equal(lauf(repo('web-md', (o) => schreibe(o, 'web/README.md', 'b\n'))), 'nur_doku=0', '.md unter web/')
  assert.equal(lauf(repo('skill-code', (o) => schreibe(o, '.claude/skills/s/werkzeug.mjs', 'b\n'))), 'nur_doku=0', 'Skill-Code')
  assert.equal(lauf(repo('skill-gemischt', (o) => { schreibe(o, '.claude/skills/s/SKILL.md', 'b\n'); schreibe(o, '.claude/skills/s/werkzeug.mjs', 'b\n') })), 'nur_doku=0', 'Skill-Markdown + Skill-Code')
  assert.equal(lauf(repo('modus', (o) => { git(o, 'update-index', '--chmod=+x', 'docs/wissen/a.md'); return 'gestaged' })), 'nur_doku=0', 'Moduswechsel')
  assert.equal(lauf(repo('symlink', (o) => {
    const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], { cwd: o, input: 'ziel', encoding: 'utf8', windowsHide: true, timeout: 60_000 }).trim()
    git(o, 'update-index', '--add', '--cacheinfo', `120000,${blob},docs/wissen/link.md`)
    return 'gestaged'
  })), 'nur_doku=0', 'Symlink in docs')
  // Umbenennung pipeline -> docs: ohne Renamerkennung steht die Quelle als gelöschte Datei im Diff
  assert.equal(lauf(repo('umzug', (o) => git(o, 'mv', 'pipeline/x.ts', 'docs/wissen/x.md'))), 'nur_doku=0', 'Umzug aus pipeline')
  assert.equal(lauf(repo('umzug-hook', (o) => git(o, 'mv', '.claude/hooks/README.md', 'docs/wissen/hooks.md'))), 'nur_doku=0', 'Umzug aus .claude/hooks')
  assert.equal(lauf(repo('umbenannt', (o) => git(o, 'mv', 'docs/wissen/a.md', 'docs/wissen/b.md'))), 'nur_doku=1', 'Umbenennung innerhalb docs')
  assert.equal(lauf(repo('geloescht', (o) => git(o, 'rm', '-q', 'docs/wissen/a.md'))), 'nur_doku=1', 'Doku-Datei gelöscht')
  assert.equal(lauf(repo('leer', () => {})), 'nur_doku=0', 'leerer Diff (nur Basis-Commit ohne Änderung)')
  assert.equal(lauf(nurDoku, 'HEAD^1', 'gibtsnicht'), 'nur_doku=0', 'Abruffehler: volle Kette, Exit 0')
  assert.match(laufRoh(nurDoku, 'HEAD^1', 'gibtsnicht').stderr, /pr-nur-doku: git diff fehlgeschlagen .*volle Kette/s, 'Abruffehler steht auf stderr')
  assert.equal(laufRoh(nurDoku).stderr, '', 'ohne Fehler bleibt stderr leer')
  // Große Ausgabe: über 1 MB Rohformat (Standardpuffer von spawnSync) muss noch durchlaufen
  assert.equal(lauf(repo('gross', (o) => { for (let i = 0; i < 20000; i++) schreibe(o, `docs/wissen/gross/datei-nummer-${i}.md`, 'x\n') })), 'nur_doku=1', 'Diff über 1 MB Rohausgabe (20000 Dateien)')
  // Flacher Klon (Tiefe 2) wie der Checkout der CI: HEAD^1 muss erreichbar sein
  const klon = join(wurzel, 'klon')
  execFileSync('git', ['clone', '-q', '--depth=2', `file://${nurDoku.replaceAll('\\', '/')}`, klon], { encoding: 'utf8', windowsHide: true, timeout: 60_000 })
  assert.equal(lauf(klon), 'nur_doku=1', 'flacher Klon, nur Doku')
  const r = spawnSync(process.execPath, [skript, 'a'], { encoding: 'utf8', windowsHide: true, timeout: 60_000 })
  assert.equal(r.status, 2, 'falscher Aufruf: Exit 2')
  assert.match(r.stderr, /Aufruf: node tools\/pr-nur-doku\.mjs <ref-a> <ref-b>/, 'falscher Aufruf nennt die Form')
  assert.equal(r.stdout, '', 'falscher Aufruf gibt dem Workflow keine Ausgabe')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('pr-nur-doku: Regelfälle, Formatfälle und Fälle gegen echtes git (auch flacher Klon) grün')
