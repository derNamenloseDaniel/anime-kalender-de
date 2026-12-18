/**
 * Merge-Sperre „Prüfer läuft noch“ (18.12.2026, Anlass PR 7246: gemergt auf ein lokales „freigeben“, während der CI-Prüfer desselben Kopfes
 * noch lief und danach „ändern“ schrieb). Gemeinsam für `pr-mergen.mjs` und den Nacht-Merger (`toreVorMerge`), ein REST-Abruf je Merge.
 * Der Lauf `pr-pruefer.yml` trägt den PR nur im Titel (`run-name`: „PR-Prüfer #<PR> <sha>“), sein `head_sha` ist der von main; die Neustart-Läufe
 * von `pr-pruefer-nachtrag.yml` (Job neustart) starten ihn in Sekunden per Dispatch und stehen dann hier. Ein leerer Titel-SHA heißt „aktueller Kopf“.
 */
export const PRUEFER_ABRUF = 'repos/{owner}/{repo}/actions/workflows/pr-pruefer.yml/runs?per_page=100'
export const PRUEFER_FILTER = '[.workflow_runs[] | {displayTitle: .display_title, status}]'
const OFFEN = new Set(['queued', 'in_progress', 'waiting', 'pending', 'requested'])

/** Der laufende oder wartende Prüfer-Lauf für genau diesen Kopf (`{displayTitle,status}`) oder null; Läufe auf einem anderen SHA zählen nicht. */
export function pruefLaufAmKopf(laeufe, nummer, kopf) {
  if (!Array.isArray(laeufe)) throw new Error('Läufe von pr-pruefer.yml nicht lesbar (keine Liste)')
  const titel = new RegExp(`^PR-Prüfer #${Number(nummer)}(?: ([0-9a-f]*))?\\s*$`)
  for (const l of laeufe) {
    const t = titel.exec(String(l?.displayTitle ?? ''))
    if (t === null || !OFFEN.has(l.status)) continue
    const sha = t[1] ?? ''
    if (sha === '' || kopf.startsWith(sha) || sha.startsWith(kopf)) return l
  }
  return null
}

/** Text für Ausgabe und Protokoll. */
export const pruefLaufText = (l) => `Prüfer-Lauf „${l.displayTitle}“ (${l.status}): warte auf Prüfer`

/** Abruf mit `gh(args)` (stdout als Text); Fehler und unlesbare Antwort werfen, gelten also nie als „kein Lauf“. */
export function pruefLaeufeLesen(gh) {
  return JSON.parse(gh(['api', PRUEFER_ABRUF, '--jq', PRUEFER_FILTER]))
}
