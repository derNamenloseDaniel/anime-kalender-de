/**
 * Schon fertige Läufe von mutationsprobe.yml für tools/mutationsprobe-pr.mjs: ein Lauf zu Liste und Kopf wird übernommen,
 * statt neu zu starten, und belegt keinen Platz der Obergrenze. Titel und Kopf allein reichen dafür nicht, denn wer
 * Schreibrecht hat, startet den Workflow selbst. Übernommen wird nur, wenn alles davon belegt ist:
 *   1. workflow_dispatch auf dem Ref der Prüfer-Läufe (main),
 *   2. die ausgeführte Workflow-Datei ist dieselbe wie heute dort (ein Tag namens „main“ oder ein alter Stand fällt weg),
 *   3. die Eingaben, die der Lauftitel nicht nennt, sind die des Prüfers: kein `test` (beliebiger Shell-Befehl), `timeout` 300,
 *   4. das Ergebnis nennt selbst diese Liste und diesen Kopf.
 * Der PR-Code im Lauf ist derselbe wie bei einem frischen Lauf zum Kopf; mehr Vertrauen als dort entsteht nicht.
 * Alles Unklare heißt „nicht übernommen“: dann läuft der gewohnte Weg (Dispatch bzw. Obergrenze).
 */

export const SUCHTIEFE = 300
export const STANDARD_TIMEOUT = '300'
const WORKFLOW = '.github/workflows/mutationsprobe.yml'
const FELDER = 'databaseId,displayTitle,status,conclusion,createdAt,url,event,headBranch,headSha'

/** Der neueste fertige Lauf mit Urteil (success/failure) zu Liste und Kopf; nur er kommt in Frage, kein Aussuchen unter älteren. */
export function neuesterFertiger(laeufe, kopf, liste) {
  const titel = `Mutationsprobe ${liste} @ ${kopf}`
  return laeufe
    .filter((l) => l.displayTitle === titel && l.status === 'completed' && (l.conclusion === 'success' || l.conclusion === 'failure'))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0] ?? null
}

/**
 * Liest die env-Blöcke im Job-Log. GitHub druckt jeden Wert ganz, auch mehrzeilig, und danach die nächste Variable:
 * `TIMEOUT` steht genau zweimal da (Schritt „Eingaben prüfen“ und Läufer-Schritt), beide Male 300, und direkt nach dem
 * leeren `TEST`. Ein Befehl in `test`, auch mit Zeilenumbrüchen und nachgemachten Zeilen, bricht eine der Bedingungen.
 */
export function eingabenStandard(log) {
  const zeilen = String(log).split(/\r?\n/).map((z) => z.replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z /, ''))
  const soll = `  TIMEOUT: ${STANDARD_TIMEOUT}`
  const fristen = zeilen.filter((z) => /^\s*TIMEOUT:/.test(z))
  if (fristen.length !== 2 || fristen.some((z) => z !== soll)) return false
  const tests = zeilen.flatMap((z, i) => (/^\s*TEST:/.test(z) ? [i] : []))
  return tests.length === 1 && /^ {2}TEST: ?$/.test(zeilen[tests[0]]) && zeilen[tests[0] + 1] === soll
}

/** Kopfzeilen, die der Workflow selbst schreibt: erste Überschrift nennt die Liste, erste „Exit“-Zeile den ausgecheckten Kopf. */
export function ergebnisPasst(tabelle, kopf, liste) {
  const zeilen = String(tabelle).split(/\r?\n/)
  const titel = zeilen.find((z) => z.startsWith('## ')) ?? ''
  const exit = zeilen.find((z) => z.startsWith('Exit ')) ?? ''
  return titel.startsWith('## Mutationsprobe für ') && titel.endsWith(`(\`${liste}\`)`) && exit.includes(`Kopf: \`${kopf}\`.`)
}

const workflowStand = (gh, repo, ref) => gh(['api', '--method', 'GET', `repos/${repo}/contents/${WORKFLOW}`, '-f', `ref=${ref}`, '-q', '.sha']).trim()

/** Leer = Lauf stammt aus dem Workflow, den der Prüfer selbst startet, mit dessen Eingaben; sonst der Grund. */
export function herkunftFehler(lauf, { repo, ref, gh }) {
  if (lauf.event !== 'workflow_dispatch' || lauf.headBranch !== ref) return `nicht per Hand oder Werkzeug auf ${ref} gestartet`
  const dort = workflowStand(gh, repo, ref)
  if (!dort || workflowStand(gh, repo, lauf.headSha) !== dort) return `anderer Stand von ${WORKFLOW} als auf ${ref}`
  const job = gh(['api', `repos/${repo}/actions/runs/${lauf.databaseId}/jobs?per_page=100`, '-q', '.jobs[] | select(.name=="mutation") | .id']).trim()
  if (!/^\d+$/.test(job)) return 'Job „mutation“ nicht eindeutig'
  if (!eingabenStandard(gh(['api', '--allow-escape-sequences', `repos/${repo}/actions/jobs/${job}/logs`]))) return 'Eingaben „test“ oder „timeout“ abweichend oder im Log nicht belegt'
  return ''
}

/**
 * Sucher für einen Prüfer-Lauf: `(liste) => { liste, lauf, tabelle } | null`. Die Lauf-Liste wird höchstens einmal geholt.
 * Fehler der API heißen „nicht übernommen“; der Grund geht an `melde` (Schrittlog), nie in den Bericht.
 */
export function baueSucher({ kopf, repo, ref, gh, hole, melde = console.log }) {
  let laeufe = null
  const liste100 = () => JSON.parse(gh(['run', 'list', '--repo', repo, '--workflow', 'mutationsprobe.yml', '--branch', ref, '--event', 'workflow_dispatch', '--limit', String(SUCHTIEFE), '--json', FELDER]))
  return (liste) => {
    try {
      laeufe ??= liste100()
      const lauf = neuesterFertiger(laeufe, kopf, liste)
      if (!lauf) return null
      const grund = herkunftFehler(lauf, { repo, ref, gh })
      const tabelle = grund ? '' : hole(lauf.databaseId)
      if (!grund && ergebnisPasst(tabelle, kopf, liste)) return { liste, lauf, tabelle }
      melde(`mutationsprobe-pr: Lauf ${lauf.databaseId} zu ${liste} nicht übernommen: ${grund || 'Ergebnis fehlt oder nennt Liste und Kopf nicht'}`)
    } catch (e) {
      melde(`mutationsprobe-pr: kein vorhandener Lauf zu ${liste} übernommen (${String(e.message).split('\n')[0].slice(0, 120)})`)
    }
    return null
  }
}
