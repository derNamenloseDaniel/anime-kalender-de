// Test für N-608: tools/mutationslaeufer.mjs gibt bei Abbruch (Signal) eine Teil-Zusammenfassung aus und kennt Mutanten mit `gleichwertig`.
// N-686: dazu die Gesamtfrist `--frist` (Exit 3, Teilbericht; greift / greift nicht / ungültig).
// Aufruf: node tools/mutationslaeufer-frist.test.mjs [läufer.mjs]
// Kulisse unter os.tmpdir(); der Läufer läuft als eigener Prozess (echter Aufrufer, echtes Signal), nie ein Baustein allein.
// Glieder je Rolle (mindestens zwei): gleichwertig überlebt, gleichwertig rot, normal überlebt, normal rot, Abbruch mit und ohne --json.
import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { abbruchBericht, beiSignal, fristAbgelaufen, normalisiereListe } from "./mutationslaeufer.mjs"

const hier = dirname(fileURLToPath(import.meta.url))
const laeufer = process.argv[2] ?? join(hier, "mutationslaeufer.mjs")
const ordner = mkdtempSync(join(tmpdir(), "mutlaeufer-frist-"))
const knoten = `"${process.execPath}"`
const BEGRUENDUNG = "Kommentar-Konstante, kein Verhalten"

const QUELLE = [
  "export const NEBEN = 5",
  "export const NEBEN2 = 6",
  "export const EGAL = 7",
  "export const EGAL2 = 8",
  "export const SPAET = 9",
  "export const SPAET2 = 10",
  "export const HANG = 0",
  "export const LANGSAM = 0",
  "export function f() {",
  "  return 1",
  "}",
  "export function g() {",
  "  return 2",
  "}",
  "",
].join("\n")
writeFileSync(join(ordner, "a.mjs"), QUELLE)
// Der Test ist rot, wenn f/g geändert sind; bei `HANG = 1` hängt er (Abbruch-Fall) und legt vorher seine PID ab.
writeFileSync(
  join(ordner, "test.mjs"),
  'import { readFileSync, writeFileSync } from "node:fs"\nimport { f, g } from "./a.mjs"\nif (f() !== 1 || g() !== 2) process.exit(1)\nif (readFileSync("a.mjs", "utf8").includes("LANGSAM = 1")) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2500)\nif (readFileSync("a.mjs", "utf8").includes("HANG = 1")) {\n  writeFileSync("hang.pid", String(process.pid))\n  setInterval(() => {}, 1000)\n}\n',
)
const TESTS = [`${knoten} test.mjs`]
const m = (name, suche, ersetze, extra = {}) => ({ name, datei: "a.mjs", suche, ersetze, tests: TESTS, ...extra })

const rotA = m("rot A: f gibt 9", "return 1", "return 9")
const rotB = m("rot B: g gibt 3", "return 2", "return 3")
const lebtA = m("überlebt A: NEBEN", "NEBEN = 5", "NEBEN = 50")
const lebtB = m("überlebt B: NEBEN2", "NEBEN2 = 6", "NEBEN2 = 60")
const gleichLebtA = m("gleichwertig überlebt A: EGAL", "EGAL = 7", "EGAL = 70", { gleichwertig: BEGRUENDUNG })
const gleichLebtB = m("gleichwertig überlebt B: EGAL2", "EGAL2 = 8", "EGAL2 = 80", { gleichwertig: BEGRUENDUNG })
const gleichRotA = m("gleichwertig rot A: f gibt 8", "return 1", "return 8", { gleichwertig: BEGRUENDUNG })
const gleichRotB = m("gleichwertig rot B: g gibt 4", "return 2", "return 4", { gleichwertig: BEGRUENDUNG })
const haengt = m("hängt: HANG", "HANG = 0", "HANG = 1")
const spaetA = m("später A: SPAET", "SPAET = 9", "SPAET = 90")
const spaetB = m("später B: SPAET2", "SPAET2 = 10", "SPAET2 = 100")
const kontrolle = { name: "Kontrolle", aenderungen: [], tests: TESTS }

