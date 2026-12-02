// Test für tools/kontextlast.mjs: Summen je Rolle aus einer Wegwerf-Wurzel mit bekannten Längen, Tabelle, JSON, Fehlerfälle.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { messeRolle, tabelle } from './kontextlast.mjs'

const WERKZEUG = join(import.meta.dirname, 'kontextlast.mjs')
const lauf = (...a) => spawnSync(process.execPath, [WERKZEUG, ...a], { encoding: 'utf8', timeout: 30000 })

const w = mkdtempSync(join(tmpdir(), 'kontextlast-'))
try {
  mkdirSync(join(w, '.claude', 'rules'), { recursive: true })
  mkdirSync(join(w, '.claude', 'agents'))
  writeFileSync(join(w, '.claude', 'rules', '10-a.md'), 'a'.repeat(100))
  writeFileSync(join(w, '.claude', 'rules', '20-b.md'), 'ä'.repeat(50))
  writeFileSync(join(w, '.claude', 'rules', 'notiz.txt'), 'x'.repeat(999))
  writeFileSync(join(w, 'CLAUDE.md'), 'c'.repeat(30))
  writeFileSync(join(w, 'memory.md'), 'geheim'.repeat(5))
  for (const [rolle, n] of [['bauer', 1000], ['pruefer', 2000], ['analyst', 3000]]) {
    writeFileSync(join(w, '.claude', 'agents', `${rolle}.md`), 'r'.repeat(n))
  }
  const m = join(w, 'memory.md')
  assert.deepEqual(messeRolle('hauptsitzung', w, m), { rolle: 'hauptsitzung', agent: 0, regeln: 150, claude: 30, memory: 30, summe: 210 })
  assert.deepEqual(messeRolle('bauer', w, m), { rolle: 'bauer', agent: 1000, regeln: 150, claude: 30, memory: 30, summe: 1210 }, 'nur .md, Zeichen statt Bytes')
  assert.equal(messeRolle('analyst', w, join(w, 'fehlt.md')).summe, 3180, 'fehlende MEMORY.md zählt 0')
  assert.match(tabelle([messeRolle('bauer', w, m)]), /^Rolle +Agent +Regeln +CLAUDE\.md +MEMORY\.md +Summe\nbauer +1\.000 +150 +30 +30 +1\.210$/, 'Tausenderpunkte')

  const r = lauf('--json', '--wurzel', w, '--memory', m)
  assert.equal(r.status, 0, r.stderr)
  const j = JSON.parse(r.stdout)
  assert.deepEqual(j.map((z) => [z.rolle, z.summe]), [['hauptsitzung', 210], ['bauer', 1210], ['pruefer', 2210], ['analyst', 3210]])
  assert.ok(!r.stdout.includes('geheim'), 'Inhalt von MEMORY.md nie ausgeben')
  const t = lauf('--wurzel', w, '--memory', m)
  assert.match(t.stdout, /^pruefer +2\.000 +150 +30 +30 +2\.210$/m)

  const ohneMem = lauf('--wurzel', w, '--memory', join(w, 'weg.md'))
  assert.equal(ohneMem.status, 0)
  assert.match(ohneMem.stderr, /MEMORY\.md nicht gefunden/)
  rmSync(join(w, '.claude', 'agents', 'pruefer.md'))
  const ohneAgent = lauf('--wurzel', w, '--memory', m)
  assert.equal(ohneAgent.status, 2, 'Rolle ohne Agenten-Datei')
  assert.match(ohneAgent.stderr, /^Agenten-Datei fehlt: pruefer$/m)
} finally {
  rmSync(w, { recursive: true, force: true })
}
console.log('kontextlast ok')
