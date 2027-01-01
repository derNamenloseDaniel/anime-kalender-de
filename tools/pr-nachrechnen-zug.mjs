/**
 * Zug-Regeln für `pr-nachrechnen` bei gelegtem Schalter (Prüfer A4/A5, PR 5628, 01.12.2026): Ein PR auf `zug` braucht dieselbe
 * Freigabe wie in `merge-reihe-zug.sh` (`sperrGruende`: kein Entwurf, kein Konflikt, Kette grün, Prüfer-ok auf dem Kopf), seit 07.12.2026 dazu
 * das Tor am PR (Kopf enthält die zug-Spitze oder liegt seit F176, 11.12.2026, ohne Überschneidung dahinter; Prüfkette SUCCESS, nicht übersprungen;
 * `zugTorGruende` in `nacht-merger-wahl.mjs`); ein PR auf `main` dasselbe Urteil wie das Tor der Kette (`torUrteil`: Fahrt, Daten-Bot, Label
 * `ausnahme`, nur Erweiterung), auch wenn sein Grün älter ist.
 */
import { spawnSync } from 'node:child_process'
import { kopfZeitVon } from './liegegut.mjs'
import { hinterZugGrund, ketteErfolgGrund, nurHinterZug, ueberschneidung } from './nacht-merger-wahl.mjs'
import { nurErweiterungPr } from './pr-nur-erweiterung.mjs'
import { unionPfade } from './union-pfade.mjs'
import { ZUG } from './zug-aktiv.mjs'
import { torUrteil } from './zug-tor.mjs'
import { sperrGruende } from './zug.mjs'

/** Zusätzliche `pr view`-Felder bei gelegtem Schalter. */
export const ZUG_FELDER = ',baseRefName,isDraft,statusCheckRollup,labels,author,isCrossRepository'

/** Login wie im Ereignis (`user.login`): `gh pr view` nennt eine App `app/<name>` mit `is_bot`, das Ereignis `<name>[bot]`. */
export function autorLogin(author) {
  const login = author?.login ?? ''
  return author?.is_bot && login.startsWith('app/') ? `${login.slice(4)}[bot]` : login
}

/** Exit-Codes einer Zug-Sperre (siehe Kopf von `pr-nachrechnen.mjs`): 5 nicht frei, 6 nur hinter der zug-Spitze mit Überschneidung (nachziehen genügt). */
export const EXIT_ZUG_SPERRE = 5
export const EXIT_HINTER_ZUG = 6
/** Prüfung auf zug + PR rot (`zug-tests.mjs`); 7 bis 9 vergibt `pr-mergen.mjs`. */
export const EXIT_ZUG_TESTS_ROT = 10

/**
 * Ein Abruf `compare/zug...<kopf>` liefert, was es zum Abstand braucht: `behind_by`, die Merge-Basis und die Dateien, die der PR seit ihr ändert
 * (bei Umbenennung beide Namen), je Zeile mit Tabulator dahinter der Blob am Kopf oder `weg`; ohne Angabe ist er unbekannt. GitHub liefert höchstens
 * `COMPARE_DATEIEN_MAX` Dateien; so viele heißt „Liste vielleicht unvollständig“.
 */
const WEG = 'weg'
export const ZUG_ABSTAND_JQ = `.behind_by, .merge_base_commit.sha, (.files | length), (.files[] | "\\(.filename)\\t\\(if .status == "removed" then "${WEG}" else (.sha // "") end)", ((.previous_filename // empty) + (if .status == "renamed" then "\\t${WEG}" else "" end)))`
const DATEIEN_JQ = '(.files | length), (.files[] | .filename, (.previous_filename // empty))'
export const COMPARE_DATEIEN_MAX = 300
const SHA = /^[0-9a-f]{40}$/
const zeilenVon = (text) => String(text).split(/\r?\n/).map((z) => z.trim())

/** Dateiliste aus `DATEIEN_JQ`-Zeilen (`zahl`, dann Namen) oder null, wenn die Zahl fehlt, die Grenze erreicht oder Namen fehlen. */
function dateiListe(zahl, namen) {
  const liste = namen.filter((p) => p !== '')
  return /^\d+$/.test(zahl) && Number(zahl) < COMPARE_DATEIEN_MAX && Number(zahl) <= liste.length ? liste : null
}

