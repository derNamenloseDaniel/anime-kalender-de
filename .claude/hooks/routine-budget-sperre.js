// PreToolUse(RemoteTrigger): create/update mit job_config.ccr.events braucht in jedem Auftragstext die Zeile „Anfragebudget: höchstens <n> …“.
// Warum: ein Cloud-Auftrag ohne Abrufgrenze verbrauchte ~3900 der 5000 stündlichen GitHub-REST-Abrufe, die alle Läufe teilen
// (Lehre 05.12.2026, Lehre 110 stand schon im Skill). update ohne job_config (z. B. nur enabled), run, list, get, list_runs bleiben frei.
// Seit 10.12.2026 (Lehre 290) auch die Zeile „Keine Fragen im Chat …“: die Orchester-Sitzung fragte im Chat und hielt an einer
// Freigabe-Abfrage an; Daniel: „user questionaire ist verboten. alle fragen müssen asynchron gestellt werden“.
const BUDGET_ZEILE = /Anfragebudget:\s*höchstens\s+\d+/i
const VORLAGE = 'Vorlage: eigene Zeile im Auftragstext „Anfragebudget: höchstens <n> GitHub-REST-Abrufe.“'
const FRAGEN_ZEILE = /keine\s+(fragen\s+im\s+chat|chat-fragen)/i
const FRAGEN_VORLAGE = 'Vorlage: „Keine Fragen im Chat und kein Warten auf Freigaben: selbst entscheiden, was der Auftrag deckt; Offenes als Kommentar an PR oder Issue, Befehle mit Freigabe-Abfrage weglassen und im Bericht nennen.“'

/** Alle Texte unter events[].data.message.content (String oder Liste mit text-Blöcken). */
function texte(events) {
  return events.map((ev) => {
    const c = ev?.data?.message?.content
    if (typeof c === 'string') return c
    if (Array.isArray(c)) return c.map((b) => (typeof b === 'string' ? b : b?.text ?? '')).join('\n')
    return null
  })
}

/** Grund für die Ablehnung oder null. */
function pruefe(input) {
  if (!/(^|__)RemoteTrigger$/.test(String(input?.tool_name))) return null
  const e = input.tool_input || {}
  if (e.action !== 'create' && e.action !== 'update') return null
  const events = e.body?.job_config?.ccr?.events
  if (!Array.isArray(events)) return null
  const alle = texte(events).filter((t) => t !== null)
  const ohne = alle.filter((t) => !BUDGET_ZEILE.test(t)).length
  if (ohne) return `RemoteTrigger ${e.action}: ${ohne} Auftragstext(e) ohne Zeile „Anfragebudget: höchstens <n>“. Ohne Abrufgrenze leert ein Lauf das gemeinsame GitHub-Kontingent (5000/Stunde). ${VORLAGE}`
  const ohneFragen = alle.filter((t) => !FRAGEN_ZEILE.test(t)).length
  if (ohneFragen) return `RemoteTrigger ${e.action}: ${ohneFragen} Auftragstext(e) ohne Satz „Keine Fragen im Chat“. Eine Cloud-Sitzung, die im Chat fragt oder auf eine Freigabe wartet, hält an, bis Daniel klickt (Lehre 290). ${FRAGEN_VORLAGE}`
  return null
}

module.exports = { pruefe }
