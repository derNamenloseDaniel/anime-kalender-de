/**
 * Urteil des Sammeljobs `PR-Prüfkette` (25.10.2026). Wird die Kette neu gestartet, bricht GitHub den älteren Lauf ab; alle Teiljobs
 * stehen dann auf `cancelled`, und der Sammeljob endete bisher mit Exit 1 (roter Check neben dem laufenden neuen).
 *
 * Regel: alle `success` = grün; alle `cancelled` = abgebrochen (kein Fehlschlag); alles andere (auch ein Mix aus `success` und
 * `cancelled`, denn dann fehlt ein Teiljob) = rot. Eine leere Liste ist rot. Ausnahme Mod-Schnellweg: siehe `kettenUrteil`.
 *
 * Abgebrochen heißt: der Sammeljob muss selbst als `cancelled` enden. Exit 0 ließe ihn als `success` zählen (gemessen an PR 2053,
 * Lauf 40226531743) und ein von Hand abgebrochener Lauf wäre ein grüner Pflicht-Check. Darum bricht das Skript den eigenen Lauf
 * erzwungen ab (`force-cancel`; ein zweites gewöhnliches `gh run cancel` ließ den Schritt weiterlaufen, gemessen an PR 2053, Lauf
 * 40228130651); überlebt der Schritt das, bleibt es bei Exit 1.
 * Grün läuft noch durch das Ausnahme-Tor des Sammelzugs (`tools/zug-tor.mjs`, 01.12.2026): liest GITHUB_BASE_REF, GITHUB_HEAD_REF
 * und die Ereignisdatei GITHUB_EVENT_PATH (setzt Actions selbst), Schalter und Labels per gh.
 * Aufruf: NEEDS='<toJSON(needs)>' GITHUB_RUN_ID=<id> GITHUB_REPOSITORY=<owner/repo> GH_TOKEN=<token> node tools/kette-urteil.mjs
 */
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { torLauf } from './zug-tor.mjs'

/** Job-Schlüssel in pr-pruefung.yml: Umfangsjob (liefert `nur_mod`, `nur_doku`), Mod-Schnellweg (nur bei `nur_mod == '1'`) und Doku-Schnellweg (nur bei `nur_doku == '1'`, 16.12.2026). */
export const SCOPE_JOB = 'scope'
export const SCHNELLWEG_JOB = 'modschnell'
export const DOKU_JOB = 'dokuschnell'
/** Matrix-Job `PR-Aussehen – …`: entfällt ohne Oberflächen-Änderung (`scope.outputs.aussehen == '0'`, tools/pr-aussehen-betroffen.mjs, 27.11.2026). */
export const AUSSEHEN_JOB = 'aussehen'
/** Gemeinsamer Bau der Aussehen-Jobs (23.12.2026, Issue 7874); entfällt unter derselben Bedingung. */
export const AUSSEHEN_BAU_JOB = 'aussehen-bau'

/**
 * Mod-Schnellweg (20.11.2026): Bei `scope.outputs.nur_mod == '1'` zählt `skipped` für jeden Job außer Umfangsjob und Schnellweg als bestanden,
 * der Schnellweg muss `success` sein; sonst darf nur der Schnellweg übersprungen sein. Fehlt `nur_mod` oder ist es nicht genau '1', gilt die volle Kette.
 * Doku-Schnellweg (16.12.2026): ebenso bei `scope.outputs.nur_doku == '1'` mit dem Job `dokuschnell` (dann sind auch `modschnell` und alle Teiljobs übersprungen).
 * Sind `nur_mod` und `nur_doku` beide '1', widerspricht sich der Umfangsjob (die Dateimengen schließen sich aus): rot.
 * Aussehen-Jobs (27.11.2026): Nur bei genau `scope.outputs.aussehen == '0'` zählt auch `skipped` der Jobs `aussehen-bau` und `aussehen` als bestanden; fehlt die Ausgabe, gilt die volle Kette.
 * Aussehen-Bau (23.12.2026): `aussehen` ist nur mit einem `aussehen-bau` auf `success` grün (fehlt er in `needs`, wurde kein Bau geprüft). Wird der Bau abgebrochen, überspringt GitHub
 * `aussehen`; das zählt dann als abgebrochen, sonst wäre jeder Neustart während des Baus rot.
 * Abgebrochen: alle zählenden Jobs außer dem Umfangsjob `cancelled` (der Umfangsjob selbst darf vorher fertig geworden sein).
 * @param {Record<string, {result: string, outputs?: Record<string, string>}>} needs @returns {'gruen'|'abgebrochen'|'rot'}
 */
