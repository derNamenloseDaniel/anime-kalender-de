/**
 * Auftrag als öffentliches GitHub-Issue (Bau 2 der gemeinsamen Auftragsliste). Kennung der Reservierung (`auftrag-reservierung.mjs`) = Issue-Nummer.
 *
 *   node tools/auftrag-issue.mjs anlegen --titel … --ziel … --fertig … --rang 1-5
 *   node tools/auftrag-issue.mjs liste
 *   node tools/auftrag-issue.mjs schliessen <nr> --pr <nr>
 *   node tools/auftrag-issue.mjs pruefen <nr>      (Workflow auftrag-privat-pruefung.yml)
 *
 * Nur REST über `gh api` (GraphQL ist in der Cloud gesperrt). `gh` ist injizierbar: (args) => { code, out }.
 */
import { execFile } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { zweigName } from './auftrag-reservierung.mjs'
import { pruefePrivat } from './privat-pruefung.mjs'

const lauf = promisify(execFile)
export const REPO = process.env.GITHUB_REPOSITORY || 'derNamenloseDaniel/anime-kalender-de'

export async function echtesGh(args) {
  try {
    const { stdout } = await lauf('gh', args, { maxBuffer: 8 << 20, timeout: 60_000 })
    return { code: 0, out: stdout.trim() }
  } catch (e) {
    return { code: typeof e.code === 'number' ? e.code : 1, out: `${e.stdout ?? ''}${e.stderr ?? ''}`.trim() }
  }
}

async function api(gh, args) {
  const r = await gh(['api', ...args])
  if (r.code !== 0) throw new Error(`gh api ${args.filter((a) => !a.startsWith('-')).slice(0, 1)} fehlgeschlagen: ${r.out.slice(0, 200)}`)
  return r.out ? JSON.parse(r.out) : null
}

const FARBEN = { auftrag: '0e8a16', 'privat-verdacht': 'b60205' }

/** Label anlegen, falls es fehlt (422 = gibt es schon, kein Fehler). */
async function labelSichern(gh, name) {
  const farbe = FARBEN[name] ?? 'c5def5'
  await gh(['api', '-X', 'POST', `repos/${REPO}/labels`, '-f', `name=${name}`, '-f', `color=${farbe}`])
}

export const rangVon = (issue) => {
  const m = (issue.labels ?? []).map((l) => /^rang-([1-5])$/.exec(l.name ?? l)).find(Boolean)
  return m ? Number(m[1]) : 9
}

export function auftragsText({ ziel, fertig }) {
  return `## Ziel\n${ziel}\n\n## Fertig wenn\n${fertig}\n`
}

/** Anlegen: verweigert bei Privat-Treffer (nur Art im Fehler), sonst Issue samt Labels `auftrag` und `rang-N`. */
export async function anlegen({ titel, ziel, fertig, rang }, { gh = echtesGh, privatMuster = '' } = {}) {
  if (!titel || !ziel || !fertig) throw new Error('titel, ziel und fertig sind Pflicht')
  if (!/^[1-5]$/.test(String(rang))) throw new Error('rang muss 1 bis 5 sein')
  const body = auftragsText({ ziel, fertig })
  const arten = pruefePrivat(`${titel}\n${body}`, privatMuster)
  if (arten.length) return { ok: false, arten }
  const labels = ['auftrag', `rang-${rang}`]
  for (const l of labels) await labelSichern(gh, l)
  const issue = await api(gh, ['-X', 'POST', `repos/${REPO}/issues`, '-f', `title=${titel}`, '-f', `body=${body}`, ...labels.flatMap((l) => ['-f', `labels[]=${l}`])])
  return { ok: true, nummer: issue.number, zweig: zweigName(issue.number), url: issue.html_url }
}

/** Offene Aufträge: Rang aufsteigend, dann ältestes zuerst. */
export async function liste({ gh = echtesGh } = {}) {
  const alle = await api(gh, [`repos/${REPO}/issues?labels=auftrag&state=open&per_page=100`])
  return alle
    .filter((i) => !i.pull_request)
    .map((i) => ({ nummer: i.number, titel: i.title, rang: rangVon(i), angelegt: i.created_at }))
    .sort((a, b) => a.rang - b.rang || a.angelegt.localeCompare(b.angelegt) || a.nummer - b.nummer)
}

/** Schließen mit PR-Verweis als Kommentar. */
export async function schliessen(nummer, { pr }, { gh = echtesGh } = {}) {
  if (!pr) throw new Error('--pr <nr> fehlt')
  await api(gh, ['-X', 'POST', `repos/${REPO}/issues/${nummer}/comments`, '-f', `body=Erledigt in PR #${pr}.`])
  await api(gh, ['-X', 'PATCH', `repos/${REPO}/issues/${nummer}`, '-f', 'state=closed', '-f', 'state_reason=completed'])
  return { nummer, pr }
}

/** Nachprüfung eines bestehenden Issues: bei Treffer Label `auftrag` weg, `privat-verdacht` dran. Gibt nur Arten zurück, nie Text. */
export async function pruefen(nummer, { gh = echtesGh, privatMuster = '' } = {}) {
  const issue = await api(gh, [`repos/${REPO}/issues/${nummer}`])
  const arten = pruefePrivat(`${issue.title}\n${issue.body ?? ''}`, privatMuster)
  if (!arten.length) return { nummer, arten }
  await labelSichern(gh, 'privat-verdacht')
  await api(gh, ['-X', 'POST', `repos/${REPO}/issues/${nummer}/labels`, '-f', 'labels[]=privat-verdacht'])
  await api(gh, ['-X', 'DELETE', `repos/${REPO}/issues/${nummer}/labels/auftrag`])
  return { nummer, arten }
}

function optionen(argv) {
  const o = {}
  for (let i = 0; i < argv.length; i += 2) o[argv[i].replace(/^--/, '')] = argv[i + 1]
  return o
}

async function main([befehl, ...rest]) {
  const privatMuster = process.env.PRIVAT_MUSTER ?? ''
  if (befehl === 'anlegen') {
    const r = await anlegen(optionen(rest), { privatMuster })
    if (!r.ok) { console.error(`Verweigert: privater Inhalt (${r.arten.join(', ')}). Text nicht ausgegeben.`); return 1 }
    console.log(`#${r.nummer} ${r.url}\nZweig für die Reservierung: ${r.zweig}`)
  } else if (befehl === 'liste') {
    for (const a of await liste()) console.log(`#${a.nummer}\trang ${a.rang}\t${a.titel}`)
  } else if (befehl === 'schliessen') {
    const r = await schliessen(rest[0], optionen(rest.slice(1)))
    console.log(`#${r.nummer} geschlossen (PR #${r.pr})`)
  } else if (befehl === 'pruefen') {
    if (!privatMuster) console.log('::warning::PRIVAT_MUSTER fehlt, geprüft wird nur mit den eingebauten Mustern')
    const r = await pruefen(rest[0], { privatMuster })
    console.log(r.arten.length ? `#${r.nummer}: Verdacht (${r.arten.join(', ')}), Label auftrag entfernt, privat-verdacht gesetzt` : `#${r.nummer}: sauber`)
  } else {
    console.error('Befehle: anlegen | liste | schliessen | pruefen')
    return 2
  }
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(1) })
}
