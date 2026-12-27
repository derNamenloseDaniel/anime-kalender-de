#!/usr/bin/env node
/**
 * Funde des Seiten-Detektivs (`tools/seiten-detektiv.ts`, Ergebnisdatei als JSON) in den Posteingang und ins Sammel-Issue (21.12.2026).
 *
 *   node tools/seiten-detektiv-melden.mjs melden <ergebnis.json> <meldungen.jsonl>   je Regel mit Funden eine Zeile anhängen (einmal je Fundstand)
 *   node tools/seiten-detektiv-melden.mjs issue <ergebnis.json> [<bedienung.json>]   das eine Sammel-Issue anlegen oder aktualisieren (Aufruf `gh api`, Repo aus GITHUB_REPOSITORY)
 *
 * Eine Meldung nennt Regel, Zahl und den ersten Fund; ihr Wortlaut trägt einen Stempel der Fundschlüssel. Derselbe Fundstand ergibt denselben Wortlaut und wird
 * nicht noch einmal gemeldet (`bekannteTexte`, die letzten 500 Zeilen); ändert sich die Menge der Funde, kommt eine neue Zeile. Reine Messungen (`messung`) stehen nur im Issue.
 * Es wird nur angehängt, nie etwas umgeschrieben. Der Lauf bleibt grün: Funde sind Meldungen, kein Rot.
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { bekannteTexte } from './bestand-warnung-melden.mjs'
import { abschnitt } from './seiten-bedienung/issue.mjs'

/** Schützt den Posteingang vor einem Fehler in der Rechnung: weit über der Zahl der Regeln (je Regel höchstens ein Wortlaut), damit eine neue Regel sie nicht ändert. */
export const HOECHSTENS = 100
export const ISSUE_TITEL = 'Seiten-Detektiv: offene Funde'
/** So viele Funde je Regel stehen im Issue; der Rest steht in der Ergebnisdatei des Laufs. */
export const ISSUE_JE_REGEL = 25

/** Kurzer Stempel der Fundmenge: gleiche Schlüssel, gleicher Stempel, unabhängig von der Reihenfolge. */
export const stempel = (treffer) => createHash('sha1').update([...treffer.map((t) => t.schluessel)].sort().join('\n')).digest('hex').slice(0, 8)

/** Der Wortlaut der Meldung einer Regel (stabil für denselben Fundstand). */
export const meldungsText = (r) => `Seiten-Detektiv ${r.id} (${r.name}): ${r.anzahl} Fund(e) von ${r.geprueft} geprüft, z. B. ${r.treffer[0]?.text ?? '–'} [Stand ${stempel(r.treffer)}]`

/** Die anzuhängenden Zeilen (mit Zeilenende): je Regel mit Funden, ohne Messungen, ohne schon gemeldeten Fundstand. */
export function neueZeilen(ergebnis, jsonl, jetzt) {
  const bekannt = bekannteTexte(jsonl)
  return ergebnis.regeln
    .filter((r) => r.anzahl > 0 && !r.messung)
    .map(meldungsText)
    .filter((text) => !bekannt.has(text))
    .slice(0, HOECHSTENS)
    .map((text) => JSON.stringify({ am: jetzt.toISOString(), quelle: 'seiten-detektiv', schwere: 'warnung', text }) + '\n')
}

/** Regel, deren Fundzahl als Kennzahl mit Verlauf im Issue steht, und wie viele Tage der Verlauf behält. */
export const KENNZAHL_REGEL = 'DD-52'
export const VERLAUF_TAGE = 30
const VERLAUF_MARKE = /<!-- dd52-verlauf ([0-9:,-]*) -->/

/** Der Verlauf der Kennzahl: die Zahlen aus dem bisherigen Issue-Text plus die von heute (ein Wert je Tag, der jüngste gewinnt). */
export function verlaufNach(ergebnis, altKoerper = '') {
  const je = new Map((VERLAUF_MARKE.exec(altKoerper)?.[1] ?? '').split(',').filter(Boolean).map((p) => p.split(':')))
  const r = ergebnis.regeln.find((x) => x.id === KENNZAHL_REGEL)
  if (r) je.set(ergebnis.stand.slice(0, 10), String(r.anzahl))
  return [...je].sort(([a], [b]) => a.localeCompare(b)).slice(-VERLAUF_TAGE)
}

const verlaufTeil = (verlauf) => (verlauf.length ? [`<!-- dd52-verlauf ${verlauf.map((p) => p.join(':')).join(',')} -->`, `**Überfällige Termine (${KENNZAHL_REGEL}), Verlauf:** ${verlauf.map(([tag, n]) => `${tag.slice(8)}.${tag.slice(5, 7)}.: ${n}`).join(' · ')}`, ''] : [])

