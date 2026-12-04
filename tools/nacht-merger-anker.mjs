/**
 * Ankerprüfung des Nacht-Mergers gegen Basis+PR (Q7a, Nachtbericht 04.12.2026): Der Merger läuft ohne git-Verlauf des PR (flacher Checkout von main),
 * liest darum den Test-Merge des PR (`merge_commit_sha`, Stand „Basis + PR“) über die REST-Schnittstelle und prüft mit `ankerRot` aus
 * `mutationsanker.mjs` genau die Listen, die auch die PR-Vorprüfung prüft (Listen des Diffs und Listen mit Ziel im Diff). Nur Node-Bordmittel.
 *
 * Kosten: Das Verzeichnis `tools/mutationen` wird je PR einmal gelistet (ein Aufruf); der Inhalt einer Liste wird über ihre Blob-Kennung gelesen und im
 * `speicher` (je Lauf) behalten: zwei PRs teilen sich fast alle Listen, die erste Prüfung eines Laufs liest sie einmal.
 */
import { ankerRot } from './mutationsanker.mjs'

const LISTEN = 'tools/mutationen'
const ROH = 'Accept: application/vnd.github.raw'
const istListe = (e) => e.type === 'file' && e.name.endsWith('.json')

/** Antwort von GitHub zum Test-Merge: { sha, basisKopf } oder `null`, wenn er fehlt oder nicht gegen die jetzige Basis gerechnet ist. */
function testMerge(gh, repo, nummer) {
  const pr = JSON.parse(gh(['api', `repos/${repo}/pulls/${nummer}`]))
  const sha = pr.merge_commit_sha
  if (typeof sha !== 'string' || sha === '' || !pr.base?.ref) return { unklar: 'Test-Merge des PR noch nicht berechnet' }
  const elternteil = gh(['api', `repos/${repo}/commits/${sha}`, '--jq', '.parents[0].sha']).trim()
  const basis = gh(['api', `repos/${repo}/git/ref/heads/${pr.base.ref}`, '--jq', '.object.sha']).trim()
  if (elternteil !== basis) return { unklar: `Test-Merge liegt auf ${elternteil.slice(0, 9)}, die Basis ${pr.base.ref} auf ${basis.slice(0, 9)}` }
  return { sha }
}

/** Lesefunktion `lies(pfad)` am Test-Merge: Listen über ihre Blob-Kennung (gemerkt), alles andere über den Pfad; 404 = null (Datei gibt es dort nicht). */
function lieser(gh, repo, sha, speicher) {
  const eintraege = JSON.parse(gh(['api', `repos/${repo}/contents/${LISTEN}?ref=${sha}`])).filter(istListe)
  const blob = new Map(eintraege.map((e) => [e.path, e.sha]))
  const lies = (pfad) => {
    const kennung = blob.get(pfad)
    const schluessel = kennung ?? `${sha}:${pfad}`
    if (speicher.has(schluessel)) return speicher.get(schluessel)
    let text
    try {
      text = kennung !== undefined ? gh(['api', `repos/${repo}/git/blobs/${kennung}`, '-H', ROH]) : gh(['api', `repos/${repo}/contents/${pfad}?ref=${sha}`, '-H', ROH])
    } catch (e) {
      if (!/HTTP 404/.test(String(e.message))) throw e
      text = null
    }
    speicher.set(schluessel, text)
    return text
  }
  return { lies, listen: () => [...blob.keys()] }
}

/**
 * `welt.ankerRot(pr)`: { unklar: null | Text, fehler: [Zeilen] }. `pr.pfade` sind die Dateien des PR (auch Umbenennungs-Ursprünge).
 * `speicher` = Map, die der Aufrufer je Lauf hält (gleiche Blob-Kennung = gleicher Inhalt).
 */
export function ankerRotAmTestMerge(gh, repo, pr, speicher = new Map()) {
  const t = testMerge(gh, repo, pr.nummer)
  if (t.unklar) return { unklar: t.unklar, fehler: [] }
  const { lies, listen } = lieser(gh, repo, t.sha, speicher)
  return { unklar: null, fehler: ankerRot(pr.pfade, lies, listen) }
}
