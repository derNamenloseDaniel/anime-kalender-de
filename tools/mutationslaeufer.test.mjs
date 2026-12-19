// Test für tools/mutationslaeufer.mjs. Aufruf: node tools/mutationslaeufer.test.mjs [läufer.mjs]
// Wegwerf-Dateien unter os.tmpdir(); der Läufer ist als eigener Prozess aufgerufen (Exit-Code, Zurücksetzen).
import assert from "node:assert/strict"
import { execFileSync, spawn, spawnSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { createHash } from "node:crypto"
import { basename, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { ausfuehrbareTests, baumZuruecksetzen, datenZuruecksetzen, kontrolleVerdaechtig, leseBaumStand, probiereTests, leseDatenStand, relativZuCwd, normalisiereListe, veraenderteDaten, beiSignal, laufTest, normalisierePfad, planeMutant, raeumeVerwaisteTmp, registriereSignale, schlusszeile, SIGNALE, spieleOriginaleZurueck, ueberlebendeZeile } from "./mutationslaeufer.mjs"
import { beurteileRest, raeumeFragmente, rettePfad, rettePfadFremd, stelleRestWieder } from "./mutationslaeufer-rest.mjs"

const hier = dirname(fileURLToPath(import.meta.url))
const laeufer = process.argv[2] ?? join(hier, "mutationslaeufer.mjs")
const ordner = mkdtempSync(join(tmpdir(), "mutlaeufer-test-"))
const knoten = `"${process.execPath}"`
// Jeder Läufer-Aufruf dieses Tests bekommt eine eigene Wurzel für Wegwerf-Ordner: /tmp bleibt unberührt, und "nichts übrig" ist prüfbar.
const tmpWurzel = join(ordner, "lauf-tmp")
mkdirSync(tmpWurzel)
const laeuferEnv = { ...process.env, TMPDIR: tmpWurzel, TEMP: tmpWurzel, TMP: tmpWurzel }

// BOM, CRLF, Umlaut und doppelte Zeile: bytegleiches Zurücksetzen, n-tes Vorkommen, mehrzeilig.
const A = "\uFEFFexport const A = 1 // Größe\r\nexport function f() {\r\n  return 1\r\n}\r\nexport function g() {\r\n  return 1\r\n}\r\n"
const B = "export const B = 1\n"
const TEST = `import { A, g } from "./a.mjs"
import { B } from "./b.mjs"
import * as a from "./a.mjs"
if (g() !== 1) process.exit(1)
if (A === 0 && B === 0) process.exit(1)
if (a.ENDE) process.exit(1)
`
const TEST_F = 'import { f } from "./a.mjs"\nif (f() !== 1) process.exit(1)\n'
writeFileSync(join(ordner, "test.mjs"), TEST)
writeFileSync(join(ordner, "test-f.mjs"), TEST_F)
const dateien = { "a.mjs": A, "b.mjs": B }
for (const [n, t] of Object.entries(dateien)) writeFileSync(join(ordner, n), t)

function lauf(mutanten, extra = [], tests = [`${knoten} test.mjs`]) {
  const liste = join(ordner, "m.json")
  writeFileSync(liste, JSON.stringify(mutanten))
  const args = [laeufer, liste, "--cwd", ordner, "--timeout", "20", ...tests.flatMap((t) => ["--test", t]), ...extra]
  const r = spawnSync(process.execPath, args, { encoding: "utf8", stdin: "ignore", windowsHide: true, env: laeuferEnv })
  return { exit: r.status, aus: r.stdout + r.stderr }
}

function unversehrt() {
  for (const [n, t] of Object.entries(dateien)) {
    assert.equal(readFileSync(join(ordner, n), "utf8"), t, `${n} nicht zurückgesetzt`)
    assert.ok(!existsSync(join(ordner, `${n}.mutlauf-orig`)), `${n}: Sicherungskopie übrig`)
    assert.ok(!existsSync(join(ordner, `${n}.mutlauf-marke`)), `${n}: Marke übrig`)
  }
}

const zeile = (aus, name) => aus.split("\n").find((z) => z.includes(name) && !z.startsWith("--- ")) ?? ""
const urteilVon = (aus, name) => zeile(aus, name).split(/\s+/)[0]
const mut = [
  { name: "plain", datei: "a.mjs", suche: "return 1\r\n}\r\nexport function g", ersetze: "return 2\r\n}\r\nexport function g" },
  { name: "mehrzeilig", datei: "a.mjs", suche: "export function g() {\n  return 1\n}", ersetze: "export function g() {\n  return 2\n}" },
  { name: "zweites", datei: "a.mjs", suche: "return 1", ersetze: "return 2", zeile: 6, nr: 1 },
  { name: "zeile6", datei: "a.mjs", suche: "return 1", ersetze: "return 2", zeile: 6 },
  { name: "zeile3-g-egal", datei: "a.mjs", suche: "return 1", ersetze: "return 2", zeile: 3 },
  { name: "doppelt", datei: "a.mjs", suche: "return 1", ersetze: "return 2" },
  { name: "fehlt", datei: "a.mjs", suche: "gibt es nicht", ersetze: "x" },
  { name: "nr3", datei: "a.mjs", suche: "return 1", ersetze: "return 2", zeile: 6, nr: 3 },
  { name: "nichts", datei: "a.mjs", suche: "return 1", ersetze: "return 1", zeile: 3, nr: 1 },
  { name: "nur-A", datei: "a.mjs", suche: "A = 1", ersetze: "A = 0" },
  { name: "nur-B", datei: "b.mjs", suche: "B = 1", ersetze: "B = 0" },
  { name: "beide", aenderungen: [{ datei: "a.mjs", suche: "A = 1", ersetze: "A = 0" }, { datei: "b.mjs", suche: "B = 1", ersetze: "B = 0" }] },
  { name: "anhang", datei: "a.mjs", suche: "@ENDE", ersetze: "export const ENDE = 1" },
  { name: "Kontrolle", aenderungen: [] },
  { name: "nr-ohne-zeile", datei: "a.mjs", suche: "return 1", ersetze: "return 2", nr: 2 },
]

// 1. Urteile je Form; Exit 1, weil es Überlebende gibt.
const r1 = lauf(mut)
assert.equal(r1.exit, 1, r1.aus)
const erwartet = {
  plain: "GRÜN", // f() wird vom Test nur über test-f geprüft, hier unentdeckt
  mehrzeilig: "rot",
  zweites: "rot",
  zeile6: "rot",
  "zeile3-g-egal": "GRÜN",
  doppelt: "mehrdeutig",
  fehlt: "nicht",
  nr3: "nicht",
  nichts: "wirkungslos",
  "nur-A": "GRÜN",
  "nur-B": "GRÜN",
  beide: "rot",
  anhang: "rot",
  Kontrolle: "GRÜN",
  "nr-ohne-zeile": "mehrdeutig", // nr zählt nur mit zeile: ein verrutschtes Zählen träfe still die falsche Stelle
}
for (const [name, urteil] of Object.entries(erwartet)) assert.equal(urteilVon(r1.aus, name), urteil, `${name}: ${zeile(r1.aus, name)}`)
assert.match(r1.aus, /mutationslaeufer: 5 rot, 4 überlebt, 2 Anker nicht gefunden, 2 mehrdeutig, 1 wirkungslos, 15 gesamt/)
assert.equal(schlusszeile([{ urteil: "nicht gefunden" }, { urteil: "GRÜN", kontrolle: true }, { urteil: "rot" }]), "mutationslaeufer: 1 rot, 0 überlebt, 1 Anker nicht gefunden, 0 mehrdeutig, 0 wirkungslos, 3 gesamt")
const ungleich = [..."rrr"].map(() => ({ urteil: "rot" })).concat({ urteil: "GRÜN", kontrolle: true }, { urteil: "GRÜN" }, { urteil: "nicht gefunden" }, [1, 2, 3].map(() => ({ urteil: "mehrdeutig" })), [1, 2].map(() => ({ urteil: "wirkungslos" })))
assert.equal(schlusszeile(ungleich.flat()), "mutationslaeufer: 3 rot, 1 überlebt, 1 Anker nicht gefunden, 3 mehrdeutig, 2 wirkungslos, 11 gesamt")
assert.equal(ueberlebendeZeile(ungleich.flat()), "Überlebende: 1 von 10", "maschinenlesbare Zeile: Überlebende von allen echten Mutanten")
assert.equal(ueberlebendeZeile([{ urteil: "GRÜN", kontrolle: true }, { urteil: "rot" }]), "Überlebende: 0 von 1", "Kontrollen zählen nicht")
unversehrt()

// 2. Alle rot (und Kontrolle grün): Exit 0; Test je Mutant überschreibt --test.
const gut = [mut[1], mut[2], mut[11], { ...mut[0], name: "plain-mit-test-f", tests: [`${knoten} test-f.mjs`] }, mut[13]]
const r2 = lauf(gut)
assert.equal(r2.exit, 0, r2.aus)
assert.match(zeile(r2.aus, "plain-mit-test-f"), /^rot/)
unversehrt()

// 3. Log: Diff mit Datei:Zeile, Tabelle für den PR, Test des Fängers.
const logOrdner = join(ordner, "log")
const r3 = lauf([mut[2], mut[11]], ["--log", logOrdner])
assert.equal(r3.exit, 0, r3.aus)
// Konsole: Diff je Mutant steht vor dessen Urteilszeile; der wirkungslose Mutant zeigt seinen Diff und bleibt unbrauchbar.
assert.match(r3.aus, /--- zweites\n@@ a\.mjs:6\n- return 1\n\+ return 2\n(rot|GRÜN)\s+zweites/)
assert.match(r3.aus, /--- beide\n@@ a\.mjs:1\n[^]*@@ b\.mjs:1\n[^]*\nrot\s+beide/)
const rNichts = lauf([mut.find((x) => x.name === "nichts")])
assert.equal(rNichts.exit, 1, rNichts.aus)
assert.match(rNichts.aus, /--- nichts\n@@ a\.mjs:\d+\n- (.+)\n\+ \1\nwirkungslos/)
unversehrt()
const dateienLog = readdirSync(logOrdner).sort()
assert.deepEqual(dateienLog, ["01-zweites.diff", "01-zweites.log", "02-beide.diff", "02-beide.log", "tabelle.md"])
assert.match(readFileSync(join(logOrdner, "01-zweites.diff"), "utf8"), /^@@ a\.mjs:6\n- return 1\n\+ return 2\n$/)
assert.match(readFileSync(join(logOrdner, "02-beide.diff"), "utf8"), /@@ a\.mjs:1[\s\S]*@@ b\.mjs:1/)
const md = readFileSync(join(logOrdner, "tabelle.md"), "utf8")
assert.match(md, /\| 2 \| beide \| a\.mjs, b\.mjs \| rot \(Exit 1\) \| .*test\.mjs/)
unversehrt()

// 4. Rest eines toten Laufs (SIGKILL): Sicherung = Original, Marke = {PID, Hash des Mutanten}. Der nächste Start spielt nur zurück, wenn
// die Datei nachweislich der Mutant (oder das Original) ist; sonst verweigert er mit Exit 2 und überschreibt nichts.
const toteP = spawnSync(process.execPath, ["-e", "0"], { timeout: 20_000 })
const totePid = toteP.pid // beendet, PID lebt nicht mehr
const sha = (t) => createHash("sha256").update(Buffer.from(t)).digest("hex")
const rest4 = (name, original, aktuell, marke) => {
  writeFileSync(join(ordner, `${name}.mutlauf-orig`), original)
  writeFileSync(join(ordner, name), aktuell)
  if (marke) writeFileSync(join(ordner, `${name}.mutlauf-marke`), JSON.stringify(marke))
}
const raeume = () => {
  for (const [n, t] of Object.entries(dateien)) {
    writeFileSync(join(ordner, n), t)
    for (const ende of [".mutlauf-orig", ".mutlauf-marke"]) rmSync(join(ordner, n + ende), { force: true })
  }
}
const BMUT = "export const B = 0 // Rest eines toten Laufs\n"
// Mutant: Datei = Mutant laut Marke (b.mjs und a.mjs je ein Fall).
rest4("b.mjs", B, BMUT, { pid: totePid, mutant: sha(BMUT) })
const r4 = lauf([mut[10]])
assert.equal(r4.exit, 1, r4.aus)
assert.match(r4.aus, /Rest eines abgebrochenen Laufs, .*b\.mjs aus der Sicherung bereinigt/)
assert.equal(urteilVon(r4.aus, "nur-B"), "GRÜN", "nach dem Zurückspielen läuft der Mutant gegen das Original")
unversehrt()
const AMUT = A.replace("A = 1", "A = 0")
rest4("a.mjs", A, AMUT, { pid: totePid, mutant: sha(AMUT) })
const r4a = lauf([mut[1]])
assert.equal(r4a.exit, 0, r4a.aus)
assert.match(r4a.aus, /a\.mjs aus der Sicherung bereinigt/)
unversehrt()
// Datei unversehrt (Abbruch vor dem ersten Mutanten): bleibt, wie sie ist; zweiter Fall mit anderer Datei.
rest4("a.mjs", A, A, { pid: totePid, mutant: null })
const r4b = lauf([mut[1]])
assert.equal(r4b.exit, 0, r4b.aus)
assert.match(r4b.aus, /a\.mjs aus der Sicherung bereinigt/)
unversehrt()
rest4("b.mjs", B, B, { pid: totePid, mutant: sha(BMUT) })
assert.equal(lauf([mut[10]]).exit, 1)
unversehrt()
const r4c = lauf([mut[1]])
assert.doesNotMatch(r4c.aus, /Rest eines abgebrochenen Laufs/, "normaler Lauf ohne Rest meldet nichts")
unversehrt()

// 4v. Veraltete Sicherung (nach git checkout/Handarbeit): Datei ist weder Original noch Mutant → Exit 2, nichts überschrieben, Sicherung bleibt.
for (const [name, original, neu] of [["a.mjs", A, `${A}// neue Handarbeit\n`], ["b.mjs", B, "export const B = 7 // neue Handarbeit\n"]]) {
  rest4(name, original, neu, { pid: totePid, mutant: sha("ganz anderer Mutant") })
  const veraltet = lauf([name === "a.mjs" ? mut[1] : mut[10]])
  assert.equal(veraltet.exit, 2, veraltet.aus)
  assert.match(veraltet.aus, /weder das Original noch der zuletzt eingespielte Mutant/, veraltet.aus)
  assert.equal(readFileSync(join(ordner, name), "utf8"), neu, `${name}: neue Arbeit wurde überschrieben`)
  assert.equal(readFileSync(join(ordner, `${name}.mutlauf-orig`), "utf8"), original, `${name}: Sicherung muss bleiben`)
  raeume()
}
// 4o. Sicherung ohne Marke (fremder Ursprung): verweigert, zwei Fälle.
for (const [name, original, neu] of [["a.mjs", A, AMUT], ["b.mjs", B, BMUT]]) {
  rest4(name, original, neu, null)
  const ohne = lauf([name === "a.mjs" ? mut[1] : mut[10]])
  assert.equal(ohne.exit, 2, ohne.aus)
  assert.match(ohne.aus, /keine lesbare Marke/, ohne.aus)
  assert.equal(readFileSync(join(ordner, name), "utf8"), neu)
  raeume()
}
// 4l. Der Schreiber lebt noch (PID der Marke läuft): verweigert, auch wenn die Datei der Mutant ist, und auch wenn sie das Original ist.
const lebender = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"], { stdio: "ignore", timeout: 120_000 })
for (const [name, original, aktuell] of [["a.mjs", A, AMUT], ["b.mjs", B, B]]) {
  rest4(name, original, aktuell, { pid: lebender.pid, mutant: sha(aktuell) })
  const lebt = lauf([name === "a.mjs" ? mut[1] : mut[10]])
  assert.equal(lebt.exit, 2, lebt.aus)
  assert.match(lebt.aus, /arbeitet noch an der Datei/, lebt.aus)
  assert.equal(readFileSync(join(ordner, name), "utf8"), aktuell)
  assert.ok(existsSync(join(ordner, `${name}.mutlauf-orig`)), `${name}: Sicherung des lebenden Schreibers muss bleiben`)
  raeume()
}
lebender.kill("SIGKILL")
unversehrt()

// 5. Grundlauf rot: Exit 2; fehlender Testbefehl: Liste unbrauchbar, Exit 1 (Lehre 132); nichts verändert.
writeFileSync(join(ordner, "kaputt.mjs"), "process.exit(1)\n")
assert.equal(lauf([mut[2]], [], [`${knoten} kaputt.mjs`]).exit, 2)
assert.equal(lauf([mut[2]], [], []).exit, 1)
unversehrt()

// 6. Pfade: Git-Bash-Form nur unter Windows umgesetzt, relative und Slash-Pfade gegen --cwd.
assert.equal(normalisierePfad("/c/code/x.ts", "/egal", "win32").replace(/\\/g, "/"), "C:/code/x.ts")
assert.equal(normalisierePfad("/c/code/x.ts", "/egal", "linux").replace(/\\/g, "/").endsWith("/c/code/x.ts"), true)
assert.equal(normalisierePfad("sub/x.ts", ordner, "win32"), join(ordner, "sub", "x.ts"))
const bashForm = process.platform === "win32" ? `/${ordner[0].toLowerCase()}${ordner.slice(2).replace(/\\/g, "/")}/a.mjs` : join(ordner, "a.mjs")
const r6 = lauf([{ name: "bash-pfad", datei: bashForm, suche: "A = 1", ersetze: "A = 0" }, { name: "b", datei: "b.mjs", suche: "B = 1", ersetze: "B = 0" }])
assert.equal(urteilVon(r6.aus, "bash-pfad"), "GRÜN", r6.aus)
unversehrt()

// 7. Mehrere Änderungen einer Datei beziehen sich aufs Original (kürzere/längere Ersetzung verschiebt nichts); Überlappung ist unbrauchbar.
const roh = Buffer.from("aaa\nbbb\nccc\n")
const mapX = () => new Map([[normalisierePfad("x", "/w"), roh]])
const plan = planeMutant(
  { aenderungen: [{ datei: "x", suche: "aaa", ersetze: "a" }, { datei: "x", suche: "ccc", ersetze: "cccccc" }, { datei: "x", suche: "bbb", ersetze: "" }] },
  mapX(),
  "/w",
)
assert.equal([...plan.texte.values()][0], "a\n\ncccccc\n")
const lap = planeMutant({ aenderungen: [{ datei: "x", suche: "aaa\nb", ersetze: "1" }, { datei: "x", suche: "a\nbbb", ersetze: "2" }] }, mapX(), "/w")
assert.equal(lap.urteil, "nicht gefunden")
assert.match(lap.detail, /überlappen/)

// 8. Meldungen der Anker und Anhängen an eine Datei ohne Schlusszeilenumbruch.
const ohneNl = new Map([[normalisierePfad("y", "/w"), Buffer.from("abc")]])
const anhang = planeMutant({ aenderungen: [{ datei: "y", suche: "@ENDE", ersetze: "d" }] }, ohneNl, "/w")
assert.equal([...anhang.texte.values()][0], "abc\nd\n")
// zeile ist nur Hinweis: eindeutiger Anker gilt trotz falscher Zeile; mehrdeutiger mit falscher Zeile und ohne Zeile bleibt Fehler.
const falscheZeile = planeMutant({ aenderungen: [{ datei: "y", suche: "abc", ersetze: "d", zeile: 99 }] }, ohneNl, "/w")
assert.equal([...falscheZeile.texte.values()][0], "d")
const zweimal = new Map([[normalisierePfad("y", "/w"), Buffer.from("abc\nabc")]])
assert.equal(planeMutant({ aenderungen: [{ datei: "y", suche: "abc", ersetze: "d", zeile: 99 }] }, zweimal, "/w").detail, "y: nicht gefunden auf Zeile 99")
assert.equal(planeMutant({ aenderungen: [{ datei: "y", suche: "abc", ersetze: "d" }] }, zweimal, "/w").detail, "y: mehrdeutig (2-mal)")
assert.equal([...planeMutant({ aenderungen: [{ datei: "y", suche: "abc", ersetze: "d", zeile: 2 }] }, zweimal, "/w").texte.values()][0], "abc\nd")
assert.equal(planeMutant({ aenderungen: [{ datei: "y", suche: "xyz", ersetze: "d" }] }, ohneNl, "/w").detail, "y: nicht gefunden")

// 8b. Q9d: Anker mit mehreren Fundstellen brauchen die Zeile; nr allein zählt global und rutscht still auf die falsche Stelle.
// Je Rolle zwei Glieder: zwei Dateien (Anker 2x bzw. 3x), je Fundstelle eine Zeile, eindeutige Anker bleiben grün.
const dreimal = new Map([[normalisierePfad("y", "/w"), Buffer.from("abc\nabc\nabc")]])
const plane8b = (suche, extra, texte) => planeMutant({ aenderungen: [{ datei: "y", suche, ersetze: "d", ...extra }] }, texte, "/w")
const text0 = (p) => [...p.texte.values()][0]
for (const nr of [1, 2]) assert.match(plane8b("abc", { nr }, zweimal).detail, /^y: mehrdeutig \(2-mal, nr gilt nur mit zeile\)$/, `nr ${nr} ohne zeile in zwei Fundstellen`)
for (const nr of [1, 3]) assert.equal(plane8b("abc", { nr }, dreimal).urteil, "mehrdeutig", `nr ${nr} ohne zeile in drei Fundstellen`)
assert.equal(text0(plane8b("abc", { zeile: 2 }, zweimal)), "abc\nd", "zweite Fundstelle über die Zeile")
assert.equal(text0(plane8b("abc", { zeile: 1 }, zweimal)), "d\nabc", "erste Fundstelle über die Zeile")
assert.equal(text0(plane8b("abc", { zeile: 3, nr: 1 }, dreimal)), "abc\nabc\nd", "dritte von drei über zeile 3")
assert.equal(text0(plane8b("abc", { zeile: 2 }, dreimal)), "abc\nd\nabc", "mittlere von drei über zeile 2")
assert.equal(plane8b("abc", { zeile: 3 }, zweimal).detail, "y: nicht gefunden auf Zeile 3", "Zeile ohne Fundstelle bleibt Fehler")
const zweiAufZeile = new Map([[normalisierePfad("y", "/w"), Buffer.from("abc abc\nx")]])
assert.equal(plane8b("abc", { zeile: 1 }, zweiAufZeile).urteil, "mehrdeutig", "zwei Fundstellen auf der Zeile ohne nr")
assert.equal(text0(plane8b("abc", { zeile: 1, nr: 2 }, zweiAufZeile)), "abc d\nx", "nr zählt innerhalb der Zeile")
assert.equal(text0(plane8b("abc", { nr: 1 }, ohneNl)), "d", "eindeutiger Anker mit nr 1 bleibt grün")

// 8c. Q9s: ein eindeutiger Anker auf verrutschter zeile gilt weiter, der Läufer meldet aber „zeile verrutscht: Liste sagt N, Anker steht auf M“.
// Je Rolle zwei Glieder: zeile passt (zwei Dateien/Zeilen), zeile verrutscht (zwei Abstände), keine zeile; Mehrfachanker mit Zeile gelten als passend.
const zweiZeilen = new Map([[normalisierePfad("y", "/w"), Buffer.from("abc\nxyz\nabc")]])
const hinweiseVon = (suche, extra, texte) => plane8b(suche, extra, texte).hinweise
assert.deepEqual(hinweiseVon("xyz", { zeile: 2 }, zweiZeilen), [], "zeile passt (eindeutig)")
assert.deepEqual(hinweiseVon("abc", { zeile: 3 }, zweiZeilen), [], "zeile passt (mehrfach, Zeile wählt)")
assert.deepEqual(hinweiseVon("xyz", {}, zweiZeilen), [], "keine zeile: kein Hinweis")
assert.deepEqual(hinweiseVon("abc", { zeile: 1 }, ohneNl), [], "zeile passt (andere Datei)")
assert.deepEqual(hinweiseVon("xyz", { zeile: 5 }, zweiZeilen), ["Hinweis y: zeile verrutscht: Liste sagt 5, Anker steht auf 2"], "zeile verrutscht nach hinten")
assert.deepEqual(hinweiseVon("abc", { zeile: 99 }, ohneNl), ["Hinweis y: zeile verrutscht: Liste sagt 99, Anker steht auf 1"], "zeile verrutscht, andere Datei")
assert.equal(text0(plane8b("xyz", { zeile: 5 }, zweiZeilen)), "abc\nd\nabc", "verrutschte zeile: Anker gilt weiter")
const gleichGemacht = planeMutant({ aenderungen: [{ datei: "y", suche: "xyz", ersetze: "xyz", zeile: 5 }] }, zweiZeilen, "/w")
assert.equal(gleichGemacht.urteil, "wirkungslos", "wirkungsloser Mutant bleibt wirkungslos")
assert.deepEqual(gleichGemacht.hinweise, ["Hinweis y: zeile verrutscht: Liste sagt 5, Anker steht auf 2"], "Hinweis auch beim wirkungslosen Mutanten")
const verrutschtLauf = lauf([{ name: "g-zeile-weg", datei: "a.mjs", suche: "export function g() {\n  return 1\n}", ersetze: "export function g() {\n  return 2\n}", zeile: 9 }, { name: "nur-B-zeile-passt", datei: "b.mjs", suche: "B = 1", ersetze: "B = 0", zeile: 1 }, { name: "nur-B-ohne-zeile", datei: "b.mjs", suche: "B = 1", ersetze: "B = 0" }])
assert.equal(verrutschtLauf.aus.split("\n").filter((z) => z.startsWith("Hinweis ")).join("|"), "Hinweis a.mjs: zeile verrutscht: Liste sagt 9, Anker steht auf 5", verrutschtLauf.aus)
assert.equal(urteilVon(verrutschtLauf.aus, "g-zeile-weg"), "rot", "Urteil unverändert")
assert.match(verrutschtLauf.aus, /mutationslaeufer: 1 rot, 2 überlebt, 0 Anker nicht gefunden, 0 mehrdeutig, 0 wirkungslos, 3 gesamt/, verrutschtLauf.aus)
unversehrt()

// 9. Laufzeit: Sicherungskopie liegt während des Mutanten da; Grundlauf prüft auch die Tests je Mutant; Zeitlimit tötet den Test;
// leere suche und --timeout 0 sind Aufruffehler.
writeFileSync(join(ordner, "kopie-da.mjs"), `import { readFileSync } from "node:fs"\nif (readFileSync("a.mjs.mutlauf-orig", "utf8") !== ${JSON.stringify(A)}) process.exit(1)\n`)
const mitKopie = lauf([{ ...mut[9], name: "kopie", tests: [`${knoten} kopie-da.mjs`] }], [], [])
assert.equal(urteilVon(mitKopie.aus, "kopie"), "GRÜN", mitKopie.aus)
assert.equal(lauf([{ ...mut[9], tests: [`${knoten} kaputt.mjs`] }], [], []).exit, 2)
const haengt = 'import { readFileSync, writeFileSync } from "node:fs"\nif (readFileSync("a.mjs", "utf8").includes("A = 0")) setTimeout(() => writeFileSync("fertig.txt", "x"), 4000)\n'
writeFileSync(join(ordner, "haengt.mjs"), haengt)
const lang = lauf([mut[9]], ["--timeout", "2"], [`${knoten} haengt.mjs`])
assert.match(zeile(lang.aus, "nur-A"), /^rot\s+nur-A \(Zeitlimit\)/, lang.aus)
assert.ok(!existsSync(join(ordner, "fertig.txt")), "Testprozess wurde nicht beendet")
unversehrt()
const leer = lauf([{ name: "leer", datei: "a.mjs", suche: "", ersetze: "x" }])
assert.equal(leer.exit, 2)
assert.match(leer.aus, /datei\/suche\/ersetze fehlen/)
const nullZeit = lauf([mut[9]], ["--timeout", "0"])
assert.equal(nullZeit.exit, 2)
assert.match(nullZeit.aus, /^Aufruf:/m)

// 9b. Signal-Handler mit Attrappen (läuft auch unter win32): Reihenfolge, Exit 130, feste Signalliste.
const spur = []
const abh = {
  kinder: new Set([{ pid: 1 }, { pid: 2 }]),
  beendeBaum: (k) => spur.push(`baum${k.pid}`),
  zuruecksetzen: () => spur.push("zurueck"),
  exit: (code) => spur.push(`exit${code}`),
}
beiSignal(abh)
assert.deepEqual(spur, ["baum1", "baum2", "zurueck", "exit130"])
const angemeldet = new Map()
registriereSignale({ on: (sig, fn) => angemeldet.set(sig, fn) }, abh)
assert.deepEqual([...angemeldet.keys()], ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"])
assert.deepEqual(SIGNALE, ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"])
for (const fn of angemeldet.values()) {
  spur.length = 0
  fn()
  assert.deepEqual(spur, ["baum1", "baum2", "zurueck", "exit130"])
}

// 9c. Entscheidung und stelleRestWieder einzeln. beurteileRest (rein): je Art zwei Fälle, mit festen Werten.
const bu = (marke, aktuell, original, lebt = () => false) => beurteileRest({ marke, aktuell: Buffer.from(aktuell), original: Buffer.from(original), lebt, eigenePid: 1 })
const hm = (t) => createHash("sha256").update(t).digest("hex")
assert.equal(bu(null, "x", "x"), "ohne-marke")
assert.equal(bu({ pid: "7" }, "x", "x"), "ohne-marke", "PID muss eine Zahl sein")
assert.equal(bu({ pid: 7, mutant: hm("m") }, "m", "o", () => true), "lebt", "lebender Schreiber geht vor dem Mutantenabgleich")
assert.equal(bu({ pid: 7, mutant: null }, "o", "o", () => true), "lebt", "auch bei unveränderter Datei")
assert.equal(bu({ pid: 1, mutant: hm("m") }, "m", "o", () => true), "mutant", "eigene PID zählt nie als lebender Fremder")
assert.equal(bu({ pid: 7, mutant: null }, "o", "o"), "gleich")
assert.equal(bu({ pid: 7, mutant: hm("m") }, "o", "o"), "gleich", "Datei = Original gewinnt vor der Mutantenmarke")
assert.equal(bu({ pid: 7, mutant: hm("m") }, "m", "o"), "mutant")
assert.equal(bu({ pid: 7, mutant: hm("n") }, "n", "o"), "mutant", "zweiter Mutantentext")
assert.equal(bu({ pid: 7, mutant: hm("m") }, "neu", "o"), "fremd")
assert.equal(bu({ pid: 7, mutant: null }, "neu", "o"), "fremd", "ohne Mutantenhash ist jede abweichende Datei fremd")
const rest = join(ordner, "rest.txt")
const ohneRest = join(ordner, "ohne-rest.txt")
const marke9 = (mutant, pid = 7) => writeFileSync(`${rest}.mutlauf-marke`, JSON.stringify({ pid, mutant }))
writeFileSync(rest, "mutiert")
writeFileSync(`${rest}.mutlauf-orig`, "Original")
marke9(hm("mutiert"))
writeFileSync(ohneRest, "bleibt")
assert.deepEqual(stelleRestWieder([ohneRest, rest], () => false), [rest])
assert.equal(readFileSync(rest, "utf8"), "Original")
assert.equal(readFileSync(ohneRest, "utf8"), "bleibt")
assert.ok(!existsSync(`${rest}.mutlauf-orig`), "Sicherung nach dem Zurückspielen gelöscht")
assert.ok(!existsSync(`${rest}.mutlauf-marke`), "Marke nach dem Zurückspielen gelöscht")
assert.deepEqual(stelleRestWieder([ohneRest, rest], () => false), [], "zweiter Aufruf findet nichts mehr")
// Verweigerung wirft und lässt Datei und Sicherung liegen: lebender Schreiber, fremde Datei.
for (const [lebt, aktuell, muster] of [[() => true, "mutiert", /arbeitet noch/], [() => false, "Handarbeit", /weder das Original/]]) {
  writeFileSync(rest, aktuell)
  writeFileSync(`${rest}.mutlauf-orig`, "Original")
  marke9(hm("mutiert"))
  assert.throws(() => stelleRestWieder([rest], lebt), muster)
  assert.equal(readFileSync(rest, "utf8"), aktuell)
  assert.ok(existsSync(`${rest}.mutlauf-orig`))
  rmSync(`${rest}.mutlauf-orig`)
  rmSync(`${rest}.mutlauf-marke`)
}
// Lese-/Schreibfehler beim Zurückspielen: Meldung mit Pfad statt rohem Fehler (Zieldatei ist ein Ordner).
mkdirSync(`${rest}.dir`)
writeFileSync(`${rest}.dir.mutlauf-orig`, "Original")
writeFileSync(`${rest}.dir.mutlauf-marke`, JSON.stringify({ pid: 7, mutant: null }))
assert.throws(() => stelleRestWieder([`${rest}.dir`], () => false), /Lesen von .*rest\.txt\.dir fehlgeschlagen/)
rmSync(`${rest}.dir`, { recursive: true })
rmSync(`${rest}.dir.mutlauf-orig`)
rmSync(`${rest}.dir.mutlauf-marke`)
rmSync(rest)
rmSync(ohneRest)

// 10. SIGTERM mitten im Mutanten: Exit 130, Dateien bytegleich, keine Sicherungskopie, der Testprozess ist beendet.
// Unter win32 gibt es kein abfangbares SIGTERM (Kind wird hart beendet), dort übersprungen.
if (process.platform === "win32") {
  console.log("mutationslaeufer.test: Signal-Fall übersprungen (win32)")
} else {
  const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms))
  const hang = 'import { readFileSync, writeFileSync } from "node:fs"\nif (readFileSync("a.mjs", "utf8").includes("A = 0")) {\n  writeFileSync("hang.pid", String(process.pid))\n  setInterval(() => {}, 1000)\n}\n'
  writeFileSync(join(ordner, "hang.mjs"), hang)
  writeFileSync(join(ordner, "m-signal.json"), JSON.stringify([mut[9]]))
  const args = [laeufer, join(ordner, "m-signal.json"), "--cwd", ordner, "--timeout", "60", "--test", `${knoten} hang.mjs`]
  const kind = spawn(process.execPath, args, { stdio: "ignore", env: laeuferEnv })
  const ende = new Promise((fertig) => kind.on("close", (code, signal) => fertig({ code, signal })))
  for (let i = 0; i < 100 && !existsSync(join(ordner, "hang.pid")); i++) await warte(100)
  assert.ok(existsSync(join(ordner, "hang.pid")), "Mutant wurde nicht gestartet")
  kind.kill("SIGTERM")
  const erg = await ende
  assert.deepEqual(erg, { code: 130, signal: null })
  unversehrt()
  assert.deepEqual(readdirSync(tmpWurzel), [], "Wegwerf-Ordner nach SIGTERM übrig")
  const pid = Number(readFileSync(join(ordner, "hang.pid"), "utf8"))
  let lebt = true
  for (let i = 0; i < 30 && lebt; i++) {
    try {
      process.kill(pid, 0)
      await warte(100)
    } catch {
      lebt = false
    }
  }
  assert.ok(!lebt, "Testprozess läuft nach dem Signal weiter")
}

// 10b. SIGKILL (nicht abfangbar, z. B. `timeout -k`) mitten im Mutanten: die Quelldatei bleibt mutiert zurück (Ursache R4, 06.12.2026),
// der nächste Lauf auf derselben Datei muss sie byte-gleich zurückspielen. Zwei Abbruchzeitpunkte: im ersten und im zweiten Mutanten.
if (process.platform !== "win32") {
  const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms))
  const pidDatei = join(ordner, "hang.pid")
  const killeUndRaeume = async (mutanten) => {
    rmSync(pidDatei, { force: true })
    writeFileSync(join(ordner, "m-kill.json"), JSON.stringify(mutanten))
    const args = [laeufer, join(ordner, "m-kill.json"), "--cwd", ordner, "--timeout", "60", "--test", `${knoten} hang.mjs`]
    const kind = spawn(process.execPath, args, { stdio: "ignore", timeout: 120_000, env: laeuferEnv })
    const ende = new Promise((fertig) => kind.on("close", (code, signal) => fertig({ code, signal })))
    for (let i = 0; i < 100 && !existsSync(pidDatei); i++) await warte(100)
    assert.ok(existsSync(pidDatei), "Mutant wurde nicht gestartet")
    kind.kill("SIGKILL")
    assert.deepEqual(await ende, { code: null, signal: "SIGKILL" })
    try {
      process.kill(Number(readFileSync(pidDatei, "utf8")), "SIGKILL")
    } catch {
      // Testprozess schon weg
    }
    assert.notEqual(readFileSync(join(ordner, "a.mjs"), "utf8"), A, "Vorbedingung: der Abbruch hat die Datei mutiert zurückgelassen")
  }
  // Zeitpunkt 1: der erste Mutant hängt.
  await killeUndRaeume([mut[9]])
  const nach1 = lauf([mut[1]], [], [`${knoten} test.mjs`])
  assert.equal(nach1.exit, 0, nach1.aus)
  assert.match(nach1.aus, /a\.mjs aus der Sicherung bereinigt/, nach1.aus)
  unversehrt()
  // Zeitpunkt 2: ein erster Mutant (b.mjs) lief schon durch, der zweite (a.mjs) hängt.
  await killeUndRaeume([mut[10], mut[9]])
  const nach2 = lauf([mut[1], mut[10]], [], [`${knoten} test.mjs`])
  assert.equal(nach2.exit, 1, nach2.aus)
  assert.match(nach2.aus, /b\.mjs aus der Sicherung bereinigt/, nach2.aus)
  unversehrt()
  // Kontrolle: Lauf ohne Abbruch lässt nichts zurück und meldet keinen Rest.
  const normal = lauf([mut[1], mut[3]], [], [`${knoten} test.mjs`])
  assert.equal(normal.exit, 0, normal.aus)
  assert.doesNotMatch(normal.aus, /Rest eines abgebrochenen Laufs/)
  unversehrt()
  // Die Sicherung entsteht atomar: ein Rest ihres tmp `.mutlauf-orig.mutlauf-tmp` (Abbruch beim Anlegen) wird nie als Original zurückgespielt.
  writeFileSync(join(ordner, "a.mjs.mutlauf-orig.mutlauf-tmp"), "halb")
  const tmp = lauf([mut[1]])
  assert.equal(tmp.exit, 0, tmp.aus)
  assert.doesNotMatch(tmp.aus, /bereinigt/)
  assert.ok(!existsSync(join(ordner, "a.mjs.mutlauf-orig.mutlauf-tmp")), "alter Rest wurde überschrieben und umbenannt")
  unversehrt()
  // Zwei Schreiber auf derselben Datei: der zweite Läufer verweigert (Exit 2), der erste behält Mutant und Sicherung und räumt selbst auf.
  rmSync(pidDatei, { force: true })
  writeFileSync(join(ordner, "m-kill.json"), JSON.stringify([mut[9]]))
  const erster = spawn(process.execPath, [laeufer, join(ordner, "m-kill.json"), "--cwd", ordner, "--timeout", "60", "--test", `${knoten} hang.mjs`], { stdio: "ignore", timeout: 120_000, env: laeuferEnv })
  const ersterEnde = new Promise((fertig) => erster.on("close", (code, signal) => fertig({ code, signal })))
  for (let i = 0; i < 100 && !existsSync(pidDatei); i++) await warte(100)
  assert.ok(existsSync(pidDatei), "erster Läufer: Mutant wurde nicht gestartet")
  const mutiertA = readFileSync(join(ordner, "a.mjs"), "utf8")
  const zweiter = lauf([mut[1]])
  assert.equal(zweiter.exit, 2, zweiter.aus)
  assert.match(zweiter.aus, /arbeitet noch an der Datei/, zweiter.aus)
  assert.equal(readFileSync(join(ordner, "a.mjs"), "utf8"), mutiertA, "der zweite Läufer hat den Mutanten des ersten überschrieben")
  assert.equal(readFileSync(join(ordner, "a.mjs.mutlauf-orig"), "utf8"), A, "Sicherung des ersten Läufers gelöscht")
  erster.kill("SIGTERM")
  assert.deepEqual(await ersterEnde, { code: 130, signal: null })
  unversehrt()
  // Zweiter Zeitpunkt: der erste Läufer steckt noch im Grundlauf (Sicherung und Anfangsmarke da, noch kein Mutant geschrieben).
  rmSync(join(ordner, "grund.pid"), { force: true })
  writeFileSync(join(ordner, "hang-grund.mjs"), 'import { writeFileSync } from "node:fs"\nwriteFileSync("grund.pid", String(process.pid))\nsetInterval(() => {}, 1000)\n')
  const grundErster = spawn(process.execPath, [laeufer, join(ordner, "m-kill.json"), "--cwd", ordner, "--timeout", "60", "--test", `${knoten} hang-grund.mjs`], { stdio: "ignore", timeout: 120_000, env: laeuferEnv })
  const grundEnde = new Promise((fertig) => grundErster.on("close", (code, signal) => fertig({ code, signal })))
  for (let i = 0; i < 100 && !existsSync(join(ordner, "grund.pid")); i++) await warte(100)
  assert.ok(existsSync(join(ordner, "grund.pid")), "erster Läufer: Grundlauf wurde nicht gestartet")
  const grundZweiter = lauf([mut[1]])
  assert.equal(grundZweiter.exit, 2, grundZweiter.aus)
  assert.match(grundZweiter.aus, /arbeitet noch an der Datei/, grundZweiter.aus)
  grundErster.kill("SIGTERM")
  assert.deepEqual(await grundEnde, { code: 130, signal: null })
  unversehrt()
}

