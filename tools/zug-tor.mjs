/**
 * Ausnahme-Tor des Sammelzugs (Daniel, 01.12.2026): Bei gelegtem Schalter fahren normale PRs auf `zug`. Ein PR mit Basis `main`
 * lässt der Sammeljob `PR-Prüfkette` nur durch, wenn er die Fahrt selbst ist (Kopf `zug-fahrt`/`zug-probe` aus diesem Repo, angelegt von `FAHRT_AUTOR`),
 * vom Daten-Bot kommt, das Label `ausnahme` trägt (nur für Ausfall, falsche Daten live, Sicherheit) oder nur die Browser-Erweiterung ändert
 * (28.12.2026, Regel: tools/pr-nur-erweiterung.mjs; nur aus diesem Repo, nie aus einem Fork).
 * Schalter und Labels werden live gelesen: der Schalter von main (der PR-Stand könnte ihn umlegen), die Labels vom PR
 * (ein neu gestarteter Sammeljob trägt das Ereignis vom Push, ohne später gesetzte Labels). Unlesbar ist rot.
 * Nur Node-Bordmittel: der Sammeljob läuft ohne `npm ci`.
 */
import { readFileSync } from 'node:fs'
import { nurErweiterungPr } from './pr-nur-erweiterung.mjs'
import { ZUG } from './zug-aktiv.mjs'

export const AUSNAHME_LABEL = 'ausnahme'
export const DATEN_BOT = 'anime-kalender-daten[bot]'
export const FAHRT_KOEPFE = ['zug-fahrt', 'zug-probe']
/** Den Fahrt-PR legt `zug-fahrt.yml` mit `github.token` an (Schritt „Fahrt“, GH_TOKEN): Autor im Ereignis ist dann dieser Bot (Prüfer A3, PR 5628). */
export const FAHRT_AUTOR = 'github-actions[bot]'
export const AUSNAHME_GRUENDE = 'Ausfall, falsche Daten live, Sicherheit'

/**
 * Urteil { frei, grund }. `kopfRepo`, `autor` (Ereignisdatei), `aktiv()`, `labels()` und `nurErweiterung()` (Abrufe) werden erst gelesen, wenn die Regel sie braucht:
 * ein PR auf `zug` braucht kein Ereignis und keinen Abruf.
 * @param {{ basis: string, kopf: string, kopfRepo: string, repo: string, autor: string, aktiv: () => boolean, labels: () => string[], nurErweiterung: () => { ja: boolean, grund: string } }} pr
 */
export function torUrteil(pr) {
  if (!pr.basis) return { frei: false, grund: 'Basis des PR unbekannt (GITHUB_BASE_REF fehlt)' }
  if (pr.basis !== 'main') return { frei: true, grund: `Basis ${pr.basis}` }
  if (FAHRT_KOEPFE.includes(pr.kopf) && pr.kopfRepo === pr.repo && pr.autor === FAHRT_AUTOR) return { frei: true, grund: `Zugfahrt (${pr.kopf})` }
  if (pr.autor === DATEN_BOT) return { frei: true, grund: 'Daten-Bot' }
  if (!pr.aktiv()) return { frei: true, grund: 'Sammelzug aus' }
  if (pr.labels().includes(AUSNAHME_LABEL)) return { frei: true, grund: `Label ${AUSNAHME_LABEL}` }
  const erweiterung = pr.kopfRepo === pr.repo ? pr.nurErweiterung() : { ja: false, grund: 'Kopf nicht aus diesem Repo' }
  if (erweiterung.ja) return { frei: true, grund: `nur Erweiterung (${erweiterung.grund})` }
  return { frei: false, grund: `Basis main ist bei gelegtem Sammelzug nur für Ausnahmen offen (${AUSNAHME_GRUENDE}) und für PRs, die nur die Erweiterung ändern (hier nicht: ${erweiterung.grund})` }
}

/** Was ein roter PR tun kann (Basiswechsel allein startet die Kette nicht: `edited` ist kein Auslöser). */
export const torHilfe = (nr) => [
  `Normaler PR: gh pr edit ${nr} --base ${ZUG}, dann einen Commit pushen.`,
  `Ausnahme (${AUSNAHME_GRUENDE}): gh pr edit ${nr} --add-label ${AUSNAHME_LABEL}, dann den Job „PR-Prüfkette“ neu starten.`,
]

/** Ein Abruf mit einer Wiederholung; der zweite Fehler geht weiter. */
export function mitWiederholung(lesen, args) {
  try {
    return lesen(args)
  } catch {
    return lesen(args)
  }
}

const ersteZeile = (e) => String(e?.stderr || e?.message || e).trim().split('\n')[0]

/** Schalter auf main (Contents-API, base64). */
export const schalterAufMain = (lesen, repo) =>
  JSON.parse(Buffer.from(mitWiederholung(lesen, ['api', `repos/${repo}/contents/tools/zug-aktiv.json?ref=main`, '--jq', '.content']), 'base64').toString('utf8')).aktiv === true

/** Labels des PR, live. */
export const labelsVon = (lesen, repo, nr) => JSON.parse(mitWiederholung(lesen, ['api', `repos/${repo}/pulls/${nr}`, '--jq', '[.labels[].name]']))

/** `pull_request` aus der Ereignisdatei; wirft mit Präfix „Ereignis:“. */
export function leseEreignis(datei) {
  try {
    const pr = JSON.parse(readFileSync(datei, 'utf8')).pull_request
    if (!pr?.number) throw new Error('kein pull_request im Ereignis')
    return pr
  } catch (e) {
    throw new Error(`Ereignis: ${ersteZeile(e)}`, { cause: e })
  }
}

/** Tor im Sammeljob: Exit 0 frei, 1 rot (auch bei fehlendem Ereignis oder Abruffehler). */
export function torLauf(env, ausgabe, lesen) {
  const repo = env.GITHUB_REPOSITORY
  let pr
  const ereignis = () => (pr ??= leseEreignis(env.GITHUB_EVENT_PATH))
  let urteil
  try {
    urteil = torUrteil({
      basis: env.GITHUB_BASE_REF,
      kopf: env.GITHUB_HEAD_REF,
      repo,
      get kopfRepo() {
        return ereignis().head?.repo?.full_name
      },
      get autor() {
        return ereignis().user?.login
      },
      aktiv: () => schalterAufMain(lesen, repo),
      labels: () => labelsVon(lesen, repo, ereignis().number),
      nurErweiterung: () => nurErweiterungPr((args) => mitWiederholung(lesen, args), repo, ereignis().number),
    })
  } catch (e) {
    ausgabe(`zug-tor: rot – nicht lesbar: ${ersteZeile(e)}`)
    return 1
  }
  ausgabe(`zug-tor: ${urteil.frei ? 'frei' : 'rot'} – ${urteil.grund}`)
  if (urteil.frei) return 0
  if (pr) for (const z of torHilfe(pr.number)) ausgabe(`  ${z}`) // ohne Basis wurde das Ereignis nie gelesen
  return 1
}
