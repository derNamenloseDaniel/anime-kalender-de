/**
 * Zug-Regeln für `pr-nachrechnen` bei gelegtem Schalter (Prüfer A4/A5, PR 5628, 01.12.2026): Ein PR auf `zug` braucht dieselbe
 * Freigabe wie in `merge-reihe-zug.sh` (`sperrGruende`: kein Entwurf, kein Konflikt, Kette grün, Prüfer-ok auf dem Kopf); ein PR auf
 * `main` dasselbe Urteil wie das Tor der Kette (`torUrteil`: Fahrt, Daten-Bot, Label `ausnahme`), auch wenn sein Grün älter ist.
 */
import { kopfZeitVon } from './liegegut.mjs'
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

/** null = frei, sonst Grund. Abruffehler (Kopfzeit) schlagen durch. */
export function zugSperre(pr, gh) {
  if (pr.baseRefName === ZUG) {
    const gruende = sperrGruende({ ...pr, kopfZeit: kopfZeitVon(gh, pr, new Map()) })
    return gruende.length === 0 ? null : `Sammelzug: nicht frei – ${gruende.join('; ')}`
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
  return tor.frei ? null : `Sammelzug-Tor: ${tor.grund}`
}
