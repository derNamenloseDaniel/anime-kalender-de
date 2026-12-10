/**
 * Ereignis-Lauf und Abrufzähler des Nacht-Mergers (Auftrag merger-ereignis-ein-pr-1012, 10.12.2026). Anlass: Daniels REST-Kontingent (5000/h,
 * der PAT `NACHT_MERGER_TOKEN` zählt auf sein Konto) war am 10.12.2026 um 12:05 bei 0; der Merger lief 32-mal in einer Stunde, und jeder Lauf las
 * alle offenen PRs. Seitdem prüft ein Lauf, den ein `workflow_run`-Ereignis startet, nur den PR des auslösenden Laufs; Wecker und
 * `workflow_dispatch` bleiben Vollscan. Nur Node-Bordmittel (der Workflow läuft ohne `npm ci`).
 */
import { ZUG } from './zug-aktiv.mjs'

/** Workflow-Umgebung (`nacht-merger.yml`) -> null (Wecker, Dispatch: Vollscan) oder { sha, zweig, titel } des auslösenden Laufs. */
export function ereignisAus(env) {
  if (env.MERGER_EREIGNIS !== 'workflow_run') return null
  return { sha: env.EREIGNIS_SHA ?? '', zweig: env.EREIGNIS_ZWEIG ?? '', titel: env.EREIGNIS_TITEL ?? '' }
}

/** Laufname des PR-Prüfers (`run-name` in pr-pruefer.yml); seine Dispatch-Läufe tragen SHA und Zweig von main, der PR steht nur hier. */
const PRUEFER_TITEL = /^PR-Prüfer #(\d+) /
/** Zweige, die nie Kopf eines PR-Laufs sind: ein Lauf auf ihnen (Dispatch auf main, Nachtrag per Kommentar) gehört zu keinem PR. */
const KEIN_PR_ZWEIG = new Set(['main', ZUG])

/**
 * Offener PR, zu dem der auslösende Lauf gehört, sonst null: der Prüfer über seinen Laufnamen, alle anderen über den Kopf-SHA, danach über den
 * Zweig (die Kette eines älteren Kopfs: geprüft wird dann der aktuelle Kopf, das Tor verlangt ohnehin Kette und Prüfer-ok genau an ihm).
 */
export function zielPr(offene, ereignis) {
  const nummer = PRUEFER_TITEL.exec(ereignis.titel)?.[1]
  if (nummer !== undefined) return offene.find((p) => p.nummer === Number(nummer)) ?? null
  const amKopf = offene.find((p) => p.kopf === ereignis.sha)
  if (amKopf !== undefined) return amKopf
  if (KEIN_PR_ZWEIG.has(ereignis.zweig)) return null
  return offene.find((p) => p.zweig === ereignis.zweig) ?? null
}

const beschreibe = (e) => `Lauf „${e.titel}“, Zweig ${e.zweig || '?'}, Kopf ${e.sha.slice(0, 9) || '?'}`

/**
 * Auswahl eines Laufs: ohne Ereignis alle offenen PRs; mit Ereignis nur der Ziel-PR, und nur, wenn seine Basis zug ist. Rückgabe
 * { prs, zeile } (zeile: Protokoll, null beim Vollscan); `prs` leer heißt: der Lauf endet ohne Scan.
 */
export function auswahl(offene, ereignis) {
  if (ereignis === null) return { prs: offene, zeile: null }
  const ziel = zielPr(offene, ereignis)
  if (ziel === null) return { prs: [], zeile: `EREIGNIS ohne offenen PR (${beschreibe(ereignis)}): kein Scan, der Wecker-Lauf prüft alle` }
  if (ziel.basis !== ZUG) return { prs: [], zeile: `EREIGNIS #${ziel.nummer} hat Basis ${ziel.basis}, nicht ${ZUG}: kein Scan, der Wecker-Lauf prüft alle` }
  return { prs: [ziel], zeile: `EREIGNIS: nur #${ziel.nummer} geprüft (${beschreibe(ereignis)}), die übrigen ${offene.length - 1} offenen PRs prüft der Wecker-Lauf` }
}

/** Art eines gh-Aufrufs fürs Kontingent: `gh pr …` und `gh api graphql` gehen über GraphQL, alles andere (`api`, `run`, `workflow`) über REST. */
export const abrufArt = (args) => (args[0] === 'pr' || (args[0] === 'api' && args[1] === 'graphql') ? 'graphql' : 'rest')

/**
 * `gh` mit Zähler je Art (`zaehler.rest`, `zaehler.graphql`); `gh api rate_limit` zählt nicht (GitHub rechnet ihn nicht an). Gezählt wird jeder Aufruf
 * vor dem Ergebnis, auch ein scheiternder: auch er kostet. Nicht enthalten: Abrufe der Kindprozesse (`pr-stufe`), die zeigt der Rest vorher/nachher.
 */
export function mitZaehler(gh) {
  const zaehler = { rest: 0, graphql: 0 }
  const gezaehlt = (args) => {
    if (!(args[0] === 'api' && args[1] === 'rate_limit')) zaehler[abrufArt(args)] += 1
    return gh(args)
  }
  gezaehlt.zaehler = zaehler
  return gezaehlt
}

/** Rest beider Kontingente aus `gh api rate_limit` ({ rest, graphql }); unlesbar -> { fehler } mit der ersten Fehlerzeile (steht dann in der Abrufzeile). */
export function kontingentVon(gh) {
  try {
    const r = JSON.parse(gh(['api', 'rate_limit'])).resources
    return { rest: r.core.remaining, graphql: r.graphql.remaining }
  } catch (e) {
    return { fehler: String(e?.message ?? e).split('\n')[0] }
  }
}

/** Zähl-Teil einer Welt über ein gezähltes `gh` (`mitZaehler`): `abrufe()` als Kopie des Zählers, `kontingent()` aus `gh api rate_limit`. */
export const zaehlTeil = (gh) => ({ abrufe: () => ({ ...gh.zaehler }), kontingent: () => kontingentVon(gh) })

const restText = (vor, nach, art) => {
  const fehler = vor.fehler ?? nach.fehler
  return fehler !== undefined ? `unbekannt (${fehler})` : `${vor[art]} -> ${nach[art]} (${nach[art] - vor[art]})`
}

/** Zeile für Protokoll und Job-Summary: gezählte Aufrufe je Art und der Rest beider Kontingente vor und nach dem Lauf (enthält jeden Verbraucher des Kontos). */
export function abrufZeile(zaehler, vor, nach) {
  return `GitHub-Abrufe dieses Laufs: REST ${zaehler.rest}, GraphQL ${zaehler.graphql} (ohne pr-stufe); x-ratelimit-remaining REST ${restText(vor, nach, 'rest')}, GraphQL ${restText(vor, nach, 'graphql')}`
}
