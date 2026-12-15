// PreToolUse(Agent): startet ein lokaler Prüfer (subagent_type "pruefer") für einen PR, setzt der Hook den PR vorher auf Entwurf.
// Warum: der Nacht-Merger überspringt nur Entwürfe (tools/nacht-merger-wahl.mjs); PR 5769 wurde 03.12.2026 auf das CI-ok gemergt,
// drei Minuten vor dem lokalen „ändern“ — danach hielt zug-herkunft.mjs den Zug an. `tools/pr-mergen.mjs` setzt `gh pr ready` und endet mit Exit 7; nach grüner Kette erneut aufrufen.
// Nie blockieren: ohne PR-Nummer oder bei Fehler passiert nichts, der Fehler steht nur auf stderr.
const { execFileSync } = require('child_process')
const REPO = 'derNamenloseDaniel/anime-kalender-de'

/** PR-Nummer, wenn der Aufruf ein Prüfer-Agent für einen PR ist, sonst null (Muster wie prNummer in nachbesserungs-sperre.js). */
function prNummer(input) {
  if (!/^(Agent|Task)$/.test(String(input?.tool_name))) return null
  const e = input.tool_input || {}
  if (e.subagent_type !== 'pruefer') return null
  // Nur „PR N“ zählt, ein bloßes „#N“ nicht (Basis-PR, Vergleichs-PR); nennt der Auftrag verschiedene PRs, ist das Ziel unklar: nichts tun.
  const nummern = new Set([...String(e.prompt || '').matchAll(/\bPR\s*#?(\d{3,6})/g)].map((m) => Number(m[1])))
  if (nummern.size > 1) process.stderr.write(`pruefer-entwurf: mehrere PR im Auftrag (${[...nummern].join(', ')}), kein Entwurf gesetzt\n`)
  return nummern.size === 1 ? [...nummern][0] : null
}

function ghUndo(pr) {
  execFileSync('gh', ['pr', 'ready', String(pr), '--undo', '--repo', REPO], { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] })
}

/** Setzt den PR auf Entwurf; gh ist austauschbar (Test). Gibt die PR-Nummer zurück, wenn versucht wurde, sonst null. */
function setzeEntwurf(input, gh = ghUndo) {
  const pr = prNummer(input)
  if (!pr) return null
  try {
    gh(pr)
  } catch (err) {
    process.stderr.write(`pruefer-entwurf: PR ${pr} nicht auf Entwurf gesetzt (${String(err.message).split('\n')[0]})\n`)
  }
  return pr
}

module.exports = { prNummer, setzeEntwurf }

if (require.main === module) {
  let roh = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (c) => { roh += c })
  process.stdin.on('end', () => {
    try { setzeEntwurf(JSON.parse(roh || '{}')) } catch (err) { process.stderr.write(`pruefer-entwurf: ${err.message}\n`) }
    process.exit(0)
  })
}
