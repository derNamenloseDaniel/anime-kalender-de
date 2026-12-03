// Test: node .claude/hooks/agenten-grenze-test.mjs
// Parallelstart (15.11.2026): fünf Hook-Prozesse gleichzeitig, ohne Agentendatei, dürfen genau 2 Starts durchlassen.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const hook = path.join(path.dirname(fileURLToPath(import.meta.url)), 'agenten-grenze.js')
const { pruefe } = createRequire(import.meta.url)(hook)
// Die Grenze hängt von der Umgebung ab (Cloud 5, lokal 2): die Abschnitte 1–8 laufen lokal, Abschnitt 9 in der Cloud.
const REMOTE_VORHER = process.env.CLAUDE_CODE_REMOTE
delete process.env.CLAUDE_CODE_REMOTE
let fehler = 0
const pruef = (name, ok) => { if (!ok) { fehler++; console.log('ROT', name) } else console.log('ok ', name) }

const neueSitzung = () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'grenze-'))
  fs.mkdirSync(path.join(tmp, 'sitzung', 'subagents'), { recursive: true })
  return { transcript: path.join(tmp, 'sitzung.jsonl'), sub: path.join(tmp, 'sitzung', 'subagents'), plaetze: path.join(tmp, 'sitzung', 'agent-plaetze') }
}
const eingabe = (s, typ, prompt = 'Auftrag\nLokal nötig: Edge-Login im Test') => ({ transcript_path: s.transcript, tool_input: { subagent_type: typ, description: 'x', prompt } })

const lauf = (input) => new Promise((resolve) => {
  const k = spawn(process.execPath, [hook], { stdio: ['pipe', 'pipe', 'inherit'] })
  let aus = ''
  k.stdout.on('data', (d) => (aus += d))
  k.on('close', (code) => resolve({ code, verweigert: aus.includes('"deny"') }))
  k.stdin.end(JSON.stringify(input))
})
const parallel = (s, typ, n) => Promise.all(Array.from({ length: n }, () => lauf(eingabe(s, typ))))

// 1) Fünf gleichzeitige Bauer: genau 2 erlaubt, 3 verweigert (mehrfach wiederholt wegen des Rennens).
for (let runde = 0; runde < 10; runde++) {
  const s = neueSitzung()
  const r = await parallel(s, 'bauer', 5)
  const erlaubt = r.filter((x) => x.code === 0 && !x.verweigert).length
  pruef(`Runde ${runde}: 5 parallele Bauer → 2 erlaubt, 3 verweigert`, erlaubt === 2 && r.filter((x) => x.verweigert).length === 3)
}

// 2) Fünf parallele Prüfer: alle erlaubt, keine Platzdatei.
{
  const s = neueSitzung()
  const r = await parallel(s, 'pruefer', 5)
  pruef('5 parallele Prüfer → alle erlaubt', r.every((x) => !x.verweigert))
  pruef('Prüfer belegen keine Plätze', !fs.existsSync(s.plaetze) || fs.readdirSync(s.plaetze).length === 0)
}

// 3) Verfall: Plätze älter als 120 s zählen nicht mehr.
{
  const s = neueSitzung()
  const t0 = 1_000_000_000_000
  pruef('Start 1 erlaubt', pruefe(eingabe(s, 'bauer'), t0) === null)
  pruef('Start 2 erlaubt', pruefe(eingabe(s, 'bauer'), t0) === null)
  pruef('Start 3 nach 119 s verweigert', pruefe(eingabe(s, 'bauer'), t0 + 119_000) !== null)
  pruef('Start 3 nach 121 s erlaubt (Reservierung verfallen)', pruefe(eingabe(s, 'bauer'), t0 + 121_000) === null)
}

