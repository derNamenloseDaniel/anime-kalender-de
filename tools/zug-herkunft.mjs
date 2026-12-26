/**
 * Herkunft der Zug-Commits (Prüfer A3, PR 5628, 01.12.2026): `zug` und `zug-fahrt` haben kein Ruleset, also prüft die Fahrt vor dem
 * Schieben jeden Commit der ersten Elternlinie zwischen origin/main und dem Fahrt-Kopf. Angenommen wird nur:
 *   pr      Commit, den GitHub als Merge eines PR mit Basis `zug` führt (merge_commit_sha), Kette grün, jüngstes Prüfer-Urteil auf dem Kopf ok;
 *           vor dem Revert geprüft, denn ein gesquashter PR trägt die Revert-Zeilen innerer Commits in seinem Text
 *   main    Merge von main (zweiter Elternteil in origin/main) mit genau dem Baum, den `git merge-tree` dafür baut (Nachzug, Fahrt-Merge, Marke); bei einem
 *           Konflikt mit genau dem Ergebnis, das die Fahrt selbst errechnet (planeLoesung in tools/zug-bau-dateien.mjs), und sonst keiner Abweichung
 *   revert  Revert eines schon angenommenen Commits dieser Linie mit genau dem Baum, den `git revert` baut (Rücknahme nach roter Fahrt)
 * Alles andere ist fremd (Halt). Ein Abruffehler ist keine Auskunft: unlesbar, keine Fahrt, kein Halt.
 * Ist „Kette offen“ der einzige Grund gegen einen PR-Commit (Merge-Lauf noch nicht fertig, Anlass 10.12.2026: PR 6443), wartet die Fahrt:
 * wie unlesbar keine Fahrt, kein Halt; ein fremder Commit weiter oben in der Linie hält trotzdem.
 * Checks, die erst nach dem Merge begannen (Nebenläufe am gemergten Kopf, Anlass 26.12.2026: PR 8227), zählen nicht (checksBeimMerge).
 */
import { kopfZeitVon } from './liegegut.mjs'
import { nenne, planeLoesung } from './zug-bau-dateien.mjs'
import { ZUG } from './zug-aktiv.mjs'
import { KETTE_NAME, sperrGruende } from './zug.mjs'
import { konfliktStufen } from './zug-zusammenfuehren.mjs'

const PR_FELDER = 'number,isDraft,headRefOid,statusCheckRollup,comments'
const KETTE_OFFEN = 'Kette offen' // Text aus sperrGruende (tools/zug.mjs); als einziger Grund: Lauf noch nicht fertig, nicht fremd
const WARTE_FRIST_MS = 60 * 60000 // Messung 06.11.2026: Kette höchstens 16 min; hängt sie nach dem Merge länger, ist das ein Fehler und hält wieder (Prüfer PR 6471)
const REVERT = /^This reverts commit ([0-9a-f]{40})/m
const ersteZeile = (e) => String(e?.stderr || e?.message || e).trim().split('\n')[0]
const kurz = (sha) => sha.slice(0, 9)

/** Baum, den git für einen sauberen Merge bauen würde; Konflikt oder Fehler → Text mit Grund (nie gleich einem Baum). */
function mergeBaum(git, args) {
  try {
    return git(['merge-tree', '--write-tree', ...args]).split('\n')[0].trim()
  } catch (e) {
    return `kein sauberer Merge: ${ersteZeile(e)}`
  }
}

/** `merge-base --is-ancestor` antwortet über den Exit-Code: 1 heißt nein. */
function istVorfahr(git, a, b) {
  try {
    git(['merge-base', '--is-ancestor', a, b])
    return true
  } catch (e) {
    if (e?.status === 1) return false
    throw e
  }
}

/** Zweiter Elternteil in origin/main: ein Merge von main in die Linie. */
export const istMainMerge = (git, c) => c.eltern.length === 2 && istVorfahr(git, c.eltern[1], 'origin/main')