/** Wie `zugAbstandVon`, dazu `blobs`: Map Pfad -> Blob am Kopf oder `WEG`, nur wo compare ihn nennt. */
function abstandMitBlobs(gh, repoPfad, kopf) {
  const [roh = '', basis = '', zahl = '', ...zeilen] = zeilenVon(gh(['api', `repos/${repoPfad}/compare/${ZUG}...${kopf}`, '--jq', ZUG_ABSTAND_JQ]))
  if (!/^\d+$/.test(roh)) throw new Error(`compare ${ZUG}...${kopf.slice(0, 9)}: behind_by „${roh}“ unlesbar`)
  const basisOk = SHA.test(basis) ? basis : null
  const dateien = zeilen.map((z) => z.split('\t'))
  const blobs = new Map(dateien.filter(([, blob]) => blob === WEG || SHA.test(blob)))
  // Die Basis bleibt auch bei unlesbarer Liste (über 300 Dateien): `prPfadeSeit` liest die PR-Dateien dann über git
  return { hinter: Number(roh), basis: basisOk, pfade: basisOk === null ? null : dateiListe(zahl, dateien.map(([name]) => name)), blobs }
}

/**
 * Abstand des Kopfs zu zug: { hinter, basis, pfade }. `hinter` = Commits, die zug dem Kopf voraus hat (unlesbar wirft); `basis` (Merge-Basis) nur,
 * wenn ein SHA; `pfade` (Dateien des PR) nur, wenn lesbar und vollständig (unter 300), sonst null (dann liest `prPfadeSeit` über git, fail closed).
 */
export function zugAbstandVon(gh, repoPfad, kopf) {
  const { hinter, basis, pfade } = abstandMitBlobs(gh, repoPfad, kopf)
  return { hinter, basis, pfade }
}

