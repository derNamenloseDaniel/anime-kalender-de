#!/usr/bin/env node
/**
 * Mutationsläufer: je Mutant eine oder mehrere Textänderungen (auch in mehreren Dateien) einspielen,
 * Testbefehl(e) laufen lassen, Dateien aus der Kopie zurücksetzen. Rot = entdeckt, GRÜN = überlebt.
 *
 * Aufruf: node tools/mutationslaeufer.mjs <mutanten.json> --test "<befehl>" [--test "<befehl>" …]
 *           [--cwd <ordner>] [--timeout <sek>] [--log <ordner>] [--json <datei>]
 * --json <datei>: schreibt nach dem Lauf eine JSON-Liste, je Mutant in Listenreihenfolge { name, datei, zeile, ergebnis, kontrolle, faengt, detail, dauerMs }
 *   (nur dort, wo der Aufrufer sie hinlegt). ergebnis ist das Urteil des Läufers unverändert („rot“, „GRÜN“ = überlebt, „nicht gefunden“, „mehrdeutig“,
 *   „wirkungslos“, „unbrauchbar“); ein Zeitlimit steht als detail „Zeitlimit“ bei „rot“. datei/zeile: erste Änderung, null bei der Kontrolle.
 *   faengt: der erste rote Testbefehl (der Läufer bricht dort ab), sonst []. Textausgabe und Exit-Codes bleiben gleich.
 * Mutanten (JSON-Liste), Dateipfade relativ zu --cwd, Windows-, Git-Bash- (/c/…) und Slash-Pfade:
 *   { "name": "…", "aenderungen": [{ "datei": "a.ts", "suche": "…", "ersetze": "…", "nr": 2, "zeile": 14 }],
 *     "tests": ["…"] }      // tests je Mutant überschreibt --test
 *   { "datei": "a.ts", "suche": "…", "ersetze": "…" }   // Kurzform mit einer Änderung
 *   { "name": "Kontrolle", "aenderungen": [] }          // unmutierter Kontrollmutant, muss grün bleiben;
 *     // ohne tests und ohne --test fährt er die tests aller Mutanten der Liste
 * suche darf mehrzeilig sein (\n); kommt sie mehrfach vor, wählt zeile (Vorkommen auf dieser Zeile) aus, und nr
 * (n-tes Vorkommen auf dieser Zeile, ab 1) nur, wenn suche dort mehrfach steht; nr ohne zeile und mehrere Fundstellen
 * gilt als mehrdeutig (Q9d: die globale Zählung rutscht still auf die falsche Stelle). Eindeutige suche gilt auch auf anderer zeile, der Läufer meldet dann „Hinweis <datei>: zeile verrutscht: Liste sagt N, Anker steht auf M“ (Q9s, nur Hinweis). suche "@ENDE" hängt ersetze an.
 * Mehrere Änderungen einer Datei beziehen sich alle auf das Original (kein Verschieben der Anker).
 * Sicherung: atomare Kopie `<datei>.mutlauf-orig` plus Marke `.mutlauf-marke` (PID, Mutanten-Hash); Rückspiel bei Signal und Ende, nach SIGKILL beim nächsten Start nur, wenn kein Schreiber lebt und die Datei nachweislich der Mutant ist, sonst Exit 2.
 * Vor dem Testlauf druckt der Läufer je Mutant `@@ Datei:Zeile` mit `-`/`+`-Zeilen; ändert die Änderung den Text nicht
 * (suche == ersetze), gilt der Mutant als „wirkungslos“ (unbrauchbar, Exit 1) und die Tests laufen nicht.
 * Mutant ohne ausführbaren Testbefehl (fehlt, leer): „unbrauchbar“, wird nicht gefahren; Liste ganz ohne Test: Exit 1.
 * Datenwache (N-38): liegt --cwd in einem git-Arbeitsverzeichnis, vergleicht der Läufer nach jedem Mutanten `git status` von `data/` mit dem
 * Stand davor; Neues oder Geändertes wird zurückgesetzt (nur diese Pfade) und gilt als Fehler des Laufs (Exit 1, Zeile „schreibt in data/“).
 * Arbeitsbaum-Wache (N-363): dieselbe Wache für den ganzen Arbeitsbaum außerhalb von data/ (`git status` vor/nach jedem Mutanten, die vom Läufer
 *   selbst mutierten Dateien ausgenommen): neue Dateien werden gelöscht, geänderte auf ihren Stand von vorher bzw. den git-Stand gesetzt; Fund
 *   als eigener Befund „schreibt außerhalb von data/“ (Exit 1). Anlass: ein Mutant überschrieb eine echte Kennzahlen-Datei, ein anderer legte im Wurzelordner eine Datei ab.
 * Fehlt `claude` im PATH (Runner ohne CLI, Exit 127 in Lauf 49183964284), werden Tests, die `claude` aufrufen (Mod-Tests `claude plugin test`), nicht
 * gefahren: Grundlauf und Mutanten lassen sie aus, ein Mutant ohne übrigen Test heißt „übersprungen“ (auch ein grüner Rest mit ausgelassenem Test).
 * „übersprungen“ ist weder rot noch überlebt noch bestanden: Zeile `::warning::` mit Anzahl und Grund, `Übersprungen: N`, Schlusszeile und Tabelle nennen es,
 * der Exit bleibt davon unberührt. Mit claude im PATH (lokal) läuft alles wie bisher.
 * gleichwertig (N-608): ein Mutant darf `"gleichwertig": "<Begründung, mindestens 15 Zeichen>"` tragen (auch in der Kurzform). Er läuft mit; überlebt er, ist das kein Fehler,
 *   wird aber getrennt gezählt („gleichwertig überlebt: n“, nicht in „Überlebende“); wird er rot, steht ein Hinweis „Markierung überholt“. Ohne Begründung oder an einer Kontrolle: Exit 2.
 *   --json trägt das Feld je Eintrag (Begründung oder null), ergebnis bleibt das Urteil („GRÜN“).
 * Abbruch (N-608): bei SIGINT/SIGTERM/SIGBREAK/SIGHUP (auch das Zeitlimit des Aufrufers) spielt der Läufer die Dateien zurück, gibt eine Teil-Zusammenfassung aus
 *   (gelaufen, rot, überlebt, ungeprüft, Liste der ungeprüften Namen) und schreibt mit --json die Liste mit ergebnis „ungeprüft“ für die nicht gelaufenen; Exit 130 (kein Grün).
 * Exit 0 alle rot (Kontrollen grün), 1 Überlebende/unbrauchbare/Schreiber in data/ oder im Arbeitsbaum, 2 Aufruf/Grundlauf rot/Rückspiel kaputt.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, relative, resolve, sep, win32 } from "node:path"
import { pathToFileURL } from "node:url"

export function normalisierePfad(pfad, cwd, plattform = process.platform) {
  const bash = /^\/([a-zA-Z])(\/.*)?$/.exec(pfad)
  // Ein Laufwerkspfad ist nur für win32 aufzulösen; alles andere folgt der Plattform des Aufrufers.
  if (plattform === "win32" && bash) return win32.resolve(cwd, `${bash[1].toUpperCase()}:${bash[2] ?? "/"}`)
  return resolve(cwd, pfad)
}

function alleVorkommen(text, suche) {
  const treffer = []
  for (let i = text.indexOf(suche); i >= 0; i = text.indexOf(suche, i + suche.length)) treffer.push(i)
  return treffer
}

export function zeileVon(text, index) {
  return text.slice(0, index).split("\n").length
}

// Suchtext an das Zeilenende der Quelle anpassen (CRLF-Quelle, LF-Suchtext).
const passeZeilenende = (text, s) => (text.includes("\r\n") && !s.includes("\r\n") ? s.replace(/\n/g, "\r\n") : s)

// Zeilen (aufsteigend, je Zeile einmal), auf denen der Suchtext des Ankers beginnt; dieselbe Suche wie findeStelle.
export function trefferZeilen(text, a) {
  return [...new Set(alleVorkommen(text, passeZeilenende(text, a.suche)).map((i) => zeileVon(text, i)))]
}

// Ein Anker im Originaltext: { index, laenge, ersetze } oder { fehler }.
export function findeStelle(text, a) {
  const crlf = text.includes("\r\n")
  const passe = (s) => passeZeilenende(text, s)
  const ersetze = passe(a.ersetze)
  if (a.suche === "@ENDE") {
    const nl = crlf ? "\r\n" : "\n"
    return { index: text.length, laenge: 0, ersetze: (text.endsWith("\n") ? "" : nl) + ersetze + nl }
  }
  const suche = passe(a.suche)
  let treffer = alleVorkommen(text, suche)
  if (treffer.length === 0) return { fehler: "nicht gefunden" }
  // zeile ist nur Hinweis: ein eindeutiger Anker gilt, auch wenn die Zeile nach Verschiebungen nicht mehr stimmt.
  if (a.zeile !== undefined && treffer.length > 1) {
    treffer = treffer.filter((i) => zeileVon(text, i) === a.zeile)
    if (treffer.length === 0) return { fehler: `nicht gefunden auf Zeile ${a.zeile}` }
  }
  // Q9d: nr allein zählt global und rutscht still auf die falsche Stelle, sobald davor ein Vorkommen dazukommt oder wegfällt.
  // Mehrere Fundstellen verlangen deshalb zeile; nr zählt dann nur innerhalb der Zeile.
  if (a.zeile === undefined && treffer.length > 1) return { fehler: `mehrdeutig (${treffer.length}-mal${a.nr === undefined ? "" : ", nr gilt nur mit zeile"})` }
  if (a.nr === undefined && treffer.length > 1) return { fehler: `mehrdeutig (${treffer.length}-mal)` }
  const index = treffer[(a.nr ?? 1) - 1]
  if (index === undefined) return { fehler: `Vorkommen ${a.nr} fehlt (nur ${treffer.length})` }
  // Q9s: ein eindeutiger Anker gilt auch auf anderer Zeile, der Läufer meldet die Abweichung nur (kein Urteil, kein Exit-Code).
  const ist = zeileVon(text, index)
  return { index, laenge: suche.length, ersetze, ...(a.zeile !== undefined && ist !== a.zeile ? { verrutscht: { soll: a.zeile, ist } } : {}) }
}

// Listentext -> JSON; ein führendes BOM (Windows-Editoren) wird verworfen.
export const parseListeText = (text) => JSON.parse(text.replace(/^﻿/, ""))

export function normalisiereListe(liste) {
  if (!Array.isArray(liste)) throw new Error("Mutantenliste muss ein JSON-Array sein")
  return liste.map((m, i) => {
    const aenderungen = m.aenderungen ?? [{ datei: m.datei, suche: m.suche, ersetze: m.ersetze, nr: m.nr, zeile: m.zeile }]
    for (const a of aenderungen) {
      const ok = typeof a.datei === "string" && typeof a.suche === "string" && a.suche !== "" && typeof a.ersetze === "string"
      if (!ok) throw new Error(`Mutant ${i + 1}: datei/suche/ersetze fehlen oder sind leer: ${JSON.stringify(a)}`)
    }
    if (m.tests !== undefined && !Array.isArray(m.tests)) throw new Error(`Mutant ${i + 1}: "tests" muss eine Liste von Befehlen sein, kein ${typeof m.tests}: ${JSON.stringify(m.tests)}`)
    // N-608: gleichwertig = Begründung (≥ 15 Zeichen), warum der Mutant das Verhalten nicht ändert; sein Überleben ist dann kein Fehler.
    if (m.gleichwertig !== undefined && (typeof m.gleichwertig !== "string" || m.gleichwertig.trim().length < 15)) throw new Error(`Mutant ${i + 1}: "gleichwertig" braucht eine Begründung von mindestens 15 Zeichen: ${JSON.stringify(m.gleichwertig)}`)
    if (m.gleichwertig !== undefined && aenderungen.length === 0) throw new Error(`Mutant ${i + 1}: eine Kontrolle kann nicht "gleichwertig" sein`)
    return { name: m.name ?? `m${i + 1}`, aenderungen, tests: m.tests, ...(m.gleichwertig === undefined ? {} : { gleichwertig: m.gleichwertig.trim() }) }
  })
}

// Plan eines Mutanten gegen die Originaltexte: { texte: Map<pfad,text>, diff } oder { urteil, detail }.
export function planeMutant(m, originale, cwd) {
  const jeDatei = new Map()
  const diff = []
  const hinweise = []
  const stellen = []
  for (const a of m.aenderungen) {
    const pfad = normalisierePfad(a.datei, cwd)
    const orig = originale.get(pfad).toString("utf8")
    const s = findeStelle(orig, a)
    if (s.fehler) return { urteil: s.fehler.startsWith("mehrdeutig") ? "mehrdeutig" : "nicht gefunden", detail: `${a.datei}: ${s.fehler}` }
    if (!jeDatei.has(pfad)) jeDatei.set(pfad, [])
    jeDatei.get(pfad).push(s)
    if (s.verrutscht) hinweise.push(`Hinweis ${a.datei}: zeile verrutscht: Liste sagt ${s.verrutscht.soll}, Anker steht auf ${s.verrutscht.ist}`)
    const alt = orig.slice(s.index, s.index + s.laenge)
    stellen.push({ datei: a.datei, zeile: zeileVon(orig, s.index) })
    diff.push(`@@ ${a.datei}:${zeileVon(orig, s.index)}`, ...alt.split("\n").map((z) => `- ${z}`), ...s.ersetze.split("\n").map((z) => `+ ${z}`))
  }
  const texte = new Map()
  for (const [pfad, stellen] of jeDatei) {
    let text = originale.get(pfad).toString("utf8")
    stellen.sort((x, y) => y.index - x.index)
    for (let i = 1; i < stellen.length; i++) {
      if (stellen[i].index + stellen[i].laenge > stellen[i - 1].index) return { urteil: "nicht gefunden", detail: "Änderungen überlappen" }
    }
    for (const s of stellen) text = text.slice(0, s.index) + s.ersetze + text.slice(s.index + s.laenge)
    texte.set(pfad, text)
  }
  const gleich = [...texte].every(([pfad, t]) => t === originale.get(pfad).toString("utf8"))
  if (m.aenderungen.length > 0 && gleich) return { urteil: "wirkungslos", detail: "Text nach der Änderung unverändert", diff, hinweise, stellen }
  return { texte, diff, hinweise, stellen }
}

// Laufende Testprozesse: ein Signal an den Läufer beendet sie vor dem Zurückspielen.
const laufendeKinder = new Set()
// Wegwerf-Ordner (TMPDIR) der laufenden Tests: Reste abgebrochener Tests bleiben nie unter /tmp liegen.
const laufendeTmp = new Set()

export const TMP_VORSILBE = "mutlauf-tmp-"

// Nach SIGKILL des Läufers bleibt sein Wegwerf-Ordner (`mutlauf-tmp-<PID>-…`) liegen: beim nächsten Start entfernen, wenn die PID tot ist.
export function raeumeVerwaisteTmp(wurzel = tmpdir(), lebt = prozessLebt) {
  const entfernt = []
  for (const name of readdirSync(wurzel)) {
    const m = new RegExp(`^${TMP_VORSILBE}(\\d+)-`).exec(name)
    if (!m || Number(m[1]) === process.pid || lebt(Number(m[1]))) continue
    raeumeTmp(join(wurzel, name))
    entfernt.push(name)
  }
  return entfernt
}

export function raeumeTmp(ordner) {
  laufendeTmp.delete(ordner)
  try {
    rmSync(ordner, { recursive: true, force: true, maxRetries: 3 })
  } catch (e) {
    console.error(`mutationslaeufer: Wegwerf-Ordner ${ordner} nicht entfernt: ${e.message}`)
  }
}

function beendeBaum(kind) {
  if (process.platform !== "win32") {
    try {
      process.kill(-kind.pid, "SIGKILL")
    } catch {
      kind.kill("SIGKILL")
    }
    return
  }
  try {
    execFileSync("taskkill", ["/F", "/T", "/PID", String(kind.pid)], { stdio: "ignore", windowsHide: true })
  } catch {
    // Prozess war schon weg
  }
}

export function laufTest(befehl, cwd, timeoutSek) {
  return new Promise((fertig) => {
    let ausgabe = ""
    let kind
    // Eigener TMPDIR je Testlauf: was der Test (auch nach Zeitlimit) dort anlegt, wird nach dem Lauf entfernt.
    const tmp = mkdtempSync(join(tmpdir(), `${TMP_VORSILBE}${process.pid}-`))
    laufendeTmp.add(tmp)
    try {
      kind = spawn(befehl, { cwd, env: { ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp }, shell: true, detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"], windowsHide: true })
    } catch (e) {
      // Startfehler (z. B. ungültiges Argument) wirft synchron: als roter Test werten, nicht den Lauf abbrechen.
      raeumeTmp(tmp)
      fertig({ gruen: false, abgelaufen: false, code: -1, ausgabe: String(e) })
      return
    }
    const sammle = (d) => {
      ausgabe = (ausgabe + d).slice(-4000)
    }
    laufendeKinder.add(kind)
    kind.stdout.on("data", sammle)
    kind.stderr.on("data", sammle)
    let abgelaufen = false
    const uhr = setTimeout(() => {
      abgelaufen = true
      beendeBaum(kind)
    }, timeoutSek * 1000)
    kind.on("close", (code) => {
      laufendeKinder.delete(kind)
      clearTimeout(uhr)
      raeumeTmp(tmp)
      fertig({ gruen: !abgelaufen && code === 0, abgelaufen, code, ausgabe })
    })
    kind.on("error", (e) => {
      laufendeKinder.delete(kind)
      clearTimeout(uhr)
      raeumeTmp(tmp)
      fertig({ gruen: false, abgelaufen: false, code: -1, ausgabe: String(e) })
    })
  })
}

// Leerer oder nur aus Leerraum bestehender Befehl läuft in der Shell als „grün“: nie als Test zählen (Lehre 132, 17.11.2026).
export const ausfuehrbareTests = (tests) => (tests ?? []).filter((t) => typeof t === "string" && t.trim() !== "")
// Eine unmutierte Kontrolle hat vermutlich nichts geprüft (Lehre 132, 17.11.2026), wenn sie unter 1 s blieb UND jeder Test nichts ausgab
// (N-363, V66: schnelle, rein synchrone Tests, die ihr Ergebnis ausgeben, warnten fast jede Liste an; die Warnung wurde als Lärm überlesen).
// Nur Warnung, kein Exit-Wechsel. `stumm` kommt aus probiereTests (alle grünen Tests gaben weder auf stdout noch auf stderr etwas aus).
export const KONTROLLE_MIN_MS = 1000
export const kontrolleVerdaechtig = ({ kontrolle, urteil, stumm }, dauerMs) => Boolean(kontrolle) && urteil === "GRÜN" && dauerMs < KONTROLLE_MIN_MS && stumm === true
const testsVon = (m, opt) => ausfuehrbareTests(m.tests ?? opt.tests)

// Tests, die die claude-CLI aufrufen (`claude …` am Anfang oder nach `&`, `;`, `|`, `(`, also auch `&&` und `||`): im Runner gibt es sie nicht (Exit 127).
export const brauchtClaude = (test) => /(?:^|&|[;|(])\s*claude(?:\s|$)/.test(test)
const istDatei = (p) => {
  try {
    return statSync(p).isFile()
  } catch {
    return false
  }
}
export function claudeImPfad(pfad = process.env.PATH ?? "", plattform = process.platform, datei = istDatei) {
  const endungen = plattform === "win32" ? ["", ".exe", ".cmd", ".bat"] : [""]
  return pfad.split(plattform === "win32" ? ";" : ":").filter(Boolean).some((d) => endungen.some((e) => datei(join(d, `claude${e}`))))
}
export const laufbareTests = (tests, hatClaude) => (hatClaude ? tests : tests.filter((t) => !brauchtClaude(t)))
export const UEBERSPRUNGEN_GRUND = "claude fehlt im PATH"
const uebersprungene = (zeilen) => zeilen.filter((z) => z.urteil === "übersprungen" && !z.kontrolle)

// Tests der Reihe nach, beim ersten roten Schluss: { urteil, fangend, ausgabe }; grün: stumm = kein Test gab irgendetwas aus.
export async function probiereTests(tests, cwd, timeout) {
  let stumm = true
  for (const t of tests) {
    const r = await laufTest(t, cwd, timeout)
    if (!r.gruen) return { urteil: "rot", fangend: t, detail: r.abgelaufen ? "Zeitlimit" : `Exit ${r.code}`, ausgabe: r.ausgabe }
    if (r.ausgabe.trim() !== "") stumm = false
  }
  return { urteil: "GRÜN", fangend: "", detail: "alle Tests grün", ausgabe: "", stumm }
}

/**
 * Flag-Wache (N-175), absichtlich hier statt aus tools/flags-pruefen.mjs: mutationsprobe.yml kopiert nur diese eine Datei aus main
 * (sparse-checkout), ein Import des Nachbarn bräuchte eine Workflow-Änderung. Gleiche Regel wie flags-pruefen.mjs (Test: tools/werkzeug-flags.test.mjs).
 * `--help`/`-h` zeigt die Nutzung (Exit 0), ein unbekanntes Flag (`-` plus Buchstabe oder Strich) endet mit Exit 2, bevor eine Datei gelesen oder mutiert wird.
 */
