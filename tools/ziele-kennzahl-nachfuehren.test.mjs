import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fuehreNach } from './ziele-kennzahl-nachfuehren.mjs'

const e = (kw, von, bis, runde1Prozent) => ({ kw, von, bis, prs: 300, runde1Prozent, ohneMangelProzent: 50, gemessenAm: '2026-12-07' })
const liste = [e('2026-W47', '2026-11-16', '2026-11-22', 69.3), e('2026-W48', '2026-11-23', '2026-11-29', 72.8), e('2026-W49', '2026-11-30', '2026-12-06', 81.2), e('2026-W50', '2026-12-07', '2026-12-13', 84)]
const ZEILE = '**Kennzahl:** 81,2 % → 80 % — Prüfer-ok in Runde 1, KW 49 bis 05.12.; KW 47 69,3 %, KW 48 72,8 %; nur gemergte PRs, Basis 43 % (13.11.) mit evtl. anderem Messweg (Bericht …)'
const plan = `# Fehlerfrei — Gesamtplan\n\n${ZEILE}\n\n## Aufgaben\n- [geplant] x\n`

// Zeilenersetzung: letzte KW, zwei Vorwochen, Rest und alles andere bleibt.
const neu = fuehreNach(plan, liste)
assert.equal(neu, plan.replace(ZEILE, '**Kennzahl:** 84 % → 80 % — Prüfer-ok in Runde 1, KW 50 (07.12.–13.12.); KW 48 72,8 %, KW 49 81,2 %; nur gemergte PRs, Basis 43 % (13.11.) mit evtl. anderem Messweg (Bericht …)'))
assert.equal(fuehreNach(neu, liste), neu, 'zweiter Lauf mit gleicher Liste ändert nichts')

// Nur eine Woche gemessen: keine Vorwochen, Rest bleibt. Woche ohne PRs: Strich statt Zahl.
assert.match(fuehreNach(plan, [liste[2]]), /— Prüfer-ok in Runde 1, KW 49 \(30\.11\.–06\.12\.\); nur gemergte PRs/)
assert.match(fuehreNach(plan, [liste[2], { ...liste[3], runde1Prozent: null }]), /^\*\*Kennzahl:\*\* – → 80 % — .*KW 50 \(.*\); KW 49 81,2 %; nur/m)

// Fehlende Zeile, keine Messung, andere Form: Fehler.
assert.throws(() => fuehreNach('# Plan\nohne Zeile\n', liste), /keine Zeile/)
assert.throws(() => fuehreNach(plan, []), /keine Messung/)
assert.throws(() => fuehreNach('**Kennzahl:** 43 % → 80 %\n', liste), /ohne „ — “/)
assert.throws(() => fuehreNach('**Kennzahl:** 43 % → 80 % — nur Text\n', liste), /passt nicht/)

// Aufruf als Werkzeug: Exit ≠ 0 und Datei bleibt unverändert, wenn die Zeile fehlt; sonst wird geschrieben.
const ordner = mkdtempSync(join(tmpdir(), 'kennzahl-'))
try {
  const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'ziele-kennzahl-nachfuehren.mjs')
  const messung = join(ordner, 'wochen.json')
  writeFileSync(messung, JSON.stringify(liste))
  const ohne = join(ordner, 'ohne.md')
  writeFileSync(ohne, '# Plan\n')
  const rot = spawnSync(process.execPath, [werkzeug, ohne, messung], { encoding: 'utf8', timeout: 30_000 })
  assert.equal(rot.status, 1)
  assert.match(rot.stderr, /Nichts geschrieben/)
  assert.equal(readFileSync(ohne, 'utf8'), '# Plan\n')
  const mit = join(ordner, 'mit.md')
  writeFileSync(mit, plan)
  assert.equal(spawnSync(process.execPath, [werkzeug, mit, messung], { encoding: 'utf8', timeout: 30_000 }).status, 0)
  assert.equal(readFileSync(mit, 'utf8'), neu)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}

console.log('ziele-kennzahl-nachfuehren.test: ok')