// 6. Kontrolle ohne tests und ohne --test fährt die tests aller Mutanten; echter Mutant ohne Test bricht weiter ab.
const kontrolle = { name: "Kontrolle", aenderungen: [] }
const mitTests = { ...mut[0], tests: [`${knoten} test-f.mjs`] }
const k6 = lauf([mitTests, kontrolle], [], [])
assert.equal(k6.exit, 0, k6.aus)
assert.equal(urteilVon(k6.aus, "Kontrolle"), "GRÜN", k6.aus)
const k6b = lauf([mitTests, { ...kontrolle, tests: [`${knoten} test.mjs`] }], [], [])
assert.equal(k6b.exit, 0, k6b.aus)
const k6c = lauf([mut[0], kontrolle], [], [])
assert.equal(k6c.exit, 1, k6c.aus)
assert.match(k6c.aus, /unbrauchbar, kein Testbefehl/)
unversehrt()

// 6d. Zähler-Kulisse: test-x ist immer grün, test-y wird ab dem zweiten Lauf rot (Zähler-Datei). Die Kontrolle steht zuerst;
// nur wer tatsächlich beide Tests fährt (Vereinigung), sieht Y rot. Tötet `.slice(0, 1)`, `!m.tests`, `global.length === 0` und „nur --test“.
writeFileSync(join(ordner, "test-x.mjs"), "process.exit(0)\n")
writeFileSync(join(ordner, "test-y.mjs"), 'import { appendFileSync, readFileSync } from "node:fs"\nappendFileSync("zaehler.txt", "x")\nif (readFileSync("zaehler.txt", "utf8").length >= 2) process.exit(1)\n')
const testX = `${knoten} test-x.mjs`
const testY = `${knoten} test-y.mjs`
const mitX = { ...mut[9], name: "nur-A-x", tests: [testX] }
const mitY = { ...mut[10], name: "nur-B-y", tests: [testY] }
const zaehlerLauf = (liste, extra, tests) => {
  rmSync(join(ordner, "zaehler.txt"), { force: true })
  return lauf(liste, extra, tests)
}
// A1: Kontrolle ohne tests und ohne --test fährt die Vereinigung beider Tests: Y wird beim zweiten Lauf rot, Kontrolle rot, Exit 1.
const k6d = zaehlerLauf([kontrolle, mitX, mitY], [], [])
assert.equal(urteilVon(k6d.aus, "Kontrolle"), "rot", k6d.aus)
assert.equal(k6d.exit, 1, k6d.aus)
// A2: Kontrolle mit eigenen tests behält genau diese (nur X, bleibt grün); die Vereinigung würde Y zweimal fahren.
const k6e = zaehlerLauf([{ ...kontrolle, tests: [testX] }, mitX, mitY], [], [])
assert.equal(urteilVon(k6e.aus, "Kontrolle"), "GRÜN", k6e.aus)
// A3: Kontrolle mit --test fährt --test (X, grün), nicht die Mutanten-tests (Y zweimal wäre rot).
const k6f = zaehlerLauf([kontrolle, mitY], [], [testX])
assert.equal(urteilVon(k6f.aus, "Kontrolle"), "GRÜN", k6f.aus)
// A4: Liste nur aus der Kontrolle, ohne --test: Aufrufabbruch statt stillem Lauf ohne Tests.
const k6g = lauf([kontrolle], [], [])
assert.equal(k6g.exit, 1, k6g.aus)
assert.match(k6g.aus, /unbrauchbar, kein Testbefehl/)
unversehrt()

