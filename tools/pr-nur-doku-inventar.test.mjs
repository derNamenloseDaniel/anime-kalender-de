/**
 * Wächter zur Doku-Weiche: Jede Prüfung, die Doku, Patchnotes oder Skill-Texte liest (tools/pr-nur-doku-inventar.mjs), steht entweder
 * in DOKU_PRUEFUNGEN (läuft im Doku-Schnellweg mit) oder ausdrücklich in DOKU_AUSNAHMEN (mit Grund). Sonst rot: eine neue Doku-Prüfung
 * soll den Schnellweg nicht still verlieren. Dazu: Fälle der Fundregel, Fixture-Wurzel (Wegwerf), und der Abschnitt
 * „Prüfungen, die Doku lesen“ in docs/wissen/betrieb.md nennt jede Prüfung der Liste.
 * Aufruf: node tools/pr-nur-doku-inventar.test.mjs
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DOKU_AUSNAHMEN, DOKU_PRUEFUNGEN } from './pr-nur-doku.mjs'
import { fundzeile, ohneKommentare, pruefungen, unklassifiziert } from './pr-nur-doku-inventar.mjs'

// ohneKommentare: Blockkommentar und reine Kommentarzeilen fallen weg, Code mit Zeilenende-Kommentar bleibt
assert.equal(ohneKommentare('/** docs/wissen/a.md */\nconst a = 1\n'), '\nconst a = 1\n', 'Blockkommentar')
assert.equal(ohneKommentare('// data/patchnotes\nconst b = 2\n * docs/wissen\n'), 'const b = 2\n', 'Zeilenkommentar und Sternzeile')
assert.ok(ohneKommentare("const c = 'docs/wissen' // Pfad").includes("'docs/wissen'"), 'Code vor Zeilenende-Kommentar bleibt')

