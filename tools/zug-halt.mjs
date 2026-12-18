/**
 * Rote Fahrt des Sammelzugs (Daniel, 01.12.2026), nur bei gelegtem Schalter (tools/zug-aktiv.json): Aufgerufen aus tools/zug-fahrt.mjs und tools/laeufe-aufraeumen.mjs.
 *  - Nennt die Schuldsuche genau einen PR, nimmt `nimmAusDemZug` ihn per Revert-Plan (tools/zug.mjs) aus dem Zweig `zug` (Push ohne --force, einmal neu bei Ablehnung).
 *  - Sonst (main allein rot, Ratsche, Halbierung, Revert-Konflikt, Nachzug-Konflikt) hält der Zug an: Zweig `zug-halt` auf origin, Commit-Nachricht = Grund.
 *    `start` fährt nicht, solange er steht; `laeufe-aufraeumen` zeigt eine ALARM-Zeile.
 *  - Selbstheilung (18.12.2026): der Halt trägt die zug-Spitze beim Setzen (`Zug-Spitze:`). Hat zug eine neue Spitze, fährt `start` einmal eine Probefahrt
 *    (Marke `Probe:`); grün löscht der Workflow den Zweig, rot schreibt Grund und Spitze fort. Von Hand (`git push origin --delete zug-halt`) nur, wenn sie rot bleibt.
 */
export const HALT_ZWEIG = 'zug-halt'
export const HALT_PRAEFIX = 'Zug-Halt: '
const SPITZE_MARKE = 'Zug-Spitze: '
const PROBE_MARKE = 'Probe: '

const fehlerText = (e) => String(e?.stderr || e?.message || e).trim().split('\n')[0]

/** Steht der Halt auf origin? (`ls-remote` liefert bei fehlendem Zweig nichts, aber Exit 0.) */
export const haltGesetzt = (git) => git(['ls-remote', '--heads', 'origin', HALT_ZWEIG]).trim() !== ''

/** Spitze von `zug` auf origin oder null. */
const zugSpitze = (git) => git(['ls-remote', 'origin', 'refs/heads/zug']).split('\t')[0].trim() || null

/** Nachricht des Halt-Commits → { grund, spitze, probe }; fehlt eine Marke (Halt von vor der Selbstheilung): null. */
export function haltStand(nachricht) {
  const zeilen = String(nachricht ?? '').split('\n')
  const marke = (m) => zeilen.find((z) => z.startsWith(m))?.slice(m.length).trim() || null
  return { grund: zeilen[0].replace(HALT_PRAEFIX, ''), spitze: marke(SPITZE_MARKE), probe: marke(PROBE_MARKE) }
}

const haltNachricht = ({ grund, spitze, probe }) => [`${HALT_PRAEFIX}${grund}`, '', ...(spitze ? [`${SPITZE_MARKE}${spitze}`] : []), ...(probe ? [`${PROBE_MARKE}${probe}`] : [])].join('\n')

/** Probefahrt auf der zug-Spitze `spitze`? Nur wenn der Halt seine Spitze kennt und `spitze` weder diese noch die schon geprobte ist (höchstens eine Probe je Spitze). */
export const probeNoetig = (halt, spitze) => Boolean(spitze && halt.spitze) && spitze !== halt.spitze && spitze !== halt.probe

/** Halt setzen: Commit mit dem Grund (Baum und Eltern = `basis`) als Zweig `zug-halt`. Steht schon einer, bleibt der erste Grund. Rückgabe: ALARM-Zeile fürs Log. */
export function setzeHalt(git, basis, grund, spitze = zugSpitze(git)) {
  if (haltGesetzt(git)) return `ALARM Sammelzug steht schon (Zweig ${HALT_ZWEIG}), neuer Grund: ${grund}`
  const sha = git(['commit-tree', `${basis}^{tree}`, '-p', basis, '-m', haltNachricht({ grund, spitze, probe: null })]).trim()
  git(['push', 'origin', `${sha}:refs/heads/${HALT_ZWEIG}`])
  return `ALARM Sammelzug angehalten (Zweig ${HALT_ZWEIG}): ${grund}`
}

/** Halt lesen: { sha, grund, spitze, probe } oder null, wenn keiner steht. */
export function liesHalt(git) {
  if (!haltGesetzt(git)) return null
  git(['fetch', '--quiet', 'origin', HALT_ZWEIG])
  const sha = git(['rev-parse', `origin/${HALT_ZWEIG}`]).trim()
  return { sha, ...haltStand(git(['log', '-1', '--format=%B', sha])) }
}

/** Halt fortschreiben (`neu`: { grund, spitze, probe }): Nachfolger des alten Halt-Commits, gleicher Baum, Push ohne --force. */
export function aktualisiereHalt(git, halt, neu) {
  const sha = git(['commit-tree', `${halt.sha}^{tree}`, '-p', halt.sha, '-m', haltNachricht(neu)]).trim()
  git(['push', 'origin', `${sha}:refs/heads/${HALT_ZWEIG}`])
  return `ALARM Sammelzug steht weiter (Zweig ${HALT_ZWEIG}): ${neu.grund}`
}

