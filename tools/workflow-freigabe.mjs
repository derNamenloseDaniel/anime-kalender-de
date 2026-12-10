#!/usr/bin/env node
// Schreibt die Workflow-Freigabe des Dirigenten (`## Workflow-Freigabe (Dirigent) — Kopf <9>`) an einen PR, aber nur, wenn
// (1) der PR Dateien unter `.github/workflows/` ändert und (2) das jüngste Prüfer-Urteil am aktuellen Kopf „ok“ ist.
// Anlass (E160, Daniel 10.12.2026 „E160 ja - permanent lösen“): Der Sicherheitsfilter sperrte den freien `gh pr comment`; eine enge
// Erlaubnisregel gilt nur für dieses Werkzeug, das die Bedingungen selbst prüft. Aufruf: node tools/workflow-freigabe.mjs <pr> [--trocken]
import { pathToFileURL } from 'node:url'
import { mitLimit } from './kind-mit-limit.mjs'
import { WORKFLOW_FREIGABE_PRAEFIX, freigabe } from './nacht-merger-wahl.mjs'

const REPO = 'derNamenloseDaniel/anime-kalender-de'
const WORKFLOWS = '.github/workflows/'

/** REST-Issue-Kommentare → Form von `freigabe` ({ login, assoc, at, body }). */
export const kommentarForm = (k) => ({ login: k.user?.login, assoc: k.author_association, at: k.created_at, body: k.body ?? '' })

/**
 * Entscheidung ohne Seiteneffekt: { ok, grund, text? }. `pr` = { kopf, dateien: [Pfad], offen }, `kommentare` in der Form von `kommentarForm`.
 * Ein Nachtrag des Dirigenten zählt hier nicht: die Freigabe braucht ein Prüfer-ok, kein eigenes Wort.
 */
export function entscheiden(pr, kommentare, nr) {
  if (!pr.offen) return { ok: false, grund: `PR ${nr} ist nicht offen` }
  if (!pr.dateien.some((p) => p.startsWith(WORKFLOWS))) return { ok: false, grund: `PR ${nr} ändert nichts unter ${WORKFLOWS}; der Merger nimmt ihn ohne Freigabe` }
  const f = freigabe(kommentare, pr.kopf)
  if (f.weg !== 'pruefer') return { ok: false, grund: `kein Prüfer-ok am Kopf ${pr.kopf.slice(0, 9)}: ${f.grund}` }
  const kurz = pr.kopf.slice(0, 9)
  return { ok: true, grund: `Prüfer-ok am Kopf ${kurz}`, text: `${WORKFLOW_FREIGABE_PRAEFIX}${kurz}\n\nPrüfer-ok am Kopf ${kurz}; Freigabe über \`tools/workflow-freigabe.mjs\` (E160).` }
}

/** gh mit Frist (Fristenprüfung der Kette). */
const echtesGh = (args) => mitLimit('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 })

/** PR und Kommentare lesen; Dateien über die REST-Liste mit Blättern (gh pr view --json files endet bei 100). */
export function lesen(nr, gh = echtesGh) {
  const pr = JSON.parse(gh(['api', `repos/${REPO}/pulls/${nr}`]))
  const dateien = JSON.parse(gh(['api', '--paginate', '--slurp', `repos/${REPO}/pulls/${nr}/files?per_page=100`])).flat().map((f) => f.filename)
  const kommentare = JSON.parse(gh(['api', '--paginate', '--slurp', `repos/${REPO}/issues/${nr}/comments?per_page=100`])).flat().map(kommentarForm)
  return { pr: { kopf: pr.head.sha, offen: pr.state === 'open', dateien }, kommentare }
}

/** Ablauf ohne process.exit: liefert den Exit-Code; `gh` und `log` sind für den Test austauschbar. */
export function lauf(argv, { gh = echtesGh, log = console.log, fehler = console.error } = {}) {
  const nr = Number(argv[0])
  if (!Number.isInteger(nr) || nr <= 0) {
    fehler('Aufruf: node tools/workflow-freigabe.mjs <pr> [--trocken]')
    return 2
  }
  const { pr, kommentare } = lesen(nr, gh)
  const e = entscheiden(pr, kommentare, nr)
  if (!e.ok) {
    fehler(`✖ keine Freigabe: ${e.grund}`)
    return 1
  }
  if (argv.includes('--trocken')) {
    log(`(trocken) würde schreiben:\n${e.text}`)
    return 0
  }
  gh(['pr', 'comment', String(nr), '-R', REPO, '--body', e.text])
  log(`Workflow-Freigabe an PR ${nr} geschrieben (${e.grund}).`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = lauf(process.argv.slice(2))
