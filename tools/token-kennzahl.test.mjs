// Test für tools/token-kennzahl.mjs mit kleinem Temp-Baum (git init, echte Dateien).
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GRENZE, immerGeladen, kennzahl, lesestapel, standBisNaechstes } from './token-kennzahl.mjs'

const MODUL = join(dirname(fileURLToPath(import.meta.url)), 'token-kennzahl.mjs')
const wurzel = mkdtempSync(join(tmpdir(), 'token-kennzahl-'))
const schreibe = (pfad, text) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), text)
}
const git = (...a) => execFileSync('git', ['-C', wurzel, ...a], { stdio: 'pipe', timeout: 20000 })

try {
  // Leerer Baum: alles 0, kein Absturz (private Dateien fehlen in der Cloud)
  git('init', '-q')
  const leer = kennzahl(wurzel)
  assert.equal(leer.immerGeladen.bytes, 0)
  assert.deepEqual(leer.lesestapel, { zeilen: 10, lage: 0, protokoll: 0, stand: 0, summe: 0 })
  assert.deepEqual(leer.grosseMd, { grenze: GRENZE, anzahl: 0, bytes: 0 })

  // (a) immer geladen: CLAUDE.md + rules/*.md, nicht andere Dateien unter .claude/
  schreibe('CLAUDE.md', 'a'.repeat(100))
  schreibe('.claude/rules/00-wurzel.md', 'b'.repeat(40))
  schreibe('.claude/rules/notiz.txt', 'zählt nicht')
  schreibe('.claude/sonst/blatt.md', 'c'.repeat(999))
  const a = immerGeladen(wurzel)
  assert.equal(a.bytes, 140)
  assert.deepEqual(a.dateien.map((d) => d.pfad), ['CLAUDE.md', '.claude/rules/00-wurzel.md'])

  // (b) Lesestapel: lage ganz, Protokoll nur die ersten N Zeilen, stand.md bis vor „## Als Nächstes“; Umlaute zählen als Bytes
  schreibe('.claude/dirigent/lage.md', 'Lage äö\n')
  schreibe('.claude/dirigent/protokoll.md', Array.from({ length: 30 }, (_, i) => `z${String(i).padStart(2, '0')}`).join('\n'))
  schreibe('daniel-zum-abarbeiten/stand.md', '# Stand\n## In Arbeit\n- x\n## Als Nächstes\n- y y y y y\n')
  assert.equal(standBisNaechstes('# S\n## Als Nächstes\nrest'), '# S\n')
  assert.equal(standBisNaechstes('ohne Überschrift'), 'ohne Überschrift')
  const s = lesestapel(wurzel)
  assert.equal(s.lage, Buffer.byteLength('Lage äö\n'))
  assert.equal(s.protokoll, 10 * 3 + 9, '10 Zeilen à 3 Zeichen plus 9 Zeilenumbrüche')
  assert.equal(s.stand, Buffer.byteLength('# Stand\n## In Arbeit\n- x\n'))
  assert.equal(s.summe, s.lage + s.protokoll + s.stand)
  assert.equal(lesestapel(wurzel, 3).protokoll, 3 * 3 + 2, 'N Zeilen einstellbar')
  assert.equal(lesestapel(wurzel, 0).protokoll, 0)

  // (c) große .md unter Git: Grenze exklusiv, Ausnahmen archiv / berichte/JJJJ-MM/ / listen/, ungetrackte zählen nicht
  schreibe('docs/gross.md', 'g'.repeat(GRENZE + 1))
  schreibe('docs/genau.md', 'g'.repeat(GRENZE))
  schreibe('docs/groesser.md', 'g'.repeat(GRENZE + 1000))
  schreibe('docs/archiv/alt.md', 'g'.repeat(GRENZE + 1))
  schreibe('docs/wissen-archiv.md', 'g'.repeat(GRENZE + 1))
  schreibe('daniel-zum-abarbeiten/berichte/2026-12/b.md', 'g'.repeat(GRENZE + 1))
  schreibe('docs/berichte/anders.md', 'g'.repeat(GRENZE + 1))
  schreibe('docs/listen/l.md', 'g'.repeat(GRENZE + 1))
  schreibe('docs/ungetrackt.md', 'g'.repeat(GRENZE + 1))
  git('add', '--', 'CLAUDE.md', '.claude', 'daniel-zum-abarbeiten', 'docs/gross.md', 'docs/genau.md', 'docs/groesser.md', 'docs/archiv', 'docs/wissen-archiv.md', 'docs/berichte', 'docs/listen')
  const k = kennzahl(wurzel, { liste: true })
  assert.deepEqual(k.grosseMd.groesste.map((d) => d.pfad), ['docs/groesser.md', 'docs/berichte/anders.md', 'docs/gross.md'], 'größte zuerst, Gleichstand nach Pfad')
  assert.equal(k.grosseMd.anzahl, 3)
  assert.equal(k.grosseMd.bytes, GRENZE + 1000 + 2 * (GRENZE + 1))
  assert.equal(kennzahl(wurzel).grosseMd.groesste, undefined, 'ohne --liste keine Pfade')

  // --liste kappt bei 25
  for (let i = 0; i < 30; i++) schreibe(`viel/v${String(i).padStart(2, '0')}.md`, 'g'.repeat(GRENZE + 1))
  git('add', 'viel')
  assert.equal(kennzahl(wurzel, { liste: true }).grosseMd.groesste.length, 25)

  // CLI: JSON, --wurzel, --zeilen, Fehler bei kaputtem Wert
  const lauf = (...a) => spawnSync(process.execPath, [MODUL, '--wurzel', wurzel, ...a], { encoding: 'utf8', timeout: 20000 })
  const ok = lauf('--zeilen', '3')
  assert.equal(ok.status, 0)
  assert.equal(JSON.parse(ok.stdout).lesestapel.zeilen, 3)
  assert.equal(JSON.parse(ok.stdout).grosseMd.groesste, undefined)
  assert.equal(JSON.parse(lauf('--liste').stdout).grosseMd.groesste.length, 25)
  assert.equal(lauf('--zeilen', 'x').status, 1)
  console.log('token-kennzahl.test: ok (immer geladen, Lesestapel mit Umlauten, Grenze, Ausnahmen, Liste 25, CLI)')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
