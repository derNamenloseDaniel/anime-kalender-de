/**
 * Das Zeilenmuster, nach dem `tools/pr-kettenlog.mjs` die Ergebniszeilen eines Job-Logs für `kettenlog.txt` übernimmt
 * (Schlusszeilen der Wächter, Fehlerzeilen). Eine Prüfung, die bei Erfolg keine solche Zeile druckt, ist im Auszug unsichtbar:
 * Der Prüfer fand keine Zeile zu `check-patchnotes` und verlangte einen Beleg (N-207, PR 6590, 12.12.2026).
 * `tools/check-logic-alle.mjs` setzt deshalb hinter jede grüne Prüfung ohne eigene Ergebniszeile eine Zeile `<datei>: ok …`
 * (`stummZeile` in `tools/arbeiterpool.mjs`).
 */

export const ERGEBNIS_MUSTER = /(alles in Ordnung|Prüfungen grün|: (ok|grün)\b|\b\d+ von \d+\b|\b\d+ Fehler\b|\bFEHL\b|##\[error\]|^\s*[✖✕✗]|Process completed with exit code|(^|\]|\s)start-budget: )/

/** Ohne Farbcodes, wie `bereinige` in tools/pr-kettenlog.mjs die Zeile sieht (ein `\r` am Ende ändert kein Treffer des Musters). */
const ohneFarbe = (z) => z.replace(/\u001b\[[0-9;]*m/g, '')

/** Hat die gepufferte Ausgabe eines Auftrags (`[[kanal, text], …]`) mindestens eine Zeile, die der Kettenlog-Auszug übernimmt? */
export function hatErgebniszeile(teile) {
  return teile
    .map(([, d]) => String(d))
    .join('')
    .split('\n')
    .some((z) => ERGEBNIS_MUSTER.test(ohneFarbe(z)))
}