// 6h. Lehre 132 (17.11.2026): leerer oder nur aus Leerraum bestehender Befehl ist kein Test (die Shell meldete „grün“, 0,05 s);
// ein Mutant ohne ausführbaren Test ist „unbrauchbar“ (nie rot/grün, wird nicht gefahren), die übrigen laufen weiter.
const blank = lauf([kontrolle, { ...mut[0], tests: ["  "] }], [], [])
assert.equal(blank.exit, 1, blank.aus)
assert.match(blank.aus, /unbrauchbar, kein Testbefehl/)
assert.doesNotMatch(blank.aus, /GRÜN/, blank.aus)
const gemischt = lauf([{ ...mut[1], name: "ohne-test" }, { ...mut[0], name: "mit-test", tests: [`${knoten} test-f.mjs`] }], [], [])
assert.equal(gemischt.exit, 1, gemischt.aus)
assert.equal(urteilVon(gemischt.aus, "ohne-test"), "unbrauchbar", gemischt.aus)
assert.equal(urteilVon(gemischt.aus, "mit-test"), "rot", gemischt.aus)
assert.match(gemischt.aus, /1 unbrauchbar \(kein Testbefehl\)/)
assert.equal(ausfuehrbareTests(["", " ", "x", 5, undefined]).join("|"), "x")
unversehrt()