// fundzeile: Treffer
assert.match(fundzeile("const d = readFileSync('docs/wissen/betrieb.md')") ?? '', /docs\/wissen/, 'docs/wissen im Code')
assert.match(fundzeile("const e = join(wurzel, 'docs')") ?? '', /'docs'/, 'Ordner docs')
assert.match(fundzeile("const f = 'data/patchnotes/'") ?? '', /patchnotes/, 'Patchnotes-Ordner')
assert.match(fundzeile("const g = '.claude/skills/x'") ?? '', /skills/, 'Skill-Ordner')
assert.match(fundzeile("git(['ls-files', '-z'])") ?? '', /ls-files/, 'alle getrackten Dateien')
assert.match(fundzeile("execFileSync('git', ['grep', '-l', 'x'])") ?? '', /grep/, 'git grep als Argumentliste')
assert.match(fundzeile("import { PATCHNOTES_ORDNER } from './lib/patchnotes.ts'") ?? '', /patchnotes/, 'Leser-Modul lib/patchnotes eingeführt')
assert.match(fundzeile("import { x } from '../shared/patchnotes.ts'") ?? '', /patchnotes/, 'Leser-Modul shared/patchnotes eingeführt')
assert.match(fundzeile("const { y } = await import('./lib/patchnotes-titel-pr.ts')") ?? '', /patchnotes-titel-pr/, 'Leser-Modul als dynamischer Import')
assert.match(fundzeile("sh('git grep -l x -- docs')") ?? '', /git grep/, 'git grep als Befehlstext')
assert.match(fundzeile("const h2 = 'docs/konzept/a.md'") ?? '', /konzept/, 'docs/konzept im Code')
assert.match(fundzeile("const h3 = '.claude/baum/bauen'") ?? '', /baum/, 'Wissensbaum im Code')
assert.match(fundzeile('const k = 1\nconst l = "docs"\n') ?? '', /"docs"/, 'Doppelte Anführungszeichen, spätere Zeile')
// fundzeile: Rollenordner des Doku-Schnellwegs (16.12.2026), jeder einzeln
assert.match(fundzeile("const r1 = join(w, '.claude/handgriffe/INDEX.md')") ?? '', /handgriffe/, 'Handgriffe als Pfad')
assert.match(fundzeile("const r2 = readdirSync('.claude/agents')") ?? '', /agents/, 'Agenten als Pfad')
assert.match(fundzeile("const r3 = '.claude/dirigent/stand.md'") ?? '', /dirigent/, 'Dirigent als Pfad')
assert.match(fundzeile("const r4 = join(ordner, 'SKILL.md')") ?? '', /SKILL\.md/, 'Skill-Datei')
assert.match(fundzeile("const HANDGRIFFE = x + '/h'") ?? '', /HANDGRIFFE/, 'Handgriffe-Konstante')
assert.match(fundzeile("const r5 = join(wurzel, '.claude', 'baum')") ?? '', /'baum'/, 'Baum als einzelner Ordnername')
assert.match(fundzeile("const r6 = join(wurzel, '.claude', 'skills')") ?? '', /'skills'/, 'Skills als einzelner Ordnername')
assert.match(fundzeile("const r7 = join(wurzel, '.claude', 'agents')") ?? '', /'agents'/, 'Agenten als einzelner Ordnername')
assert.match(fundzeile('const r8 = join(wurzel, ".claude", "dirigent")') ?? '', /"dirigent"/, 'Dirigent als einzelner Ordnername')
assert.match(fundzeile("const r9 = join(wurzel, 'handgriffe')") ?? '', /'handgriffe'/, 'Handgriffe als einzelner Ordnername')
assert.equal(fundzeile("const r10 = 'baumhaus' + 'skillset'"), null, 'ähnliche Namen zählen nicht')
assert.equal(fundzeile("const a1 = 1\nconst e1 = join(wurzel, 'docs')  \nconst z1 = 2\n"), "const e1 = join(wurzel, 'docs')", 'die Fundzeile ist genau die Zeile, getrimmt')
// fundzeile: kein Treffer
assert.equal(fundzeile("const m = './lib/patchnotes.ts' // nur ein Name, kein Import\n"), null, 'Modulname ohne Import zählt nicht')
assert.equal(fundzeile('// docs/wissen/betrieb.md steht nur im Kommentar\nconst h = 1\n'), null, 'Kommentar allein zählt nicht')
assert.equal(fundzeile("/** liest data/patchnotes und ls-files */\nconst i = 'docs-x'\n"), null, 'Blockkommentar und ähnlicher Name zählen nicht')
assert.equal(fundzeile("import { z } from './lib/patchnotes-datum.ts'\n"), null, 'anderes Modul zählt nicht')
assert.equal(fundzeile(''), null, 'leerer Text')