const NUTZUNG = 'mutationslaeufer.mjs <mutanten.json> --test "<befehl>" [--test …] [--cwd <ordner>] [--timeout <sek>] [--log <ordner>] [--json <datei>]'
const FLAG_WERTE = { "--test": 1, "--cwd": 1, "--timeout": 1, "--log": 1, "--json": 1 }
export function flagWache(argv) {
  let unbekannt = null
  let wertFehler = null
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--help" || a === "-h") {
      console.log(`Aufruf: node tools/${NUTZUNG}`)
      return 0
    }
    if (Object.hasOwn(FLAG_WERTE, a)) {
      // N-722: fehlender Wert, Schalter als Wert oder bei --timeout eine Nicht-Zahl enden vor jedem Dateizugriff mit Exit 2 (Befund N-716: --json ohne Datei).
      const w = argv[i + 1]
      if (wertFehler === null && (w === undefined || /^--[A-Za-z]/.test(w))) wertFehler = `${a} braucht einen Wert, ${w === undefined ? "es kommt keiner" : `bekam den Schalter ${w}`}`
      else if (wertFehler === null && a === "--timeout" && !/^-?\d+(\.\d+)?$/.test(w)) wertFehler = `--timeout braucht eine Zahl, bekam „${w}“`
      i += FLAG_WERTE[a]
    } else if (/^-[A-Za-z-]/.test(a) && unbekannt === null) unbekannt = a
  }
  if (unbekannt === null && wertFehler === null) return null
  console.error(`mutationslaeufer.mjs: ${unbekannt === null ? wertFehler : `unbekanntes Flag ${unbekannt}`}, nichts getan.\nAufruf: node tools/${NUTZUNG}`)
  return 2
}

