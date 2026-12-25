#!/usr/bin/env node
/**
 * Läuft in claude-reparatur.yml vor dem Untersucher: gibt es zu diesem roten Bestandsbau schon ein
 * offenes Issue (und einen offenen PR) mit derselben Ursache? Dann kommt ein Kommentar mit dem
 * Lauf-Link statt eines zweiten Issues, und der Untersucher startet nur, wenn noch kein PR läuft.
 * Er startet auch nicht, wenn ein offener oder auf `zug` gemergter, noch nicht auf main liegender PR
 * denselben Fehler zitiert (PR 7994 neben 7990, 24.12.2026); Grund in Issue, PR und Laufstatus.
 *
 * Aufruf: GH_TOKEN=… GITHUB_REPOSITORY=… node tools/untersucher-vorab.mjs <lauf-id> [--trocken]
 * Ausgabe (GITHUB_OUTPUT): schluessel, issue, claude (ja|nein), hinweis (eine Zeile für den Auftrag).
 * Ohne erkennbare Ursache im Protokoll entsteht kein Issue (claude=ja, wenn kein PR den Fehler zitiert).
 */
import { appendFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { schluesselAusProtokoll, markerFuer, offenesIssue, laufNummern, offenePrs, liegengebliebenePrs, PR_FRIST_MS, fehlerSpur, traegtFix, offeneFixPrs } from './untersucher-logik.mjs'

const [lauf, ...optionen] = process.argv.slice(2)
const trocken = optionen.includes('--trocken')
const repo = process.env.GITHUB_REPOSITORY ?? 'derNamenloseDaniel/anime-kalender-de'
const laufUrl = `https://github.com/${repo}/actions/runs/${lauf}`

// GH_BIN ("befehl|vorspann") ersetzt gh nur für Probeläufe mit einem Stellvertreter.
const [ghBefehl, ...ghVorspann] = (process.env.GH_BIN ?? 'gh').split('|')
const gh = (...args) => execFileSync(ghBefehl, [...ghVorspann, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 })
const ghJson = (...args) => JSON.parse(gh(...args))

function melde(werte) {
  console.log(JSON.stringify(werte))
  if (process.env.GITHUB_OUTPUT) {
    for (const [k, v] of Object.entries(werte)) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`)
  }
}

function kommentiere(typ, nr, text) {
  if (trocken) return console.log(`[trocken] ${typ} #${nr} kommentieren: ${text}`)
  gh(typ, 'comment', String(nr), '--repo', repo, '--body', text)
}

function legeIssueAn(schluessel, ursache, stand = 'Die Untersuchung läuft; ihr Befund folgt als Kommentar.') {
  const titel = `Bestandsbau rot: ${ursache}`.slice(0, 120)
  const body = `Lauf ${lauf}: ${laufUrl}\n\nUrsache laut Protokoll: \`${ursache}\`\n\n${stand}\n\n${markerFuer(schluessel)}`
  if (trocken) return console.log(`[trocken] Issue anlegen: ${titel}`)
  return Number(gh('issue', 'create', '--repo', repo, '--title', titel, '--body', body).trim().split('/').pop())
}

/** PRs, die auf `zug` gemergt sind, deren Merge main aber noch nicht enthält, mit demselben Fehler im Text. */
function imZug(spur) {
  const gemergt = ghJson('pr', 'list', '--repo', repo, '--state', 'merged', '--base', 'zug', '--limit', '100', '--json', 'number,body,mergeCommit')
  const passend = gemergt.filter((p) => traegtFix(p, spur))
  if (!passend.length) return []
  const nichtAufMain = new Set(gh('api', '--paginate', `repos/${repo}/compare/main...zug?per_page=100`, '--jq', '.commits[].sha').split('\n'))
  return passend.filter((p) => nichtAufMain.has(p.mergeCommit?.oid)).map((p) => p.number)
}

/** Eine gescheiterte Suche warnt sichtbar und findet nichts; die andere Suche läuft trotzdem. */
function suche(wo, finde) {
  try {
    return finde()
  } catch (e) {
    console.log(`::warning::Suche nach einem Fix ${wo} gescheitert: ${e.message.split('\n')[0]}`)
    return []
  }
}

/** `{ prs, grund }`, wenn der Fix schon unterwegs ist, sonst `null` (dann arbeitet der Untersucher). */
function fixUnterwegs(spur, offene) {
  if (!spur.zeile) return null
  const zug = suche('im Zug', () => imZug(spur))
  const offen = suche('in offenen PRs', () => offeneFixPrs(offene(), spur, Date.now()))
  if (!zug.length && !offen.length) return null
  const wo = [zug.length && `PR #${zug.join(', #')} (auf zug gemergt, noch nicht auf main)`, offen.length && `PR #${offen.join(', #')} (offen)`]
  const grund = `Kein Untersucher: der Fix ist schon unterwegs, ${wo.filter(Boolean).join(' und ')} zitiert die Fehlerzeile.`
  return { prs: [...zug, ...offen], grund }
}

function verzichte({ prs, grund }, schluessel, issue) {
  for (const pr of prs) kommentiere('pr', pr, `${grund} Roter Lauf ${lauf}: ${laufUrl}`)
  melde({ schluessel, issue, claude: 'nein', hinweis: '', grund })
}

function zuVorhandenem(vorhanden, schluessel, offeneListe, spur) {
  const issue = ghJson('issue', 'view', String(vorhanden), '--repo', repo, '--json', 'body,comments')
  const laeufe = laufNummern([issue.body, ...issue.comments.map((c) => c.body)])
  const prs = offeneListe()
  const offen = offenePrs(prs, vorhanden, laeufe, Date.now())
  const liegen = liegengebliebenePrs(prs, vorhanden, laeufe, Date.now())
  const kommentar = `Derselbe Fehler (Schlüssel ${schluessel}) im Lauf ${lauf}: ${laufUrl}`
  kommentiere('issue', vorhanden, kommentar)
  for (const pr of [...offen, ...liegen]) kommentiere('pr', pr, kommentar)

  if (offen.length) {
    const grund = `Kein Untersucher: PR #${offen.join(', #')} behandelt den Fehler schon, der Bau ist weiter rot.`
    return melde({ schluessel, issue: vorhanden, claude: 'nein', hinweis: '', grund })
  }
  const unterwegs = fixUnterwegs(spur, offeneListe)
  if (unterwegs) {
    kommentiere('issue', vorhanden, unterwegs.grund)
    return verzichte(unterwegs, schluessel, vorhanden)
  }
  const alt = liegen.length ? `PR #${liegen.join(', #')} steht seit über ${PR_FRIST_MS / 3600000} Stunden offen und hat den Bau nicht repariert; prüfe, ob er die Ursache trifft, und führe ihn sonst mit eigener Reparatur weiter` : 'kein offener Pull Request'
  const hinweis = `Für diesen Fehler steht schon das Issue #${vorhanden} (Schlüssel ${schluessel}, ${alt}); lege kein weiteres Issue an, schreibe deinen Befund als Kommentar in #${vorhanden} und nenne es im Pull Request als „Behebt #${vorhanden}“.`
  melde({ schluessel, issue: vorhanden, claude: 'ja', hinweis })
}

function entscheide() {
  const protokoll = gh('run', 'view', lauf, '--repo', repo, '--log-failed')
  const treffer = schluesselAusProtokoll(protokoll)
  const spur = fehlerSpur(protokoll)
  let geladen
  const offeneListe = () => (geladen ??= ghJson('pr', 'list', '--repo', repo, '--state', 'open', '--limit', '100', '--json', 'number,title,body,createdAt'))
  if (!treffer) {
    const unterwegs = fixUnterwegs(spur, offeneListe)
    return unterwegs ? verzichte(unterwegs, '', '') : melde({ schluessel: '', issue: '', claude: 'ja', hinweis: '' })
  }

  const { schluessel, lesbar } = treffer
  const issues = ghJson('issue', 'list', '--repo', repo, '--state', 'open', '--limit', '100', '--json', 'number,body')
  const vorhanden = offenesIssue(issues, schluessel)
  if (vorhanden) return zuVorhandenem(vorhanden, schluessel, offeneListe, spur)
  const unterwegs = fixUnterwegs(spur, offeneListe)
  const neu = legeIssueAn(schluessel, lesbar, unterwegs?.grund) ?? 0
  if (unterwegs) return verzichte(unterwegs, schluessel, neu)
  const hinweis = `Für diesen Fehler steht das Issue #${neu} (Schlüssel ${schluessel}); lege kein weiteres an, schreibe die Ursache als Kommentar in #${neu} und nenne es im Pull Request als „Behebt #${neu}“.`
  melde({ schluessel, issue: neu, claude: 'ja', hinweis })
}

entscheide()
