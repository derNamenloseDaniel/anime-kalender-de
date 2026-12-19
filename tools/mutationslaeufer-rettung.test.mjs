// Test für die Rettungskopien des Mutationsläufers (tools/mutationslaeufer-rest.mjs, tools/mutationslaeufer.mjs). Aufruf: node tools/mutationslaeufer-rettung.test.mjs [läufer.mjs]
// N-735 (Befund N-702): Änderungen, die jemand WÄHREND des Laufs an Dateien macht, setzt der Läufer nie ohne Kopie zurück.
// Aus tools/mutationslaeufer.test.mjs ausgelagert (Dateigrenze); Wegwerf-Dateien unter os.tmpdir(), der Läufer läuft als eigener Prozess.
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { rettePfad, rettePfadFremd } from "./mutationslaeufer-rest.mjs"

const hier = dirname(fileURLToPath(import.meta.url))
const laeufer = process.argv[2] ?? join(hier, "mutationslaeufer.mjs")
const ordner = mkdtempSync(join(tmpdir(), "mutlaeufer-rettung-test-"))
const knoten = `"${process.execPath}"`

{
  const kopien = join(ordner, "rettung-unit")
  const Buf = (t) => Buffer.from(t)
  const lesen = (p) => readFileSync(p, "utf8")
  const gleich = rettePfad("t/b.test.mjs", Buf("x"), Buf("x"), kopien)
  assert.equal(gleich, null, "unveränderte Datei: keine Kopie")
  assert.equal(rettePfad("t/gone.mjs", null, Buf("x"), kopien), null, "gelöschte Datei: nichts zu retten")
  assert.equal(existsSync(kopien), false, "ohne Fund wird kein Ordner angelegt")
  const k1 = rettePfad("t/b.test.mjs", Buf("neu"), Buf("alt"), kopien)
  const k2 = rettePfad("t/c.test.mjs", Buf("neu2"), undefined, kopien)
  assert.deepEqual([lesen(k1), lesen(k2)], ["neu", "neu2"], "geänderte und neue Datei: Inhalt gerettet")
  assert.notEqual(k1, k2)
  assert.equal(rettePfad("a/x.mjs", Buf("1"), undefined, kopien) === rettePfad("b/x.mjs", Buf("2"), undefined, kopien), false, "gleicher Dateiname in zwei Ordnern: zwei Kopien")
  // Rückspiel des Originals: nur ein Inhalt, der weder Mutant noch Original ist, wird gerettet.
  const ziel = join(ordner, "rueck.mjs")
  const eigener = join(tmpdir(), `mutlauf-verworfen-${process.pid}`)
  rmSync(eigener, { recursive: true, force: true })
  writeFileSync(ziel, "Mutant")
  rettePfadFremd(ziel, Buf("Original"), "Mutant")
  writeFileSync(ziel, "Original")
  rettePfadFremd(ziel, Buf("Original"), "Mutant")
  assert.equal(existsSync(eigener), false, "Mutant oder Original: keine Kopie")
  writeFileSync(ziel, "Mutant plus Edit von Hand")
  rettePfadFremd(ziel, Buf("Original"), "Mutant")
  assert.deepEqual(readdirSync(eigener).map((n) => lesen(join(eigener, n))), ["Mutant plus Edit von Hand"], "fremde Änderung an der Zieldatei: Kopie")
  rmSync(eigener, { recursive: true, force: true })

  // Ende zu Ende: der Test-Befehl ändert mitten im Lauf eine vorab geänderte Testdatei und legt eine neue an (wie ein Bauer von Hand).
  const repo = mkdtempSync(join(tmpdir(), "mutlaeufer-rettung-"))
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: repo, stdio: "ignore", timeout: 60000, windowsHide: true })
  writeFileSync(join(repo, "a.mjs"), "export const f = () => 1\n")
  writeFileSync(join(repo, "b.test.mjs"), "// eingecheckt\n")
  writeFileSync(join(repo, "test.mjs"), `import { appendFileSync, writeFileSync } from "node:fs"
import { f } from "./a.mjs"
if (f() === 2) { appendFileSync("b.test.mjs", "// Edit mitten im Lauf\\n"); writeFileSync("c-neu.mjs", "// neu mitten im Lauf\\n"); appendFileSync("a.mjs", "// Edit an der mutierten Datei\\n") }
process.exit(f() === 2 ? 1 : 0)
`)
  git("init", "-q")
  git("add", "-A")
  git("commit", "-q", "-m", "stand")
  writeFileSync(join(repo, "b.test.mjs"), "// eingecheckt\n// uncommittete Test-Edit vor dem Lauf\n")
  const rettung2 = join(ordner, "rettung-e2e")
  mkdirSync(rettung2)
  const listeDatei = join(ordner, "rettung-liste.json")
  writeFileSync(listeDatei, JSON.stringify([{ name: "m2", datei: "a.mjs", suche: "() => 1", ersetze: "() => 2" }, { name: "m3", datei: "a.mjs", suche: "() => 1", ersetze: "() => 3" }]))
  const r = spawnSync(process.execPath, [laeufer, listeDatei, "--cwd", repo, "--timeout", "30", "--test", `${knoten} test.mjs`], { encoding: "utf8", stdin: "ignore", windowsHide: true, timeout: 120000, env: { ...process.env, TMPDIR: rettung2, TEMP: rettung2, TMP: rettung2 } })
  const aus = r.stdout + r.stderr
  assert.equal(r.status, 1, `Schreiber im Arbeitsbaum bleibt ein Fehler des Laufs\n${aus}`)
  assert.equal(readFileSync(join(repo, "b.test.mjs"), "utf8"), "// eingecheckt\n// uncommittete Test-Edit vor dem Lauf\n", "Stand vor dem Lauf bleibt: die uncommittete Änderung ist nicht verloren")
  assert.equal(existsSync(join(repo, "c-neu.mjs")), false, "neue Datei zurückgesetzt wie bisher")
  assert.equal(readFileSync(join(repo, "a.mjs"), "utf8"), "export const f = () => 1\n")
  const dir = readdirSync(rettung2).find((n) => n.startsWith("mutlauf-verworfen-"))
  assert.ok(dir, `keine Rettungskopie\n${aus}`)
  const inhalte = readdirSync(join(rettung2, dir)).map((n) => readFileSync(join(rettung2, dir, n), "utf8")).sort()
  assert.deepEqual(inhalte, ["// eingecheckt\n// uncommittete Test-Edit vor dem Lauf\n// Edit mitten im Lauf\n", "// neu mitten im Lauf\n", "export const f = () => 2\n// Edit an der mutierten Datei\n"].sort(), "die verworfenen Inhalte liegen als Kopie vor")
  assert.match(aus, /b\.test\.mjs wurde während des Laufs verändert; der Inhalt ist nach .* gerettet/)
  rmSync(repo, { recursive: true, force: true })
}