function parseArgs(argv) {
  const opt = { tests: [], timeout: 300, cwd: process.cwd(), log: "", json: "", liste: "" }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--test") opt.tests.push(argv[++i] ?? "")
    else if (a === "--cwd") opt.cwd = resolve(argv[++i] ?? ".")
    else if (a === "--timeout") opt.timeout = Number(argv[++i])
    else if (a === "--log") opt.log = resolve(argv[++i] ?? ".")
    else if (a === "--json") opt.json = resolve(argv[++i] ?? ".")
    else opt.liste = a
  }
  return opt
}

const kuerze = (s, n) => s.replace(/\s+/g, " ").replace(/\|/g, "\\|").slice(0, n)

export function tabelle(zeilen) {
  const kopf = ["| Nr | Mutant | Dateien | Urteil | fangender Test |", "|---|---|---|---|---|"]
  const rest = zeilen.map((z, i) => {
    const dateien = [...new Set(z.m.aenderungen.map((a) => a.datei))].join(", ") || "-"
    return `| ${i + 1} | ${kuerze(z.m.name, 60)} | ${dateien} | ${z.urteil}${z.detail ? ` (${kuerze(z.detail, 40)})` : ""} | ${kuerze(z.fangend ?? "", 60)} |`
  })
  const n = uebersprungene(zeilen).length
  return [...(n > 0 ? [`**Übersprungen: ${n}** (${UEBERSPRUNGEN_GRUND}): nicht geprüft, nicht bestanden.`, ""] : []), ...kopf, ...rest].join("\n")
}