/** Der Text des Sammel-Issues: Zahlen je Regel, darunter die ersten Funde. */
export function issueKoerper(ergebnis, lauf = '', altKoerper = '') {
  const offen = ergebnis.regeln.filter((r) => r.anzahl > 0 && !r.messung)
  const kopf = [`Stand ${ergebnis.stand.slice(0, 16).replace('T', ' ')} UTC, Datensatz vom ${String(ergebnis.datensatz).slice(0, 16).replace('T', ' ')} UTC.${lauf ? ` Lauf: ${lauf}` : ''}`, '', '| Regel | Funde | geprüft |', '|---|---|---|']
  const zeilen = ergebnis.regeln.map((r) => `| ${r.id} ${r.name}${r.messung ? ' (Messung)' : ''} | ${r.anzahl} | ${r.geprueft} |`)
  const teile = ergebnis.regeln.filter((r) => r.anzahl > 0).map((r) => [`### ${r.id} ${r.name}`, `Folge für Besucher: ${r.folge}.`, '', ...(r.hinweis ? [r.hinweis, ''] : []), ...r.treffer.slice(0, ISSUE_JE_REGEL).map((t) => `- ${t.text}${t.ort ? ` (${t.ort})` : ''}`), ...(r.anzahl > ISSUE_JE_REGEL ? [`- … und ${r.anzahl - ISSUE_JE_REGEL} weitere`] : []), ''].join('\n'))
  const fuss = ['Dieses Issue schreibt der tägliche Lauf `seiten-detektiv.yml` immer wieder neu; es schließt sich, wenn kein Fund (außer Messungen) offen ist.', 'Wie eine Regel arbeitet und eine neue entsteht: `docs/wissen/daten-detektiv/seiten-detektiv.md`.']
  return [offen.length ? `**${offen.length} Regel(n) mit Funden.**` : '**Keine offenen Funde.**', '', ...verlaufTeil(verlaufNach(ergebnis, altKoerper)), ...kopf, ...zeilen, '', ...teile, ...fuss].join('\n')
}

/** Führt `gh api` aus; Antwort als JSON. `eingabe`: Körper als JSON auf stdin. */
function ghApi(args, eingabe) {
  const aus = execFileSync('gh', ['api', ...args, ...(eingabe ? ['--input', '-'] : [])], { encoding: 'utf8', input: eingabe ? JSON.stringify(eingabe) : undefined, maxBuffer: 16 << 20, timeout: 60000 })
  return aus ? JSON.parse(aus) : undefined
}

/** Das Sammel-Issue (Titel als Schlüssel, offen oder geschlossen) über bis zu `SEITEN` Seiten zu 100; ein Pull Request gleichen Titels zählt nicht. */
export const SEITEN = 10
export function findeIssue(gh, repo) {
  for (let seite = 1; seite <= SEITEN; seite++) {
    const liste = gh(['-X', 'GET', `repos/${repo}/issues`, '-f', 'state=all', '-f', 'per_page=100', '-f', `page=${seite}`, '-f', 'sort=created', '-f', 'direction=asc'])
    const treffer = liste.find((i) => !i.pull_request && i.title === ISSUE_TITEL)
    if (treffer || liste.length < 100) return treffer
  }
  return undefined
}

/** Legt das Sammel-Issue an, aktualisiert es oder schließt es (Titel als Schlüssel); `gh` und Repo sind einsetzbar. */
export function issueAbgleichen(ergebnis, { gh = ghApi, repo = process.env.GITHUB_REPOSITORY, lauf = '', bedienung } = {}) {
  const vorhanden = findeIssue(gh, repo)
  /* Der Abschnitt „Seite bedienen“ vergleicht mit dem Stand im bisherigen Issue-Text. */
  const bedient = abschnitt(bedienung, vorhanden?.body)
  const offen = bedient.offen || ergebnis.regeln.some((r) => r.anzahl > 0 && !r.messung)
  const body = `${issueKoerper(ergebnis, lauf, vorhanden?.body ?? '')}\n\n${bedient.text}`
  if (!vorhanden) {
    if (!offen) return 'kein Issue nötig'
    gh(['-X', 'POST', `repos/${repo}/issues`], { title: ISSUE_TITEL, body })
    return 'Issue angelegt'
  }
  gh(['-X', 'PATCH', `repos/${repo}/issues/${vorhanden.number}`], { body, state: offen ? 'open' : 'closed' })
  return offen ? `Issue ${vorhanden.number} aktualisiert` : `Issue ${vorhanden.number} geschlossen`
}

export function main(args, jetzt = new Date(), { gh, repo } = {}) {
  const [art, ergebnisPfad, ziel] = args
  if (!['melden', 'issue'].includes(art) || !ergebnisPfad || (art === 'melden' && !ziel)) {
    console.log('Aufruf: node tools/seiten-detektiv-melden.mjs melden <ergebnis.json> <meldungen.jsonl> | issue <ergebnis.json> [<bedienung.json>]')
    return 2
  }
  const ergebnis = JSON.parse(readFileSync(ergebnisPfad, 'utf8'))
  if (art === 'issue') {
    const bedienung = ziel && existsSync(ziel) ? JSON.parse(readFileSync(ziel, 'utf8')) : undefined
    console.log(issueAbgleichen(ergebnis, { lauf: process.env.LAUF_ADRESSE ?? '', bedienung, ...(gh && { gh, repo }) }))
    return 0
  }
  const bisher = existsSync(ziel) ? readFileSync(ziel, 'utf8') : ''
  const zeilen = neueZeilen(ergebnis, bisher, jetzt)
  if (!zeilen.length) return 0
  appendFileSync(ziel, (bisher === '' || bisher.endsWith('\n') ? '' : '\n') + zeilen.join(''))
  console.log(`Posteingang: ${zeilen.length} Meldung(en) des Seiten-Detektivs.`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
