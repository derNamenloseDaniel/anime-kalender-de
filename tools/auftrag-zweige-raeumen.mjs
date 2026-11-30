/**
 * Räumt Reservierungszweige `claude/auftrag-<n>` (Bau 1): löschen, wenn das Issue geschlossen ist oder der letzte Zustand „frei“ mehr als
 * 7 Tage zurückliegt; dazu alle `claude/auftrag-test-*`. Alles andere (auch unlesbare Zweige, offene Issues) bleibt.
 * Dazu (30.11.2026) jeder Zweig, dessen PRs alle gemergt oder geschlossen sind (`prtext/*` u. a., Regeln in auftrag-zweige-weitere.mjs).
 *
 *   node tools/auftrag-zweige-raeumen.mjs [--trocken]     (Workflow auftrag-zweige-raeumen.yml)
 */
import { pathToFileURL } from 'node:url'
import { echtesGh, REPO } from './auftrag-issue.mjs'
import { weitereZweige, zaehleMuster } from './auftrag-zweige-weitere.mjs'

export const FREI_TAGE = 7
const ZAHL = /^refs\/heads\/claude\/auftrag-(\d+)$/
const TEST = /^refs\/heads\/claude\/auftrag-test-/

async function api(gh, args) {
  const r = await gh(['api', ...args])
  return r.code === 0 ? { ok: true, daten: r.out ? JSON.parse(r.out) : null } : { ok: false, out: r.out }
}

/** Urteil je Zweig: { loeschen, grund } (Gründe: test, issue-geschlossen, frei-alt, sonst behalten). */
async function urteil(ref, sha, gh, jetzt) {
  if (TEST.test(ref)) return { loeschen: true, grund: 'test' }
  const nr = ZAHL.exec(ref)?.[1]
  if (!nr) return { loeschen: false, grund: 'fremder-name' }
  const issue = await api(gh, [`repos/${REPO}/issues/${nr}`])
  if (issue.ok && issue.daten.state === 'closed') return { loeschen: true, grund: 'issue-geschlossen' }
  const commit = await api(gh, [`repos/${REPO}/git/commits/${sha}`])
  if (!commit.ok) return { loeschen: false, grund: 'commit-unlesbar' }
  let eintrag = null
  try { eintrag = JSON.parse(commit.daten.message.split('\n')[0]) } catch { /* fremder Commit: behalten */ }
  const alt = eintrag?.zustand === 'frei' && jetzt() - new Date(eintrag.bis) > FREI_TAGE * 86_400_000
  return alt ? { loeschen: true, grund: 'frei-alt' } : { loeschen: false, grund: 'in-gebrauch' }
}

/** Zweig seit dem Urteil nicht bewegt? Eine Sitzung, die dazwischen reserviert, behält ihren Zweig (unlesbar = nicht löschen). */
async function shaUnveraendert(ref, sha, gh) {
  const jetzt = await api(gh, [`repos/${REPO}/git/ref/${ref.slice(5)}`])
  return jetzt.ok && jetzt.daten.object?.sha === sha
}

/** Löscht (oder zählt im Trockenlauf) einen Zweig mit schon gefälltem Urteil; Zweig bewegt oder unlesbar: übersprungen. */
async function loeschen(ref, sha, grund, bilanz, { trocken, gh }) {
  if (trocken) { bilanz.geloescht++; bilanz.zeilen.push(`${ref.slice(11)} (${grund})`); return }
  if (!(await shaUnveraendert(ref, sha, gh))) { bilanz.uebersprungen++; return }
  const r = await gh(['api', '-X', 'DELETE', `repos/${REPO}/git/${ref}`])
  if (r.code === 0) { bilanz.geloescht++; bilanz.zeilen.push(`${ref.slice(11)} (${grund})`) } else bilanz.fehler++
}

/** `weitere`: auch Zweige mit gemergtem oder geschlossenem PR räumen (auftrag-zweige-weitere.mjs); in Tests aus, im Aufruf der Workflows an. */
export async function raeumen({ trocken = false, gh = echtesGh, jetzt = () => Date.now(), weitere = false } = {}) {
  const liste = await gh(['api', '--paginate', `repos/${REPO}/git/matching-refs/heads/claude/auftrag-`, '--jq', '.[] | [.ref, .object.sha] | @tsv'])
  if (liste.code !== 0) throw new Error(`Zweigliste fehlgeschlagen: ${liste.out.slice(0, 200)}`)
  const bilanz = { geloescht: 0, behalten: 0, uebersprungen: 0, fehler: 0, zeilen: [] }
  for (const zeile of liste.out.split('\n').filter(Boolean)) {
    const [ref, sha] = zeile.split('\t')
    const u = await urteil(ref, sha, gh, jetzt)
    if (u.loeschen) await loeschen(ref, sha, u.grund, bilanz, { trocken, gh })
    else bilanz.behalten++
  }
  if (weitere) for (const k of await weitereZweige(gh, REPO, jetzt)) await loeschen(k.ref, k.sha, k.grund, bilanz, { trocken, gh })
  return bilanz
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const trocken = process.argv.includes('--trocken')
  raeumen({ trocken, weitere: true }).then((b) => {
    for (const z of b.zeilen) console.log(`${trocken ? 'würde löschen' : 'gelöscht'}: ${z}`)
    console.log(`${trocken ? 'Trockenlauf: ' : ''}geloescht ${b.geloescht}, behalten ${b.behalten}, uebersprungen ${b.uebersprungen}, fehler ${b.fehler}`)
    console.log(`Je Muster: ${JSON.stringify(zaehleMuster(b.zeilen.map((z) => z.split(' ')[0])))}`)
    process.exit(b.fehler ? 1 : 0)
  }, (e) => { console.error(e.message); process.exit(1) })
}
