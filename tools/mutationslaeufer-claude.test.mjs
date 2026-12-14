// Test für die Überspring-Weiche „claude fehlt“ in tools/mutationslaeufer.mjs. Aufruf: node tools/mutationslaeufer-claude.test.mjs [läufer.mjs]
// Anlass: Mod-Mutationslisten prüfen mit `cd .claude/mods/… && claude plugin test`; im GitHub-Runner gibt es kein `claude`, der Grundlauf brach mit
// Exit 127 ab (Lauf 49183964284). Ohne claude im PATH werden diese Tests übersprungen, sichtbar (`::warning::`, `Übersprungen: N`), nie als bestanden.
// Der Läufer läuft als eigener Prozess mit eigenem PATH (leerer Ordner = „claude fehlt“, Ordner mit Attrappe = „claude da“), Kulisse unter os.tmpdir().
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { brauchtClaude, claudeImPfad, laufbareTests } from "./mutationslaeufer.mjs"

// 1. Welche Testbefehle brauchen claude (reine Funktion): Anfang oder nach einem Verkettungszeichen, nie ein Teilwort oder ein Ordnername.
assert.equal(brauchtClaude("cd .claude/mods/arbeitsliste && claude plugin test"), true)
assert.equal(brauchtClaude("claude plugin test"), true)
assert.equal(brauchtClaude("claude"), true)
assert.equal(brauchtClaude("node a.mjs; claude plugin test"), true)
assert.equal(brauchtClaude("node a.mjs || claude plugin test"), true)
assert.equal(brauchtClaude("cd .claude/mods/arbeitsliste && node test.mjs"), false)
assert.equal(brauchtClaude("npx claude-foo test"), false)
assert.equal(brauchtClaude("node a.mjs && claude-foo test"), false)
assert.equal(brauchtClaude("node a.mjs && claudex"), false)
assert.equal(brauchtClaude("echo claude"), false)
assert.equal(brauchtClaude("node tools/claude-global-privat.test.mjs"), false)

// 2. claude im PATH suchen (Datei-Test eingespeist): erster, späterer, kein Treffer, leerer PATH, Windows-Endung.
const nur = (...pfade) => (p) => pfade.includes(p)
assert.equal(claudeImPfad("/a:/b", "linux", nur("/b/claude")), true)
assert.equal(claudeImPfad("/a:/b", "linux", nur("/a/claude")), true)
assert.equal(claudeImPfad("/a:/b", "linux", nur("/c/claude")), false)
assert.equal(claudeImPfad("", "linux", () => true), false)
assert.equal(claudeImPfad("C:\\x;D:\\y", "win32", (p) => p === join("D:\\y", "claude.cmd")), true)
assert.equal(claudeImPfad("/a:/b", "linux", (p) => p.endsWith("claude.cmd")), false)

// 3. laufbareTests: mit claude alles, ohne claude nur Tests ohne claude.
const T = ["cd m && claude plugin test", "node t.mjs"]
assert.deepEqual(laufbareTests(T, true), T)
assert.deepEqual(laufbareTests(T, false), ["node t.mjs"])

// 4. Prozess: Läufer mit PATH ohne und mit claude.
const hier = dirname(fileURLToPath(import.meta.url))
const laeufer = process.argv[2] ?? join(hier, "mutationslaeufer.mjs")
const ordner = mkdtempSync(join(tmpdir(), "mutlaeufer-claude-"))
const knoten = `"${process.execPath}"`
const leer = join(ordner, "pfad-leer")
const mit = join(ordner, "pfad-mit")
mkdirSync(leer)
mkdirSync(mit)
writeFileSync(join(mit, "claude"), "#!/bin/sh\nexit 0\n")
chmodSync(join(mit, "claude"), 0o755)
writeFileSync(join(mit, "claude.cmd"), "@exit /b 0\r\n")

const QUELLE = "export const NEBEN = 5\nexport function f() {\n  return 1\n}\n"
writeFileSync(join(ordner, "a.mjs"), QUELLE)
writeFileSync(join(ordner, "gruen.mjs"), "process.exit(0)\n")
writeFileSync(join(ordner, "test.mjs"), 'import { f } from "./a.mjs"\nif (f() !== 1) process.exit(1)\n')
const CLAUDE = "cd . && claude plugin test"
const liste = [
  { name: "Kontrolle", aenderungen: [] },
  { name: "nur-claude", datei: "a.mjs", suche: "return 1", ersetze: "return 9", tests: [CLAUDE] },
  { name: "gemischt-rot", datei: "a.mjs", suche: "return 1", ersetze: "return 9", tests: [CLAUDE, `${knoten} test.mjs`] },
  { name: "gemischt-gruen", datei: "a.mjs", suche: "NEBEN = 5", ersetze: "NEBEN = 6", tests: [CLAUDE, `${knoten} gruen.mjs`] },
  { name: "ohne-claude-rot", datei: "a.mjs", suche: "return 1", ersetze: "return 9", tests: [`${knoten} test.mjs`] },
]
writeFileSync(join(ordner, "liste.json"), JSON.stringify(liste))

