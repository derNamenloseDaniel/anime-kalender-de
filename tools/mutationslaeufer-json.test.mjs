// Test für `--json <datei>` von tools/mutationslaeufer.mjs (N-121). Aufruf: node tools/mutationslaeufer-json.test.mjs [läufer.mjs]
// Kulisse unter os.tmpdir(): Kontrolle, ein roter, ein überlebender Mutant und ein roter Name mit `||` und Umlaut.
// Der Läufer läuft als eigener Prozess (echter Aufrufer, Schalter und Datei), nie ein Baustein allein.
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const hier = dirname(fileURLToPath(import.meta.url))
const laeufer = process.argv[2] ?? join(hier, "mutationslaeufer.mjs")
const ordner = mkdtempSync(join(tmpdir(), "mutlaeufer-json-"))
const knoten = `"${process.execPath}"`

const QUELLE = "export const NEBEN = 5\nexport function f() {\n  return 1\n}\nexport function g() {\n  return 2\n}\n"
writeFileSync(join(ordner, "a.mjs"), QUELLE)
writeFileSync(join(ordner, "gruen.mjs"), "process.exit(0)\n")
writeFileSync(join(ordner, "test.mjs"), 'import { f, g } from "./a.mjs"\nif (f() !== 1 || g() !== 2) process.exit(1)\n')
const TESTS = [`${knoten} gruen.mjs`, `${knoten} test.mjs`]

const liste = [
  { name: "Kontrolle", aenderungen: [] },
  { name: "rot: f gibt 9", datei: "a.mjs", suche: "return 1", ersetze: "return 9", tests: TESTS },
  { name: "überlebt: NEBEN ungeprüft", datei: "a.mjs", suche: "NEBEN = 5", ersetze: "NEBEN = 6", tests: TESTS },
  { name: "Größe a || b: g gibt 3", datei: "a.mjs", suche: "return 2", ersetze: "return 3", tests: TESTS },
]
writeFileSync(join(ordner, "liste.json"), JSON.stringify(liste))

const jsonDatei = join(ordner, "ergebnis.json")
const env = { ...process.env, TMPDIR: ordner, TEMP: ordner, TMP: ordner }
const fahre = (extra) => spawnSync(process.execPath, [laeufer, join(ordner, "liste.json"), "--cwd", ordner, "--timeout", "30", ...extra], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], windowsHide: true, timeout: 120000, env })

try {
  // Ohne den Schalter: Textausgabe und Exit-Code wie bisher (der Überlebende macht Exit 1), keine Datei.
  const ohne = fahre([])
  assert.equal(ohne.status, 1, `Exit ohne --json: ${ohne.stdout}${ohne.stderr}`)
  assert.ok(!existsSync(jsonDatei))
  assert.deepEqual(readdirSync(ordner).filter((n) => n.endsWith(".json")), ["liste.json"], "ohne --json darf keine JSON-Datei entstehen")

  const mit = fahre(["--json", jsonDatei])
  assert.equal(mit.status, 1, `Exit mit --json: ${mit.stdout}${mit.stderr}`)
  assert.ok(mit.stdout.includes("Überlebende: 1 von 3"), mit.stdout)
  const e = JSON.parse(readFileSync(jsonDatei, "utf8"))
  assert.equal(e.length, 4)
  assert.deepEqual(e.map((x) => x.name), liste.map((m) => m.name))
  assert.deepEqual(e.map((x) => x.ergebnis), ["GRÜN", "rot", "GRÜN", "rot"])
  assert.deepEqual(e.map((x) => x.kontrolle), [true, false, false, false])
  // Kontrolle: ohne Datei und Zeile, fährt alle Tests der Liste (beide grün: nichts fängt).
  assert.deepEqual([e[0].datei, e[0].zeile, e[0].faengt], [null, null, []])
  // Roter Mutant: der erste rote Test fängt, der grüne davor nicht; Datei:Zeile der Änderung.
  assert.deepEqual([e[1].datei, e[1].zeile, e[1].faengt], ["a.mjs", 3, [`${knoten} test.mjs`]])
  assert.match(e[1].detail, /Exit 1/)
  // Überlebender: Treffer ja, fangender Test nein.
  assert.deepEqual([e[2].datei, e[2].zeile, e[2].faengt], ["a.mjs", 1, []])
  // Name mit `||`, Umlaut und Leerraum bleibt unverändert.
  assert.deepEqual([e[3].name, e[3].zeile, e[3].faengt], ["Größe a || b: g gibt 3", 6, [`${knoten} test.mjs`]])
  for (const x of e) {
    assert.ok(Number.isInteger(x.dauerMs) && x.dauerMs >= 10 && x.dauerMs < 60000, `dauerMs: ${x.dauerMs}`)
  }
  // Die Kopie ist zurückgesetzt, nichts außer der gewünschten Datei kam hinzu.
  assert.equal(readFileSync(join(ordner, "a.mjs"), "utf8"), QUELLE)
  console.log("mutationslaeufer-json.test: ok")
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
