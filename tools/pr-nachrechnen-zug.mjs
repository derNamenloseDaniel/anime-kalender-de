/**
 * Zug-Regeln für `pr-nachrechnen` bei gelegtem Schalter (Prüfer A4/A5, PR 5628, 01.12.2026): Ein PR auf `zug` braucht dieselbe
 * Freigabe wie in `merge-reihe-zug.sh` (`sperrGruende`: kein Entwurf, kein Konflikt, Kette grün, Prüfer-ok auf dem Kopf), seit 07.12.2026 dazu
 * das Tor am PR (Kopf enthält die zug-Spitze, Prüfkette SUCCESS, nicht übersprungen; `zugTorGruende` in `nacht-merger-wahl.mjs`); ein PR auf
 * `main` dasselbe Urteil wie das Tor der Kette (`torUrteil`: Fahrt, Daten-Bot, Label `ausnahme`), auch wenn sein Grün älter ist.
 */
import { kopfZeitVon } from './liegegut.mjs'
import { hinterZugGrund, ketteErfolgGrund, nurHinterZug } from './nacht-merger-wahl.mjs'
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

/** Exit-Codes einer Zug-Sperre (siehe Kopf von `pr-nachrechnen.mjs`): 5 nicht frei, 6 nur hinter der zug-Spitze (nachziehen genügt). */
export const EXIT_ZUG_SPERRE = 5
export const EXIT_HINTER_ZUG = 6

/** Commits, die `zug` dem Kopf voraus hat (REST `compare/zug...<kopf>`, `behind_by`); Abruffehler und Unlesbares werfen. */
export function hinterZugVon(gh, repoPfad, kopf) {
  const roh = gh(['api', `repos/${repoPfad}/compare/${ZUG}...${kopf}`, '--jq', '.behind_by']).trim()
  if (!/^\d+$/.test(roh)) throw new Error(`compare ${ZUG}...${kopf.slice(0, 9)}: behind_by „${roh}“ unlesbar`)
  return Number(roh)
}

/**
 * null = frei, sonst { exit, grund }. Basis zug: `sperrGruende` plus das Tor am PR (`zugTorGruende`, Daniel 07.12.2026: Kopf enthält die zug-Spitze,
 * Prüfkette SUCCESS auf dem Kopf). Abruffehler (Kopfzeit, compare) schlagen durch.
 */
export function zugSperre(pr, gh) {
  if (pr.baseRefName === ZUG) {
    const sperre = sperrGruende({ ...pr, kopfZeit: kopfZeitVon(gh, pr, new Map()) })
    // Meldet `sperrGruende` die Kette schon (rot/offen), steht sie nicht doppelt da; übersprungen sieht nur `ketteErfolgGrund`
    const kette = sperre.some((g) => g.startsWith('Kette')) ? null : ketteErfolgGrund(pr.statusCheckRollup)
    const gruende = [...sperre, kette, hinterZugGrund(hinterZugVon(gh, '{owner}/{repo}', pr.headRefOid))].filter((g) => g !== null)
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
  })
  return tor.frei ? null : { exit: EXIT_ZUG_SPERRE, grund: `Sammelzug-Tor: ${tor.grund}` }
}