/** Halt lösen (grüne Probefahrt): Zweig löschen mit dem Push des Checkouts (App-Token), ohne --force. */
export function loeseHalt(git) {
  git(['push', 'origin', '--delete', HALT_ZWEIG])
  return `Sammelzug-Halt gelöst (Zweig ${HALT_ZWEIG} gelöscht)`
}

/** Einen Revert-Plan-Befehl (`git revert --no-edit [-m 1] <sha>`) auf dem lokalen Zug ausführen; Konflikt → abbrechen, Grund zurück. */
function revertAuf(git, b) {
  try {
    git(b.befehl.split(' ').slice(1))
    return null
  } catch (e) {
    try {
      git(['revert', '--abort'])
    } catch (abbruch) {
      return `Revert von #${b.nr} (${b.sha.slice(0, 9)}) gescheitert: ${fehlerText(e)}; Abbruch ebenfalls: ${fehlerText(abbruch)}`
    }
    return `Revert von #${b.nr} (${b.sha.slice(0, 9)}) hat einen Konflikt: ${fehlerText(e)}`
  }
}

const istImZug = (git, sha) => {
  try {
    git(['merge-base', '--is-ancestor', sha, 'origin/zug'])
    return true
  } catch {
    return false
  }
}

/**
 * Den schuldigen PR aus `zug` nehmen: `plan` ist revertPlan(…) aus tools/zug.mjs. Rückgabe { art: 'zurueckgenommen', kopf } oder { art: 'nein', grund }.
 * Kein --force: wächst der Zug währenddessen, lehnt der Server ab, und der zweite Versuch setzt auf den neuen Kopf.
 */
export function nimmAusDemZug(git, plan) {
  if (plan.fehlt.length > 0 || plan.befehle.length === 0) return { art: 'nein', grund: `PR nicht im Zug: #${plan.fehlt.join(', #')}` }
  let grund = 'Push auf zug zweimal abgelehnt'
  for (let versuch = 1; versuch <= 2; versuch++) {
    git(['fetch', '--quiet', 'origin', 'zug'])
    const fremd = plan.befehle.find((b) => !istImZug(git, b.sha))
    if (fremd) return { art: 'nein', grund: `#${fremd.nr} (${fremd.sha.slice(0, 9)}) steht nicht mehr im Zug` }
    git(['checkout', '-q', '--detach', 'origin/zug'])
    for (const b of plan.befehle) {
      const konflikt = revertAuf(git, b)
      if (konflikt) return { art: 'nein', grund: konflikt }
    }
    try {
      git(['push', 'origin', 'HEAD:refs/heads/zug'])
      return { art: 'zurueckgenommen', kopf: git(['rev-parse', 'HEAD']).trim() }
    } catch (e) {
      grund = `Push auf zug abgelehnt: ${fehlerText(e)}`
    }
  }
  return { art: 'nein', grund }
}

/** Kommentar am zurückgenommenen Unter-PR. */
export const ruecknahmeText = (nr, fahrtKopf, revertKopf) =>
  `Dieser PR (#${nr}) hat die Sammelfahrt ${fahrtKopf.slice(0, 9)} rot gemacht (Schuldsuche: Job und Dateien, Probe „main allein“ grün). ` +
  `Er ist aus dem Zug genommen (zug steht auf ${revertKopf.slice(0, 9)}). Bitte den Fehler beheben und neu gegen \`zug\` einreichen.`

/** Zeile für laeufe-aufraeumen aus `matching-refs` und dem Halt-Commit (oder null). */
export function haltZeile(refs, commit) {
  const ref = refs.find((r) => r.ref === `refs/heads/${HALT_ZWEIG}`)
  if (!ref) return 'Sammelzug: kein Halt'
  const grund = String(commit?.message ?? '').split('\n')[0].replace(HALT_PRAEFIX, '') || '(Grund nicht lesbar)'
  const seit = String(commit?.committer?.date ?? '?').slice(0, 16).replace('T', ' ')
  const loesen = haltStand(commit?.message).spitze
    ? `löst sich bei grüner Probefahrt auf neuer zug-Spitze selbst, von Hand (git push origin --delete ${HALT_ZWEIG}) nur, wenn sie trotz Fix rot bleibt`
    : `Halt ohne Zug-Spitze (vor der Selbstheilung gesetzt), löst sich nicht selbst: nach grünem Fix von Hand freigeben (git push origin --delete ${HALT_ZWEIG})`
  return `ALARM Sammelzug steht seit ${seit} UTC: ${grund}; ${loesen}`
}

/** Wache: liest den Halt über die API (`gh(...args)` wie in laeufe-aufraeumen); Lesefehler → `ALARM?`-Zeile (scheitert geschlossen). */
export function zugHaltZeilen(gh, repo) {
  try {
    const refs = JSON.parse(gh('api', `repos/${repo}/git/matching-refs/heads/${HALT_ZWEIG}`))
    const ref = refs.find((r) => r.ref === `refs/heads/${HALT_ZWEIG}`)
    const commit = ref ? JSON.parse(gh('api', `repos/${repo}/git/commits/${ref.object.sha}`)) : null
    return [haltZeile(refs, commit)]
  } catch (e) {
    return [`ALARM? Sammelzug-Halt nicht lesbar: ${fehlerText(e)}`]
  }
}