function lauf(pfad, datei = "liste.json") {
  const r = spawnSync(process.execPath, [laeufer, join(ordner, datei), "--cwd", ordner, "--timeout", "20"], {
    encoding: "utf8",
    stdin: "ignore",
    windowsHide: true,
    timeout: 120000,
    env: { ...process.env, PATH: pfad },
  })
  return { exit: r.status, aus: `${r.stdout}${r.stderr}` }
}

try {
  // 4a. claude fehlt: Exit 0 (kein Grundlauf-Abbruch mit 127), zwei Mutanten übersprungen, sichtbar gezählt, nie bestanden/überlebt.
  const ohne = lauf(leer)
  assert.equal(ohne.exit, 0, `Exit ${ohne.exit} statt 0:\n${ohne.aus}`)
  assert.ok(!/Exit 127|not found|Grundlauf ohne Mutation/.test(ohne.aus), `claude wurde trotz fehlendem PATH aufgerufen:\n${ohne.aus}`)
  assert.match(ohne.aus, /^::warning::Mutationsprobe: 2 Mutationen übersprungen \(claude fehlt im PATH\)/m, "Warnzeile mit Anzahl und Grund fehlt")
  assert.match(ohne.aus, /^Übersprungen: 2$/m)
  assert.match(ohne.aus, /^Überlebende: 0 von 2$/m, "übersprungene zählen nicht als geprüft")
  assert.match(ohne.aus, /^übersprungen +nur-claude \(claude fehlt im PATH\)/m)
  assert.match(ohne.aus, /^übersprungen +gemischt-gruen \(1 von 2 Tests ohne claude, Rest grün\)/m, "grüner Rest ohne claude-Test ist übersprungen, nicht überlebt")
  assert.match(ohne.aus, /^rot +gemischt-rot/m, "ein Mutant, den ein übriger Test fängt, bleibt rot")
  assert.match(ohne.aus, /^rot +ohne-claude-rot/m)
  assert.ok(!/^GRÜN +(nur-claude|gemischt-gruen)/m.test(ohne.aus), "übersprungen darf nie als überlebt/bestanden erscheinen")
  assert.match(ohne.aus, /mutationslaeufer: 2 rot, 0 überlebt, .*2 übersprungen \(claude fehlt im PATH, nicht bestanden\)/)
  assert.match(ohne.aus, /^\*\*Übersprungen: 2\*\*/m, "Tabelle (Zusammenfassung) nennt die übersprungenen")
  assert.equal(readFileSync(join(ordner, "a.mjs"), "utf8"), QUELLE, "a.mjs nicht zurückgesetzt")

  // 4b. Liste, die nur claude-Tests hat: Exit 0 mit Warnung, nie „bestanden“.
  writeFileSync(join(ordner, "nur.json"), JSON.stringify(liste.slice(0, 2)))
  const nurClaude = lauf(leer, "nur.json")
  assert.equal(nurClaude.exit, 0, nurClaude.aus)
  assert.match(nurClaude.aus, /^::warning::Mutationsprobe: 1 Mutationen übersprungen/m)
  assert.ok(!/^GRÜN /m.test(nurClaude.aus) && !/^rot /m.test(nurClaude.aus), "keine Mutante darf ein Urteil bekommen")

  // 4b2. Ein Ordner namens claude im PATH ist kein claude.
  const ordnerPfad = join(ordner, "pfad-ordner")
  mkdirSync(join(ordnerPfad, "claude"), { recursive: true })
  const mitOrdner = lauf(ordnerPfad, "nur.json")
  assert.equal(mitOrdner.exit, 0, mitOrdner.aus)
  assert.match(mitOrdner.aus, /^::warning::Mutationsprobe: 1 Mutationen übersprungen/m, "Ordner „claude“ gilt fälschlich als CLI")

  // 4c. Gegenprobe: mit claude im PATH läuft alles wie bisher (kein Überspringen, keine Warnung); die Attrappe ist grün, also überleben beide claude-Mutanten.
  const mitClaude = lauf(mit)
  assert.equal(mitClaude.exit, 1, mitClaude.aus)
  assert.ok(!/::warning::|Übersprungen|übersprungen/.test(mitClaude.aus), `mit claude darf nichts übersprungen werden:\n${mitClaude.aus}`)
  assert.match(mitClaude.aus, /^GRÜN +nur-claude/m)
  assert.match(mitClaude.aus, /^GRÜN +gemischt-gruen/m)
  assert.match(mitClaude.aus, /^Überlebende: 2 von 4$/m)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log("mutationslaeufer-claude.test: ok")
