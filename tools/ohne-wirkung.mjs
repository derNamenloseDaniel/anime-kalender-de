/**
 * Welche geänderten Quelldateien ändern für andere Dateien nichts? Für das Tor „zug + PR“ (`zug-tests.mjs`): Über so eine Datei erreicht keine Änderung eine Prüfung,
 * sie sieht dort dasselbe wie ohne den PR (bzw. ohne die neuen Commits auf zug). Anlass (23.12.2026, PR 7918): In `shared/logic.ts` kam ein einziges `export` dazu,
 * daran hingen 168 von 248 Prüfungen.
 *
 * Ohne Wirkung ist eine Änderung, wenn nach dem Übersetzen durch Nodes TypeScript-Parser (ohne Typen, Kommentare, Zeilenumbrüche) derselbe Code dasteht, oder wenn nur
 * `export` vor vorhandene Deklarationen kam: Wer den neuen Namen einführt, ist selbst eine geänderte Datei. Im Zweifel hat sie Wirkung: `.tsx` und anderes, das der
 * Parser nicht liest, neue und gelöschte Dateien, ein neuer `export` in einer Datei, die jemand mit `*` einbindet (dort können zwei gleiche Namen aufeinandertreffen).
 *
 * Wer den Text statt des Codes liest, sieht auch einen Kommentar: Dateien, die eine solche Datei außerhalb eines Imports nennen, gelten darum selbst als geändert,
 * und eine Prüfung, die Ordner durchgeht, entfällt nie.
 */
import * as modul from 'node:module'
import { posix } from 'node:path'
import { ohneKommentarzeilen } from './abhaengigkeits-graph.mjs'

const VERGLEICHBAR = /\.[mc]?[jt]s$/
const DEKLARATION = /^(?:const|let|class|(?:async )?function)\b/
const IMPORTZIEL = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"`][^'"`\n]*['"`]/g
const STERN = /\*\s*(?:as\s+[\w$]+\s*)?from\s*['"`]([^'"`\n]+)['"`]/g
const ORDNERGANG = /\breaddir|\bglob|\bls-files\b/

/** Der Code ohne Typen und Kommentare in einheitlicher Schreibweise, null = der Parser liest ihn nicht (auch: es gibt die Datei dort nicht, oder diese Node-Fassung kann es nicht: ab 26 fehlt `transform`). */
export function codeKern(text) {
  let kern = null
  try {
    kern = modul.stripTypeScriptTypes(text, { mode: 'transform' })
  } catch {
    // Nicht lesbar zählt als Änderung mit Wirkung; kann es diese Node-Fassung gar nicht, warnt das Tor (`auswahlZeilen`)
  }
  return kern
}

/** Unterscheidet sich `neu` von `alt` nur durch `export ` vor Deklarationen auf oberster Ebene? Beide aus `codeKern`: dort beginnt jede in einer eigenen Zeile. */
export function nurExportDazu(alt, neu) {
  const [a, b] = [alt.split('\n'), neu.split('\n')]
  // In einem mehrzeiligen Textbaustein ist dieselbe Zeile Inhalt, kein Code
  let imText = false
  return a.length === b.length && a.every((zeile, i) => {
    const gleich = zeile === b[i] || (!imText && DEKLARATION.test(zeile) && b[i] === `export ${zeile}`)
    if (zeile.split('`').length % 2 === 0) imText = !imText
    return gleich
  })
}

const stamm = (pfad) => posix.basename(pfad).replace(/\.\w+$/, '')

/** Bindet eine Datei des Stands `texte` die Datei `pfad` (dem Namen nach) mit `*` ein? */
const mitStern = (texte, pfad) => [...texte.values()].some((t) => t.includes(stamm(pfad)) && [...t.matchAll(STERN)].some((m) => stamm(m[1]) === stamm(pfad)))

function ohneWirkung(pfad, alt, neu, texte) {
  if (!VERGLEICHBAR.test(pfad)) return false
  const [a, b] = [codeKern(alt), codeKern(neu)]
  if (a === null || b === null) return false
  return a === b || (nurExportDazu(a, b) && !mitStern(texte, pfad))
}

/** Dateien, deren Code (ohne Kommentare und Importziele) den Dateinamen eines Pfads aus `pfade` nennt: sie könnten seinen Text lesen. */
function nennende(texte, pfade) {
  const namen = pfade.map((p) => posix.basename(p))
  return [...texte].filter(([, t]) => {
    const hier = namen.filter((n) => t.includes(n))
    if (hier.length === 0) return false
    const code = ohneKommentarzeilen(t).replace(IMPORTZIEL, '')
    return hier.some((n) => code.includes(n))
  }).map(([pfad]) => pfad)
}

/**
 * Teilt die geänderten Dateien `pfade` einer Seite: { start, ohne }. `ohne` = ohne Wirkung; `start` = woran eine Prüfung hängen muss, damit die Änderung sie erreicht
 * (alle übrigen, dazu die Leser der Texte in `ohne`). `alt` und `neu` = Inhalte vor und nach der Änderung (Map Pfad -> Text), `texte` = Quelltexte des gemergten Stands,
 * `pruefungen` = Set der Prüfdateien: eine geänderte Prüfung läuft immer.
 */
export function wirksame(pfade, { alt, neu, texte, pruefungen }) {
  const ohne = pfade.filter((p) => !pruefungen.has(p) && ohneWirkung(p, alt.get(p), neu.get(p), texte))
  if (ohne.length === 0) return { start: pfade, ohne }
  const weg = new Set(ohne)
  return { start: [...new Set([...pfade.filter((p) => !weg.has(p)), ...nennende(texte, ohne)])], ohne }
}

/** Prüfungen aus `gewaehlt`, die bleiben: die an beiden Seiten hängen (`nah`) oder Ordner durchgehen. */
export function bleibende(gewaehlt, nah, texte) {
  const da = new Set(nah.map((p) => p.pfad))
  return gewaehlt.filter((p) => da.has(p.pfad) || ORDNERGANG.test(texte.get(p.pfad) ?? ''))
}