// 4) Ersetzung: echte Agentendatei ersetzt die Reservierung, kein Doppelzählen (2 laufend + 2 Reservierungen = 2, nicht 4).
{
  const s = neueSitzung()
  const jetzt = Date.now()
  pruef('Start 1', pruefe(eingabe(s, 'bauer'), jetzt) === null)
  pruef('Start 2', pruefe(eingabe(s, 'bauer'), jetzt) === null)
  await new Promise((r) => setTimeout(r, 20))
  for (const id of ['a', 'b']) {
    fs.writeFileSync(path.join(s.sub, `agent-${id}.jsonl`), JSON.stringify({ type: 'assistant', message: { stop_reason: 'tool_use' } }) + '\n')
    fs.writeFileSync(path.join(s.sub, `agent-${id}.meta.json`), JSON.stringify({ agentType: 'bauer', description: id }))
  }
  pruef('2 laufen, Reservierungen ersetzt → 3. verweigert', pruefe(eingabe(s, 'bauer'), jetzt + 1000) !== null)
  pruef('Platzdateien nach Ersetzung entfernt', fs.readdirSync(s.plaetze).length === 0)
  // Einer fertig → ein Platz frei, und die Ersetzung hat keinen Geist hinterlassen.
  fs.writeFileSync(path.join(s.sub, 'agent-a.meta.json'), JSON.stringify({ agentType: 'bauer', description: 'a', finished: true }))
  pruef('einer fertig → neuer Start erlaubt', pruefe(eingabe(s, 'bauer'), jetzt + 2000) === null)
}

// 5) Leere Platzdatei (Leser sieht sie zwischen Anlegen und Schreiben): gilt als belegt und frisch, wird nicht gelöscht.
{
  const s = neueSitzung()
  fs.mkdirSync(s.plaetze, { recursive: true })
  fs.writeFileSync(path.join(s.plaetze, 'platz-0'), '')
  await new Promise((r) => setTimeout(r, 20))
  fs.writeFileSync(path.join(s.sub, 'agent-p.jsonl'), '{}\n') // jüngere Agentendatei würde einen "uralten" Platz sofort ersetzen
  fs.writeFileSync(path.join(s.sub, 'agent-p.meta.json'), JSON.stringify({ agentType: 'pruefer' }))
  pruef('Start 1 erlaubt (Platz 0 leer belegt, Platz 1 frei)', pruefe(eingabe(s, 'bauer'), Date.now()) === null)
  pruef('Start 2 verweigert (leere Platzdatei zählt)', pruefe(eingabe(s, 'bauer'), Date.now()) !== null)
  pruef('leere Platzdatei bleibt bestehen', fs.existsSync(path.join(s.plaetze, 'platz-0')))
  pruef('keine Temp-Dateien übrig', fs.readdirSync(s.plaetze).every((d) => d.startsWith('platz-')))
}

// 6) Prüfer-Agentendatei nach der Reservierung ersetzt den Platz nicht (3. Start bleibt verweigert).
{
  const s = neueSitzung()
  const jetzt = Date.now()
  pruefe(eingabe(s, 'bauer'), jetzt)
  pruefe(eingabe(s, 'bauer'), jetzt)
  await new Promise((r) => setTimeout(r, 20))
  fs.writeFileSync(path.join(s.sub, 'agent-p.jsonl'), JSON.stringify({ type: 'assistant', message: { stop_reason: 'tool_use' } }) + '\n')
  fs.writeFileSync(path.join(s.sub, 'agent-p.meta.json'), JSON.stringify({ agentType: 'pruefer', description: 'p' }))
  pruef('Prüferdatei ersetzt keinen Bauer-Platz → 3. Start verweigert', pruefe(eingabe(s, 'bauer'), jetzt + 1000) !== null)
}

