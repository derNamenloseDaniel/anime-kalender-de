/**
 * Schlussjob des Bestandsbaus (30.11.2026, Plan-Schritt 4): stößt deploy.yml nur an, wenn etwas auszuliefern ist. Vorher startete jeder
 * Abschluss des Bestandsbaus (auch die übersprungenen Push-Läufe der App) einen eigenen Deploy-Lauf (85 von 130 am Tag übersprungen),
 * und ein Bau ohne neue Daten lieferte denselben Stand erneut aus.
 *
 * Ausliefern, wenn (1) der Bau Daten gepusht hat (oder das nicht feststellbar ist), (2) der letzte Deploy nicht grün endete (Wiederholung wie bisher
 * durch den nächsten Bau) oder (3) `public/` seit dem letzten grünen Deploy anders ist (Daten, die ein roter Bau noch gepusht hat, oder ein Deploy,
 * der nie kam).
 *
 *   node tools/deploy-anstossen.mjs     (liest LAUF_ID und GH_REPO aus env; braucht gh mit actions: write)
 */
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/** Betreff, den `tools/commit-data.sh` im Bestandsbau committet (bestand-bauen.yml, Schritt „Änderungen committen“). */
export const BAU_BETREFF = 'chore(data): Bestand neu gebaut'

/**
 * Reine Entscheidung. `laeufe`: Läufe von deploy.yml auf main, neueste zuerst (status, conclusion, headSha). Übersprungene Läufe zählen nicht
 * (sie haben nichts ausgeliefert); ein laufender oder wartender Deploy entscheidet selbst. `oeffentlichGeaendert(sha)`: Ist `public/` seit sha
 * verändert? true oder null (unbekannt) liefert aus.
 */
export function deployNoetig({ committed, laeufe, oeffentlichGeaendert }) {
  if (committed) return { ja: true, grund: 'Der Bau hat Daten gepusht' }
  const letzter = laeufe.find((l) => l.conclusion !== 'skipped')
  if (!letzter) return { ja: true, grund: 'Kein bisheriger Deploy-Lauf gefunden' }
  if (letzter.status !== 'completed') return { ja: false, grund: 'Ein Deploy läuft oder wartet bereits' }
  if (letzter.conclusion !== 'success') return { ja: true, grund: `Letzter Deploy endete ${letzter.conclusion}` }
  if (oeffentlichGeaendert(letzter.headSha) !== false) return { ja: true, grund: 'public/ ist seit dem letzten grünen Deploy verändert (oder nicht vergleichbar)' }
  return { ja: false, grund: 'Keine neuen Daten, letzter Deploy grün' }
}

/** Ein Anstoß mit bis zu drei Versuchen: ein verlorener Deploy wäre stumm, ein roter Schlussjob nicht. */
export function stosseAn(ghFn, repo, pause = () => {}) {
  let letzterFehler
  for (let versuch = 1; versuch <= 3; versuch++) {
    try {
      ghFn(['workflow', 'run', 'deploy.yml', '--repo', repo, '--ref', 'main'])
      return
    } catch (e) {
      letzterFehler = e
      pause(versuch)
    }
  }
  throw letzterFehler
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', windowsHide: true, timeout: 60_000 })
}

/**
 * Hat ein anderer Commit als `sha` seit dessen Zeitpunkt `public/` berührt? Über die Commit-Liste mit Pfadfilter, nicht über die Dateiliste des
 * Vergleichs (die ist seitenweise und auf 300 Dateien begrenzt: `public/` stünde alphabetisch hinter `data/…`). null bei Fehler.
 */
export function oeffentlichSeit(ghFn, repo, sha) {
  if (!/^[0-9a-f]{40}$/.test(sha ?? '')) return null
  try {
    const datum = ghFn(['api', `repos/${repo}/commits/${sha}`, '--jq', '.commit.committer.date']).trim()
    const n = ghFn(['api', `repos/${repo}/commits?path=public&since=${encodeURIComponent(datum)}&per_page=10`, '--jq', `[.[] | select(.sha != "${sha}")] | length`])
    return Number(n.trim()) > 0
  } catch (e) {
    console.error(`Vergleich nicht möglich (${String(e.message).split('\n')[0]}), im Zweifel ausliefern`)
    return null
  }
}

/** Hat dieser Bau-Lauf Daten gepusht? Ein Bau-Commit seit dem Laufstart (die Gruppe `bau` lässt nur einen Bau zugleich laufen). null bei Fehler. */
export function bauHatGepusht(ghFn, repo, lauf) {
  try {
    const start = ghFn(['api', `repos/${repo}/actions/runs/${lauf}`, '--jq', '.run_started_at']).trim()
    const n = ghFn(['api', `repos/${repo}/commits?since=${encodeURIComponent(start)}&per_page=50`, '--jq', `[.[] | select(.commit.message | startswith("${BAU_BETREFF}"))] | length`])
    return Number(n.trim()) > 0
  } catch (e) {
    console.error(`Bau-Commit nicht feststellbar (${String(e.message).split('\n')[0]}), im Zweifel ausliefern`)
    return null
  }
}

/** Ganzer Ablauf mit austauschbarem `gh`: liest die Läufe, entscheidet, stößt an. Gibt das Urteil zurück. */
export function lauf(env, ghFn, pause) {
  const repo = env.GH_REPO
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('GH_REPO fehlt oder ist ungültig')
  const laeufe = JSON.parse(ghFn(['run', 'list', '--repo', repo, '--workflow', 'deploy.yml', '--branch', 'main', '--limit', '20', '--json', 'status,conclusion,headSha']))
  const urteil = deployNoetig({
    committed: bauHatGepusht(ghFn, repo, env.LAUF_ID) !== false,
    laeufe,
    oeffentlichGeaendert: (sha) => oeffentlichSeit(ghFn, repo, sha),
  })
  console.log(`Deploy anstoßen: ${urteil.ja ? 'ja' : 'nein'} (${urteil.grund})`)
  if (urteil.ja) {
    stosseAn(ghFn, repo, pause)
    console.log('deploy.yml angestoßen.')
  }
  return urteil
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  lauf(process.env, gh, (n) => execFileSync('sleep', [String(n * 5)]))
}
