// Test für daniel-dateien.mjs (Windows-Pfade ohne Backticks, alte aktive Zielaufgaben). Aufruf: node daniel-dateien-test.mjs
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'dd-test-'))
mkdirSync(join(wurzel, 'fragen'))
process.env.DANIEL_ORDNER = wurzel
process.env.USERPROFILE = wurzel
process.env.HOME = wurzel
process.env.DANIEL_DATEIEN_STAND = join(wurzel, 'merker.json')
process.env.PATH = '' // kein gh: offenePrs liefert leer
const { alteAktiveAufgaben, pfadeOhneBackticks, sammleFunde } = await import('./daniel-dateien.mjs')

const echt = 'Ordner [C:\\code\\ai\\__assets\\updates](../x/) öffnen'
const f1 = pfadeOhneBackticks(echt, 'x.md')
assert.equal(f1.length, 1, 'der Anlassfall (Linktext ohne Backticks) muss melden')
assert.match(f1[0], /1 Windows-Pfade ohne Backticks \(C:\\code\\ai\\__assets\\updates\)/)
assert.equal(pfadeOhneBackticks('Ordner [`C:\\code\\ai\\__assets\\updates`](../x/)', 'x.md').length, 0, 'Code-Span ist ok')
assert.equal(pfadeOhneBackticks('```\nC:\\code\\ai\n```\n', 'x.md').length, 0, 'Code-Block ist ok')
assert.equal(pfadeOhneBackticks('[a](file:///C:/code/ai/x.md)', 'x.md').length, 0, 'file-Link ohne Rückstrich ist ok')
assert.equal(pfadeOhneBackticks('', 'x.md').length, 0)
assert.equal(pfadeOhneBackticks('`a` und D:\\x und C:\\y', 'x.md')[0].match(/2 Windows/)?.length, 1, 'zwei Pfade, zählt beide')
assert.equal(pfadeOhneBackticks('```\nC:\\a\n```\nC:\\b', 'x.md')[0].match(/1 Windows/)?.length, 1, 'nach dem Block zählt wieder')

// Verdrahtung: sammleFunde liest stand.md und fragen/*.md
const alle = () => sammleFunde().filter((f) => f.includes('Backticks'))
writeFileSync(join(wurzel, 'stand.md'), '# Stand\n')
assert.deepEqual(alle(), [])
writeFileSync(join(wurzel, 'stand.md'), '# Stand\n[C:\\a\\__b](x)\n')
assert.equal(alle().length, 1)
assert.match(alle()[0], /^stand\.md:/)
writeFileSync(join(wurzel, 'stand.md'), '# Stand\n')
writeFileSync(join(wurzel, 'fragen', 'e1.md'), 'C:\\a\\__b')
assert.match(alle()[0], /^fragen\/e1\.md:/)
writeFileSync(join(wurzel, 'fragen', 'e1.md'), '`C:\\a\\__b`')
assert.deepEqual(alle(), [])

// Daniel-Todo: nur ganze Wörter melden („gemergter“ im Fragetitel ist keine Erledigung).
const TODO = (f) => f.includes('Daniel-Todo')
writeFileSync(join(wurzel, 'stand.md'), '# Stand\n## Daniel-Todo\n- E157 · Worktrees gemergter PRs entfernen?\n## In Arbeit\n')
assert.deepEqual(sammleFunde().filter(TODO), [], '„gemergter“ ist kein Fund')
writeFileSync(join(wurzel, 'stand.md'), '# Stand\n## Daniel-Todo\n- E150 gemergt\n## In Arbeit\n')
assert.equal(sammleFunde().filter(TODO).length, 1, '„gemergt“ als Wort ist ein Fund')
writeFileSync(join(wurzel, 'stand.md'), '# Stand\n')

// Ziele: `[aktiv]` in einem plan.md, das über 6 h unverändert ist; Meilensteine und andere Status zählen nicht.
const PLAN = '# Fehlerfrei — Gesamtplan\n\n## Aufgaben\n- [aktiv] bauer.md kürzen — [Aufgabe](aufgaben/a.md)\n- [bald] Bilanz\n\n## Meilensteine\n- [aktiv] kein Aufgabenstatus\n'
mkdirSync(join(wurzel, 'ziele', '3-fehlerfrei'), { recursive: true })
mkdirSync(join(wurzel, 'ziele', '2-ohne-plan'))
const plan = join(wurzel, 'ziele', '3-fehlerfrei', 'plan.md')
writeFileSync(plan, PLAN)
const T = new Date('2026-11-20T10:00:00Z')
utimesSync(plan, T, T)
const STUNDE = 3_600_000
const MELDUNG = 'ziele/3-fehlerfrei/plan.md: „bauer.md kürzen“ aktiv seit über 6 h unverändert — läuft der Agent noch?'
assert.deepEqual(alteAktiveAufgaben(wurzel, T.getTime() + 6 * STUNDE), [], 'genau 6 h: noch still')
assert.deepEqual(alteAktiveAufgaben(wurzel, T.getTime() + 6 * STUNDE + 60_000), [MELDUNG], 'über 6 h: meldet nur die aktive Aufgabe')
writeFileSync(plan, PLAN.replace('[aktiv] bauer', '[bald] bauer'))
utimesSync(plan, T, T)
assert.deepEqual(alteAktiveAufgaben(wurzel, T.getTime() + 9 * STUNDE), [], 'ohne aktive Aufgabe still')
assert.deepEqual(alteAktiveAufgaben(join(wurzel, 'fehlt'), T.getTime()), [], 'ohne Zielordner still')
// Verdrahtung über sammleFunde (Datei aus dem Jahr 2000: älter als jede echte Uhr).
writeFileSync(plan, PLAN)
utimesSync(plan, new Date('2000-01-01T00:00:00Z'), new Date('2000-01-01T00:00:00Z'))
assert.deepEqual(sammleFunde().filter((f) => f.startsWith('ziele/')), [MELDUNG], 'sammleFunde ruft die Zielprüfung')

// stand.md gegen die jüngste Arbeit: Berichte im Monatsordner (berichte/JJJJ-MM/) zählen, eine Ebene tiefer nicht.
const ALTER = (f) => f.includes('älter als die jüngste Arbeit')
const T0 = new Date('2026-12-01T10:00:00Z')
const SPAETER = new Date(T0.getTime() + 60 * 60_000)
writeFileSync(join(wurzel, 'stand.md'), '# Stand\n')
utimesSync(join(wurzel, 'stand.md'), T0, T0)
mkdirSync(join(wurzel, 'berichte', '2026-12', 'bilder'), { recursive: true })
writeFileSync(join(wurzel, 'berichte', '2026-12', 'bilder', 'b.png'), 'x')
utimesSync(join(wurzel, 'berichte', '2026-12', 'bilder', 'b.png'), SPAETER, SPAETER)
assert.deepEqual(sammleFunde().filter(ALTER), [], 'zwei Ebenen tief zählt nicht')
writeFileSync(join(wurzel, 'berichte', '2026-12', 'bericht.md'), 'x')
utimesSync(join(wurzel, 'berichte', '2026-12', 'bericht.md'), SPAETER, SPAETER)
assert.deepEqual(sammleFunde().filter(ALTER), ['stand.md ist 60 min älter als die jüngste Arbeit in agenten/berichte'], 'Bericht im Monatsordner zählt')

rmSync(wurzel, { recursive: true, force: true })
console.log('daniel-dateien-test: ok')