function schreibeLog(ordner, nr, z) {
  const slug = `${String(nr).padStart(2, "0")}-${z.m.name.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40)}`
  writeFileSync(join(ordner, `${slug}.diff`), `${(z.diff ?? []).join("\n")}\n`)
  writeFileSync(join(ordner, `${slug}.log`), `${z.urteil} ${z.detail ?? ""}\nTest: ${z.fangend ?? ""}\n${z.ausgabe ?? ""}\n`)
}

// Urteil des Gesamtlaufs: Anzahl der Mutanten, die nicht wie erwartet ausgehen.
// Gleichwertig markiert und überlebt (N-608): erwartet, zählt nicht als Fehler, wird aber getrennt gezählt.
const gleichLebt = (z) => !z.kontrolle && Boolean(z.m?.gleichwertig) && z.urteil === "GRÜN"
const erwartet = (z) => (z.kontrolle ? z.urteil === "GRÜN" : z.urteil === "rot" || gleichLebt(z))
function bewerte(zeilen) {
  return zeilen.filter((z) => z.urteil !== "übersprungen").filter((z) => !erwartet(z) || z.daten?.length > 0 || z.baum?.length > 0).length
}

// Zeilen zu gleichwertig markierten Mutanten (leer ohne Markierung): Zahl der überlebenden, je roter Markierung ein Hinweis (Markierung überholt).
export function gleichwertigZeilen(zeilen) {
  const markiert = zeilen.filter((z) => !z.kontrolle && z.m?.gleichwertig)
  if (markiert.length === 0) return []
  return [`gleichwertig überlebt: ${markiert.filter(gleichLebt).length}`, ...markiert.filter((z) => z.urteil === "rot").map((z) => `Hinweis: gleichwertig markiert, aber rot (Markierung überholt): ${z.m.name}`)]
}

// Schlusszeile: Anker-Fehler (nicht gefunden, mehrdeutig, wirkungslos) getrennt von echten Überlebenden.
export function schlusszeile(zeilen) {
  const zahl = (urteil) => zeilen.filter((z) => z.urteil === urteil && !z.kontrolle && !gleichLebt(z)).length
  const teile = [
    `${zeilen.filter((z) => z.urteil === "rot").length} rot`,
    `${zahl("GRÜN")} überlebt`,
    `${zahl("nicht gefunden")} Anker nicht gefunden`,
    `${zahl("mehrdeutig")} mehrdeutig`,
    `${zahl("wirkungslos")} wirkungslos`,
    ...(uebersprungene(zeilen).length > 0 ? [`${uebersprungene(zeilen).length} übersprungen (${UEBERSPRUNGEN_GRUND}, nicht bestanden)`] : []),
    ...(zeilen.some((z) => z.urteil === "unbrauchbar") ? [`${zeilen.filter((z) => z.urteil === "unbrauchbar").length} unbrauchbar (kein Testbefehl)`] : []),
    ...(zeilen.some((z) => z.daten?.length > 0) ? [`${zeilen.filter((z) => z.daten?.length > 0).length} schreiben in data/ (Fehler des Laufs)`] : []),
    ...(zeilen.some((z) => z.baum?.length > 0) ? [`${zeilen.filter((z) => z.baum?.length > 0).length} schreiben außerhalb von data/ (Fehler des Laufs)`] : []),
    `${zeilen.length} gesamt`,
  ]
  return `mutationslaeufer: ${teile.join(", ")}`
}

