// Reste eines Mutationslaufs: Wiederherstellung nach hartem Abbruch und Rettungskopien (aus tools/mutationslaeufer.mjs ausgelagert,
// damit der Läufer unter der Dateigrenze bleibt). Der Läufer lädt das Modul dynamisch und läuft ohne es weiter: die Mutationsprobe
// (mutationsprobe.yml) kopiert nur die Läuferdatei, auf einem frischen Runner gibt es weder Reste noch fremde Änderungen.
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex")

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
// „gleich“ und „mutant“; sonst Fehler mit Grund, nichts wird überschrieben (Exit 2). Rückgabe: bereinigte Pfade. `lebt(pid)` kommt vom Aufrufer.
export function stelleRestWieder(pfade, lebt) {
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

export function rettePfadFremd(pfad, original, mutantText) {
  try {
    const jetzt = existsSync(pfad) ? readFileSync(pfad) : null
    if (jetzt && mutantText !== undefined && !jetzt.equals(Buffer.from(mutantText))) rettePfad(pfad, jetzt, original)
  } catch (e) {
    console.error(`mutationslaeufer: Rettungskopie von ${pfad} fehlgeschlagen: ${e.message}`)
  }
}
