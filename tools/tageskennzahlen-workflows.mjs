/**
 * Läufe je Workflow-Datei für die Tageszeile (`laeufeJeWorkflow`): reine Rechnung auf den schon geholten Läufen, kein gh, kein git.
 * Je Workflow (Schlüssel = Datei `path`, sonst Name): laeufe (ohne skipped), rot (failure + timed_out), abgebrochen,
 * flakes (rot, später grün bei gleichem Workflow-Namen und gleichem head_sha), medianMin (Median der grünen Läufe), optional fehlschritte.
 * Aufgenommen wird nur ein Workflow mit mindestens einem roten oder abgebrochenen Lauf, damit die Zeile klein bleibt.
 */
import { medianDauerMin } from './tageskennzahlen-rechnen.mjs'

export const MAX_WORKFLOWS_MIT_JOBS = 3 // Workflows mit den meisten roten Läufen, deren Jobs abgerufen werden
export const MAX_JOB_ABRUFE_JE_TAG = 15
const MAX_FEHLSCHRITTE = 3

export const istRot = (l) => l.conclusion === 'failure' || l.conclusion === 'timed_out'
const schluessel = (l) => l.path ?? l.name

/** Rote Läufe, später grün bei gleichem Namen und gleichem Kopf-Commit; `alle` darf Läufe der Folgetage enthalten. */
function istFlake(lauf, alle) {
  return istRot(lauf) && alle.some((g) => g.conclusion === 'success' && g.name === lauf.name && g.headSha === lauf.headSha && g.createdAt > lauf.createdAt)
}

/** { schluessel: Läufe ohne skipped }, in Erstauftrittsreihenfolge. */
function gruppiere(laeufeTag) {
  const jeWorkflow = new Map()
  for (const l of laeufeTag.filter((x) => x.conclusion !== 'skipped')) jeWorkflow.set(schluessel(l), [...(jeWorkflow.get(schluessel(l)) ?? []), l])
  return jeWorkflow
}

/**
 * @param laeufeTag Läufe des Tages; @param alle alle geholten Läufe (für „später grün“); @param fehlschritte { schluessel: [{ schritt, n }] } oder undefined
 * @returns { [schluessel]: { laeufe, rot, abgebrochen, flakes, medianMin?, fehlschritte? } }; leeres Objekt, wenn nichts rot oder abgebrochen war
 */
export function laeufeJeWorkflow(laeufeTag, alle, fehlschritte) {
  const ergebnis = {}
  for (const [schl, laeufe] of gruppiere(laeufeTag)) {
    const rot = laeufe.filter(istRot).length
    const abgebrochen = laeufe.filter((l) => l.conclusion === 'cancelled').length
    if (rot + abgebrochen === 0) continue
    const eintrag = { laeufe: laeufe.length, rot, abgebrochen, flakes: laeufe.filter((l) => istFlake(l, alle)).length }
    const median = medianDauerMin(laeufe)
    if (median !== undefined) eintrag.medianMin = median
    if (fehlschritte?.[schl]?.length) eintrag.fehlschritte = fehlschritte[schl]
    ergebnis[schl] = eintrag
  }
  return ergebnis
}

/** Rote Läufe für den Jobs-Abruf: die Workflows mit den meisten roten Läufen (Gleichstand: Schlüssel aufsteigend), höchstens `MAX_JOB_ABRUFE_JE_TAG` Läufe, neueste zuerst. */
export function laeufeFuerJobs(laeufeTag) {
  const rote = [...gruppiere(laeufeTag)].map(([schl, l]) => [schl, l.filter((x) => istRot(x) && x.id !== undefined)]).filter(([, l]) => l.length > 0)
  rote.sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1))
  const gewaehlt = rote.slice(0, MAX_WORKFLOWS_MIT_JOBS).flatMap(([schl, l]) => l.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map((x) => ({ schluessel: schl, id: x.id })))
  return gewaehlt.slice(0, MAX_JOB_ABRUFE_JE_TAG)
}

/** Top-3-Fehlschritte je Workflow aus [{ schluessel, schritte: [{ job, schritt }] }] (ein Eintrag je abgerufenem Lauf). */
export function zaehleFehlschritte(jeLauf) {
  const zaehler = {}
  for (const { schluessel: schl, schritte } of jeLauf) {
    for (const s of schritte) {
      const name = `${s.job} / ${s.schritt}`
      zaehler[schl] ??= new Map()
      zaehler[schl].set(name, (zaehler[schl].get(name) ?? 0) + 1)
    }
  }
  return Object.fromEntries(Object.entries(zaehler).map(([schl, m]) => [
    schl,
    [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, MAX_FEHLSCHRITTE).map(([schritt, n]) => ({ schritt, n })),
  ]))
}
