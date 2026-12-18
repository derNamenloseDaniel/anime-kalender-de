// PreToolUse(Bash): `gh pr comment <N>`, dessen erste Zeile „Nachtrag“ oder „Nachbesserung“ nennt, muss mit „## Nachtrag“ bzw.
// „## Nachbesserung“ beginnen. Nur dann startet .github/workflows/pr-pruefer-nachtrag.yml (Job neustart, startsWith) den Prüfer neu.
// Anlass 18.12.2026, PR 7250: Der Dirigent postete „**Nachtrag (Dirigent): …**“, der Prüfer lief nicht neu, der PR lag eine halbe Stunde.
// Die Regel stand schon in .claude/skills/selbst-entscheiden-und-mergen/nachtraege-und-regel-anfang.md; gelesen wurde sie nicht.
const { aufrufe } = require('./abnahme-auflagen-sperre.js')

// Genau wie der Workflow: startsWith(body, '## Nachtrag'), ein Leerzeichen, nichts davor (GitHub vergleicht ohne Groß/Klein).
const RICHTIG = /^## (nachtrag|nachbesserung)/i
const NENNT = /(?<!\p{L})(nachtrag|nachbesserung)(?!\p{L})/iu

/** Fehlformat oder null: nennt die erste nicht leere Zeile Nachtrag/Nachbesserung, muss der ungetrimmte Text so beginnen. */
function fehlformat(text) {
  const roh = String(text ?? '')
  const erste = roh.split('\n').find((z) => z.trim() !== '')
  if (!erste || !NENNT.test(erste)) return null
  if (RICHTIG.test(roh)) return null
  return JSON.stringify(erste.slice(0, 80))
}

/** Grund für die Ablehnung oder null. */
function pruefe(input, lesen) {
  if (input?.tool_name !== 'Bash') return null
  const befehl = String(input.tool_input?.command || '')
  if (!/\bgh\s+pr\s+comment\b/.test(befehl)) return null
  for (const { pr, text } of aufrufe(befehl, process.cwd(), lesen)) {
    const zeile = fehlformat(text)
    if (zeile) {
      return `Nachtrag-Format-Tor: Der Kommentar an PR ${pr} beginnt mit „${zeile}“. Der Prüfer-Neustart ` +
        '(.github/workflows/pr-pruefer-nachtrag.yml, Job neustart) startet nur bei einem Text, der mit „## Nachtrag“ oder ' +
        '„## Nachbesserung“ beginnt. Erste Zeile umstellen, z. B. „## Nachtrag (Dirigent): …“.'
    }
  }
  return null
}

module.exports = { pruefe, fehlformat }
