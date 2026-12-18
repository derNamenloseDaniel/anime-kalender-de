/**
 * Inventar zur Doku-Weiche (`tools/pr-nur-doku.mjs`): Welche Prüfungen der Kette lesen Doku, Patchnotes oder Skill-Texte?
 * Eine Prüfung ist ein Eintrag aus `tools/check-logic-liste.txt`, aus `tools/check-bestand-liste.txt` oder ein Test von
 * `tools/tests-alle.mjs` (`tools/*.test.mjs`, `.claude/hooks/*-test.mjs`). Sie „liest Doku“, wenn ihr Quelltext (ohne Kommentare)
 *  - einen Doku-Pfad nennt (`docs/wissen`, `docs/konzept`, `data/patchnotes`, `.claude/skills`, `.claude/baum`, `'docs'`),
 *  - alle getrackten Dateien auflistet (`ls-files`, `git grep`) oder
 *  - ein Modul einführt, das den Patchnotes-Ordner liest (LESER_MODULE).
 * Der Wächter `tools/pr-nur-doku-inventar.test.mjs` verlangt für jeden Treffer einen Eintrag in DOKU_PRUEFUNGEN oder DOKU_AUSNAHMEN.
 * Grenze: ein Pfad, der erst zur Laufzeit zusammengesetzt wird, fällt durch dieses Netz; dafür gibt es die Liste von Hand.
 * Nur Node-Bordmittel.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { findeTests } from './tests-liste.mjs'

/** Muster im Quelltext, die auf einen Zugriff auf Doku-Bereiche oder den ganzen Baum deuten. */
export const LESEMUSTER = /docs\/(wissen|konzept)|data\/patchnotes|\.claude\/skills|\.claude\/baum|['"]docs['"]|ls-files|git grep|'grep'/

/** Rollenordner des Doku-Schnellwegs (16.12.2026), die das erste Muster nicht nennt: Handgriffe, Agenten, Dirigent, Skill-Datei, und als Ordnername einzeln (`join(w, 'baum')`). */
export const ROLLENMUSTER = /\.claude\/(handgriffe|agents|dirigent)|SKILL\.md|HANDGRIFFE|['"](handgriffe|baum|skills|agents|dirigent)['"]/

/** Module, die den echten Patchnotes-Ordner lesen; wer sie einführt, liest Patchnotes mit. */
export const LESER_MODULE = ['lib/patchnotes.ts', 'lib/patchnotes-titel-pr.ts', 'shared/patchnotes.ts']

/** Quelltext ohne Blockkommentare und Zeilen, die nur Kommentar sind. */
export function ohneKommentare(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((z) => !/^\s*(\/\/|\*)/.test(z))
    .join('\n')
}

/** Nennt der Quelltext einen Doku-Bereich, den ganzen Baum oder ein Leser-Modul? Liefert die erste Fundzeile oder null. */
export function fundzeile(text) {
  const code = ohneKommentare(text)
  for (const zeile of code.split('\n')) {
    if (LESEMUSTER.test(zeile) || ROLLENMUSTER.test(zeile)) return zeile.trim()
    if (/\b(?:from|import)\b/.test(zeile) && LESER_MODULE.some((m) => zeile.includes(`/${m}`))) return zeile.trim()
  }
  return null
}

const quelle = (eintrag) => eintrag.match(/\S+\.(?:ts|mts|mjs|cjs|js)/)?.[0] ?? null
const zeilen = (wurzel, pfad) => readFileSync(join(wurzel, pfad), 'utf8').split('\n').filter((z) => z.trim() && !z.startsWith('#'))

/** Alle Prüfungen mit Art und Quelldatei, ohne Dubletten; Einträge ohne vorhandene Datei werden übersprungen. */
export function pruefungen(wurzel) {
  const alle = [
    ...zeilen(wurzel, 'tools/check-logic-liste.txt').map((e) => ['logic', quelle(e)]),
    ...zeilen(wurzel, 'tools/check-bestand-liste.txt').map((e) => ['bestand', quelle(e)]),
    ...findeTests(join(wurzel, 'tools'), wurzel).map((t) => ['test', t.startsWith('../') ? t.slice(3) : `tools/${t}`]),
  ]
  const gesehen = new Set()
  return alle
    .filter(([, pfad]) => pfad && existsSync(join(wurzel, pfad)) && !gesehen.has(pfad) && gesehen.add(pfad))
    .map(([art, pfad]) => ({ art, pfad }))
}

/** Prüfungen mit Fundzeile, die weder in `bekannt` (Menge von Pfaden) stehen noch ausgenommen sind. */
export function unklassifiziert(wurzel, bekannt) {
  return pruefungen(wurzel)
    .map((p) => ({ ...p, zeile: fundzeile(readFileSync(join(wurzel, p.pfad), 'utf8')) }))
    .filter((p) => p.zeile !== null && !bekannt.has(p.pfad))
}
