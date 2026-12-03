// Test für watch.js mit Wurzel und Blättern (Wissensbaum S4, PR 5741 A1):
//   node .claude/hooks/watch-test.mjs
// Läuft in einem Temp-Ordner (USERPROFILE und CLAUDE_PROJECT_DIR umgebogen). Soll: Wortlaut, der von .claude/rules/
// in Blätter unter .claude/baum/ gewandert ist, heißt „verschoben nach …“, nie „gilt nicht mehr“; ein geändertes Blatt meldet sich mit Pfad.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-baum-'))
process.env.USERPROFILE = tmp
process.env.HOME = tmp
process.env.CLAUDE_PROJECT_DIR = path.join(tmp, 'proj')
const require = createRequire(import.meta.url)
const H = path.dirname(fileURLToPath(import.meta.url))
const { lauf } = require(path.join(H, 'watch.js'))

let fehler = 0
const pruefe = (name, ist, soll) => {
  const ok = soll instanceof RegExp ? soll.test(ist) : ist === soll
  if (!ok) fehler++
  console.log(`${ok ? 'ok  ' : 'FEHLER'} ${name}${ok ? '' : ` (ist: ${JSON.stringify(String(ist).slice(0, 400))})`}`)
}
const C = path.join(tmp, 'proj', '.claude')
const schreibe = (rel, t) => { const p = path.join(C, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t) }
const weg = (rel) => fs.rmSync(path.join(C, rel), { force: true })
// Lange Zeilen (≥ 20 Zeichen) zählen für den Abgleich; kurze wie „# Titel“ nicht.
const zeile = (n) => `Regelzeile ${n} mit genug Text für den Abgleich`
const zeilen = (von, bis) => Array.from({ length: bis - von }, (_, i) => zeile(von + i))
const ein = { session_id: 'w1' }