// 7) Remote zuerst (21.11.2026): schwere Typen lokal nur mit „Lokal nötig: <Grund>“, ohne Zeile kein Platz belegt.
{
  const s = neueSitzung()
  const vorher = process.env.CLAUDE_CODE_REMOTE
  delete process.env.CLAUDE_CODE_REMOTE
  const jetzt = Date.now()
  const ohne = pruefe(eingabe(s, 'bauer', 'Baue X und öffne einen PR'), jetzt)
  pruef('Bauer ohne „Lokal nötig:“ → verweigert mit Remote-Hinweis', ohne !== null && ohne.includes('Remote zuerst'))
  pruef('verweigerter Start belegt keinen Platz', !fs.existsSync(s.plaetze) || fs.readdirSync(s.plaetze).length === 0)
  pruef('leerer Grund → verweigert', pruefe(eingabe(s, 'general-purpose', 'Lokal nötig: '), jetzt) !== null)
  pruef('leerer Grund mit Folgezeile → verweigert', pruefe(eingabe(s, 'general-purpose', 'Lokal nötig:\nBaue X und öffne einen PR'), jetzt) !== null)
  pruef('Zeile mitten im Auftrag → erlaubt', pruefe(eingabe(neueSitzung(), 'analyst', 'Miss Y.\nLokal nötig: Meldungskopie liegt nur lokal\nDanach Bericht.'), jetzt) === null)
  pruef('Explore ohne Zeile → erlaubt', pruefe(eingabe(neueSitzung(), 'Explore', 'Suche Z'), jetzt) === null)
  pruef('isolation remote ohne Zeile → erlaubt', pruefe({ transcript_path: neueSitzung().transcript, tool_input: { subagent_type: 'bauer', prompt: 'X', isolation: 'remote' } }, jetzt) === null)
  process.env.CLAUDE_CODE_REMOTE = 'true'
  pruef('in der Cloud ohne Zeile → erlaubt', pruefe(eingabe(neueSitzung(), 'bauer', 'Baue X'), jetzt) === null)
  if (vorher === undefined) delete process.env.CLAUDE_CODE_REMOTE
  else process.env.CLAUDE_CODE_REMOTE = vorher
}

// 8) Neustart (24.11.2026): Transkript vor dem Rechnerstart geschrieben = Agent tot, zählt nicht; danach geschrieben zählt.
{
  const { laufendeAgenten } = createRequire(import.meta.url)(hook)
  const s = neueSitzung()
  const jetzt = Date.now()
  const schreibe = (id, vorSekunden) => {
    const d = path.join(s.sub, `agent-${id}.jsonl`)
    fs.writeFileSync(d, JSON.stringify({ type: 'assistant', message: { stop_reason: 'end_turn' } }) + '\n')
    fs.writeFileSync(path.join(s.sub, `agent-${id}.meta.json`), JSON.stringify({ agentType: 'bauer', description: id }))
    const t = (jetzt - vorSekunden * 1000) / 1000
    fs.utimesSync(d, t, t)
  }
  schreibe('vor', 600) // vor 10 min geschrieben
  schreibe('nach', 120) // vor 2 min geschrieben
  const ids = (uptimeS) => laufendeAgenten(s.sub, jetzt, uptimeS).map((a) => a.id).sort().join(',')
  pruef('Rechner seit 5 min an: Datei von vor 10 min tot, von vor 2 min lebt', ids(300) === 'nach')
  pruef('Rechner seit 1 Tag an: beide zählen (wartender Agent bleibt)', ids(86400) === 'nach,vor')
}

// 9) Cloud (CLAUDE_CODE_REMOTE=true): 6 Starts → 5 erlaubt, 1 verweigert; lokal bleibt es bei 2 (3. verweigert).
{
  const starts = (n) => { const s = neueSitzung(); return Array.from({ length: n }, () => pruefe(eingabe(s, 'bauer'), Date.now())) }
  process.env.CLAUDE_CODE_REMOTE = 'true'
  const cloud = starts(6)
  pruef('Cloud: 6 Starts → 5 erlaubt', cloud.filter((x) => x === null).length === 5)
  pruef('Cloud: 6. Start verweigert, Hinweis nennt 5 von 5', cloud[5] !== null && cloud[5].includes('5 von 5 in der Cloud'))
  delete process.env.CLAUDE_CODE_REMOTE
  const lokal = starts(3)
  pruef('Lokal: 2 erlaubt, 3. verweigert', lokal[0] === null && lokal[1] === null && lokal[2] !== null)
  pruef('Lokal: Hinweis nennt 2 von 2 lokal', lokal[2] !== null && lokal[2].includes('2 von 2 lokal'))
}
if (REMOTE_VORHER !== undefined) process.env.CLAUDE_CODE_REMOTE = REMOTE_VORHER

console.log(fehler ? `${fehler} ROT` : 'agenten-grenze-test: alles grün (10 Parallelrunden, Prüfer, Verfall, Ersetzung, Remote zuerst, Neustart, Cloud-Grenze)')
process.exit(fehler ? 1 : 0)
