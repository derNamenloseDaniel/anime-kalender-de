/**
 * Ankerprüfung des Nacht-Mergers gegen Basis+PR (Q7a, Nachtbericht 04.12.2026; Q8f, 05.12.2026): Der Merger läuft ohne git-Verlauf des PR (flacher Checkout
 * von main) und liest alles über die REST-Schnittstelle. Geprüft wird mit `ankerRot` aus `mutationsanker.mjs` genau das, was auch die PR-Vorprüfung prüft
 * (Listen des Diffs und Listen mit Ziel im Diff). Nur Node-Bordmittel.
 *
 * Stand „Basis + PR“, zwei Wege:
 *  1. Der Test-Merge von GitHub (`merge_commit_sha`), solange sein erster Elternteil die jetzige Basis ist.
 *  2. Sonst (Q8f): GitHub rechnet den Test-Merge nach einer Basisbewegung ohne PR-Ereignis nicht neu (gemessen 05.12.2026: 35 min nach der Bewegung noch
 *     der alte Elternteil, der Merger mergte seit 02:35 UTC nichts). Dann liest der Merger selbst die Überlagerung: Dateien, die der PR ändert, vom Kopf des PR,
 *     alle anderen von der Basis. Das ist genau der Merge-Stand, solange Basis und PR keine gemeinsame Datei ändern, die für die Anker zählt (eine
 *     Mutationsliste oder ein Ziel einer Liste); sonst „unklar“ (kein Merge, im Zweifel nichts tun).
 *
 * Kosten: Das Verzeichnis `tools/mutationen` wird je PR einmal gelistet (ein Aufruf); der Inhalt einer Liste wird über ihre Blob-Kennung gelesen und im
 * `speicher` (je Lauf) behalten: zwei PRs teilen sich fast alle Listen, die erste Prüfung eines Laufs liest sie einmal. Die Überlagerung braucht je PR einen
 * Vergleich (Basis gegen PR-Kopf) mehr.
 */
import { ankerRot, istMutationsliste } from './mutationsanker.mjs'

const LISTEN = 'tools/mutationen'
const ROH = 'Accept: application/vnd.github.raw'
const istListe = (e) => e.type === 'file' && e.name.endsWith('.json')
/** Der Vergleich liefert höchstens 300 Dateien; ab dort ist die Liste möglicherweise abgeschnitten. */
export const VERGLEICH_GRENZE = 300

/** Stand zum PR: { sha } (Test-Merge gilt gegen die jetzige Basis), { basis } (Überlagerung nötig) oder { unklar }. */
function testMerge(gh, repo, nummer) {
  const pr = JSON.parse(gh(['api', `repos/${repo}/pulls/${nummer}`]))
  if (!pr.base?.ref) return { unklar: 'Basisname des PR fehlt' }
  const basis = gh(['api', `repos/${repo}/git/ref/heads/${pr.base.ref}`, '--jq', '.object.sha']).trim()
  const sha = pr.merge_commit_sha
  if (typeof sha === 'string' && sha !== '') {
    const elternteil = gh(['api', `repos/${repo}/commits/${sha}`, '--jq', '.parents[0].sha']).trim()
    if (elternteil === basis) return { sha }
  }
  return { basis }
}

/**
 * Text von `pfad` am Stand `ref` (404 = null: die Datei gibt es dort nicht), je Lauf im `speicher` gemerkt. Mit `kennung` (Blob einer Liste) wird der Blob
 * gelesen und unter der Kennung gemerkt, sonst der Pfad am Stand.
 */
function liesAm(gh, repo, pfad, ref, speicher, kennung) {
  const schluessel = kennung ?? `${ref}:${pfad}`
  if (speicher.has(schluessel)) return speicher.get(schluessel)
  let text
  try {
    text = kennung !== undefined ? gh(['api', `repos/${repo}/git/blobs/${kennung}`, '-H', ROH]) : gh(['api', `repos/${repo}/contents/${pfad}?ref=${ref}`, '-H', ROH])
  } catch (e) {
    if (!/HTTP 404/.test(String(e.message))) throw e
    text = null
  }
  speicher.set(schluessel, text)
  return text
}