/** Baum mit Konfliktmarken und Konfliktstufen eines Merges, der nicht sauber ist (Exit 1 von merge-tree); jeder andere Fehler wirft weiter. */
function konfliktVon(git, eltern) {
  let ausgabe
  try {
    ausgabe = git(['merge-tree', '--write-tree', '-z', '--no-messages', ...eltern])
  } catch (e) {
    if (e?.status !== 1) throw e
    ausgabe = e.stdout
  }
  const ende = ausgabe.indexOf('\0')
  return { baum: ausgabe.slice(0, ende), stufen: konfliktStufen(ausgabe.slice(ende + 1)) }
}

const geaendert = (git, a, b) => git(['diff-tree', '-r', '-z', '--no-renames', '--name-only', a, b]).split('\0').filter(Boolean)

/**
 * Merge von main mit Konflikt: Trägt er genau die Lösung, die die Fahrt errechnet (planeLoesung)? '' = ja, sonst der Grund. Außerhalb der gelösten Dateien
 * gilt der Baum von merge-tree, „main gewinnt“ heißt gleich main, Zusammengeführtes heißt gleicher Text.
 */
function loesungFalsch(git, c) {
  const [, main] = c.eltern
  const { baum, stufen } = konfliktVon(git, c.eltern)
  const plan = planeLoesung(git, [...stufen.keys()], stufen, main)
  if (stufen.size === 0 || plan.offen.length > 0) return `kein sauberer Merge: Konflikt in ${nenne(plan.offen) || 'keiner erkennbaren Datei'}`
  const geloest = new Set([...plan.vonMain, ...plan.zusammen.map((z) => z.datei)])
  const vonMain = new Set(plan.vonMain)
  const falsch = [
    ...geaendert(git, baum, c.baum).filter((d) => !geloest.has(d)),
    ...geaendert(git, main, c.baum).filter((d) => vonMain.has(d)),
    ...plan.zusammen.filter((z) => git(['show', `${c.baum}:${z.datei}`]) !== z.text).map((z) => z.datei),
  ]
  return falsch.length > 0 ? `Konflikt anders gelöst als die Fahrt: ${nenne(falsch)}` : ''
}

/** Merge von main? null = kein Merge von main, sonst { art: 'main' } oder { grund }. */
function alsMainMerge(git, c) {
  if (!istMainMerge(git, c)) return null
  const soll = mergeBaum(git, c.eltern)
  const grund = soll.startsWith('kein') ? loesungFalsch(git, c) : soll === c.baum ? '' : kurz(soll)
  return grund === '' ? { art: 'main' } : { grund: `Merge von main mit anderem Baum als git merge-tree (${grund})` }
}

/** Revert? null = kein Revert, sonst { art: 'revert' } oder { grund }. */
function alsRevert(git, c, angenommen) {
  const ziel = REVERT.exec(c.text)?.[1]
  if (!ziel || c.eltern.length !== 1) return null
  if (!angenommen.has(ziel)) return { grund: `Revert von ${kurz(ziel)}, das nicht aus dem Zug stammt` }
  const soll = mergeBaum(git, [`--merge-base=${ziel}`, c.eltern[0], `${ziel}^1`])
  return soll === c.baum ? { art: 'revert' } : { grund: `Revert von ${kurz(ziel)} mit anderem Baum als git revert` }
}

/** Der gemergte PR mit Basis zug, dessen Merge-Commit `sha` ist (Antwort von GitHub mit Text und Autor); sonst undefined. Abruffehler werfen. */
export function zugPrVonCommit(gh, sha) {
  const prs = JSON.parse(gh(['api', `repos/{owner}/{repo}/commits/${sha}/pulls`]))
  return prs.find((p) => p.merge_commit_sha === sha && p.base?.ref === ZUG && p.merged_at)
}

/** Kennung des Actions-Laufs aus der Adresse eines Checks. */
const laufVon = (c) => /\/actions\/runs\/(\d+)/.exec(c.detailsUrl ?? '')?.[1]

/**
 * Checks, die vor dem Merge (oder in derselben Sekunde) begannen; ihr Ergebnis zählt, auch wenn es später kam. Alle zählen, wenn die Merge-Zeit
 * unlesbar ist oder die Kette selbst darunter fehlt oder nur übersprungen war (Entwurf): Ein erneuter Lauf ersetzt ihren alten Eintrag, ihr Stand
 * beim Merge ist dann nicht zu sehen. Lief beim Merge ein Lauf der Kette, zählen auch seine Jobs, die erst danach begannen.
 */