// Maschinenlesbare Zeile (19.11.2026): N überlebende von M echten Mutanten (Kontrollen zählen nicht); Workflow und Prüfer lesen sie.
export function ueberlebendeZeile(zeilen) {
  const echt = zeilen.filter((z) => !z.kontrolle && z.urteil !== "übersprungen")
  return `Überlebende: ${echt.filter((z) => z.urteil === "GRÜN" && !gleichLebt(z)).length} von ${echt.length}`
}

// Sichtbar, nie still: `Übersprungen: N` und eine `::warning::`-Anmerkung für GitHub Actions; leer ohne übersprungene Mutanten.
export function uebersprungenZeilen(zeilen) {
  const n = uebersprungene(zeilen).length
  if (n === 0) return []
  return [`Übersprungen: ${n}`, `::warning::Mutationsprobe: ${n} Mutationen übersprungen (${UEBERSPRUNGEN_GRUND}); sie zählen weder als rot noch als bestanden, die Liste ist nicht geprüft.`]
}

// Datenwache (N-38, 10.12.2026): ein Mutant, der Pfad-Wurzeln (AK_ROOT o. ä.) verändert, ließ den Test in die echte `data/` schreiben
// (PR 6423: `data/cr-vorschlaege.json`). Nach jedem Mutanten vergleicht der Läufer `git status` von `data/` mit dem Stand davor.
// Kleinere Lösung als eine Wegwerf-Wurzel je Testlauf (die der Test selbst setzen müsste): wirkt für jede Liste, braucht nur git.
const gitStatusDaten = (cwd) => {
  const r = spawnSync("git", ["status", "--porcelain", "-z", "-uall", "--", "data/"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true, timeout: 60000 })
  return r.status === 0 ? r.stdout : null
}

// Pfad -> { xy, bytes } der geänderten oder neuen Dateien unter data/; null, wenn cwd kein git-Arbeitsverzeichnis ist (dann keine Wache).
export function leseDatenStand(cwd, git = gitStatusDaten) {
  const roh = git(cwd)
  if (roh === null) return null
  const stand = new Map()
  const eintraege = roh.split("\0").filter((e) => e !== "")
  for (let i = 0; i < eintraege.length; i++) {
    const xy = eintraege[i].slice(0, 2)
    const pfad = eintraege[i].slice(3)
    if (/[RC]/.test(xy)) i++ // Umbenennen/Kopieren liefert den alten Pfad als eigenen Eintrag
    if (/\.mutlauf-(orig|marke|tmp)$/.test(pfad)) continue
    const abs = join(cwd, pfad)
    stand.set(pfad, { xy, bytes: existsSync(abs) ? readFileSync(abs) : null })
  }
  return stand
}

// Pfade, die gegenüber dem Stand davor neu, anders markiert oder anders im Inhalt sind (sortiert).
export function veraenderteDaten(vorher, nachher) {
  const gleich = (a, b) => a.xy === b.xy && (a.bytes === null || b.bytes === null ? a.bytes === b.bytes : a.bytes.equals(b.bytes))
  return [...nachher].filter(([pfad, s]) => !vorher.has(pfad) || !gleich(vorher.get(pfad), s)).map(([pfad]) => pfad).sort()
}

// Setzt nur die veränderten Pfade zurück (nie ganz data/): schon vorher veränderte Dateien auf ihre Bytes von vorher, neue unbekannte
// auf den git-Stand (`git checkout`), unversionierte werden gelöscht. Rückgabe: Fehlertexte. `erlaubt` bestimmt, welche Pfade der Läufer anfasst.
const imArbeitsbaum = (pfad) => pfad !== "" && !pfad.startsWith("/") && !/^[A-Za-z]:/.test(pfad) && !pfad.split(/[\\/]/).some((t) => t === ".." || t === ".git")
function setzeZurueck(cwd, pfade, vorher, nachher, git, erlaubt, grund) {
  const fehler = []
  for (const pfad of pfade) {
    try {
      if (!erlaubt(pfad)) throw new Error(grund)
      const abs = join(cwd, pfad)
      const davor = vorherMitRettung(pfad, vorher, nachher) // N-735: nie ohne Kopie verwerfen
      if (davor?.bytes) writeFileSync(abs, davor.bytes)
      else if (davor || nachher.get(pfad).xy === "??") rmSync(abs, { force: true })
      else git(["checkout", "--", pfad])
    } catch (e) {
      fehler.push(`${pfad}: ${e.message}`)
    }
  }
  return fehler
}
const gitAusfuehren = (cwd) => (args) => execFileSync("git", args, { cwd, stdio: "ignore", windowsHide: true, timeout: 60000 })
export function datenZuruecksetzen(cwd, pfade, vorher, nachher, git = gitAusfuehren(cwd)) {
  return setzeZurueck(cwd, pfade, vorher, nachher, git, (p) => p.startsWith("data/"), "außerhalb von data/")
}

// Prüft nach einem Mutanten die Datenwache: Rückgabe { daten: [Pfade], fehler: [Rücksetzfehler] } (leer = sauber).
export function pruefeDatenNach(cwd, vorher) {
  const nachher = leseDatenStand(cwd)
  if (!vorher || !nachher) return { daten: [], fehler: [] }
  const daten = veraenderteDaten(vorher, nachher)
  return { daten, fehler: daten.length > 0 ? datenZuruecksetzen(cwd, daten, vorher, nachher) : [] }
}

// Arbeitsbaum-Wache (N-363, 13.12.2026): dieselbe Beobachtung für alles außerhalb von data/ (das die Datenwache oben schon deckt).
// Anlass: ein Mutant überschrieb eine echte Datei unter tools/kennzahlen/, ein anderer legte im Wurzelordner eine Datei ab.
const gitStatusBaum = (cwd) => {
  const r = spawnSync("git", ["status", "--porcelain", "-z", "-uall"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true, timeout: 60000 })
  return r.status === 0 ? r.stdout : null
}

// Stand des Arbeitsbaums ohne data/ und ohne die Dateien, die der Läufer selbst mutiert (`ausgenommen`: Pfade relativ zu cwd); null ohne git.
export function leseBaumStand(cwd, ausgenommen = [], git = gitStatusBaum) {
  const stand = leseDatenStand(cwd, git)
  if (stand === null) return null
  const aus = new Set(ausgenommen)
  return new Map([...stand].filter(([pfad]) => !pfad.startsWith("data/") && !aus.has(pfad)))
}

