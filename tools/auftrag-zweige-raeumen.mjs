/**
 * Räumt Reservierungszweige `claude/auftrag-<n>` (Bau 1): löschen, wenn das Issue geschlossen ist oder der letzte Zustand „frei“ mehr als
 * 7 Tage zurückliegt; dazu alle `claude/auftrag-test-*`. Alles andere (auch unlesbare Zweige, offene Issues) bleibt.
 * Grenze: Löschen hat keine Bedingung auf die SHA; vor dem Löschen eines „frei“-Zweigs wird die Spitze neu gelesen, ein Griff in der
 * Lücke zwischen dieser Probe und dem Löschen (Sekundenbruchteile) bleibt möglich.
 *
 *   node tools/auftrag-zweige-raeumen.mjs [--trocken]     (Workflow auftrag-zweige-raeumen.yml)
 */
import { pathToFileURL } from 'node:url'
import { echtesGh, REPO } from './auftrag-issue.mjs'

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

/** Spitze des Zweigs ist noch die zuvor gelesene (sonst hat jemand zwischendurch gegriffen). */
async function spitzeGleich(ref, sha, gh) {
  const r = await api(gh, [`repos/${REPO}/git/ref/${ref.slice(5)}`])
  return r.ok && r.daten.object.sha === sha
}

export async function raeumen({ trocken = false, gh = echtesGh, jetzt = () => Date.now() } = {}) {
  const liste = await gh(['api', '--paginate', `repos/${REPO}/git/matching-refs/heads/claude/auftrag-`, '--jq', '.[] | [.ref, .object.sha] | @tsv'])
  if (liste.code !== 0) throw new Error(`Zweigliste fehlgeschlagen: ${liste.out.slice(0, 200)}`)
  const bilanz = { geloescht: 0, behalten: 0, fehler: 0, zeilen: [] }
  for (const zeile of liste.out.split('\n').filter(Boolean)) {
    const [ref, sha] = zeile.split('\t')
    const u = await urteil(ref, sha, gh, jetzt)
    if (!u.loeschen) { bilanz.behalten++; continue }
    if (trocken) { bilanz.geloescht++; bilanz.zeilen.push(`${ref.slice(11)} (${u.grund})`); continue }
    if (u.grund === 'frei-alt' && !(await spitzeGleich(ref, sha, gh))) { bilanz.behalten++; continue }
    const r = await gh(['api', '-X', 'DELETE', `repos/${REPO}/git/${ref}`])
    if (r.code === 0) { bilanz.geloescht++; bilanz.zeilen.push(`${ref.slice(11)} (${u.grund})`) } else bilanz.fehler++
  }
  return bilanz
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const trocken = process.argv.includes('--trocken')
  raeumen({ trocken }).then((b) => {
    for (const z of b.zeilen) console.log(`${trocken ? 'würde löschen' : 'gelöscht'}: ${z}`)
    console.log(`${trocken ? 'Trockenlauf: ' : ''}geloescht ${b.geloescht}, behalten ${b.behalten}, fehler ${b.fehler}`)
    process.exit(b.fehler ? 1 : 0)
  }, (e) => { console.error(e.message); process.exit(1) })
}
