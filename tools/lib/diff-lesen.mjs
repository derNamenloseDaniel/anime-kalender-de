/**
 * Liest `git diff -U0 --no-renames`: je Datei (neuer Pfad, bei Löschung der alte) die hinzugefügten Zeilen und die Hunks.
 * Kopfzeilen zählen nur vor dem ersten Hunk einer Datei: eine hinzugefügte Zeile `++ b/x` sähe sonst wie ein Dateikopf aus.
 */

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/

/** Map Datei → `{ plus: string[], hunks: [{ alt, altN, neu, neuN }] }`. */
export function leseDiff(diff) {
  const dateien = new Map()
  let datei = null
  let imHunk = false
  for (const z of diff.split('\n')) {
    if (z.startsWith('diff --git ')) {
      imHunk = false
      datei = null
    } else if (!imHunk && (z.startsWith('--- a/') || z.startsWith('+++ b/'))) {
      datei = { plus: [], hunks: [] }
      if (z.startsWith('+++')) dateien.delete(z.slice(6))
      dateien.set(z.slice(6), datei)
    } else if (z.startsWith('@@') && datei) {
      const m = HUNK.exec(z)
      if (!m) continue
      imHunk = true
      datei.hunks.push({ alt: Number(m[1]), altN: Number(m[2] ?? 1), neu: Number(m[3]), neuN: Number(m[4] ?? 1) })
    } else if (imHunk && z.startsWith('+')) datei.plus.push(z.slice(1))
  }
  return dateien
}

/** Neue Zeilennummer der alten Zeile `z`; null, wenn der Diff die Zeile selbst ändert oder löscht. */
export function neueZeile(hunks, z) {
  let versatz = 0
  for (const h of hunks) {
    // Reine Einfügung (`-n,0`): sie steht hinter Zeile n
    if (h.altN === 0 ? z <= h.alt : z < h.alt) break
    if (h.altN > 0 && z < h.alt + h.altN) return null
    versatz += h.neuN - h.altN
  }
  return z + versatz
}