/**
 * Lesefunktion `lies(pfad)` und Listenverzeichnis `listen()` am Stand `{ basis, kopf, pfade }`: Pfade aus `pfade` vom `kopf`, alle anderen von `basis`
 * (beim Test-Merge sind beide gleich). Listen der Basis über ihre Blob-Kennung (gemerkt), alles andere über den Pfad; 404 = null (Datei gibt es dort nicht).
 */
function lieser(gh, repo, { basis, kopf, pfade }, speicher) {
  const eintraege = JSON.parse(gh(['api', `repos/${repo}/contents/${LISTEN}?ref=${basis}`])).filter(istListe)
  const blob = new Map(eintraege.map((e) => [e.path, e.sha]))
  const geaendert = new Set(pfade)
  const lies = (pfad) => {
    const vomKopf = geaendert.has(pfad)
    return liesAm(gh, repo, pfad, vomKopf ? kopf : basis, speicher, vomKopf ? undefined : blob.get(pfad))
  }
  return { lies, listen: () => [...blob.keys()] }
}

/**
 * `{ dateien, mergeBasis }`: Dateien, die die Basis seit der Abzweigung des PR geändert hat (mit Umbenennungs-Ursprung), und der gemeinsame Vorfahr
 * (`undefined`, wenn die Antwort ihn nicht nennt); `null`, wenn der Vergleich abgeschnitten sein kann.
 */
function basisDateien(gh, repo, kopf, basis) {
  const vergleich = JSON.parse(gh(['api', `repos/${repo}/compare/${kopf}...${basis}`]))
  const dateien = vergleich.files ?? []
  if (dateien.length >= VERGLEICH_GRENZE) return null
  return { dateien: new Set(dateien.flatMap((d) => [d.filename, d.previous_filename].filter(Boolean))), mergeBasis: vergleich.merge_base_commit?.sha }
}

/** Gemeinsame Dateien von Basis und PR, die für die Anker zählen: eine Mutationsliste oder ein Pfad, den eine Liste der Basis nennt. */
function gemeinsamRelevant(gemeinsam, { lies, listen }) {
  const texte = gemeinsam.some((p) => !istMutationsliste(p)) ? listen().map((n) => lies(n) ?? '') : []
  return gemeinsam.filter((p) => istMutationsliste(p) || texte.some((t) => t.includes(p)))
}
/** Ableitung ohne gültigen Test-Merge (siehe Kopfkommentar, Weg 2): { unklar, fehler } wie `ankerRotAmTestMerge`. */
function ueberlagert(gh, repo, pr, basis, speicher) {
  const aus = basisDateien(gh, repo, pr.kopf, basis)
  if (aus === null) return { unklar: `Vergleich Basis gegen PR-Kopf hat ${VERGLEICH_GRENZE} oder mehr Dateien, möglicherweise abgeschnitten`, fehler: [] }
  const stand = lieser(gh, repo, { basis, kopf: pr.kopf, pfade: pr.pfade }, speicher)
  const relevant = gemeinsamRelevant(pr.pfade.filter((p) => aus.dateien.has(p)), stand)
  if (relevant.length > 0) return { unklar: `Basis und PR ändern beide ${relevant.slice(0, 3).join(', ')}; der Merge-Stand ist hier nicht abgeleitet`, fehler: [] }
  return { unklar: null, fehler: ankerRot(pr.pfade, stand.lies, stand.listen) }
}

/**
 * `welt.ankerRot(pr)`: { unklar: null | Text, fehler: [Zeilen] }. `pr.pfade` sind die Dateien des PR (auch Umbenennungs-Ursprünge), `pr.kopf` sein Kopf.
 * `speicher` = Map, die der Aufrufer je Lauf hält (gleiche Blob-Kennung = gleicher Inhalt).
 */
export function ankerRotAmTestMerge(gh, repo, pr, speicher = new Map()) {
  const t = testMerge(gh, repo, pr.nummer)
  if (t.unklar) return { unklar: t.unklar, fehler: [] }
  if (!t.sha) return ueberlagert(gh, repo, pr, t.basis, speicher)
  const { lies, listen } = lieser(gh, repo, { basis: t.sha, kopf: t.sha, pfade: [] }, speicher)
  return { unklar: null, fehler: ankerRot(pr.pfade, lies, listen) }
}