// Fixture-Wurzel: pruefungen() und unklassifiziert() mit drei Rollen je Art
const wurzel = mkdtempSync(join(tmpdir(), 'pr-nur-doku-inventar-'))
const schreibe = (pfad, inhalt) => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), inhalt)
}
try {
  schreibe('pipeline/check-kommentar.ts', "readFileSync('docs/wissen/x.md')\n")
  schreibe('tools/check-logic-liste.txt', '# Kopf pipeline/check-kommentar.ts steht nur im Kommentar\npipeline/check-a.ts\npipeline/check-b.ts\npipeline/check-fehlt.ts\ntools/c.mjs\npipeline/check-a.ts\n')
  schreibe('tools/check-bestand-liste.txt', 'pipeline/check-d-bestand.ts\n')
  schreibe('pipeline/check-a.ts', "readFileSync('docs/wissen/x.md')\n")
  schreibe('pipeline/check-b.ts', "// docs/wissen steht nur im Kommentar\nconst nur = 1\n")
  schreibe('tools/c.mjs', "git(['ls-files'])\n")
  schreibe('pipeline/check-d-bestand.ts', "import { a } from './lib/patchnotes.ts'\n")
  schreibe('tools/e.test.mjs', "const p = '.claude/skills/s'\n")
  schreibe('tools/f.test.mjs', 'const q = 1\n')
  schreibe('tools/kein-test.mjs', "const r = 'docs/wissen'\n")
  schreibe('.claude/hooks/g-test.mjs', "const s = 'data/patchnotes'\n")
  const alle = pruefungen(wurzel)
  assert.deepEqual(alle.map((p) => `${p.art}:${p.pfad}`).sort(), [
    'bestand:pipeline/check-d-bestand.ts',
    'logic:pipeline/check-a.ts',
    'logic:pipeline/check-b.ts',
    'logic:tools/c.mjs',
    'test:.claude/hooks/g-test.mjs',
    'test:tools/e.test.mjs',
    'test:tools/f.test.mjs',
  ], 'Listen und Tests, ohne Dublette, ohne fehlende Datei, ohne Nicht-Test')
  assert.deepEqual(unklassifiziert(wurzel, new Set()).map((p) => p.pfad).sort(), ['.claude/hooks/g-test.mjs', 'pipeline/check-a.ts', 'pipeline/check-d-bestand.ts', 'tools/c.mjs', 'tools/e.test.mjs'], 'Fundzeile ohne Klassifizierung ist offen')
  assert.deepEqual(unklassifiziert(wurzel, new Set(['pipeline/check-a.ts', 'tools/c.mjs'])).map((p) => p.pfad).sort(), ['.claude/hooks/g-test.mjs', 'pipeline/check-d-bestand.ts', 'tools/e.test.mjs'], 'klassifiziert fällt heraus')
  assert.deepEqual(unklassifiziert(wurzel, new Set(['pipeline/check-a.ts', 'tools/c.mjs', '.claude/hooks/g-test.mjs', 'pipeline/check-d-bestand.ts', 'tools/e.test.mjs'])), [], 'alles klassifiziert')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Der echte Baum
const echt = join(import.meta.dirname, '..')
const bekannt = new Set([...DOKU_PRUEFUNGEN, ...DOKU_AUSNAHMEN].map((e) => e.pfad))
const offen = unklassifiziert(echt, bekannt).map((p) => `${p.art} ${p.pfad}: ${p.zeile.slice(0, 90)}`)
assert.deepEqual(offen, [], `Prüfung liest Doku, steht aber weder in DOKU_PRUEFUNGEN noch in DOKU_AUSNAHMEN (tools/pr-nur-doku.mjs):\n${offen.join('\n')}`)
const echteAlle = new Map(pruefungen(echt).map((p) => [p.pfad, p]))
const skripte = JSON.parse(readFileSync(join(echt, 'package.json'), 'utf8')).scripts
for (const e of [...DOKU_PRUEFUNGEN, ...DOKU_AUSNAHMEN]) {
  // Eine Prüfung steht in einer der Listen; sonst nennt `kette` das npm-Skript der Kette, das die Datei aufruft.
  const stehtInKette = e.kette !== undefined && (skripte[e.kette] ?? '').includes(e.pfad)
  assert.ok(echteAlle.has(e.pfad) || stehtInKette, `Eintrag ist keine Prüfung der Kette mehr (gelöscht oder umbenannt?): ${e.pfad}`)
}
const ohneFund = DOKU_AUSNAHMEN.filter((e) => fundzeile(readFileSync(join(echt, e.pfad), 'utf8')) === null).map((e) => e.pfad)
assert.deepEqual(ohneFund, [], `Ausnahme ohne Fund im Quelltext ist überholt, bitte streichen:\n${ohneFund.join('\n')}`)

// Die Doku nennt jede Prüfung der Liste im Abschnitt dafür
const betrieb = readFileSync(join(echt, 'docs/wissen/betrieb.md'), 'utf8')
const start = betrieb.indexOf('## Prüfungen, die Doku lesen')
assert.ok(start >= 0, 'docs/wissen/betrieb.md hat den Abschnitt „Prüfungen, die Doku lesen“')
const rest = betrieb.slice(start + 3)
const abschnitt = rest.slice(0, rest.search(/\n## /) >= 0 ? rest.search(/\n## /) : undefined)
for (const e of DOKU_PRUEFUNGEN) assert.ok(abschnitt.includes(`\`${e.pfad}\``), `betrieb.md, Abschnitt „Prüfungen, die Doku lesen“, nennt nicht: ${e.pfad}`)
console.log(`pr-nur-doku-inventar: ${DOKU_PRUEFUNGEN.length} Prüfungen im Schnellweg, ${DOKU_AUSNAHMEN.length} Ausnahmen, ${echteAlle.size} Prüfungen der Kette ohne offenen Fund`)
