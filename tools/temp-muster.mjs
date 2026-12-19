/**
 * Gemeinsame Muster für den Test-Temp-Schutz (N-767, 19.12.2026): Wo legt Repo-Code Wegwerf-Ordner an (`mkdtemp`), wer räumt sie auf, welche Präfixe kommen vor.
 * Anlass: 27.420 Einträge im System-Temp von Daniels Rechner, fast alle aus Tests und Prüfungen, die `mkdtempSync(join(tmpdir(), '<präfix>-'))` anlegen und nie löschen.
 * Genutzt von tools/temp-leck-pruefen.mjs (Ratsche) und tools/temp-aufraeumen.mjs (Aufräumer).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/** Ordner, die nach mkdtemp-Aufrufen durchsucht werden. */
export const SUCH_ORDNER = ['tools', 'pipeline', 'shared', 'extension']
const ENDUNG = /\.[cm]?[jt]sx?$/
const SORTIERT = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** Alle Quelldateien unter den Such-Ordnern (Pfade mit `/`, sortiert); `node_modules` und Punkt-Ordner bleiben draußen. */
export function quellDateien(wurzel, ordner = SUCH_ORDNER) {
  const gehe = (rel) => {
    const voll = join(wurzel, rel)
    if (!existsSync(voll)) return []
    return readdirSync(voll, { withFileTypes: true }).flatMap((e) => {
      if (e.isDirectory()) return e.name === 'node_modules' || e.name.startsWith('.') ? [] : gehe(`${rel}/${e.name}`)
      return ENDUNG.test(e.name) ? [`${rel}/${e.name}`] : []
    })
  }
  return ordner.flatMap(gehe).sort(SORTIERT)
}

const MKDTEMP = /\bmkdtemp(Sync)?\s*\(/
/** Irgendein Aufräumen: rmSync, rm, rmdirSync, rmdir, unlinkSync, rimraf (Aufruf oder Methode, auch `fs.promises.rm`). */
const AUFRAEUMEN = /(?:\b|\.)(?:rmSync|rmdirSync|rmdir|rm|unlinkSync|rimraf)\s*\(/

/** Ruft der Text `mkdtemp` auf? */
export const rufMkdtempAuf = (text) => MKDTEMP.test(text)
/** Räumt der Text irgendwo auf? */
export const raeumtAuf = (text) => AUFRAEUMEN.test(text)
/** Leck: mkdtemp ohne jedes Aufräumen in derselben Datei. */
export const istLeck = (text) => rufMkdtempAuf(text) && !raeumtAuf(text)

/** Dateien mit mkdtemp ohne Aufräumen (sortiert) und alle Dateien mit mkdtemp. */
export function lecks(wurzel) {
  const aufrufer = []
  const leck = []
  for (const d of quellDateien(wurzel)) {
    const text = readFileSync(join(wurzel, d), 'utf8')
    if (!rufMkdtempAuf(text)) continue
    aufrufer.push(d)
    if (!raeumtAuf(text)) leck.push(d)
  }
  return { aufrufer, leck }
}

/** Präfixe im System-Temp: das erste Textstück hinter `tmpdir(), '…'`, bis zum ersten `$`, `/` oder `\`; leere Präfixe fallen weg. */
export function praefixeAus(text) {
  const aus = new Set()
  for (const m of text.matchAll(/mkdtemp(?:Sync)?\s*\([^)]*?\btmpdir\(\)\s*,\s*(['"`])([^'"`]*)\1/g)) {
    const p = m[2].split(/[$/\\]/)[0]
    if (p) aus.add(p)
  }
  return aus
}

/** Alle Präfixe der Quelldateien eines Repos (sortiert). */
export function repoPraefixe(wurzel) {
  const alle = new Set()
  for (const d of quellDateien(wurzel)) {
    const text = readFileSync(join(wurzel, d), 'utf8')
    if (!rufMkdtempAuf(text)) continue
    for (const p of praefixeAus(text)) alle.add(p)
  }
  return [...alle].sort(SORTIERT)
}
