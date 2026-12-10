#!/usr/bin/env node
// Schreibt die Workflow-Freigabe des Dirigenten (`## Workflow-Freigabe (Dirigent) — Kopf <9>`) an einen PR, aber nur, wenn
// (1) der PR Dateien unter `.github/workflows/` ändert und (2) das jüngste Prüfer-Urteil am aktuellen Kopf „ok“ ist.
// Anlass (E160, Daniel 10.12.2026 „E160 ja - permanent lösen“): Der Sicherheitsfilter sperrte den freien `gh pr comment`; eine enge
// Erlaubnisregel gilt nur für dieses Werkzeug, das die Bedingungen selbst prüft. Aufruf: node tools/workflow-freigabe.mjs <pr> [--trocken]
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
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

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
}

function lesen(nr) {
  const pr = JSON.parse(gh(['pr', 'view', String(nr), '-R', REPO, '--json', 'headRefOid,state,files']))
  const roh = JSON.parse(gh(['api', '--paginate', '--slurp', `repos/${REPO}/issues/${nr}/comments?per_page=100`]))
  return { pr: { kopf: pr.headRefOid, offen: pr.state === 'OPEN', dateien: pr.files.map((f) => f.path) }, kommentare: roh.flat().map(kommentarForm) }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const nr = Number(process.argv[2])
  if (!Number.isInteger(nr) || nr <= 0) {
    console.error('Aufruf: node tools/workflow-freigabe.mjs <pr> [--trocken]')
    process.exit(2)
  }
  const { pr, kommentare } = lesen(nr)
  const e = entscheiden(pr, kommentare, nr)
  if (!e.ok) {
    console.error(`✖ keine Freigabe: ${e.grund}`)
    process.exit(1)
  }
  if (process.argv.includes('--trocken')) {
    console.log(`(trocken) würde schreiben:\n${e.text}`)
  } else {
    gh(['pr', 'comment', String(nr), '-R', REPO, '--body', e.text])
    console.log(`Workflow-Freigabe an PR ${nr} geschrieben (${e.grund}).`)
  }
}
