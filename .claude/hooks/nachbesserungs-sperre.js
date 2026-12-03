// PreToolUse(RemoteTrigger): run/update einer Nachbesserungs-Routine nur, wenn der PR nach dem Prüfer-Urteil „ändern“ noch nicht
// nachgebessert wurde. Warum: die Auto-fix-Originalsitzung bessert selbst nach; eine zweite Routine arbeitet doppelt (Lehre 233, PR 4724/4747).
// Netzfehler, fehlendes gh oder kein erkennbarer PR: durchlassen, nie blockieren, wenn nicht geprüft werden kann.
const { execFileSync } = require('child_process')
const REPO = 'derNamenloseDaniel/anime-kalender-de'

/** Entscheidung aus Kommentaren ({body, created_at}) und Commits ({sha, committer}); rein, ohne Netz.
 *  `kopfRot`: der aktuelle Kopf hat einen fehlgeschlagenen Check — ein CI-Fix ist keine zweite Prüfrunde (03.12.2026, PR 5767). */
function entscheide(pr, kommentare, commits, kopfRot = false) {
  const zeitVon = (muster) => kommentare.filter((k) => muster.test(k.body || '')).map((k) => Date.parse(k.created_at))
  const urteile = zeitVon(/Urteil:\s*\**\s*(aendern|ändern)/i)
  if (!urteile.length) return { erlaubt: true }
  const urteil = Math.max(...urteile)
  // Ein späteres ok/freigabe schließt die Runde ab; eine neue Nachbesserung (z. B. Konflikt mit main) ist dann erlaubt.
  if (zeitVon(/Urteil:\s*\**\s*(ok|freigabe)/i).some((z) => z > urteil)) return { erlaubt: true }
  const nachher = [
    ...kommentare.filter((k) => /^[\s#]*\**\s*Nachtrag/.test(k.body || '') && Date.parse(k.created_at) > urteil).map((k) => ({ kopf: 'Nachtrag-Kommentar', zeit: k.created_at })),
    ...commits.filter((c) => Date.parse(c.committer) > urteil).map((c) => ({ kopf: `Commit ${String(c.sha).slice(0, 9)}`, zeit: c.committer })),
  ]
  if (!nachher.length || kopfRot) return { erlaubt: true }
  const z = nachher.sort((a, b) => Date.parse(a.zeit) - Date.parse(b.zeit))[0]
  return { erlaubt: false, grund: `PR ${pr} wurde nach dem Prüfer-Urteil schon nachgebessert (${z.kopf}, ${z.zeit}) — erst den Nachtrag gegen die Liste abnehmen, keine zweite Nachbesserung (Lehre 233).` }
}

/** PR-Nummer, wenn der Text eine Nachbesserung für einen PR beschreibt, sonst null. */
function prNummer(text) {
  if (!/Nachbesserung/.test(text)) return null
  const m = /PR\s*#?(\d{3,6})|#(\d{3,6})/.exec(text)
  return m ? Number(m[1] || m[2]) : null
}

function api(pfad) {
  return JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', pfad], { encoding: 'utf8', timeout: 20000 })).flat()
}

// Nur die Kette zählt; Prüfer- und Review-Checks („ändern“ des CI-Prüfers) öffnen die Sperre nicht.
// Präfix aus den Job-Namen in .github/workflows/pr-pruefung.yml („Kette – Umfang“, „Kette – Logik 1“ …).
const KETTEN_CHECK = /^Kette/

/** Hat einer der Check-Läufe ({name, conclusion}) der Kette `failure`? Rein. */
function ketteRot(laeufe) {
  return laeufe.some((c) => c.conclusion === 'failure' && KETTEN_CHECK.test(c.name || ''))
}

/** Check-Läufe des aktuellen Kopfs; Netz. */
function kopfLaeufe(pr) {
  const gh = (...args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8', timeout: 20000 })
  const kopf = gh(`repos/${REPO}/pulls/${pr}`, '--jq', '.head.sha').trim()
  if (!kopf) return []
  return JSON.parse(gh(`repos/${REPO}/commits/${kopf}/check-runs?per_page=100`)).check_runs || []
}

const NETZ = {
  kommentare: (pr) => api(`repos/${REPO}/issues/${pr}/comments`),
  commits: (pr) => api(`repos/${REPO}/pulls/${pr}/commits`).map((c) => ({ sha: c.sha, committer: c.commit?.committer?.date })),
  laeufe: kopfLaeufe,
}

/** Grund für die Ablehnung oder null; `quelle` ersetzt das Netz im Test. */
function pruefe(input, quelle = NETZ) {
  if (!/(^|__)RemoteTrigger$/.test(String(input?.tool_name))) return null
  const e = input.tool_input || {}
  if (e.action !== 'run' && e.action !== 'update') return null
  if (e.body == null) return null
  const pr = prNummer(JSON.stringify(e.body))
  if (!pr) return null
  try {
    const kommentare = quelle.kommentare(pr)
    const commits = quelle.commits(pr)
    let r = entscheide(pr, kommentare, commits)
    // Check-Läufe nur nachladen, wenn die Sperre sonst griffe.
    if (!r.erlaubt) r = entscheide(pr, kommentare, commits, ketteRot(quelle.laeufe(pr)))
    return r.erlaubt ? null : r.grund
  } catch (err) {
    process.stderr.write(`nachbesserungs-sperre: nicht geprüft (${String(err.message).split('\n')[0]})\n`)
    return null
  }
}

module.exports = { pruefe, entscheide, prNummer, ketteRot }