export function baumZuruecksetzen(cwd, pfade, vorher, nachher, git = gitAusfuehren(cwd)) {
  return setzeZurueck(cwd, pfade, vorher, nachher, git, imArbeitsbaum, "außerhalb des Arbeitsbaums")
}

// Nach einem Mutanten: { baum: [Pfade], fehler: [Rücksetzfehler] } (leer = sauber).
export function pruefeBaumNach(cwd, vorher, ausgenommen) {
  const nachher = leseBaumStand(cwd, ausgenommen)
  if (!vorher || !nachher) return { baum: [], fehler: [] }
  const baum = veraenderteDaten(vorher, nachher)
  return { baum, fehler: baum.length > 0 ? baumZuruecksetzen(cwd, baum, vorher, nachher) : [] }
}

// Pfade der Mutation relativ zu cwd mit Schrägstrichen, wie `git status` sie nennt.
export const relativZuCwd = (cwd, pfade) => pfade.map((p) => relative(cwd, p).split(sep).join("/"))

// Befundtext je Wache: „schreibt in data/: …“ bzw. „schreibt außerhalb von data/: …“.
export const befundText = (ort, pfade, fehler) => `schreibt ${ort}: ${pfade.join(", ")}${fehler.length > 0 ? ` (Rücksetzen fehlgeschlagen: ${fehler.join("; ")})` : " (zurückgesetzt)"}`

// --json: je Mutant ein Eintrag, Werte wie der Läufer sie kennt (ergebnis = Urteil unverändert, faengt = erster roter Test).
export function jsonEintraege(zeilen) {
  return zeilen.map((z) => {
    const erste = z.stellen?.[0] ?? z.m.aenderungen[0]
    return {
      name: z.m.name,
      datei: erste?.datei ?? null,
      zeile: erste?.zeile ?? null,
      ergebnis: z.urteil,
      kontrolle: z.kontrolle,
      faengt: z.fangend ? [z.fangend] : [],
      detail: z.detail ?? "",
      dauerMs: z.dauerMs ?? 0,
      gleichwertig: z.m.gleichwertig ?? null,
    }
  })
}

// Teilstand bei Abbruch durch Signal (N-608): { zeilen: Textzeilen, json: Einträge wie --json }; die nicht gelaufenen Mutanten (in Listenreihenfolge
// hinter den gelaufenen) stehen als „ungeprüft“, das ist kein Grün (der Läufer endet mit Exit 130).
export function abbruchBericht(mutanten, zeilen, signal) {
  const offen = mutanten.slice(zeilen.length)
  const kopf = `mutationslaeufer: ABGEBROCHEN durch ${signal ?? "Signal"}: ${zeilen.length} von ${mutanten.length} gelaufen, ${offen.length} ungeprüft (ungeprüft ist kein Grün)`
  const rest = offen.map((m) => ({ name: m.name, datei: m.aenderungen[0]?.datei ?? null, zeile: m.aenderungen[0]?.zeile ?? null, ergebnis: "ungeprüft", kontrolle: m.aenderungen.length === 0, faengt: [], detail: `Abbruch durch ${signal ?? "Signal"}`, dauerMs: 0, gleichwertig: m.gleichwertig ?? null }))
  return {
    zeilen: [kopf, ...(zeilen.length > 0 ? [schlusszeile(zeilen), ueberlebendeZeile(zeilen)] : []), ...gleichwertigZeilen(zeilen), ...(offen.length > 0 ? [`Ungeprüft: ${offen.map((m) => m.name).join("; ")}`] : [])],
    json: [...jsonEintraege(zeilen), ...rest],
  }
}

async function lauf(opt, mutanten, originale, hatClaude = claudeImPfad(), zeilen = []) {
  const grund = new Set(mutanten.flatMap((m) => laufbareTests(testsVon(m, opt), hatClaude)))
  for (const t of grund) {
    const r = await laufTest(t, opt.cwd, opt.timeout)
    if (!r.gruen) {
      console.error(`Grundlauf ohne Mutation ist rot (Exit ${r.code}): ${t}\n${r.ausgabe}`)
      return null
    }
  }
  for (const m of mutanten) {
    const beginn = Date.now()
    const alle = testsVon(m, opt)
    const tests = laufbareTests(alle, hatClaude)
    const fehlen = alle.length - tests.length
    if (fehlen > 0 && tests.length === 0) {
      const uebersprungen = { m, kontrolle: m.aenderungen.length === 0, urteil: "übersprungen", detail: UEBERSPRUNGEN_GRUND, dauerMs: 0 }
      zeilen.push(uebersprungen)
      if (opt.log) schreibeLog(opt.log, zeilen.length, uebersprungen)
      console.log(`${uebersprungen.urteil.padEnd(14)} ${m.name} (${UEBERSPRUNGEN_GRUND})`)
      continue
    }
    const plan = planeMutant(m, originale, opt.cwd)
    let z = { m, kontrolle: m.aenderungen.length === 0, ...plan }
    if (plan.diff) console.log(`--- ${m.name}\n${plan.diff.join("\n")}`)
    for (const h of plan.hinweise ?? []) console.log(h)
    if (plan.texte && tests.length === 0) z = { ...z, texte: undefined, urteil: "unbrauchbar", detail: "kein Testbefehl" }
    if (z.texte) {
      for (const [pfad, text] of plan.texte) schreibeMutant(pfad, text)
      const start = Date.now()
      const datenVorher = leseDatenStand(opt.cwd)
      const mutiert = relativZuCwd(opt.cwd, [...plan.texte.keys()])
      const baumVorher = leseBaumStand(opt.cwd)
      z = { ...z, ...(await probiereTests(tests, opt.cwd, opt.timeout)) }
      // Grün nur, weil der claude-Test fehlte: weder überlebt noch bestanden.
      if (fehlen > 0 && z.urteil === "GRÜN") z = { ...z, urteil: "übersprungen", detail: `${fehlen} von ${alle.length} Tests ohne claude, Rest grün` }
      if (kontrolleVerdaechtig(z, Date.now() - start)) {
        z = { ...z, detail: "Warnung: Kontrolle verdächtig schnell und ohne jede Ausgabe, Test prüft vermutlich nichts" }
      }
      for (const [pfad, bytes] of originale) spieleDateiZurueck(pfad, bytes, plan.texte.get(pfad))
      const wache = pruefeDatenNach(opt.cwd, datenVorher)
      if (wache.daten.length > 0) {
        const text = befundText("in data/", wache.daten, wache.fehler)
        z = { ...z, daten: wache.daten, detail: z.detail ? `${z.detail}; ${text}` : text }
      }
      const baumWache = pruefeBaumNach(opt.cwd, baumVorher, mutiert)
      if (baumWache.baum.length > 0) {
        const text = befundText("außerhalb von data/", baumWache.baum, baumWache.fehler)
        z = { ...z, baum: baumWache.baum, detail: z.detail ? `${z.detail}; ${text}` : text }
      }
    }
    z = { ...z, dauerMs: Date.now() - beginn }
    if (gleichLebt(z)) z = { ...z, detail: `gleichwertig: ${m.gleichwertig}` }
    zeilen.push(z)
    if (opt.log) schreibeLog(opt.log, zeilen.length, z)
    console.log(`${z.urteil.padEnd(14)} ${m.name} ${z.detail ? `(${z.detail})` : ""}`)
  }
  return zeilen
}

