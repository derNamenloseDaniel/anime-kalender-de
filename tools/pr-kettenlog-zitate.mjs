/**
 * Zitate der Nachträge im Kettenlog (tools/pr-kettenlog.mjs): Der Abnahme-Prüfer darf nur lesen, nicht grepen, und
 * `kettenlog.txt` kappt die Ergebniszeilen je Job (check:logic hat Hunderte Schlusszeilen). Zitiert ein Nachtrag eine
 * Zeile jenseits der Kappung, suchen wir sie hier im vollen bereinigten Log und legen Treffer samt Jobnamen ab.
 * Nennt ein Nachtrag Läufe dieses Repos, kommen deren Treffer getrennt gekennzeichnet dazu (tools/pr-kettenlog-laeufe.mjs).
 * Hinweis und Bereinigung kommen von pr-kettenlog.mjs als Parameter (kein Importkreis).
 */

import { laeufeAbschnitt, laeufeTreffer, laeufeVollstaendig } from './pr-kettenlog-laeufe.mjs'

export const ZITAT_MIN = 15
export const ZITAT_MAX_LAENGE = 200
export const ZITATE_MAX = 30
export const TREFFER_JE_ZITAT = 3
const KOPF_NACHTRAEGE = '## Nachträge'
export const KEINE_LAEUFE = { gelesen: [], ueberGrenze: [], abgelehnt: [] }

// Zitate stehen in einer Textdatei, die der Prüfer liest: Steuerzeichen raus.
const einzeilig = (text) => String(text).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()

/** Der Abschnitt Nachträge der Beschreibung (bis zum Textende), sonst leer. */
export function nachtraege(text) {
  const roh = String(text ?? '')
  const start = roh.indexOf(KOPF_NACHTRAEGE)
  return start < 0 ? '' : roh.slice(start)
}

/** Einzeilige Backtick-Zitate ab ZITAT_MIN Zeichen aus dem Abschnitt Nachträge, ohne Dopplungen, höchstens ZITATE_MAX. */
export function zitateAusBeschreibung(text) {
  const treffer = [...nachtraege(text).matchAll(/`([^`\n]+)`/g)].map((m) => m[1].trim())
  const brauchbar = treffer.filter((z) => z.length >= ZITAT_MIN).map((z) => z.slice(0, ZITAT_MAX_LAENGE))
  return [...new Set(brauchbar)].slice(0, ZITATE_MAX)
}

/** Treffer eines Zitats in den Logs der abgeschlossenen Jobs: [{ job, zeile }], höchstens TREFFER_JE_ZITAT. */
export function zitatTreffer(zitat, jobs, bereinigt) {
  const aus = []
  for (const j of jobs) {
    if (j.status !== 'completed') continue
    for (const zeile of bereinigt(j.log ?? '')) {
      if (zeile.includes(zitat)) aus.push({ job: einzeilig(j.name).slice(0, 80), zeile })
      if (aus.length >= TREFFER_JE_ZITAT) return aus
    }
  }
  return aus
}

/** `bereinigt` mit Gedächtnis je Log: jedes Zitat durchsucht dieselben Logs, bereinigen muss sie nur das erste. */
const jeLogEinmal = (bereinigt) => {
  const fertig = new Map()
  return (log) => {
    if (!fertig.has(log)) fertig.set(log, bereinigt(log))
    return fertig.get(log)
  }
}

/**
 * Dateitext: Hinweis, dann je Zitat die Treffer mit Jobname (Kette des Kopfs, danach `laeufe` = verlinkte Läufe) oder "kein Treffer";
 * fehlt etwas aus einem verlinkten Lauf, steht dort "unvollständig" statt "kein Treffer".
 */
export function baueZitateDatei({ kopf, zitate, jobs, hinweis, bereinigt, fehlMarke, laeufe = KEINE_LAEUFE, repo = '' }) {
  const z = [hinweis, `Zitate der Nachträge (Backticks ab ${ZITAT_MIN} Zeichen) und ihre Treffer im vollen Log der abgeschlossenen Jobs des Kopfs ${kopf}.`]
  const offen = jobs.filter((j) => j.status !== 'completed').length
  const ohneLog = jobs.filter((j) => j.status === 'completed' && (j.log ?? '').startsWith(fehlMarke)).length
  const laeufeGanz = laeufeVollstaendig(laeufe)
  const vollstaendig = jobs.length > 0 && !offen && !ohneLog && laeufeGanz
  z.push(`Logs vollständig: ${vollstaendig ? 'ja' : 'nein'}`)
  if (!jobs.length) z.push('Kein Job-Log vorhanden (kein Kettenlauf): "kein Treffer" gilt nicht, "nicht beurteilt" ist richtig.')
  if (offen) z.push(`${offen} Job(s) liefen beim Abruf noch: "kein Treffer" gilt für sie nicht.`)
  if (ohneLog) z.push(`${ohneLog} Job-Log(s) nicht abrufbar: "kein Treffer" gilt für sie nicht.`)
  if (!laeufeGanz) z.push('Verlinkte Läufe nicht vollständig gelesen (Gründe unten): "nicht beurteilt" ist richtig, wo "unvollständig" steht.')
  z.push(...laeufeAbschnitt(laeufe, kopf, repo))
  if (!zitate.length) z.push('Keine Zitate in den Nachträgen gefunden.')
  const zeilenVon = jeLogEinmal(bereinigt)
  for (const zitat of zitate) {
    z.push('', `Zitat: ${einzeilig(zitat)}`)
    const kette = zitatTreffer(zitat, jobs, zeilenVon).map((x) => `  Treffer in "${x.job}": ${x.zeile}`)
    const t = [...kette, ...laeufeTreffer(zitat, laeufe, kopf, repo)]
    z.push(...(t.length ? t : [laeufeGanz ? '  kein Treffer' : '  unvollständig: in den gelesenen Logs nicht gefunden, verlinkte Läufe fehlen ganz oder teilweise']))
  }
  return `${z.join('\n')}\n`
}