export function kettenUrteil(needs) {
  const eintraege = Object.entries(needs ?? {})
  if (eintraege.length === 0) return 'rot'
  const nurMod = needs[SCOPE_JOB]?.outputs?.nur_mod === '1'
  const nurDoku = needs[SCOPE_JOB]?.outputs?.nur_doku === '1'
  if (nurMod && nurDoku) return 'rot'
  const schnell = nurMod ? SCHNELLWEG_JOB : nurDoku ? DOKU_JOB : null
  const ohneAussehen = needs[SCOPE_JOB]?.outputs?.aussehen === '0'
  const darfUebersprungenSein = (id) => (schnell ? id !== SCOPE_JOB && id !== schnell : id === SCHNELLWEG_JOB || id === DOKU_JOB || (ohneAussehen && (id === AUSSEHEN_JOB || id === AUSSEHEN_BAU_JOB)))
  const zaehlend = eintraege.filter(([id, n]) => !(n?.result === 'skipped' && darfUebersprungenSein(id)))
  const schnellOk = !schnell || needs[schnell]?.result === 'success' // fehlt der Schnellweg in needs, wurde nichts geprüft
  const bauErgebnis = needs[AUSSEHEN_BAU_JOB]?.result
  const bauOk = needs[AUSSEHEN_JOB]?.result !== 'success' || bauErgebnis === 'success'
  if (schnellOk && bauOk && zaehlend.every(([, n]) => n?.result === 'success')) return 'gruen'
  const rest = zaehlend.filter(([id]) => id !== SCOPE_JOB)
  const scopeOk = [undefined, 'success', 'cancelled'].includes(needs[SCOPE_JOB]?.result)
  if (rest.length > 0 && scopeOk && rest.every(([id, n]) => n?.result === 'cancelled' || (id === AUSSEHEN_JOB && n?.result === 'skipped' && bauErgebnis === 'cancelled'))) return 'abgebrochen'
  return 'rot'
}

/** Bricht den eigenen Lauf ab; `true` nur, wenn der Aufruf gelang (Fehler oder fehlende Lauf-Nummer = `false`). */
export function laufAbbrechen(ziel, ausfuehren) {
  if (!ziel) return false
  try {
    ausfuehren('gh', ['api', '-X', 'POST', ziel])
    return true
  } catch {
    return false
  }
}

/** Bricht bei „abgebrochen“ den eigenen Lauf ab und wartet auf das Ende des Schritts; Rückgabe ist der Exit-Code, falls er ausbleibt (immer 1). */
export async function abgebrochenBeenden(ziel, ausfuehren, warte) {
  if (laufAbbrechen(ziel, ausfuehren)) await warte()
  return 1
}

/** API-Adresse zum erzwungenen Abbruch des eigenen Laufs; leer, wenn Repo oder Lauf-Nummer fehlen. */
export function abbruchZiel(env) {
  if (!env.GITHUB_REPOSITORY || !env.GITHUB_RUN_ID) return ''
  return `repos/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}/force-cancel`
}

/** Wartezeit auf den eigenen Abbruch; danach gilt der Schritt als rot. */
export const ABBRUCH_FRIST_MS = 120_000

/** Frist je gh-Abruf des Ausnahme-Tors. */
export const TOR_ABRUF_MS = 30_000

/** Der ganze Ablauf mit eingespeisten Fremdzugriffen; Rückgabe ist der Exit-Code. Grün geht noch durch das Ausnahme-Tor des Sammelzugs. */
export async function kettenLauf(env, ausgabe, ausfuehren, warte, lesen) {
  const needs = JSON.parse(env.NEEDS ?? '{}')
  for (const [name, n] of Object.entries(needs)) ausgabe(`${name}: ${n.result}`)
  const urteil = kettenUrteil(needs)
  ausgabe(`kette-urteil: ${urteil}`)
  if (urteil === 'gruen') return torLauf(env, ausgabe, lesen)
  if (urteil === 'rot') return 1
  return abgebrochenBeenden(abbruchZiel(env), ausfuehren, warte)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ausfuehren = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit', windowsHide: true })
  const warte = () => new Promise((fertig) => setTimeout(fertig, ABBRUCH_FRIST_MS))
  const lesen = (args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: TOR_ABRUF_MS, windowsHide: true })
  process.exit(await kettenLauf(process.env, console.log, ausfuehren, warte, lesen))
}