export const SIGNALE = ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"]

// Signal: erst Testprozesse beenden, dann Dateien zurückspielen, dann Exit 130.
// N-608: danach (Dateien sind zurück) die Teil-Zusammenfassung, dann Exit 130 (ungeprüft ist kein Grün).
export function beiSignal({ kinder, beendeBaum: beende, zuruecksetzen, zusammenfassung, exit }, signal) {
  for (const kind of kinder) beende(kind)
  zuruecksetzen()
  zusammenfassung?.(signal)
  exit(130)
}

export function registriereSignale(proc, abhaengigkeiten) {
  for (const sig of SIGNALE) proc.on(sig, () => beiSignal(abhaengigkeiten, sig))
}

// Spielt jede Datei einzeln zurück (ein Fehler bei einer stoppt die übrigen nicht); die Sicherungskopie
// bleibt bei Fehler liegen. Rückgabe: Fehlertexte.
export function spieleOriginaleZurueck(originale) {
  const fehler = []
  for (const [pfad, bytes] of originale) {
    try {
      // Nur schreiben, wenn nötig: eine unveränderte, schreibgeschützte Datei darf den Rückweg nicht stoppen.
      if (!existsSync(pfad) || !readFileSync(pfad).equals(bytes)) writeFileSync(pfad, bytes)
      for (const ende of [".mutlauf-orig", ".mutlauf-marke"]) if (existsSync(`${pfad}${ende}`)) unlinkSync(`${pfad}${ende}`)
    } catch (e) {
      fehler.push(`${pfad}: ${e.message}`)
    }
  }
  return fehler
}

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex")

// Atomar schreiben: Kopie `<pfad>.mutlauf-tmp`, dann Umbenennen; ein Abbruch hinterlässt nie eine halbe Zieldatei.
function schreibeAtomar(pfad, inhalt) {
  writeFileSync(`${pfad}.mutlauf-tmp`, inhalt)
  renameSync(`${pfad}.mutlauf-tmp`, pfad)
}

export function prozessLebt(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code === "EPERM"
  }
}

// Vor jedem Mutanten: Marke `<datei>.mutlauf-marke` {pid, mutant: Hash}, dann Datei direkt schreiben: gleicher Inode, Schreibschutz und Modus gelten (Umbenennen ginge daran vorbei); halber Mutant nach SIGKILL ist „fremd“, Start verweigert.
export function schreibeMutant(pfad, text) {
  schreibeAtomar(`${pfad}.mutlauf-marke`, JSON.stringify({ pid: process.pid, mutant: sha(Buffer.from(text)) }))
  writeFileSync(pfad, text)
}

// Sicherung atomar anlegen (Marke mit PID zuerst, dann `.mutlauf-orig`): nie eine halbe Sicherung.
export function legeSicherungAn(pfad, bytes) {
  schreibeAtomar(`${pfad}.mutlauf-marke`, JSON.stringify({ pid: process.pid, mutant: null }))
  schreibeAtomar(`${pfad}.mutlauf-orig`, bytes)
}

// Entscheidung über eine liegengebliebene Sicherung (rein): "lebt" (Schreiber läuft noch), "ohne-marke", "gleich" (Datei ist das
// Original), "mutant" (Datei ist nachweislich der zuletzt eingespielte Mutant), "fremd" (weder noch: neue Arbeit, nie überschreiben).
export function beurteileRest({ marke, aktuell, original, lebt, eigenePid = process.pid }) {
  if (!marke || typeof marke.pid !== "number") return "ohne-marke"
  if (marke.pid !== eigenePid && lebt(marke.pid)) return "lebt"
  if (aktuell.equals(original)) return "gleich"
  if (marke.mutant && sha(aktuell) === marke.mutant) return "mutant"
  return "fremd"
}

const RESTGRUND = {
  lebt: "ein anderer Läufer (PID in der Marke) arbeitet noch an der Datei",
  "ohne-marke": "keine lesbare Marke `.mutlauf-marke` (Sicherung stammt nicht von diesem Läufer)",
  fremd: "die Datei ist weder das Original noch der zuletzt eingespielte Mutant (veraltete Sicherung, neue Arbeit?)",
}

// Ein SIGKILL zwischen Schreiben und Umbenennen in `schreibeAtomar` lässt `<datei>.mutlauf-marke.mutlauf-tmp` neben der Datei liegen
// (N-13, 09.12.2026: Fragment mit JSON-Namen im Worktree-Wurzelverzeichnis). Entfernt wird nur, wenn kein anderer Schreiber lebt.
export const FRAGMENT_ENDEN = [".mutlauf-marke.mutlauf-tmp", ".mutlauf-orig.mutlauf-tmp", ".mutlauf-tmp"]

export function raeumeFragmente(pfad, lebt) {
  const fragmente = FRAGMENT_ENDEN.map((ende) => `${pfad}${ende}`).filter((f) => existsSync(f))
  if (fragmente.length === 0) return []
  let marke = null
  try {
    marke = JSON.parse(readFileSync(`${pfad}.mutlauf-marke`, "utf8"))
  } catch {
    // keine oder kaputte Marke: kein lebender Schreiber nachweisbar
  }
  if (marke && typeof marke.pid === "number" && marke.pid !== process.pid && lebt(marke.pid)) return []
  for (const f of fragmente) unlinkSync(f)
  return fragmente
}

// Start nach hartem Abbruch (SIGKILL): liegt `<datei>.mutlauf-orig` da, entscheidet `beurteileRest`. Zurückgespielt wird nur bei
// „gleich“ und „mutant“; sonst Fehler mit Grund, nichts wird überschrieben (Exit 2). Rückgabe: bereinigte Pfade.
export function stelleRestWieder(pfade, lebt = prozessLebt) {
  const wieder = []
  for (const pfad of pfade) {
    raeumeFragmente(pfad, lebt)
    const sicherung = `${pfad}.mutlauf-orig`
    if (!existsSync(sicherung)) continue
    let marke = null
    try {
      marke = JSON.parse(readFileSync(`${pfad}.mutlauf-marke`, "utf8"))
    } catch {
      // keine oder kaputte Marke: „ohne-marke“
    }
    let original
    let art
    try {
      original = readFileSync(sicherung)
      art = beurteileRest({ marke, aktuell: readFileSync(pfad), original, lebt })
    } catch (e) {
      throw new Error(`Rest eines abgebrochenen Laufs: Lesen von ${pfad} fehlgeschlagen: ${e.message}`)
    }
    if (RESTGRUND[art]) throw new Error(`Rest eines abgebrochenen Laufs: ${sicherung} bleibt liegen, ${RESTGRUND[art]} (Inhalt der Sicherung ist das Original, von Hand prüfen)`)
    try {
      if (art === "mutant") writeFileSync(pfad, original)
      unlinkSync(sicherung)
      if (existsSync(`${pfad}.mutlauf-marke`)) unlinkSync(`${pfad}.mutlauf-marke`)
    } catch (e) {
      throw new Error(`Rest eines abgebrochenen Laufs: Zurückspielen von ${pfad} fehlgeschlagen: ${e.message}`)
    }
    wieder.push(pfad)
  }
  return wieder
}

