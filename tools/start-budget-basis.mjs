#!/usr/bin/env node
/**
 * Startgröße an der Basis und am PR (26.12.2026, PR-Prüfkette, Job „Kette – Bau und Installation“, nach dem Bau): Der Prüfer verlangte die
 * beiden Zahlen bis dahin in der PR-Beschreibung. Baut `HEAD^1` (im PR-Merge-Ref die Basis) in einem Wegwerf-Worktree mit denselben
 * Schritten, die `dist/` des PR erzeugen, misst beide gleich (tools/start-budget.mjs) und druckt eine Zeile:
 *
 *   start-budget: Basis 183.3 KB, PR 183.5 KB, Änderung +0.2 KB, Grenze 190.0 KB
 *   start-budget: Basis nicht messbar (<Grund>), PR 183.5 KB, Grenze 190.0 KB
 *
 * Exit immer 0: Die Grenze prüft `start-budget.mjs` im Bau selbst, diese Zeile liefert nur den Vergleich. Die Basis nutzt die Pakete des PR
 * (node_modules verknüpft); ändert er sie, misst die Zeile also nur den Quelltext-Anteil.
 * Aufruf: `node tools/start-budget-basis.mjs` (nach `npm run build`; PAGES_BASE und VITE_NEWSLETTER_API wie beim Bau).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { GRENZE, messe, startDateien } from './start-budget.mjs'

const WURZEL = path.resolve(import.meta.dirname, '..')
/** Ein Bau braucht in der Kette unter 1 min; alle Schritte zusammen bleiben weit unter der Frist des Jobs (30 min). */
const FRIST_MS = 5 * 60_000
/** Die Schritte aus `build:schlank`, die `dist/` füllen (package.json; die Prüfschritte danach ändern nichts). */
export const BAU_SCHRITTE = [
  ['node_modules/vite/bin/vite.js', 'build'],
  ['node_modules/tsx/dist/cli.mjs', 'pipeline/patchnotes-ausliefern.ts'],
  ['node_modules/tsx/dist/cli.mjs', 'pipeline/build-share-pages.ts'],
]

export function fuehreAus(befehl, args, optionen = {}) {
  const r = spawnSync(befehl, args, { stdio: ['ignore', 'ignore', 'inherit'], timeout: FRIST_MS, windowsHide: true, ...optionen })
  return r.status
}

/** gzip-Summe der Startdateien in `dist` wie tools/start-budget.mjs; null, wenn sie nicht vollständig messbar ist. */
export function startBytes(dist) {
  const index = path.join(dist, 'index.html')
  if (!existsSync(index)) return null
  const start = startDateien(readFileSync(index, 'utf8'))
  if (start.fehler) return null
  const { zeilen, fehlt } = messe(dist, start.dateien)
  return fehlt.length ? null : zeilen.reduce((s, z) => s + z.bytes, 0)
}

const kb = (b) => (b / 1024).toFixed(1)

export function zeile(basis, pr, grund = '') {
  const ist = pr === null ? 'nicht messbar' : `${kb(pr)} KB`
  if (basis === null || pr === null) return `start-budget: Basis ${basis === null ? `nicht messbar (${grund || 'Startdateien unlesbar'})` : `${kb(basis)} KB`}, PR ${ist}, Grenze ${kb(GRENZE)} KB`
  const diff = (basis > pr ? '-' : '+') + kb(Math.abs(pr - basis))
  return `start-budget: Basis ${kb(basis)} KB, PR ${ist}, Änderung ${diff} KB, Grenze ${kb(GRENZE)} KB`
}

/** Baut `ref` in einem Wegwerf-Worktree und misst; { bytes } oder { grund }. */
export function messeBasis({ ref, sha, wurzel, fuehre }) {
  const ordner = mkdtempSync(path.join(tmpdir(), 'start-basis-'))
  const baum = path.join(ordner, 'baum')
  const git = (...args) => fuehre('git', ['-C', wurzel, ...args])
  try {
    // Der Checkout der Kette hat Tiefe 1: die Basis erst nachholen (ohne SHA, z. B. lokal, ist sie schon da).
    if (sha && git('fetch', '--no-tags', '--depth=2', 'origin', sha) !== 0) return { grund: 'git fetch gescheitert' }
    if (git('worktree', 'add', '--detach', '--force', baum, ref) !== 0) return { grund: `${ref} nicht auscheckbar` }
    symlinkSync(path.join(wurzel, 'node_modules'), path.join(baum, 'node_modules'), 'junction')
    for (const [skript, ...args] of BAU_SCHRITTE) {
      if (fuehre(process.execPath, [path.join(wurzel, skript), ...args], { cwd: baum }) !== 0) return { grund: `Bau der Basis gescheitert: ${args.join(' ')}` }
    }
    const bytes = startBytes(path.join(baum, 'dist'))
    return bytes === null ? { grund: 'Startdateien der Basis unlesbar' } : { bytes }
  } finally {
    // Erst die Verknüpfung lösen: ein rekursives Löschen darf nie in das echte node_modules laufen.
    const verknuepfung = path.join(baum, 'node_modules')
    if (existsSync(verknuepfung)) unlinkSync(verknuepfung)
    git('worktree', 'remove', '--force', baum)
    rmSync(ordner, { recursive: true, force: true })
  }
}

export function lauf({ ref = 'HEAD^1', sha = process.env.GITHUB_SHA, wurzel = WURZEL, fuehre = fuehreAus, ausgabe = console.log } = {}) {
  let basis = { grund: 'Abbruch' }
  try {
    basis = messeBasis({ ref, sha, wurzel, fuehre })
  } catch (e) {
    basis = { grund: String(e.message).split('\n')[0].slice(0, 160) }
  }
  ausgabe(zeile(basis.bytes ?? null, startBytes(path.join(wurzel, 'dist')), basis.grund))
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = lauf()