const env = { ...process.env, TMPDIR: ordner, TEMP: ordner, TMP: ordner }
let nr = 0
const schreibe = (liste) => {
  const datei = join(ordner, `liste-${++nr}.json`)
  writeFileSync(datei, JSON.stringify(liste))
  return datei
}
const argsFuer = (liste, extra) => [laeufer, schreibe(liste), "--cwd", ordner, "--timeout", "30", ...extra]
const fahre = (liste, extra = []) => {
  const r = spawnSync(process.execPath, argsFuer(liste, extra), { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], windowsHide: true, timeout: 120000, env })
  return { exit: r.status, aus: `${r.stdout}${r.stderr}` }
}
const unversehrt = () => assert.equal(readFileSync(join(ordner, "a.mjs"), "utf8"), QUELLE, "a.mjs nicht zurückgesetzt")
const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms))

try {
  // 1. normalisiereListe: Begründung ab 15 Zeichen (getrimmt) nötig, Kontrolle darf nicht gleichwertig sein; ohne Feld bleibt der Eintrag wie bisher.
  const norm = (x) => normalisiereListe([x])[0]
  assert.equal(norm({ ...rotA, gleichwertig: "  genau fünfzehn z  " }).gleichwertig, "genau fünfzehn z")
  assert.equal(norm(rotA).gleichwertig, undefined)
  assert.ok(!("gleichwertig" in norm(rotA)))
  assert.throws(() => norm({ ...rotA, gleichwertig: "zu kurz" }), /gleichwertig.*15 Zeichen/)
  assert.throws(() => norm({ ...rotA, gleichwertig: "               " }), /gleichwertig.*15 Zeichen/)
  assert.throws(() => norm({ ...rotA, gleichwertig: "" }), /gleichwertig.*15 Zeichen/)
  assert.throws(() => norm({ ...rotA, gleichwertig: true }), /gleichwertig.*15 Zeichen/)
  assert.throws(() => norm({ ...kontrolle, gleichwertig: BEGRUENDUNG }), /Kontrolle/)

  // 2. Prozess: nur gleichwertig überlebende und rote Mutanten → Exit 0; gezählt und ausgegeben, rote Markierung als Hinweis.
  const gut = fahre([kontrolle, rotA, rotB, gleichLebtA, gleichLebtB, gleichRotA, gleichRotB])
  assert.equal(gut.exit, 0, gut.aus)
  assert.match(gut.aus, /^gleichwertig überlebt: 2$/m, gut.aus)
  assert.match(gut.aus, /^GRÜN\s+gleichwertig überlebt A: EGAL \(gleichwertig: Kommentar-Konstante, kein Verhalten\)$/m, gut.aus)
  assert.match(gut.aus, /^Überlebende: 0 von 6$/m, gut.aus)
  assert.match(gut.aus, /4 rot, 0 überlebt/, gut.aus)
  assert.match(gut.aus, /^Hinweis: gleichwertig markiert, aber rot \(Markierung überholt\): gleichwertig rot A: f gibt 8$/m, gut.aus)
  assert.match(gut.aus, /^Hinweis: gleichwertig markiert, aber rot \(Markierung überholt\): gleichwertig rot B: g gibt 4$/m, gut.aus)
  assert.doesNotMatch(gut.aus, /Hinweis: gleichwertig markiert, aber rot[^\n]*gleichwertig überlebt/)
  unversehrt()

  // 3. Ein normal überlebender Mutant (zwei) bleibt ein Fehler, auch neben gleichwertigen.
  const schlecht = fahre([kontrolle, rotA, lebtA, lebtB, gleichLebtA, gleichLebtB])
  assert.equal(schlecht.exit, 1, schlecht.aus)
  assert.match(schlecht.aus, /^Überlebende: 2 von 5$/m, schlecht.aus)
  assert.match(schlecht.aus, /^gleichwertig überlebt: 2$/m, schlecht.aus)
  unversehrt()

  // 4. Ohne Markierung gibt es keine neue Zeile (Textausgabe wie bisher).
  const alt = fahre([kontrolle, rotA, rotB])
  assert.equal(alt.exit, 0, alt.aus)
  assert.doesNotMatch(alt.aus, /gleichwertig/)

  // 5. Ungültige Begründung im Prozess: Exit 2, kein Lauf.
  const kurz = fahre([rotA, { ...gleichLebtA, gleichwertig: "kurz" }])
  assert.equal(kurz.exit, 2, kurz.aus)
  assert.match(kurz.aus, /gleichwertig.*15 Zeichen/)
  unversehrt()

  // 6. --json: Feld gleichwertig (Begründung oder null), ergebnis bleibt das Urteil („GRÜN“ bei gleichwertig überlebt).
  const jsonDatei = join(ordner, "ergebnis.json")
  const mitJson = fahre([kontrolle, rotA, lebtA, gleichLebtA, gleichRotA], ["--json", jsonDatei])
  assert.equal(mitJson.exit, 1, mitJson.aus)
  const e = JSON.parse(readFileSync(jsonDatei, "utf8"))
  assert.deepEqual(e.map((x) => x.ergebnis), ["GRÜN", "rot", "GRÜN", "GRÜN", "rot"])
  assert.deepEqual(e.map((x) => x.gleichwertig), [null, null, null, BEGRUENDUNG, BEGRUENDUNG])

  // 7. abbruchBericht (rein): Teilstand, Namen der ungeprüften, JSON in Listenreihenfolge mit ergebnis „ungeprüft“.
  const liste = normalisiereListe([kontrolle, rotA, lebtA, gleichLebtA, gleichRotA, haengt, spaetA, spaetB])
  const z = (mut, urteil) => ({ m: mut, kontrolle: mut.aenderungen.length === 0, urteil, fangend: urteil === "rot" ? "t" : "", dauerMs: 5 })
  const teil = [z(liste[0], "GRÜN"), z(liste[1], "rot"), z(liste[2], "GRÜN"), z(liste[3], "GRÜN"), z(liste[4], "rot")]
  const b = abbruchBericht(liste, teil, "SIGTERM")
  const text = b.zeilen.join("\n")
  assert.match(text, /ABGEBROCHEN durch SIGTERM: 5 von 8 gelaufen, 3 ungeprüft/)
  assert.match(text, /2 rot, 1 überlebt/)
  assert.match(text, /^gleichwertig überlebt: 1$/m)
  assert.match(text, /^Ungeprüft: hängt: HANG; später A: SPAET; später B: SPAET2$/m)
  assert.match(text, /ungeprüft ist kein Grün/)
  assert.deepEqual(b.json.map((x) => x.ergebnis), ["GRÜN", "rot", "GRÜN", "GRÜN", "rot", "ungeprüft", "ungeprüft", "ungeprüft"])
  assert.deepEqual(b.json.map((x) => x.name), liste.map((x) => x.name))
  assert.deepEqual(b.json.slice(5).map((x) => [x.datei, x.zeile, x.kontrolle, x.faengt, x.dauerMs]), [["a.mjs", null, false, [], 0], ["a.mjs", null, false, [], 0], ["a.mjs", null, false, [], 0]])
  assert.match(b.json[5].detail, /SIGTERM/)
  assert.equal(b.json[3].gleichwertig, BEGRUENDUNG)
  assert.equal(b.json[5].gleichwertig, null)
  const nichts = abbruchBericht(liste, [], "SIGINT")
  assert.match(nichts.zeilen.join("\n"), /0 von 8 gelaufen, 8 ungeprüft/)
  assert.equal(nichts.json.filter((x) => x.ergebnis === "ungeprüft").length, 8)
  assert.ok(!nichts.zeilen.some((l) => /Überlebende|rot,/.test(l)), `kein Teilstand ohne gelaufene Mutanten: ${nichts.zeilen.join(" | ")}`)
  assert.match(abbruchBericht(liste, [], undefined).zeilen[0], /ABGEBROCHEN durch Signal:/)
  assert.match(abbruchBericht(liste, [], undefined).json[0].detail, /durch Signal$/)

  // 8. beiSignal: Zusammenfassung nach dem Zurückspielen, vor dem Exit; Signalname wird durchgereicht, ohne Rückruf bleibt die Reihenfolge wie bisher.
  const spur = []
  const abh = { kinder: new Set([{ pid: 1 }]), beendeBaum: () => spur.push("kill"), zuruecksetzen: () => spur.push("zurueck"), exit: (c) => spur.push(`exit${c}`) }
  beiSignal({ ...abh, zusammenfassung: (sig) => spur.push(`zusammen:${sig}`) }, "SIGHUP")
  assert.deepEqual(spur, ["kill", "zurueck", "zusammen:SIGHUP", "exit130"])
  spur.length = 0
  beiSignal(abh)
  assert.deepEqual(spur, ["kill", "zurueck", "exit130"])

  // 9. Abbruch im Prozess (SIGTERM mitten im Mutanten), ohne und mit --json: Exit 130, Teilstand und ungeprüfte Namen, Datei bytegleich.
  if (process.platform === "win32") console.log("mutationslaeufer-frist.test: Abbruch-Fall übersprungen (win32)")
  else {
    const abbruch = async (extra) => {
      rmSync(join(ordner, "hang.pid"), { force: true })
      const kind = spawn(process.execPath, argsFuer([kontrolle, rotA, lebtA, gleichLebtA, gleichRotA, haengt, spaetA, spaetB], extra), { stdio: ["ignore", "pipe", "pipe"], env, timeout: 120000 })
      let aus = ""
      kind.stdout.on("data", (d) => (aus += d))
      kind.stderr.on("data", (d) => (aus += d))
      const ende = new Promise((fertig) => kind.on("close", (code, signal) => fertig({ code, signal })))
      for (let i = 0; i < 200 && !existsSync(join(ordner, "hang.pid")); i++) await warte(100)
      assert.ok(existsSync(join(ordner, "hang.pid")), `Mutant „hängt“ wurde nicht gestartet: ${aus}`)
      kind.kill("SIGTERM")
      const erg = await ende
      assert.deepEqual(erg, { code: 130, signal: null }, aus)
      unversehrt()
      return aus
    }
    const ohneJson = await abbruch([])
    assert.match(ohneJson, /ABGEBROCHEN durch SIGTERM: 5 von 8 gelaufen, 3 ungeprüft/, ohneJson)
    assert.match(ohneJson, /^Ungeprüft: hängt: HANG; später A: SPAET; später B: SPAET2$/m, ohneJson)
    assert.match(ohneJson, /^gleichwertig überlebt: 1$/m, ohneJson)
    assert.match(ohneJson, /^Hinweis: gleichwertig markiert, aber rot/m, ohneJson)
    assert.ok(!existsSync(jsonDatei.replace("ergebnis", "abbruch")), "ohne --json keine Datei")

    const abbruchJson = join(ordner, "abbruch.json")
    const mitJsonAus = await abbruch(["--json", abbruchJson])
    assert.match(mitJsonAus, /3 ungeprüft/, mitJsonAus)
    const j = JSON.parse(readFileSync(abbruchJson, "utf8"))
    assert.deepEqual(j.map((x) => x.ergebnis), ["GRÜN", "rot", "GRÜN", "GRÜN", "rot", "ungeprüft", "ungeprüft", "ungeprüft"])
    assert.deepEqual(j.slice(5).map((x) => x.name), ["hängt: HANG", "später A: SPAET", "später B: SPAET2"])
    assert.equal(j[3].gleichwertig, BEGRUENDUNG)

    // N-623: nicht beschreibbarer --json-Pfad (Ordner fehlt, und der Pfad ist ein Ordner): Exit bleibt 130 (prüft der Helfer), Fehler steht auf stderr,
    // Textzusammenfassung und Rückspiel sind trotzdem geschehen.
    for (const pfad of [join(ordner, "gibt-es-nicht", "abbruch.json"), ordner]) {
      const unbeschreibbar = await abbruch(["--json", pfad])
      assert.match(unbeschreibbar, /ABGEBROCHEN durch SIGTERM: 5 von 8 gelaufen, 3 ungeprüft/, unbeschreibbar)
      assert.match(unbeschreibbar, /mutationslaeufer: --json-Datei nicht geschrieben \(/, unbeschreibbar)
      assert.doesNotMatch(unbeschreibbar, /\n\s+at /, `keine Ausnahme mit Stapel: ${unbeschreibbar}`)
    }
    assert.ok(!existsSync(join(ordner, "gibt-es-nicht")), "Ordner wurde nicht angelegt")
  }
  // 10. fristAbgelaufen (rein, Soll-Literale): greift ab genau der Frist, nie ohne Frist (zwei Glieder je Rolle).
  assert.equal(fristAbgelaufen(1000, 1999, 1), false)
  assert.equal(fristAbgelaufen(1000, 2000, 1), true)
  assert.equal(fristAbgelaufen(0, 499, 0.5), false)
  assert.equal(fristAbgelaufen(0, 500, 0.5), true)
  assert.equal(fristAbgelaufen(0, 9999999, null), false)
  assert.equal(fristAbgelaufen(5, 5, null), false)

  // 11. --frist im Prozess, Frist greift: der langsame Mutant (2,5 s) läuft über die Frist von 1 s hinaus, danach stoppt der Läufer mit Exit 3,
  // die drei letzten Mutanten stehen als ungeprüft im Teilbericht (Text und --json), die Datei ist bytegleich zurückgespielt.
  const langsam = m("langsam: LANGSAM", "LANGSAM = 0", "LANGSAM = 1", { gleichwertig: BEGRUENDUNG })
  const frist1 = join(ordner, "frist1.json")
  const greift = fahre([kontrolle, rotA, langsam, lebtA, lebtB, rotB], ["--frist", "1", "--json", frist1])
  assert.equal(greift.exit, 3, greift.aus)
  assert.match(greift.aus, /ABGEBROCHEN durch Frist \(1 s\): [1-5] von 6 gelaufen, [1-5] ungeprüft \(ungeprüft ist kein Grün\)/, greift.aus)
  assert.match(greift.aus, /^Ungeprüft: (.*; )?überlebt A: NEBEN; überlebt B: NEBEN2; rot B: g gibt 3$/m, greift.aus)
  assert.match(greift.aus, /^Überlebende: 0 von [1-3]$/m, "ungeprüfte Mutanten zählen nicht als überlebt")
  const fj = JSON.parse(readFileSync(frist1, "utf8"))
  assert.equal(fj.length, 6)
  assert.deepEqual(fj.slice(3).map((x) => [x.name, x.ergebnis]), [["überlebt A: NEBEN", "ungeprüft"], ["überlebt B: NEBEN2", "ungeprüft"], ["rot B: g gibt 3", "ungeprüft"]])
  assert.match(fj[3].detail, /Frist \(1 s\)/)
  unversehrt()
  // Zweites Glied: ein schon überlebender Mutant vor dem langsamen ändert nichts am Exit 3 (ungeprüft ist kein Grün und kein Überlebenden-Urteil).
  const greift2 = fahre([kontrolle, lebtA, langsam, lebtB, rotB], ["--frist", "1"])
  assert.equal(greift2.exit, 3, greift2.aus)
  assert.match(greift2.aus, /^Ungeprüft: (.*; )?überlebt B: NEBEN2; rot B: g gibt 3$/m, greift2.aus)
  unversehrt()

  // 12. Frist greift nicht: alle laufen, Exit wie ohne Frist (0 bei lauter roten, 1 bei einem Überlebenden), kein Teilbericht.
  const reicht = fahre([kontrolle, rotA, rotB], ["--frist", "600"])
  assert.equal(reicht.exit, 0, reicht.aus)
  assert.match(reicht.aus, /^Überlebende: 0 von 2$/m, reicht.aus)
  assert.doesNotMatch(reicht.aus, /ABGEBROCHEN|Ungeprüft/)
  const reicht2 = fahre([kontrolle, rotA, lebtA], ["--frist", "600"])
  assert.equal(reicht2.exit, 1, reicht2.aus)
  assert.match(reicht2.aus, /^Überlebende: 1 von 2$/m, reicht2.aus)
  assert.doesNotMatch(reicht2.aus, /ABGEBROCHEN/)
  unversehrt()

  // 13. Ungültige Frist (0, kein Zahlenwert, negativ): Exit 2 mit Aufruftext (der Wert gilt nicht als Liste oder als unbekanntes Flag), nichts mutiert.
  for (const wert of ["0", "abc", "-5"]) {
    const kaputt = fahre([kontrolle, rotA], ["--frist", wert])
    assert.equal(kaputt.exit, 2, kaputt.aus)
    assert.match(kaputt.aus, /Aufruf: mutationslaeufer\.mjs .*\[--frist <sek>\]/, kaputt.aus)
    assert.doesNotMatch(kaputt.aus, /unbekanntes Flag/)
  }
  unversehrt()
  console.log("mutationslaeufer-frist.test: ok")
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