// Kontrolle ohne eigenes tests und ohne --test fährt die tests aller echten Mutanten (wie der Grundlauf).
export function kontrollenMitTests(mutanten, global) {
  const alle = [...new Set(mutanten.filter((m) => m.aenderungen.length > 0).flatMap((m) => m.tests ?? global))]
  return mutanten.map((m) => (m.aenderungen.length === 0 && !m.tests && global.length === 0 ? { ...m, tests: alle } : m))
}

export async function main(argv) {
  const ende = flagWache(argv)
  if (ende !== null) return ende
  const opt = parseArgs(argv)
  if (!opt.liste || !(opt.timeout > 0)) {
    console.error('Aufruf: mutationslaeufer.mjs <mutanten.json> --test "<befehl>" [--test …] [--cwd <ordner>] [--timeout <sek>] [--log <ordner>] [--json <datei>]')
    return 2
  }
  const mutanten = kontrollenMitTests(normalisiereListe(parseListeText(readFileSync(normalisierePfad(opt.liste, process.cwd(), process.platform), "utf8"))), opt.tests)
  // Ohne einen einzigen ausführbaren Test wäre „alle grün“ wertlos: die Liste ist unbrauchbar, nicht grün.
  if (mutanten.every((m) => m.aenderungen.length === 0 || testsVon(m, opt).length === 0)) {
    console.log("mutationslaeufer: unbrauchbar, kein Testbefehl in der Liste (--test oder tests je Mutant angeben)")
    return 1
  }
  const originale = new Map()
  for (const m of mutanten) {
    for (const a of m.aenderungen) {
      const pfad = normalisierePfad(a.datei, opt.cwd)
      if (!existsSync(pfad)) throw new Error(`Datei fehlt: ${pfad}`)
      for (const rest of stelleRestWieder([pfad])) console.log(`mutationslaeufer: Rest eines abgebrochenen Laufs, ${rest} aus der Sicherung bereinigt`)
      originale.set(pfad, readFileSync(pfad))
    }
  }
  if (opt.log) mkdirSync(opt.log, { recursive: true })
  raeumeVerwaisteTmp()
  for (const [pfad, bytes] of originale) legeSicherungAn(pfad, bytes)
  const zuruecksetzen = () => {
    for (const tmp of [...laufendeTmp]) raeumeTmp(tmp)
    const fehler = spieleOriginaleZurueck(originale)
    if (fehler.length > 0) console.error(`Rückspiel fehlgeschlagen:\n${fehler.join("\n")}`)
    return fehler
  }
  const zeilen = []
  const zusammenfassung = (signal) => {
    const b = abbruchBericht(mutanten, zeilen, signal)
    console.log(`\n${b.zeilen.join("\n")}`)
    // N-623: ein nicht beschreibbarer --json-Pfad darf den Exit 130 nicht durch eine Ausnahme ersetzen (Hinweis des Prüfers zu PR 7331).
    if (opt.json) {
      try {
        writeFileSync(opt.json, `${JSON.stringify(b.json, null, 2)}\n`)
      } catch (fehler) {
        console.error(`mutationslaeufer: --json-Datei nicht geschrieben (${opt.json}): ${fehler instanceof Error ? fehler.message : fehler}`)
      }
    }
  }
  registriereSignale(process, { kinder: laufendeKinder, beendeBaum, zuruecksetzen, zusammenfassung, exit: (code) => process.exit(code) })
  try {
    if (!(await lauf(opt, mutanten, originale, undefined, zeilen))) return 2
    const md = tabelle(zeilen)
    if (opt.log) writeFileSync(join(opt.log, "tabelle.md"), `${md}\n`)
    if (opt.json) writeFileSync(opt.json, `${JSON.stringify(jsonEintraege(zeilen), null, 2)}\n`)
    console.log(`\n${md}`)
    const schlecht = bewerte(zeilen)
    console.log(`\n${schlusszeile(zeilen)}`)
    console.log(ueberlebendeZeile(zeilen))
    for (const z of gleichwertigZeilen(zeilen)) console.log(z)
    for (const z of uebersprungenZeilen(zeilen)) console.log(z)
    return schlecht > 0 ? 1 : 0
  } finally {
    if (zuruecksetzen().length > 0) throw new Error("Rückspiel kaputt: Dateien prüfen, Sicherungskopien `.mutlauf-orig` sind das Original")
  }
}

// Rettungskopie (N-735, Befund N-702): Was jemand WÄHREND des Laufs an Dateien änderte, sah die Wache als Mutanten-Schreiber und setzte es still zurück.
// Beides lässt sich nicht trennen, also liegt der Inhalt vor dem Überschreiben als Kopie in `<tmp>/mutlauf-verworfen-<pid>/` (Pfad auf stderr).
export function rettePfad(pfad, jetzt, soll, ordner = join(tmpdir(), `mutlauf-verworfen-${process.pid}`)) {
  if (!jetzt || (soll && soll.equals(jetzt))) return null
  mkdirSync(ordner, { recursive: true })
  const ziel = join(ordner, `${sha(Buffer.from(String(pfad))).slice(0, 8)}-${String(pfad).split(/[\\/]/).pop()}`)
  writeFileSync(ziel, jetzt)
  console.error(`mutationslaeufer: ${pfad} wurde während des Laufs verändert; der Inhalt ist nach ${ziel} gerettet, bevor der Läufer die Datei zurücksetzt`)
  return ziel
}

function vorherMitRettung(pfad, vorher, nachher) {
  rettePfad(pfad, nachher.get(pfad)?.bytes, vorher.get(pfad)?.bytes)
  return vorher.get(pfad)
}

// Rückspiel einer mutierten Datei; Kopie vorher, wenn ihr Inhalt weder Mutant noch Original ist (jemand hat sie währenddessen geändert).
function spieleDateiZurueck(pfad, original, mutantText) {
  rettePfadFremd(pfad, original, mutantText)
  writeFileSync(pfad, original)
}

export function rettePfadFremd(pfad, original, mutantText) {
  try {
    const jetzt = existsSync(pfad) ? readFileSync(pfad) : null
    if (jetzt && mutantText !== undefined && !jetzt.equals(Buffer.from(mutantText))) rettePfad(pfad, jetzt, original)
  } catch (e) {
    console.error(`mutationslaeufer: Rettungskopie von ${pfad} fehlgeschlagen: ${e.message}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(e.message ?? e)
      process.exit(2)
    },
  )
}