// 11. Ausnahme mitten im Mutanten (zweite Datei schreibgeschützt, Schreiben wirft): die erste, schon mutierte Datei
// wird trotzdem zurückgespielt. Der erste Mutant (nur b, Anker fehlt) legt die Reihenfolge b vor a fest — ohne
// Einzelrückspiel stoppt der Rückweg an b und a bliebe mutiert.
chmodSync(join(ordner, "b.mjs"), 0o444)
const ausnahme = lauf([
  { name: "b-fehlt", datei: "b.mjs", suche: "gibt es nicht", ersetze: "x" },
  {
    name: "a-dann-b",
    aenderungen: [
      { datei: "a.mjs", suche: "A = 1", ersetze: "A = 0" },
      { datei: "b.mjs", suche: "B = 1", ersetze: "B = 0" },
    ],
  },
])
chmodSync(join(ordner, "b.mjs"), 0o666)
if (process.getuid?.() !== 0) {
  assert.equal(ausnahme.exit, 2, ausnahme.aus)
  assert.match(ausnahme.aus, /EPERM|EACCES/)
}
unversehrt()

// 11b. Der Mutant wird in die Datei selbst geschrieben, nicht per tmp+Umbenennen (CI 07.12.2026: das Umbenennen ging am Schreibschutz
// aus Fall 11 vorbei, Exit 1 statt 2). Unter root belegbar: Inode und Dateimodus (hier ausführbar) bleiben über den Lauf erhalten.
{
  const a = join(ordner, "a.mjs")
  const modusVorher = statSync(a).mode & 0o777
  chmodSync(a, 0o755)
  const inodeVorher = statSync(a).ino
  const r = lauf([mut[1]])
  const nachher = statSync(a)
  chmodSync(a, modusVorher)
  assert.equal(r.exit, 0, r.aus)
  assert.equal(nachher.ino, inodeVorher, "Mutant hat die Datei ersetzt statt hineingeschrieben (neuer Inode)")
  if (process.platform !== "win32") assert.equal(nachher.mode & 0o777, 0o755, "Dateimodus ging beim Mutanten verloren")
}
unversehrt()

