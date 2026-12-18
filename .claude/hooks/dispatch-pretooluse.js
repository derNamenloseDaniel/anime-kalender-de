// PreToolUse-Bündel (Read|Edit|Write|NotebookEdit|MultiEdit|Bash|preview_start|mcp__ccd_turn__wrap_up|RemoteTrigger|ScheduleWakeup|Agent|Task): alle Sperren in einem Prozess.
// Jedes Modul prüft das Werkzeug selbst. Ausgabe: deny eines Moduls gewinnt (mehrere Gründe untereinander), sonst die Eskalation
// von guard; sonst nichts. `rtk hook claude`, agenten-grenze.js und pruefrunden.js (Matcher Agent) bleiben eigene Einträge in settings.json.
// Module, die nur lokal liegen (nicht im öffentlichen Repo), sind über require erreichbar; fehlt eine Datei, wird sie mit einer
// Zeile auf stderr übersprungen. Ein neues Sperr-Modul mit `pruefe` braucht hier eine Zeile (tools/dispatch-pretooluse.test.mjs).
const path = require('path')
const H = __dirname

const deny = (grund) => (grund ? { permissionDecision: 'deny', permissionDecisionReason: grund } : null)

// Art: 'grund' = pruefe liefert Text oder null (→ deny), 'objekt' = pruefe liefert schon die Entscheidung,
// 'decide' = decide liefert die Entscheidung.
const MODULE = [
  ['snapshot-path-reparatur.js', 'objekt'],
  ['guard.js', 'decide'],
  ['werkzeug-zuerst.js', 'grund'],
  ['schleifen-sperre.js', 'grund'],
  // D1-Sperre (14.10.2026): Ausführung an der echten D1 nur mit Plan und unter dem Tageskontingent.
  ['d1-sperre.js', 'grund'],
  // Hauptordner-Sperre (18.10.2026, PR 1492): im Hauptordner nur Lesen und git pull --ff-only.
  ['hauptordner-sperre.js', 'grund'],
  // No-verify-Sperre (01.11.2026, PR 2594): git commit/push ohne --no-verify und ohne core.hooksPath.
  ['no-verify-sperre.js', 'grund'],
  // Fetch-Tiefe-Sperre (11.11.2026): kein git fetch/pull/clone --depth im Repo oder seinen Worktrees (teilen .git).
  ['fetch-depth-sperre.js', 'grund'],
  // Schwerlauf-Sperre (15.11.2026): Vollläufe (check-logic-alle, tests-alle, check:vor-commit …) nur über node tools/schwer.mjs.
  ['schwerlauf-sperre.js', 'grund'],
  // Anker-Wache (23.11.2026, Lehre 227): git push nur mit lebenden Mutationsankern (node tools/mutationsanker.mjs --diff).
  ['anker-wache.js', 'grund'],
  // Merge-Riegel (09.11.2026, PR 3266): gh pr merge nur mit node tools/pr-nachrechnen.mjs davor.
  ['merge-riegel.js', 'grund'],
  // PR-Create-Sperre (23.11.2026, Lehre 232): kein rohes gh pr create; PR nur über bash tools/pr-einreichen.sh (Vorprüfung).
  ['pr-create-sperre.js', 'grund'],
  // Subagenten-Schreibsperre (PR 2942): bauer, pruefer, analyst schreiben nie im Hauptordner.
  ['subagent-schreibsperre.js', 'grund'],
  // Vorrat-Sperre (25.10.2026, F63): vorrat/*.md erst nach Bericht löschen oder verschieben (Marke `# nach-bericht`).
  ['vorrat-sperre.js', 'grund'],
  // Wrap-up-Sperre (14.11.2026): Abschlusskasten nur mit recap, ohne Frage und Knöpfe.
  ['wrapup-sperre.js', 'grund'],
  // Routinen-Quellen-Sperre (22.11.2026, Lehre 220): RemoteTrigger create/update mit job_config.ccr nur mit model und sources.
  ['routine-quellen-sperre.js', 'grund'],
  // Routinen-Budget-Tor (05.12.2026, Lehre „Mess-Auftrag leerte das GitHub-Kontingent“): RemoteTrigger create/update mit job_config.ccr.events nur mit Zeile „Anfragebudget: höchstens <n>“.
  ['routine-budget-sperre.js', 'grund'],
  // Nachbesserungs-Sperre (23.11.2026, Lehre 233): RemoteTrigger run/update einer Nachbesserung nicht, wenn der PR nach dem Prüfer-Urteil schon nachgebessert wurde.
  ['nachbesserungs-sperre.js', 'grund'],
  // Abnahme-Auflagen-Tor (06.12.2026, PR 6162): gh pr comment „## Nachtrag (Abnahme Dirigent“ nennt jede Auflage des ersten Prüferurteils „ändern“ als A<n>.
  ['abnahme-auflagen-sperre.js', 'grund'],
  // Nachtrag-Format-Tor (18.12.2026, PR 7250): gh pr comment, dessen erste Zeile Nachtrag/Nachbesserung nennt, beginnt mit „## Nachtrag“/„## Nachbesserung“ (sonst kein Prüfer-Neustart).
  ['nachtrag-format-tor.js', 'grund'],
  // Cloud-Stillstand-Tor (07.12.2026, Auftrag cloud-stillstand-tor-0712): ScheduleWakeup im autonomen Modus erst nach frischer Cloud-Übersicht.
  ['cloud-stillstand-tor.js', 'grund'],
  // Urteilsformat-Tor (02.12.2026, PR 5708/5709): Prüferauftrag gibt kein eigenes Urteilsformat für den PR-Kommentar vor.
  ['urteilsformat-tor.js', 'grund'],
  // Lese-Tor (16.12.2026, Auftrag md-lese-tor-1612): Read einer .md über 5 KB nur mit offset/limit; Ausnahmen in md-lese-tor-ausnahmen.json.
  ['md-lese-tor.js', 'grund'],
  // Befehls-Register (13.10.2026): protokolliert nur, ändert den Befehl nicht (seit 10.11.2026 ohne updatedInput) und entscheidet nie.
  ['befehlsregister.js', 'objekt'],
]

