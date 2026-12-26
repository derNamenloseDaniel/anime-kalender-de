/**
 * Startgröße für den CI-Prüfer, als eigene Zeile oben in `kettenlog.txt`: der Vergleich Basis/PR, den die Kette selbst misst
 * (`tools/start-budget-basis.mjs`), und die Warnstufe von `tools/start-budget.mjs` (im Lauf selbst unsichtbar). Was davon ein Mangel ist,
 * steht im Auftrag des Prüfers (.github/workflows/pr-pruefer.yml).
 */
// Zeilen wörtlich aus `tools/start-budget-basis.mjs` und `tools/start-budget.mjs` (dort `::warning::`, im Job-Log mit `##[warning]`-Präfix).
const VERGLEICH = /^start-budget: (Basis (?:\d+(?:\.\d+)? KB|nicht messbar \([^)]*\)), PR .*Grenze \d+(?:\.\d+)? KB)$/
const WARNZEILE = /start-budget: nur noch (\d+(?:\.\d+)?) KB Luft \(Warnung unter (\d+(?:\.\d+)?) KB\)/

/** Zeilen je Job (Vergleich und Warnstufe); `jobs` sind { name, status, log } mit bereinigten Zeilen aus `zeilenVon`. */
export function budgetHinweise(jobs, zeilenVon, name) {
  const aus = []
  for (const j of jobs) {
    if (j.status !== 'completed') continue
    const zeilen = zeilenVon(j)
    const vergleich = zeilen.map((z) => VERGLEICH.exec(z)).find(Boolean)
    if (vergleich) aus.push(`STARTGRÖSSE (Job „${name(j.name)}“): ${vergleich[1]}`)
    const warnung = zeilen.map((z) => WARNZEILE.exec(z)).find(Boolean)
    if (warnung) aus.push(`AUFLAGE-QUELLE start-budget: Job „${name(j.name)}“ meldet nur noch ${warnung[1]} KB Luft (Warnung unter ${warnung[2]} KB).`)
  }
  return aus
}