/** git im aktuellen Ordner (Klon des Repos), mit Frist; wirft bei Exit ≠ 0. */
export function gitLokal(args) {
  const r = spawnSync('git', args, { encoding: 'utf8', timeout: 60_000, maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  if (r.status !== 0) throw new Error(`git ${args[0]} Exit ${r.status}: ${String(r.stderr || r.error || '').split('\n')[0]}`)
  return r.stdout
}

/**
 * Dateien, die zug seit `basis` geändert hat (Baum-Diff Basis → zug-Spitze, ohne Umbenennungserkennung: beide Namen zählen). Erst über git im Klon
 * (flacher Checkout im Workflow: nur Basis und Spitze mit Tiefe 1 holen; das Repo ist öffentlich), scheitert das, ein REST-Abruf `compare/<basis>...zug`.
 * Geholt wird nach dem compare des Kopfs: die Spitze ist mindestens so neu wie dort, zu viel gezählt ist die sichere Seite. null = unlesbar.
 */
export const zugPfadeSeit = (basis, wege) => zugSeite(basis, wege).pfade

/** Wie `zugPfadeSeit`, als { pfade, spitzeDa }: `spitzeDa` = die zug-Spitze ist eben geholt, `refs/remotes/origin/zug` also nicht veraltet. */
function zugSeite(basis, { gh, git = gitLokal, repoPfad = '{owner}/{repo}' }) {
  try {
    const flach = git(['rev-parse', '--is-shallow-repository']).trim() === 'true'
    git(['fetch', '--quiet', '--no-tags', ...(flach ? ['--depth=1'] : []), 'origin', ...(flach ? [basis] : []), `+refs/heads/${ZUG}:refs/remotes/origin/${ZUG}`])
    return { pfade: zeilenVon(git(['diff', '--name-only', '--no-renames', basis, `refs/remotes/origin/${ZUG}`])).filter((z) => z !== ''), spitzeDa: true }
  } catch {
    try {
      const [zahl = '', ...namen] = zeilenVon(gh(['api', `repos/${repoPfad}/compare/${basis}...${ZUG}`, '--jq', DATEIEN_JQ]))
      return { pfade: dateiListe(zahl, namen), spitzeDa: false }
    } catch (e) {
      // sichtbar im Protokoll; der Aufrufer nimmt dann den bisherigen Weg (Nachzug, Grund „Überschneidung unlesbar“)
      console.error(`zug-Dateien seit ${basis.slice(0, 9)} unlesbar (git und REST gescheitert): ${String(e?.message ?? e).split('\n')[0]}`)
      return { pfade: null, spitzeDa: false }
    }
  }
}

/** Liegt der Commit schon im Klon? `cat-file -e` sagt „nein“ nur über den Exit-Code. */
function liegtVor(sha, git) {
  try {
    git(['cat-file', '-e', `${sha}^{commit}`])
    return true
  } catch {
    return false
  }
}

/**
 * Dateien, die der PR seit der Merge-Basis ändert, über git im Klon (Baum-Diff Basis → Kopf, ohne Umbenennungserkennung: beide Namen zählen), für PRs
 * mit 300 und mehr Dateien, deren compare keine Liste liefert (Anlass 18.12.2026: PR 7072, zweimal grundlos nachgezogen). Im flachen Checkout Basis und
 * Kopf mit Tiefe 1 holen, aber nur, was fehlt: Ein flacher Klon lädt schon Vorhandenes jedes Mal neu (12 s, 28.12.2026). Fehler oder leere Liste = null
 * (unlesbar, fail closed: der Aufrufer behandelt es wie eine mögliche Überschneidung).
 */
export function prPfadeSeit(basis, kopf, git = gitLokal) {
  try {
    const flach = git(['rev-parse', '--is-shallow-repository']).trim() === 'true'
    const fehlt = [basis, kopf].filter((sha) => !liegtVor(sha, git))
    if (fehlt.length > 0) git(['fetch', '--quiet', '--no-tags', ...(flach ? ['--depth=1'] : []), 'origin', ...fehlt])
    const pfade = zeilenVon(git(['diff', '--name-only', '--no-renames', basis, kopf])).filter((z) => z !== '')
    return pfade.length > 0 ? pfade : null
  } catch (e) {
    console.error(`PR-Dateien seit ${basis.slice(0, 9)} unlesbar (git gescheitert): ${String(e?.message ?? e).split('\n')[0]}`)
    return null
  }
}

/**
 * Stand des Kopfs gegenüber zug für das Tor (F176, Daniel 11.12.2026): { hinter, ueberschneidung }. `ueberschneidung` = Dateien, die der PR ändert
 * und zug seit der Merge-Basis auch geändert hat ([] = keine, null = unlesbar), ohne Union-Listen und ohne Dateien, die auf beiden Seiten gleich
 * sind. Enthält der Kopf die Spitze, wird nichts weiter gelesen.
 * Abrufe: ein compare je Aufruf (wie vorher), git statt REST für die zug-Seite; nur wenn git scheitert, ein zweiter compare. Die PR-Seite kommt aus
 * dem compare, bei Liste unlesbar (300 und mehr Dateien) aus git (`prPfadeSeit`).
 * `beleg` (`listenBeleg` in `zug-listen-stand.mjs`, nur der Nacht-Merger setzt ihn): Belegt er den gemergten Stand, gilt die Überschneidung als keine.
 */
export function zugStandAmKopf(gh, repoPfad, kopf, git = gitLokal, beleg = null) {
  const a = abstandMitBlobs(gh, repoPfad, kopf)
  if (a.hinter === 0) return { hinter: 0, ueberschneidung: [] }
  const prPfade = a.pfade ?? (a.basis === null ? null : prPfadeSeit(a.basis, kopf, git))
  if (prPfade === null) return { hinter: a.hinter, ueberschneidung: null }
  const zug = zugSeite(a.basis, { gh, git, repoPfad })
  if (zug.pfade === null) return { hinter: a.hinter, ueberschneidung: null }
  const gemeinsam = ohneUnionDateien(ueberschneidung(prPfade, zug.pfade), git)
  if (!zug.spitzeDa) return { hinter: a.hinter, ueberschneidung: gemeinsam }
  const verschieden = ohneGleiche(gemeinsam, a.pfade === null ? kopf : a.blobs, git)
  return { hinter: a.hinter, ueberschneidung: beleg?.({ basis: a.basis, kopf, gemeinsam: verschieden }).frei === true ? [] : verschieden }
}

/** Blob je Pfad am Stand `ref` (im Klon vorhanden) als Map; `WEG`, wo es die Datei dort nicht gibt. */
function blobsAm(ref, pfade, git) {
  const da = new Map(git(['ls-tree', '-z', ref, '--', ...pfade]).split('\0').map((z) => /^\d+ \w+ ([0-9a-f]{40})\t([\s\S]+)$/.exec(z)).filter((m) => m !== null).map((m) => [m[2], m[1]]))
  return new Map(pfade.map((p) => [p, da.get(p) ?? WEG]))
}

/**
 * Aus der Überschneidung die Dateien streichen, die am Kopf und auf zug denselben Inhalt haben (oder in beiden fehlen): daraus wird weder ein Konflikt noch
 * ein Stand, den nicht schon beide Seiten kennen. Anlass 26.12.2026, Lauf 51902750385: PR 8200 und 8216 trugen denselben nachgezogenen Mutanten-Anker wie
 * zug, jeder kostete eine Kette. `amKopf` = Map Pfad -> Blob, oder der Kopf selbst, wenn git ihn schon geholt hat. Was unbekannt ist, zählt weiter.
 */
function ohneGleiche(gemeinsam, amKopf, git) {
  if (gemeinsam.length === 0) return gemeinsam
  try {
    const hier = typeof amKopf === 'string' ? blobsAm(amKopf, gemeinsam, git) : amKopf
    const dort = blobsAm(`refs/remotes/origin/${ZUG}`, gemeinsam, git)
    return gemeinsam.filter((p) => hier.get(p) !== dort.get(p))
  } catch (e) {
    console.error(`Inhalt der gemeinsamen Dateien unlesbar, alle zählen: ${String(e?.message ?? e).split('\n')[0]}`)
    return gemeinsam
  }
}

/**
 * Aus der Überschneidung die Pfade streichen, die `.gitattributes` auf zug (Spitze, nach `zugPfadeSeit` geholt) mit `merge=union` führt: daraus wird nie
 * ein Konflikt (N-309; 22 von 49 „hinter zug“-Zeilen am 12.12.2026 nannten nur solche Listen). Ist die Datei nicht lesbar, bleibt die Überschneidung
 * unverändert (im Zweifel Nachzug wie bisher).
 */
function ohneUnionDateien(gemeinsam, git) {
  if (gemeinsam.length === 0) return gemeinsam
  let attribute
  try {
    attribute = git(['show', `refs/remotes/origin/${ZUG}:.gitattributes`])
  } catch {
    return gemeinsam
  }
  const union = unionPfade(attribute, gemeinsam)
  return gemeinsam.filter((p) => !union.includes(p))
}

/**
 * null = frei, sonst { exit, grund }. Basis zug: `sperrGruende` plus das Tor am PR (`zugTorGruende`, Daniel 07.12.2026, seit F176 11.12.2026: Kopf
 * enthält die zug-Spitze oder liegt ohne Überschneidung dahinter; Prüfkette SUCCESS auf dem Kopf). Abruffehler (Kopfzeit, compare) schlagen durch.
 */
export function zugSperre(pr, gh, git = gitLokal, beleg = null) {
  if (pr.baseRefName === ZUG) {
    const sperre = sperrGruende({ ...pr, kopfZeit: kopfZeitVon(gh, pr, new Map()) })
    // Meldet `sperrGruende` die Kette schon (rot/offen), steht sie nicht doppelt da; übersprungen sieht nur `ketteErfolgGrund`
    const kette = sperre.some((g) => g.startsWith('Kette')) ? null : ketteErfolgGrund(pr.statusCheckRollup)
    const stand = zugStandAmKopf(gh, '{owner}/{repo}', pr.headRefOid, git, beleg)
    const gruende = [...sperre, kette, hinterZugGrund(stand.hinter, stand.ueberschneidung)].filter((g) => g !== null)
    if (gruende.length === 0) return null
    return { exit: nurHinterZug(gruende) ? EXIT_HINTER_ZUG : EXIT_ZUG_SPERRE, grund: `Sammelzug: nicht frei – ${gruende.join('; ')}` }
  }
  const tor = torUrteil({
    basis: pr.baseRefName,
    kopf: pr.headRefName,
    repo: 'dieses',
    kopfRepo: pr.isCrossRepository === false ? 'dieses' : 'fremd',
    autor: autorLogin(pr.author),
    aktiv: () => true,
    labels: () => (pr.labels ?? []).map((l) => l.name),
    nurErweiterung: () => nurErweiterungPr(gh, '{owner}/{repo}', pr.number, pr.headRefOid),
  })
  return tor.frei ? null : { exit: EXIT_ZUG_SPERRE, grund: `Sammelzug-Tor: ${tor.grund}` }
}