// Altstand wie vor S4: vier Regeldateien.
schreibe('rules/10-a.md', ['# A', ...zeilen(0, 5)].join('\n') + '\n')
schreibe('rules/20-b.md', ['# B', ...zeilen(10, 15)].join('\n') + '\n')
schreibe('rules/30-c.md', ['# C', ...zeilen(20, 25)].join('\n') + '\n')
schreibe('rules/40-d.md', ['# D', ...zeilen(30, 35)].join('\n') + '\n')
schreibe('rules/50-e.md', ['# E', ...zeilen(40, 45)].join('\n') + '\n')
const start = lauf(ein, 'SessionStart')
pruefe('Start: Wurzel geladen, Blätter nicht', start, /Wurzel in \.claude\/rules\/ gilt ausnahmslos.*Blätter unter \.claude\/baum\/ gelten ebenso, sind aber nicht geladen/s)
pruefe('Start: alter Satz „Die Regeldateien … bereits im Kontext“ weg', /Die Regeldateien in \.claude\/rules\//.test(start), false)

// Austausch gegen Wurzel und Blätter: a ganz in ein Blatt, b auf zwei Blätter verteilt, c zu 4/5 (Grenze), d zu 3/5, e ganz weg.
weg('rules/10-a.md'); weg('rules/20-b.md'); weg('rules/30-c.md'); weg('rules/40-d.md'); weg('rules/50-e.md')
schreibe('rules/00-wurzel.md', '# Wurzel\nKern\n')
schreibe('baum/eins/a.md', ['# Anderer Titel', ...zeilen(0, 5)].join('\n') + '\n')
schreibe('baum/zwei/b1.md', zeilen(10, 12).join('\n') + '\n')
schreibe('baum/zwei/b2.md', ['kurz', ...zeilen(12, 15)].join('\n') + '\n')
schreibe('baum/drei/c.md', [...zeilen(20, 24), 'Regelzeile 24 geändert'].join('\n') + '\n')
schreibe('baum/drei/d.md', zeilen(30, 33).join('\n') + '\n')
const m = lauf(ein, 'UserPromptSubmit')
pruefe('Prompt: a verschoben nach seinem Blatt', m, /Verschoben: rules\/10-a\.md — gilt weiter, verschoben nach \.claude\/baum\/eins\/a\.md\./)
pruefe('Prompt: b verschoben nach beiden Blättern', m, /Verschoben: rules\/20-b\.md — gilt weiter, verschoben nach \.claude\/baum\/zwei\/b1\.md, \.claude\/baum\/zwei\/b2\.md\./)
pruefe('Prompt: c zu 4/5 gilt als verschoben', m, /Verschoben: rules\/30-c\.md — gilt weiter, verschoben nach \.claude\/baum\/drei\/c\.md\./)
pruefe('Prompt: d zu 3/5 gilt nicht als verschoben', m, /Entfernt: rules\/40-d\.md — gilt nicht mehr\./)
pruefe('Prompt: e ohne Ziel gilt nicht mehr', m, /Entfernt: rules\/50-e\.md — gilt nicht mehr\./)
pruefe('Prompt: kein „gilt nicht mehr“ für a, b, c', /rules\/(10-a|20-b|30-c)\.md — gilt nicht mehr/.test(m), false)
pruefe('Prompt: neue Blätter als Zahl, nicht als Liste', m, /5 neue Blätter unter \.claude\/baum\//)
pruefe('Prompt: neue Blätter nicht einzeln aufgezählt', /Blatt "baum\/eins\/a\.md"/.test(m), false)
pruefe('Prompt: neue Wurzel im Volltext', m, /===== rules\/00-wurzel\.md =====\n# Wurzel\nKern/)
pruefe('Prompt: danach still', lauf(ein, 'UserPromptSubmit'), '')

// Geändertes Blatt: eine [Regeländerung]-Zeile mit Pfad.
schreibe('baum/eins/a.md', ['# Anderer Titel', ...zeilen(0, 5), 'Neue Zeile im Blatt'].join('\n') + '\n')
const b = lauf(ein, 'UserPromptSubmit')
pruefe('Blatt geändert: Zeile mit Pfad', b, /^\[Regeländerung\] Blatt \.claude\/baum\/eins\/a\.md wurde geändert/m)
pruefe('Blatt geändert: kein Skill/Slash-Command', /Slash-Command|Skill "/.test(b), false)

// Blatt verschoben in ein anderes Blatt: ebenfalls „verschoben nach“.
weg('baum/drei/d.md')
schreibe('baum/drei/d-neu.md', zeilen(30, 33).join('\n') + '\n')
pruefe('Blatt umbenannt: verschoben', lauf(ein, 'UserPromptSubmit'), /Verschoben: baum\/drei\/d\.md — gilt weiter, verschoben nach \.claude\/baum\/drei\/d-neu\.md\./)

// Alter Wortlaut unbekannt (Zwischenspeicher fehlt): kein falsches „gilt nicht mehr“.
fs.rmSync(path.join(tmp, '.claude', 'hooks', 'state', 'regeltexte'), { recursive: true, force: true })
weg('baum/drei/c.md')
pruefe('Unbekannter Altstand: kein „gilt nicht mehr“', lauf(ein, 'UserPromptSubmit'), /Entfernt: baum\/drei\/c\.md — alter Wortlaut unbekannt; Wurzel und Blätter gelten\./)

// SessionStart nach Änderung: Blätter gezählt, Verschiebung benannt.
const ein2 = { session_id: 'w2' }
schreibe('rules/60-f.md', zeilen(50, 55).join('\n') + '\n')
lauf(ein2, 'SessionStart')
weg('rules/60-f.md')
schreibe('baum/vier/f.md', zeilen(50, 55).join('\n') + '\n')
const s2 = lauf(ein2, 'SessionStart')
pruefe('Start: Verschiebung im Regelstand', s2, /rules\/60-f\.md \(verschoben nach \.claude\/baum\/vier\/f\.md\)/)
pruefe('Start: neues Blatt als Zahl', s2, /1 neues Blatt/)
pruefe('Start: Blätter gezählt (a, b1, b2, d-neu, f)', s2, /5 Blätter unter \.claude\/baum\//)

fs.rmSync(tmp, { recursive: true, force: true })
console.log(fehler ? `watch-test: ${fehler} Fehler` : 'watch-test ok')
process.exit(fehler ? 1 : 0)