/** Lädt ein Modul; fehlt genau diese Datei, null mit einer Zeile auf stderr, jeder andere Fehler wird geworfen. */
function lade(name) {
  try {
    return require(path.join(H, name))
  } catch (err) {
    if (err.code === 'MODULE_NOT_FOUND' && String(err.message).includes(name)) {
      process.stderr.write(`dispatch-pretooluse: ${name} fehlt, übersprungen\n`)
      return null
    }
    throw err
  }
}

function pruefeModul(name, art, input) {
  const m = lade(name)
  if (!m) return null
  if (art === 'decide') return m.decide(input)
  const r = m.pruefe(input)
  return art === 'grund' ? deny(r) : r
}

function entscheide(input) {
  const funde = []
  for (const [name, art] of MODULE) {
    try {
      const d = pruefeModul(name, art, input)
      if (d) funde.push(d)
    } catch (err) {
      process.stderr.write(`${name}: ${err.message}\n`)
    }
  }
  const denies = funde.filter((d) => d.permissionDecision === 'deny')
  if (denies.length) {
    const grund = denies.map((d) => d.permissionDecisionReason).join('\n')
    try { lade('befehlsregister.js')?.abgelehnt(input, grund) } catch (err) { process.stderr.write(`befehlsregister: ${err.message}\n`) }
    return { permissionDecision: 'deny', permissionDecisionReason: grund }
  }
  // updatedInput bleibt neben der Entscheidung eines anderen Moduls (z. B. guard) erhalten.
  const umschrieben = funde.find((d) => d.updatedInput)
  const entscheidung = funde.find((d) => d.permissionDecision)
  if (!umschrieben) return entscheidung || null
  return { ...entscheidung, updatedInput: umschrieben.updatedInput }
}

module.exports = { entscheide, MODULE }

if (require.main === module) {
  let roh = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (c) => { roh += c })
  process.stdin.on('end', () => {
    try {
      const d = entscheide(JSON.parse(roh || '{}'))
      if (d) process.stdout.write(JSON.stringify({ hookSpecificOutput: Object.assign({ hookEventName: 'PreToolUse' }, d) }))
    } catch (err) {
      process.stderr.write(`dispatch-pretooluse: ${err.message}\n`)
    }
    process.exit(0)
  })
}
