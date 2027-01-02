/**
 * Zitate der Nachträge im Kettenlog (tools/pr-kettenlog.mjs): Der Abnahme-Prüfer darf nur lesen, nicht grepen, und
 * `kettenlog.txt` kappt die Ergebniszeilen je Job (check:logic hat Hunderte Schlusszeilen). Zitiert ein Nachtrag eine
 * Zeile jenseits der Kappung, suchen wir sie hier im vollen bereinigten Log und legen Treffer samt Jobnamen ab.
 * Nennt ein Nachtrag Läufe dieses Repos, kommen deren Treffer getrennt gekennzeichnet dazu (tools/pr-kettenlog-laeufe.mjs).
 * Hinweis und Bereinigung kommen von pr-kettenlog.mjs als Parameter (kein Importkreis).
 */

import { istUebersprungen, laeufeAbschnitt, laeufeTreffer, laeufeVollstaendig } from './pr-kettenlog-laeufe.mjs'

export const ZITAT_MIN = 15
export const ZITAT_MAX_LAENGE = 200
export const ZITATE_MAX = 30
export const TREFFER_JE_ZITAT = 3
const KOPF_NACHTRAEGE = '## Nachträge'
const ZAUN = /^\s*(`{3,}(?=[^`]*$)|~{3,})(.*)$/
const NACHTRAG_KOPF = /^\s*(\*\*|#+ *)(Nachtrag|Nachbesserung)/i
export const KEINE_LAEUFE = { gelesen: [], ueberGrenze: [], abgelehnt: [] }

// Zitate stehen in einer Textdatei, die der Prüfer liest: Steuerzeichen raus.
const einzeilig = (text) => String(text).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').trim()

/** Der Abschnitt Nachträge der Beschreibung (bis zum Textende), sonst leer. */
export function nachtraege(text) {
  const roh = String(text ?? '')
  const start = roh.indexOf(KOPF_NACHTRAEGE)
  return start < 0 ? '' : roh.slice(start)
}

/** Zitat-Kandidaten in Textreihenfolge: in Codeblöcken jede ganze Zeile, sonst einzeilige Backtick-Stellen. */
function kandidaten(text) {
  const aus = []
  const fliesstext = (zeile) => aus.push(...[...zeile.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]))
  let zaun = ''
  let block = []
  // Ein nie geschlossener Zaun ist kein Codeblock: seine Zeilen zählen wie Fließtext.
  const verwirf = () => {
    block.forEach(fliesstext)
    zaun = ''
  }
  for (const zeile of text.split(/\r?\n/)) {
    const m = ZAUN.exec(zeile)
    if (!zaun) {
      if (m) [zaun, block] = [m[1], []]
      else fliesstext(zeile)
    } else if (m && m[1].startsWith(zaun) && !m[2].trim()) {
      for (const z of block) aus.push(z)
      zaun = ''
    } else if (NACHTRAG_KOPF.test(zeile)) {
      // Der nächste Nachtrag ist ein eigener Kommentar: ein offener Zaun darf ihn nicht verschlucken.
      verwirf()
      fliesstext(zeile)
    } else block.push(zeile)
  }
  if (zaun) verwirf()
  return aus
}

/**
 * Zitate des Abschnitts Nachträge ab ZITAT_MIN Zeichen, ohne Dopplungen. Über ZITATE_MAX zählen die jüngsten (spätere
 * Nachträge gehen vor, eine Wiederholung zählt als jung); `weggefallen` zählt die älteren.
 */
export function waehleZitate(text) {
  const alle = new Set()
  for (const roh of kandidaten(nachtraege(text))) {
    const zitat = roh.trim().slice(0, ZITAT_MAX_LAENGE)
    if (zitat.length < ZITAT_MIN) continue
    alle.delete(zitat)
    alle.add(zitat)
  }
  const zitate = [...alle].slice(-ZITATE_MAX)
  return { zitate, weggefallen: alle.size - zitate.length }
}

export const zitateAusBeschreibung = (text) => waehleZitate(text).zitate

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
export function baueZitateDatei({ kopf, zitate, jobs, hinweis, bereinigt, fehlMarke, laeufe = KEINE_LAEUFE, repo = '', weggefallen = 0 }) {
  const z = [hinweis, `Zitate der Nachträge (Backticks und Zeilen in Codeblöcken ab ${ZITAT_MIN} Zeichen) und ihre Treffer im vollen Log der abgeschlossenen Jobs des Kopfs ${kopf}.`]
  const offen = jobs.filter((j) => j.status !== 'completed').length
  const ohneLog = jobs.filter((j) => j.status === 'completed' && (j.log ?? '').startsWith(fehlMarke)).length
  const laeufeGanz = laeufeVollstaendig(laeufe)
  const vollstaendig = jobs.length > 0 && !offen && !ohneLog && laeufeGanz
  z.push(`Logs vollständig: ${vollstaendig ? 'ja' : 'nein'}`)
  if (!jobs.length) z.push('Kein Job-Log vorhanden (kein Kettenlauf): "kein Treffer" gilt nicht, "nicht beurteilt" ist richtig.')
  if (offen) z.push(`${offen} Job(s) liefen beim Abruf noch: "kein Treffer" gilt für sie nicht.`)
  if (ohneLog) z.push(`${ohneLog} Job-Log(s) nicht abrufbar: "kein Treffer" gilt für sie nicht.`)
  const leer = jobs.filter((j) => j.status === 'completed' && istUebersprungen(j)).map((j) => einzeilig(j.name).slice(0, 80))
  if (leer.length) z.push(`${leer.length} Job(s) übersprungen, ohne Log (keine Lücke): ${leer.join('; ')}`)
  if (!laeufeGanz) z.push('Verlinkte Läufe nicht vollständig gelesen (Gründe unten): "nicht beurteilt" ist richtig, wo "unvollständig" steht.')
  z.push(...laeufeAbschnitt(laeufe, kopf, repo))
  if (!zitate.length) z.push('Keine Zitate in den Nachträgen gefunden.')
  if (weggefallen) z.push(`${weggefallen} ältere(s) Zitat(e) über der Höchstzahl ${ZITATE_MAX} nicht gesucht: für sie gilt "nicht beurteilt".`)
  const zeilenVon = jeLogEinmal(bereinigt)
  for (const zitat of zitate) {
    z.push('', `Zitat: ${einzeilig(zitat)}`)
    const kette = zitatTreffer(zitat, jobs, zeilenVon).map((x) => `  Treffer in "${x.job}": ${x.zeile}`)
    const t = [...kette, ...laeufeTreffer(zitat, laeufe, kopf, repo)]
    z.push(...(t.length ? t : [laeufeGanz ? '  kein Treffer' : '  unvollständig: in den gelesenen Logs nicht gefunden, verlinkte Läufe fehlen ganz oder teilweise']))
  }
  return `${z.join('\n')}\n`
}