// Die Mutationsprobe kopiert nur die Läuferdatei (mutationsprobe.yml): allein im Ordner läuft sie weiter, ein kaputtes Nachbarmodul bricht sie ab.
{
  const arbeit = join(ordner, "probe-arbeit")
  mkdirSync(arbeit)
  writeFileSync(join(arbeit, "a.mjs"), "export const x = 1\n")
  writeFileSync(join(arbeit, "t.mjs"), 'import { readFileSync } from "node:fs"\nprocess.exit(readFileSync("a.mjs", "utf8").includes("= 1") ? 0 : 1)\n')
  const liste = join(ordner, "probe-liste.json")
  writeFileSync(liste, JSON.stringify([{ name: "p", datei: "a.mjs", suche: "= 1", ersetze: "= 2" }]))
  const fahre = (ordnerLaeufer) => spawnSync(process.execPath, [join(ordnerLaeufer, "mutationslaeufer.mjs"), liste, "--cwd", arbeit, "--timeout", "30", "--test", `${knoten} t.mjs`], { encoding: "utf8", stdin: "ignore", windowsHide: true, timeout: 120000 })
  const allein = join(ordner, "probe-allein")
  mkdirSync(allein)
  writeFileSync(join(allein, "mutationslaeufer.mjs"), readFileSync(laeufer))
  const r1 = fahre(allein)
  assert.equal(r1.status, 0, `Läufer allein (ohne Nachbarmodul) läuft nicht\n${r1.stdout}${r1.stderr}`)
  assert.match(r1.stdout, /1 gesamt/)
  const kaputt = join(ordner, "probe-kaputt")
  mkdirSync(kaputt)
  writeFileSync(join(kaputt, "mutationslaeufer.mjs"), readFileSync(laeufer))
  writeFileSync(join(kaputt, "mutationslaeufer-rest.mjs"), "export const x = (\n")
  const r2 = fahre(kaputt)
  assert.notEqual(r2.status, 0, "ein kaputtes Nachbarmodul darf nicht still übergangen werden")
  assert.match(r2.stderr, /SyntaxError/)
}

rmSync(ordner, { recursive: true, force: true })
console.log("mutationslaeufer-rettung.test: ok")
