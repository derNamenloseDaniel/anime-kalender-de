/**
 * Betrifft eine Änderung nur die Browser-Erweiterung? (Entscheidung des Projektinhabers, 28.12.2026: Die Grenze von 12 Auslieferungen je Tag gilt für die
 * Webseite, nicht für die Erweiterung.) Dann geht der PR ohne Sammelzug und ohne Label `ausnahme` nach main und zählt nicht in die Tagesgrenze.
 * `urteil` ist die einzige Regel; sie steht hinter dem Tor der Kette (tools/zug-tor.mjs), dem Merger (tools/nacht-merger-wahl.mjs), dem Handweg
 * (tools/pr-nachrechnen-zug.mjs), dem Einreichen (tools/pr-einreichen.sh) und der Tagesgrenze (tools/zug-abfahrt.mjs).
 *
 * Erlaubt sind (belegt am Bestand 01.–28.12.2026, docs/wissen/betrieb/erweiterung-eigener-weg-28-12-2026.md):
 *  - `extension/` ohne die vom Bau erzeugten Prüflisten (`extension/offene-*.js`) und ohne `extension/manifest.json` (die Version zählt der Workflow)
 *  - `docs/wissen/erweiterung/` samt Einstieg `docs/wissen/erweiterung.md`
 *  - Mutantenlisten direkt unter `tools/mutationen/`, deren Ziele alle unter `extension/` liegen, vor und nach der Änderung
 * Alles andere, eine leere oder unvollständige Dateiliste und jeder Lesefehler heißen nein: dann gilt der Zug.
 *
 * Aufruf: node tools/pr-nur-erweiterung.mjs <basis> [<kopf>]   Exit 0 = nur Erweiterung, 1 = nein; eine Zeile nennt den Grund.
 * Nur Node-Bordmittel: Kette und Merger laufen ohne `npm ci`.
 */
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const ERWEITERUNG = 'extension/'
const ERZEUGT = /^extension\/offene-[^/]*\.js$/
const MANIFEST = 'extension/manifest.json'
const LISTE = /^tools\/mutationen\/[^/]+\.json$/
const WISSEN = /^docs\/wissen\/erweiterung(\.md$|\/)/

/** 'kern' | 'liste' (ihre Ziele entscheiden) | null (betrifft mehr als die Erweiterung). */
export function pfadArt(pfad) {
  if (pfad.startsWith(ERWEITERUNG)) return ERZEUGT.test(pfad) || pfad === MANIFEST ? null : 'kern'
  if (WISSEN.test(pfad)) return 'kern'
  return LISTE.test(pfad) ? 'liste' : null
}

/** Zieldateien einer Mutantenliste (beide Formate: `datei` am Mutanten oder in `aenderungen`); wirft, wenn ein Eintrag keins davon ist oder die Liste kein Ziel nennt. */
export function listenZiele(text) {
  const liste = JSON.parse(text)
  if (!Array.isArray(liste)) throw new Error('keine Liste')
  const ziele = liste.flatMap((m) => {
    if (Array.isArray(m?.aenderungen)) return m.aenderungen.map((a) => a?.datei)
    return [m?.datei]
  })
  if (ziele.length === 0 || !ziele.every((z) => typeof z === 'string')) throw new Error('Ziel unlesbar')
  return ziele
}

const istZiel = (ziel) => ziel.startsWith(ERWEITERUNG) && !ziel.split('/').includes('..')
const ersteZeile = (e) => String(e?.stderr || e?.message || e).trim().split('\n')[0]

/**
 * Die Regel: { ja, grund }. `dateien` = Pfade der Änderung (bei Umbenennung beide Namen); `staende(pfad)` = Texte einer Mutantenliste vor und nach der
 * Änderung (ohne die Seite, auf der es sie nicht gibt), erst gelesen, wenn alle Pfade erlaubt sind.
 */