// 12. Rückspiel einzeln: ein Fehler bei der ersten Datei (Verzeichnis statt Datei) stoppt die zweite nicht, die Kopie bleibt.
const dir = join(ordner, "dir.mjs")
mkdirSync(dir)
writeFileSync(join(ordner, "x.mjs"), "mutiert\n")
const fehler = spieleOriginaleZurueck(new Map([[dir, Buffer.from("o")], [join(ordner, "x.mjs"), Buffer.from("original\n")]]))
assert.equal(fehler.length, 1)
assert.equal(readFileSync(join(ordner, "x.mjs"), "utf8"), "original\n")
rmSync(dir, { recursive: true })

// 13. Testprozess startet nicht: synchroner Startfehler (NUL im Befehl) und fehlender Ordner sind rot, kein Abbruch.
for (const [befehl, cwd] of [["x\0y", ordner], [`${knoten} test.mjs`, join(ordner, "gibt-es-nicht")]]) {
  const r = await laufTest(befehl, cwd, 5)
  assert.equal(r.gruen, false)
  assert.equal(r.code, -1)
}
assert.deepEqual(readdirSync(tmpdir()).filter((n) => n.startsWith(`mutlauf-tmp-${process.pid}-`)), [], "Startfehler: Wegwerf-Ordner übrig")