function checksBeimMerge(rollup, gemergtAm) {
  const merge = Date.parse(gemergtAm)
  const danach = (c) => Date.parse(c.startedAt) > merge
  const ketten = new Set(rollup.filter((c) => c.workflowName === KETTE_NAME && !danach(c)).map(laufVon).filter(Boolean))
  const zaehlt = rollup.filter((c) => !danach(c) || ketten.has(laufVon(c)))
  return zaehlt.some((c) => c.name === KETTE_NAME && c.conclusion !== 'SKIPPED') ? zaehlt : rollup
}

/** Gemergter Unter-PR? { art: 'pr', nr } oder { grund }. Abruffehler werfen (unlesbar). */
function alsZugPr(gh, c, jetzt) {
  const pr = zugPrVonCommit(gh, c.sha)
  if (!pr) return { grund: 'kein gemergter PR mit Basis zug' }
  const daten = JSON.parse(gh(['pr', 'view', String(pr.number), '--json', PR_FELDER]))
  const statusCheckRollup = checksBeimMerge(daten.statusCheckRollup ?? [], pr.merged_at)
  const gruende = sperrGruende({ ...daten, statusCheckRollup, kopfZeit: kopfZeitVon(gh, daten, new Map()) })
  if (gruende.length === 0) return { art: 'pr', nr: pr.number }
  const grund = `PR #${pr.number}: ${gruende.join(', ')}`
  const frisch = jetzt - Date.parse(pr.merged_at) < WARTE_FRIST_MS
  return frisch && gruende.every((g) => g === KETTE_OFFEN) ? { art: 'wartet', grund } : { grund }
}

/**
 * Herkunft eines Commits: Merge von main, sonst gemergter Unter-PR (auch wenn sein Text die Revert-Zeile eines inneren Commits trägt,
 * PR 5989 / 7be8501a7), sonst Revert eines angenommenen Commits, sonst der Grund aus dem PR-Weg. Ein unlesbares gh wirft (unlesbar).
 */
function herkunftVon({ git, gh, jetzt }, c, angenommen) {
  const main = alsMainMerge(git, c)
  if (main) return main
  const pr = alsZugPr(gh, c, jetzt)
  if (pr.art === 'pr' || pr.art === 'wartet') return pr
  return (REVERT.test(c.text) ? alsRevert(git, c, angenommen) : null) ?? pr
}

/** Commits der ersten Elternlinie, ältester zuerst: { sha, eltern, baum, text }. */
export function linie(git, kopf) {
  const shas = git(['rev-list', '--first-parent', '--reverse', `origin/main..${kopf}`]).split('\n').filter(Boolean)
  return shas.map((sha) => {
    const [kopfzeile, ...rest] = git(['show', '-s', '--format=%P%x09%T%n%B', sha]).split('\n')
    const [eltern, baum] = kopfzeile.split('\t')
    return { sha, eltern: eltern.split(' ').filter(Boolean), baum: baum.trim(), text: rest.join('\n') }
  })
}

/**
 * Prüft origin/main..`kopf` (erste Elternlinie). Rückgabe { art: 'ok', zahl, je } | { art: 'fremd', sha, grund } | { art: 'unlesbar', grund }.
 * `je`: Anzahl je Herkunft, für das Fahrt-Log.
 */
export function zugHerkunft({ git, gh, jetzt = Date.now() }, kopf) {
  const angenommen = new Set()
  const je = { pr: 0, main: 0, revert: 0 }
  let wartet = null
  try {
    const commits = linie(git, kopf)
    for (const c of commits) {
      const r = herkunftVon({ git, gh, jetzt }, c, angenommen)
      if (r.art === 'wartet') {
        wartet ??= r.grund
        continue
      }
      if (!r.art) return { art: 'fremd', sha: c.sha, grund: `fremder Commit ${kurz(c.sha)} im Zug: ${r.grund}` }
      angenommen.add(c.sha)
      je[r.art]++
    }
    if (wartet) return { art: 'unlesbar', grund: `Herkunft wartet: ${wartet}` }
    return { art: 'ok', zahl: commits.length, je }
  } catch (e) {
    return { art: 'unlesbar', grund: `Herkunft nicht lesbar: ${ersteZeile(e)}` }
  }
}