export function urteil(dateien, staende) {
  if (!Array.isArray(dateien) || dateien.length === 0) return { ja: false, grund: 'keine Dateiliste' }
  const fremd = dateien.find((d) => pfadArt(d) === null)
  if (fremd !== undefined) return { ja: false, grund: `${fremd} gehört nicht zur Erweiterung` }
  for (const liste of dateien.filter((d) => pfadArt(d) === 'liste')) {
    try {
      const texte = staende(liste)
      if (texte.length === 0) throw new Error('auf keiner Seite vorhanden')
      const ziel = texte.flatMap(listenZiele).find((z) => !istZiel(z))
      if (ziel !== undefined) return { ja: false, grund: `${liste} zielt auf ${ziel}` }
    } catch (e) {
      return { ja: false, grund: `${liste} unlesbar: ${ersteZeile(e)}` }
    }
  }
  return { ja: true, grund: `${dateien.length} Dateien` }
}

/** Führt `lies` aus; jeder Fehler ist ein Nein mit Grund. */
function sicher(lies) {
  try {
    return lies()
  } catch (e) {
    return { ja: false, grund: `nicht lesbar: ${ersteZeile(e)}` }
  }
}

/** Urteil über zwei Stände im Klon (`git(args)` liefert stdout oder wirft). Ohne Umbenennungserkennung: beide Namen zählen. */
export const nurErweiterungGit = (git, basis, kopf) =>
  sicher(() => {
    const dateien = git(['diff', '--name-only', '--no-renames', '-z', basis, kopf]).split('\0').filter(Boolean)
    const staende = (pfad) => [basis, kopf].filter((ref) => git(['ls-tree', '-z', ref, '--', pfad]) !== '').map((ref) => git(['show', `${ref}:${pfad}`]))
    return urteil(dateien, staende)
  })

const DATEIEN_JQ = '.[] | {name: .filename, vorher: .previous_filename, status}'
const PR_JQ = '{kopf: .head.sha, basis: .base.ref, zahl: .changed_files}'

/**
 * Urteil über einen PR per REST (`gh(args)`): 2 Abrufe, dazu bis zu 2 je Mutantenliste. Die Dateiliste muss so lang sein, wie der PR Dateien meldet.
 * `kopf` (wenn angegeben): Zeigt der PR inzwischen auf einen anderen Kopf, gilt nein.
 */
export const nurErweiterungPr = (gh, repo, nummer, kopf = null) =>
  sicher(() => {
    const pr = JSON.parse(gh(['api', `repos/${repo}/pulls/${nummer}`, '--jq', PR_JQ]))
    if (kopf !== null && pr.kopf !== kopf) return { ja: false, grund: 'Kopf hat sich geändert' }
    const eintraege = gh(['api', `repos/${repo}/pulls/${nummer}/files?per_page=100`, '--paginate', '--jq', DATEIEN_JQ]).split('\n').filter((z) => z.trim() !== '').map((z) => JSON.parse(z))
    if (eintraege.length !== pr.zahl) return { ja: false, grund: `Dateiliste unvollständig (${eintraege.length} von ${pr.zahl})` }
    const text = (pfad, ref) => gh(['api', '-H', 'Accept: application/vnd.github.raw', `repos/${repo}/contents/${pfad.split('/').map(encodeURIComponent).join('/')}?ref=${ref}`])
    const staende = (pfad) =>
      eintraege.flatMap((e) => {
        const nachher = e.name === pfad && e.status !== 'removed' ? [text(pfad, pr.kopf)] : []
        const vorher = (e.vorher ?? e.name) === pfad && e.status !== 'added' ? [text(pfad, pr.basis)] : []
        return [...vorher, ...nachher]
      })
    return urteil(eintraege.flatMap((e) => [e.name, e.vorher].filter(Boolean)), staende)
  })

function gitHier(args) {
  const r = spawnSync('git', args, { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${ersteZeile(r.stderr || r.error || `Exit ${r.status}`)}`)
  return r.stdout
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [basis = '', kopf = 'HEAD'] = process.argv.slice(2)
  const u = sicher(() => nurErweiterungGit(gitHier, gitHier(['merge-base', basis, kopf]).trim(), kopf))
  console.log(u.grund)
  process.exit(u.ja ? 0 : 1)
}