// Lehre 132: "tests" als String statt Liste wird abgewiesen, nicht still als Zeichenliste behandelt
assert.throws(() => normalisiereListe([{ datei: "a", suche: "x", ersetze: "y", tests: "node test.mjs" }]), /"tests" muss eine Liste/)
assert.equal(normalisiereListe([{ datei: "a", suche: "x", ersetze: "y", tests: ["t"] }])[0].tests[0], "t")
{
  const lauf = (name, test) => {
    const liste = join(ordner, `${name}.json`)
    writeFileSync(liste, JSON.stringify([{ name: "Kontrolle", aenderungen: [], tests: [test] }, { ...mut[0], tests: [`${knoten} test-f.mjs`] }]))
    const r = spawnSync(process.execPath, [laeufer, liste, "--cwd", ordner, "--timeout", "30"], { encoding: "utf8", timeout: 60000, env: laeuferEnv })
    return r.status + r.stdout
  }
  const schnell = lauf("kontr-schnell", `${knoten} -e "0"`)
  assert.match(schnell, /^0[\s\S]*GRÜN +Kontrolle \(Warnung: Kontrolle verdächtig schnell/, "Kontrolle unter 1 s: Warnung, Exit bleibt 0")
  const langsam = lauf("kontr-langsam", `${knoten} -e "setTimeout(()=>{},1200)"`)
  assert.ok(!langsam.includes("Warnung"), "Kontrolle über 1 s: keine Warnung")
  // N-363 (V66): die Warnung gilt nur für schnelle UND stumme Kontrollen; ein schneller Test, der sein Ergebnis ausgibt, warnt nie.
  const stumm2 = lauf("kontr-stumm2", `${knoten} -e "void 1"`)
  assert.match(stumm2, /^0[\s\S]*GRÜN +Kontrolle \(Warnung: Kontrolle verdächtig schnell und ohne jede Ausgabe/, "zweite stumme Kontrolle: Warnung")
  const leerraum = lauf("kontr-leerraum", `${knoten} -e "console.log(' ')"`)
  assert.match(leerraum, /GRÜN +Kontrolle \(Warnung: Kontrolle verdächtig schnell und ohne jede Ausgabe/, "nur Leerraum ausgegeben: gilt als stumm")
  const meldet = lauf("kontr-meldet", `${knoten} -e "console.log('x: ok')"`)
  assert.ok(!meldet.includes("Warnung") && meldet.startsWith("0"), "schnelle Kontrolle mit Ausgabe auf stdout: keine Warnung")
  const meldetFehler = lauf("kontr-meldet-stderr", `${knoten} -e "console.error('x: ok')"`)
  assert.ok(!meldetFehler.includes("Warnung") && meldetFehler.startsWith("0"), "schnelle Kontrolle mit Ausgabe nur auf stderr: keine Warnung")
  assert.equal(await probiereTests([`${knoten} -e "0"`, `${knoten} -e "void 1"`], ordner, 30).then((r) => r.stumm), true, "alle Tests stumm: stumm")
  assert.equal(await probiereTests([`${knoten} -e "0"`, `${knoten} -e "console.log('a')"`], ordner, 30).then((r) => r.stumm), false, "ein Test mit Ausgabe: nicht stumm")
  assert.equal(await probiereTests([`${knoten} -e "console.log('a')"`, `${knoten} -e "0"`], ordner, 30).then((r) => r.stumm), false, "Ausgabe im ersten Test: nicht stumm")
  const g = { kontrolle: true, urteil: "GRÜN", stumm: true }
  assert.equal(kontrolleVerdaechtig(g, 999), true)
  assert.equal(kontrolleVerdaechtig(g, 1000), false, "genau 1 s: keine Warnung")
  assert.equal(kontrolleVerdaechtig({ ...g, stumm: false }, 10), false, "mit Ausgabe: keine Warnung")
  assert.equal(kontrolleVerdaechtig({ ...g, stumm: undefined }, 10), false, "unbekannt: keine Warnung")
  assert.equal(kontrolleVerdaechtig({ ...g, kontrolle: false }, 10), false, "echter Mutant: keine Warnung")
  assert.equal(kontrolleVerdaechtig({ ...g, urteil: "rot" }, 10), false, "rote Kontrolle: keine Warnung")
}

// N-38 Datenwache: Mutanten, deren Test in die echte data/ schreibt, sind Fehler des Laufs; der Läufer setzt nur diese Pfade zurück.
{
  const git = (repo, ...args) => {
    const env = { ...process.env }
    for (const k of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[k]
    return execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: repo, env, stdio: "ignore", timeout: 60000, windowsHide: true })
  }
  const repo = mkdtempSync(join(tmpdir(), "mutlaeufer-daten-"))
  mkdirSync(join(repo, "data"))
  writeFileSync(join(repo, "a.mjs"), "export const f = () => 1\n")
  writeFileSync(join(repo, "test.mjs"), `import { writeFileSync, mkdirSync } from "node:fs"
import { f } from "./a.mjs"
const schreibe = (p, t) => writeFileSync(p, t)
if (f() === 2) { schreibe("aussen.txt", "1\\n"); schreibe("data/x.json", "{\\"neu\\":1}\\n"); schreibe("data/neu.json", "1\\n"); mkdirSync("data/sub", { recursive: true }); schreibe("data/sub/n.json", "1\\n") }
if (f() === 4) schreibe("data/neu.json", "1\\n")
if (f() === 6) schreibe("data/vor.json", "vom Mutanten\\n")
if (f() === 8) { schreibe("kennz/wert.json", "{\\"echt\\":0}\\n"); schreibe("wurzel.enc", "geheim\\n"); mkdirSync("tools/neu", { recursive: true }); schreibe("tools/neu/rest.txt", "1\\n") }
if (f() === 10) schreibe("kennz/vorab.json", "vom Mutanten\\n")
if (f() === 12) schreibe("data/neu.json", "1\\n")
process.exit(f() === 4 ? 0 : f() === 1 ? 0 : 1)
`)
  mkdirSync(join(repo, "kennz"))
  writeFileSync(join(repo, "kennz", "wert.json"), "{\"echt\":1}\n")
  writeFileSync(join(repo, "kennz", "vorab.json"), "eingecheckt\n")
  writeFileSync(join(repo, "dirty.mjs"), "export const d = 1\n")
  writeFileSync(join(repo, "data", "x.json"), "{\"alt\":1}\n")
  writeFileSync(join(repo, "data", "vor.json"), "eingecheckt\n")
  git(repo, "init", "-q")
  git(repo, "add", "-A")
  git(repo, "commit", "-q", "-m", "stand")
  writeFileSync(join(repo, "data", "vor.json"), "schon vorher geändert\n")
  writeFileSync(join(repo, "kennz", "vorab.json"), "schon vorher geändert\n")
  writeFileSync(join(repo, "lose.txt"), "vorher unversioniert\n")
  writeFileSync(join(repo, "dirty.mjs"), "export const d = 1 // lokal geändert\n")
  const m = (name, ersetze) => ({ name, datei: "a.mjs", suche: "() => 1", ersetze })
  const rettung = join(ordner, "rettung-tmp") // N-735: Rettungskopien des Läufers landen hier, nicht im echten /tmp
  mkdirSync(rettung)
  const fahre = (mutanten) => {
    const liste = join(repo, "..", `${repo.split(/[\\/]/).pop()}-liste.json`)
    writeFileSync(liste, JSON.stringify(mutanten))
    const r = spawnSync(process.execPath, [laeufer, liste, "--cwd", repo, "--timeout", "30", "--test", `${knoten} test.mjs`], { encoding: "utf8", stdin: "ignore", windowsHide: true, timeout: 120000, env: { ...process.env, TMPDIR: rettung, TEMP: rettung, TMP: rettung } })
    rmSync(liste)
    return { exit: r.status, aus: r.stdout + r.stderr }
  }
  const lies = (p) => (existsSync(join(repo, p)) ? readFileSync(join(repo, p), "utf8") : null)

  // Nur sauber rote Mutanten: Exit 0, die schon vorher geänderte Datei ist kein Fund.
  const sauber = fahre([m("sauber 3", "() => 3"), m("sauber 5", "() => 5")])
  assert.equal(sauber.exit, 0, sauber.aus)
  assert.ok(!sauber.aus.includes("schreibt in data/"), sauber.aus)
  assert.equal(lies("data/vor.json"), "schon vorher geändert\n", "Änderung von vorher bleibt unberührt")

  // Schreiber: rot ODER grün, in eine bereits geänderte Datei; Reihenfolge so, dass der Schreiber nicht der letzte ist.
  const dreck = fahre([m("schreibt rot", "() => 2"), m("sauber danach", "() => 5"), m("schreibt grün", "() => 4"), m("schreibt vor.json", "() => 6"), m("sauber am Ende", "() => 3")])
  assert.equal(dreck.exit, 1, "Schreiben in data/ macht den Lauf rot")
  assert.match(zeile(dreck.aus, "schreibt rot"), /^rot .*schreibt in data\/: data\/neu\.json, data\/sub\/n\.json, data\/x\.json \(zurückgesetzt\)/)
  assert.match(zeile(dreck.aus, "schreibt grün"), /^GRÜN .*schreibt in data\/: data\/neu\.json \(zurückgesetzt\)/, "auch ein überlebender Schreiber wird gemeldet")
  assert.match(zeile(dreck.aus, "schreibt vor.json"), /schreibt in data\/: data\/vor\.json/, "Datei, die schon vorher geändert war, wird bei erneuter Änderung gemeldet")
  for (const n of ["sauber danach", "sauber am Ende"]) assert.ok(!zeile(dreck.aus, n).includes("schreibt in data/"), `${n}: nicht dem Vorgänger anlasten`)
  assert.match(dreck.aus, /3 schreiben in data\/ \(Fehler des Laufs\)/)
  assert.equal(lies("data/x.json"), "{\"alt\":1}\n", "versionierte Datei auf den git-Stand zurück")
  assert.equal(lies("data/neu.json"), null, "neue Datei gelöscht")
  assert.equal(lies("data/sub/n.json"), null, "neue Datei im neuen Ordner gelöscht")
  assert.equal(lies("data/vor.json"), "schon vorher geändert\n", "vorher geänderte Datei auf ihren Stand von vorher zurück")
  assert.equal(spawnSync("git", ["status", "--porcelain", "-uall", "--", "data/"], { cwd: repo, encoding: "utf8", windowsHide: true, timeout: 60000 }).stdout.trimEnd(), " M data/vor.json", "git status wie vor dem Lauf")

  // Schreiber, der rot gefangen wird, aber der einzige Fehler ist: der Lauf endet trotzdem mit Exit 1 (nicht nur über Überlebende).
  const nurRot = fahre([m("nur schreibt rot", "() => 2"), m("sauber 3", "() => 3")])
  assert.equal(nurRot.exit, 1, `ein roter Mutant, der in data/ schreibt, macht den Lauf rot\n${nurRot.aus}`)
  assert.match(nurRot.aus, /mutationslaeufer: 2 rot, 0 überlebt, .*1 schreiben in data\/ \(Fehler des Laufs\), 1 schreiben außerhalb von data\/ \(Fehler des Laufs\), 2 gesamt/)
  assert.match(nurRot.aus, /Überlebende: 0 von 2/, "die maschinenlesbare Zeile zählt Schreiber nicht als Überlebende")
  assert.equal(lies("data/x.json"), "{\"alt\":1}\n")

  // N-363 Arbeitsbaum-Wache: Schreiber außerhalb von data/ (neue Datei im Wurzelordner, neue Datei im neuen Ordner, echte versionierte Datei,
  // schon vorher geänderte Datei) werden gemeldet und zurückgesetzt; saubere Mutanten davor und danach, vorhandene Reste und die mutierte Datei nie.
  const baum = fahre([m("sauber davor", "() => 3"), m("schreibt baum", "() => 8"), m("sauber mittendrin", "() => 5"), m("schreibt vorab", "() => 10"), m("sauber danach", "() => 3"), { name: "mutiert dirty.mjs", datei: "dirty.mjs", suche: "d = 1", ersetze: "d = 2" }])
  assert.equal(baum.exit, 1, `Schreiben außerhalb von data/ macht den Lauf rot\n${baum.aus}`)
  assert.match(zeile(baum.aus, "schreibt baum"), /^rot .*schreibt außerhalb von data\/: kennz\/wert\.json, tools\/neu\/rest\.txt, wurzel\.enc \(zurückgesetzt\)/, baum.aus)
  assert.match(zeile(baum.aus, "schreibt vorab"), /schreibt außerhalb von data\/: kennz\/vorab\.json \(zurückgesetzt\)/, baum.aus)
  for (const n of ["sauber davor", "sauber mittendrin", "sauber danach", "mutiert dirty.mjs"]) assert.ok(!zeile(baum.aus, n).includes("schreibt "), `${n}: nicht dem Nachbarn anlasten`)
  assert.ok(!baum.aus.includes("a.mjs (zurückgesetzt)") && !/schreibt außerhalb von data\/: [^\n]*a\.mjs/.test(baum.aus), "die vom Läufer mutierte Datei ist kein Fund")
  assert.match(baum.aus, /5 rot, 1 überlebt, .*2 schreiben außerhalb von data\/ \(Fehler des Laufs\), 6 gesamt/)
  assert.match(baum.aus, /Überlebende: 1 von 6/)
  assert.equal(lies("dirty.mjs"), "export const d = 1 // lokal geändert\n", "schon vorher geänderte, selbst mutierte Datei: Stand von vorher, kein Fund")
  const nurDaten = fahre([m("nur schreibt daten", "() => 12"), m("sauber 3", "() => 3")])
  assert.equal(nurDaten.exit, 1, `ein roter Mutant, der nur in data/ schreibt, macht den Lauf rot\n${nurDaten.aus}`)
  assert.ok(!nurDaten.aus.includes("außerhalb"), "nur data/ beschrieben: kein Befund außerhalb")
  const nurBaum = fahre([m("nur schreibt baum", "() => 8"), m("sauber 3", "() => 3")])
  assert.equal(nurBaum.exit, 1, `ein roter Mutant, der nur außerhalb von data/ schreibt, macht den Lauf rot\n${nurBaum.aus}`)
  assert.match(nurBaum.aus, /Überlebende: 0 von 2/, "Arbeitsbaum-Schreiber zählt nicht als Überlebender")
  assert.equal(lies("kennz/wert.json"), "{\"echt\":1}\n", "echte versionierte Datei außerhalb von data/ auf den git-Stand zurück")
  assert.equal(lies("wurzel.enc"), null, "neue Datei im Wurzelordner gelöscht")
  assert.equal(lies("tools/neu/rest.txt"), null, "neue Datei im neuen Ordner gelöscht")
  assert.equal(lies("kennz/vorab.json"), "schon vorher geändert\n", "vorher geänderte Datei auf ihren Stand von vorher zurück")
  assert.equal(lies("lose.txt"), "vorher unversioniert\n", "unversionierte Datei von vorher bleibt")
  assert.equal(lies("a.mjs"), "export const f = () => 1\n", "mutierte Datei wieder im Original")
  // N-735: was die Wache verwirft, liegt vorher als Kopie vor (versionierte, unversionierte und vorher geänderte Datei: je ein Fall).
  const gerettet = readdirSync(rettung).flatMap((d) => readdirSync(join(rettung, d)).map((f) => readFileSync(join(rettung, d, f), "utf8")))
  for (const inhalt of ["{\"echt\":0}\n", "geheim\n", "1\n", "vom Mutanten\n"]) assert.ok(gerettet.includes(inhalt), `Rettungskopie fehlt: ${JSON.stringify(inhalt)}`)
  assert.match(baum.aus, /wurzel\.enc wurde während des Laufs verändert; der Inhalt ist nach .* gerettet/, "die Rettung steht im Ausgabetext")
  const rest = spawnSync("git", ["status", "--porcelain", "-uall", "--", ".", ":!data"], { cwd: repo, encoding: "utf8", windowsHide: true, timeout: 60000 }).stdout.trimEnd()
  assert.equal(rest, " M dirty.mjs\n M kennz/vorab.json\n?? lose.txt", "git status außerhalb von data/ wie vor dem Lauf")

  // Reine Teile der Arbeitsbaum-Wache: data/ gehört der Datenwache, vom Läufer mutierte Dateien sind ausgenommen, Pfade verlassen den Baum nie.
  {
    const roh2 = " M tools/k.json\0?? wurzel.enc\0 M data/x.json\0 M a.mjs\0?? b.mjs.mutlauf-orig\0"
    const dir = mkdtempSync(join(tmpdir(), "mutlaeufer-baum-"))
    assert.deepEqual([...leseBaumStand(dir, ["a.mjs"], () => roh2).keys()], ["tools/k.json", "wurzel.enc"], "ohne data/ und ohne mutierte Datei")
    assert.deepEqual([...leseBaumStand(dir, [], () => roh2).keys()], ["tools/k.json", "wurzel.enc", "a.mjs"], "ohne Ausnahme zählt die Datei")
    assert.equal(leseBaumStand(dir, [], () => null), null, "ohne git keine Wache")
    assert.deepEqual(relativZuCwd(dir, [join(dir, "tools", "a.mjs")]), ["tools/a.mjs"])
    const aufruf2 = []
    const fake2 = (args) => aufruf2.push(args.join(" "))
    const aussen = baumZuruecksetzen(dir, ["../x", "/etc/y", ".git/config", "C:/z"], new Map(), new Map(["../x", "/etc/y", ".git/config", "C:/z"].map((p) => [p, { xy: " M", bytes: null }])), fake2)
    assert.equal(aussen.length, 4, "Pfade aus dem Arbeitsbaum hinaus oder in .git werden nie angefasst")
    assert.deepEqual(aufruf2, [])
    assert.deepEqual(baumZuruecksetzen(dir, ["tools/k.json"], new Map(), new Map([["tools/k.json", { xy: " M", bytes: Buffer.from("k") }]]), fake2), [])
    assert.deepEqual(aufruf2, ["checkout -- tools/k.json"], "versionierte Datei außerhalb von data/: git checkout nur dieses Pfads")
    rmSync(dir, { recursive: true, force: true })
  }

  // Reine Teile: Auslesen von `git status -z` (Umbenennung hat zwei Einträge, Läufer-Reste zählen nicht), Vergleich vor/nach, Rücksetzen.
  const wurzel = mkdtempSync(join(tmpdir(), "mutlaeufer-stand-"))
  mkdirSync(join(wurzel, "data"))
  writeFileSync(join(wurzel, "data", "neu.json"), "n")
  writeFileSync(join(wurzel, "data", "a.json"), "a")
  const roh = "R  data/neu.json\0data/alt.json\0 M data/a.json\0?? data/a.json.mutlauf-marke\0?? data/b.mjs.mutlauf-orig\0"
  assert.deepEqual([...leseDatenStand(wurzel, () => roh).keys()], ["data/neu.json", "data/a.json"], "Umbenennung: neuer Pfad, alter Eintrag übersprungen; Läufer-Reste ausgenommen")
  assert.equal(leseDatenStand(wurzel, () => roh).get("data/a.json").bytes.toString(), "a")
  assert.equal(leseDatenStand(wurzel, () => " D data/weg.json\0").get("data/weg.json").bytes, null, "gelöschte Datei: keine Bytes")
  const aufrufe = []
  const fake = (args) => aufrufe.push(args.join(" "))
  const fehlerAussen = datenZuruecksetzen(wurzel, ["geheim.txt", "../x"], new Map(), new Map([["geheim.txt", { xy: "??", bytes: null }], ["../x", { xy: " M", bytes: null }]]), fake)
  assert.equal(fehlerAussen.length, 2, "Pfade außerhalb von data/ werden nie angefasst")
  assert.deepEqual(aufrufe, [])
  assert.deepEqual(datenZuruecksetzen(wurzel, ["data/a.json"], new Map(), new Map([["data/a.json", { xy: " M", bytes: Buffer.from("a") }]]), fake), [])
  assert.deepEqual(aufrufe, ["checkout -- data/a.json"], "versionierte, neu geänderte Datei: git checkout nur dieses Pfads")
  assert.deepEqual(datenZuruecksetzen(wurzel, ["data/neu.json"], new Map(), new Map([["data/neu.json", { xy: "??", bytes: Buffer.from("n") }]]), fake), [])
  assert.equal(existsSync(join(wurzel, "data", "neu.json")), false, "unversionierte Datei gelöscht")
  assert.equal(aufrufe.length, 1, "kein git-Aufruf für unversionierte Dateien")
  rmSync(wurzel, { recursive: true, force: true })
  const s = (xy, text) => ({ xy, bytes: text === null ? null : Buffer.from(text) })
  const vor = new Map([["data/a", s(" M", "1")], ["data/b", s(" M", "2")]])
  const nach = new Map([["data/a", s(" M", "1")], ["data/b", s(" M", "3")], ["data/c", s("??", "x")], ["data/d", s(" D", null)]])
  assert.deepEqual(veraenderteDaten(vor, nach), ["data/b", "data/c", "data/d"])
  assert.deepEqual(veraenderteDaten(vor, new Map(vor)), [])
  assert.deepEqual(veraenderteDaten(new Map([["data/a", s(" M", "1")]]), new Map([["data/a", s("M ", "1")]])), ["data/a"], "gleiche Bytes, anders markiert (z. B. gestaged): Fund")
  assert.deepEqual(veraenderteDaten(new Map([["data/d", s(" D", null)]]), new Map([["data/d", s(" D", null)]])), [], "zweimal gelöscht: kein Fund")
  assert.deepEqual(veraenderteDaten(new Map([["data/d", s(" D", null)]]), new Map([["data/d", s(" M", "x")]])), ["data/d"], "gelöscht, dann wieder da: Fund")
  assert.equal(leseDatenStand(ordner), null, "ohne git-Arbeitsverzeichnis keine Wache")
  rmSync(repo, { recursive: true, force: true })
}

// 14. Aufräumen (N-17, 10.12.2026): Zeitlimit reißt den Test ab; sein TMPDIR (samt Datei eines Kindprozesses) ist danach weg,
// das Neben-Verzeichnis unverändert, die Prüflingsdatei bytegleich. Zwei Mutanten: beide Läufe räumen.
{
  const schreiber = `import { spawn } from "node:child_process"
import { appendFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
const d = mkdtempSync(join(tmpdir(), "einstellungen-bild-"))
writeFileSync(join(d, "rest.txt"), "x")
if (readFileSync("a.mjs", "utf8").includes("A = 0")) {
  // Wegwerf-Ordner des vorigen Laufs müssen schon während des Laufens weg sein, nicht erst am Ende.
  for (const alt of existsSync("tmp-pfade.txt") ? readFileSync("tmp-pfade.txt", "utf8").trim().split("\\n") : []) {
    if (existsSync(join(alt, ".."))) appendFileSync("tmp-noch-da.txt", alt + "\\n")
  }
  appendFileSync("tmp-pfade.txt", d + "\\n")
  // Der Test erbt die Umgebung des Läufers und sieht TMPDIR, TEMP und TMP auf demselben Ordner.
  appendFileSync("tmp-env.txt", [process.env.PATH !== undefined, process.env.TEMP === process.env.TMPDIR, process.env.TMP === process.env.TMPDIR].join() + "\\n")
  spawn(process.execPath, ["-e", "require('fs').writeFileSync(process.argv[1], 'k'); setTimeout(() => {}, 60000)", join(d, "kind.txt")], { stdio: "ignore" })
  setTimeout(() => {}, 60000)
}
`
  writeFileSync(join(ordner, "tmp-schreiber.mjs"), schreiber)
  const vorher = readdirSync(ordner).sort()
  const r = lauf([{ ...mut[9], name: "tmp-1" }, { ...mut[9], name: "tmp-2", tests: [`${knoten} tmp-schreiber.mjs`] }], ["--timeout", "3"], [`${knoten} tmp-schreiber.mjs`])
  assert.match(zeile(r.aus, "tmp-1"), /^rot\s+tmp-1 \(Zeitlimit\)/, r.aus)
  assert.match(zeile(r.aus, "tmp-2"), /^rot\s+tmp-2 \(Zeitlimit\)/, r.aus)
  const pfade = readFileSync(join(ordner, "tmp-pfade.txt"), "utf8").trim().split("\n")
  assert.equal(pfade.length, 2, "Fixture hat nicht beide TMPDIR-Pfade festgehalten")
  for (const d of pfade) {
    const tmp = dirname(d)
    assert.equal(dirname(tmp), tmpWurzel, "Test lief nicht im TMPDIR des Läufers")
    assert.match(basename(tmp), /^mutlauf-tmp-\d+-/, "TMPDIR hat nicht den Namen des Läufers")
    assert.ok(!existsSync(tmp), `Wegwerf-Ordner nach dem Zeitlimit noch da: ${tmp}`)
  }
  assert.deepEqual(readdirSync(tmpWurzel), [], "Nach dem Läufer liegt in der Wurzel der Wegwerf-Ordner nichts mehr")
  assert.equal(readFileSync(join(ordner, "tmp-env.txt"), "utf8"), "true,true,true\ntrue,true,true\n", "Umgebung des Tests: PATH erhalten, TEMP und TMP gleich TMPDIR")
  rmSync(join(ordner, "tmp-env.txt"))
  assert.notEqual(dirname(pfade[0]), dirname(pfade[1]), "je Lauf ein eigener TMPDIR")
  unversehrt()
  assert.ok(!existsSync(join(ordner, "tmp-noch-da.txt")), "Wegwerf-Ordner des vorigen Mutanten lag noch da, als der nächste lief")
  rmSync(join(ordner, "tmp-pfade.txt"))
  assert.deepEqual(readdirSync(ordner).filter((n) => !vorher.includes(n)), [], "Neben dem Prüfling bleibt nichts liegen")
}

// 14b. Fragment eines abgebrochenen Atomar-Schreibens (SIGKILL zwischen Schreiben und Umbenennen) wird beim Start entfernt,
// solange kein anderer Schreiber lebt; lebt einer (PID in der Marke), bleibt es.
{
  const datei = join(ordner, "frag.json")
  const fragmente = [".mutlauf-marke.mutlauf-tmp", ".mutlauf-orig.mutlauf-tmp", ".mutlauf-tmp"].map((e) => `${datei}${e}`)
  writeFileSync(datei, "{}\n")
  for (const f of fragmente) writeFileSync(f, "{\"halb")
  writeFileSync(`${datei}.mutlauf-marke`, JSON.stringify({ pid: 2147483646, mutant: null }))
  const lebtNur = (pid) => pid === 2147483646
  assert.deepEqual(raeumeFragmente(datei, lebtNur), [], "lebender Schreiber (PID der Marke): Fragmente bleiben")
  assert.ok(fragmente.every((f) => existsSync(f)))
  assert.deepEqual(stelleRestWieder([datei], lebtNur), [], "Start mit lebendem Schreiber: Fragmente bleiben")
  assert.ok(fragmente.every((f) => existsSync(f)), "Start mit lebendem Schreiber hat Fragmente entfernt")
  assert.deepEqual(stelleRestWieder([datei], () => false), [], "ohne Sicherung kein Rückspiel")
  assert.ok(fragmente.every((f) => !existsSync(f)), "Fragment nach dem Start noch da")
  assert.equal(readFileSync(datei, "utf8"), "{}\n")
  writeFileSync(fragmente[0], "{\"halb")
  writeFileSync(`${datei}.mutlauf-marke`, JSON.stringify({ pid: process.pid, mutant: null }))
  assert.equal(raeumeFragmente(datei, () => true).length, 1, "Marke mit eigener PID ist kein fremder Schreiber")
  writeFileSync(fragmente[0], "{\"halb")
  rmSync(`${datei}.mutlauf-marke`)
  assert.equal(raeumeFragmente(datei, () => true).length, 1, "ohne Marke ist kein Schreiber nachweisbar")
  rmSync(datei)
}

// 14c. Wegwerf-Ordner eines mit SIGKILL beendeten Läufers (tote PID im Namen) wird beim nächsten Start entfernt, der eines lebenden nicht.
{
  const wurzel = join(ordner, "tmp-wurzel")
  mkdirSync(wurzel)
  const eigener = `mutlauf-tmp-${process.pid}-abc`
  for (const n of ["mutlauf-tmp-2147483646-abc", "mutlauf-tmp-4242-abc", "anderer-ordner", "mutlauf-tmp-abc", eigener]) mkdirSync(join(wurzel, n))
  assert.deepEqual(raeumeVerwaisteTmp(wurzel, (pid) => pid === 4242), ["mutlauf-tmp-2147483646-abc"])
  assert.deepEqual(readdirSync(wurzel).sort(), ["anderer-ordner", "mutlauf-tmp-4242-abc", "mutlauf-tmp-abc", eigener].sort())
  rmSync(wurzel, { recursive: true })
  // Der echte Start räumt: ein Ordner mit toter PID in der Wurzel des Läufers (TMPDIR) ist nach einem Lauf weg.
  const verwaist = join(tmpWurzel, "mutlauf-tmp-2147483646-mutlaeufer-test")
  mkdirSync(verwaist, { recursive: true })
  lauf([mut[9]])
  assert.ok(!existsSync(verwaist), "Start hat den verwaisten Wegwerf-Ordner nicht entfernt")
  assert.deepEqual(readdirSync(tmpWurzel), [])
}

// N-735 (Befund N-702): Änderungen, die jemand WÄHREND des Laufs an Dateien macht, setzt der Läufer nie ohne Kopie zurück.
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
  // Frühere Fälle dieser Datei (baumZuruecksetzen/datenZuruecksetzen im eigenen Prozess) haben schon Kopien angelegt: erst wegräumen.
  rmSync(join(tmpdir(), `mutlauf-verworfen-${process.pid}`), { recursive: true, force: true })
  // Rückspiel des Originals: nur ein Inhalt, der weder Mutant noch Original ist, wird gerettet.
  const ziel = join(ordner, "rueck.mjs")
  writeFileSync(ziel, "Mutant")
  rettePfadFremd(ziel, Buf("Original"), "Mutant")
  writeFileSync(ziel, "Original")
  rettePfadFremd(ziel, Buf("Original"), "Mutant")
  assert.equal(readdirSync(tmpdir()).filter((n) => n === `mutlauf-verworfen-${process.pid}`).length, 0, "Mutant oder Original: keine Kopie")
  const eigener = join(tmpdir(), `mutlauf-verworfen-${process.pid}`)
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

rmSync(ordner, { recursive: true, force: true })
console.log("mutationslaeufer.test: ok")
