/**
 * Ziele-Messung (nur lesend): eine Zeile je Ziel, damit die Wochenmessung kein Handwerk mehr ist.
 *
 *   node tools/ziele-messung.mjs --kw 50 [--jahr 2026]        Woche Mo 00:00 bis Mo 00:00 (Europe/Berlin)
 *   node tools/ziele-messung.mjs --von 2026-12-06T23:00Z --bis 2026-12-13T23:00Z
 *   node tools/ziele-messung.mjs --kw 50 --ohne-daten          (1) Volle Daten auslassen (braucht tsx und 8 s)
 *   node tools/ziele-messung.mjs --kw 50 --json                dasselbe als JSON
 *   node tools/ziele-messung.mjs --aus <datei.json>            PR-Daten aus einer Datei statt GraphQL (Probe, Test)
 *
 * (1) Volle Daten: `tools/ohne-weg-gruende.ts --json` auf dem ausgecheckten Stand (origin/zug), Titel gesamt = Länge von public/data/titles.json.
 * (2) Autonomie: gemergte PRs, autonom = mergedBy Daten-App oder Label `nacht-merger`; zweite Zahl ohne PRs der Daten-App als Autor.
 * (3) Fehlerfrei: gemergte PRs ohne Daten-App-Autor mit mindestens einem „Prüfer-Review“-Kommentar von github-actions; Runde 1 = erstes Urteil
 *     ok (auch „ok, …“) oder aendern. „nicht beurteilt“ zählt nicht als Urteil.
 * (4) Schnell live: A = Fahrt-PR (Basis main, Kopf zug-fahrt…): mergedAt bis completed_at des Jobs deploy_hart/deploy_schlank im ersten erfolgreichen
 *     workflow_dispatch-Lauf von deploy.yml nach dem Merge, dessen Stand den Merge-Commit enthält. B = Code-PR auf zug (Autor nicht Daten-App):
 *     Squash-Commit mit „(#n)“ im Betreff auf origin/zug, erste Fahrt, die ihn enthält; Ende wie A.
 *
 * Abrufe: GraphQL (PR-Seiten à 50, bis updatedAt vor Beginn), REST nur für deploy.yml-Läufe (je Seite 100) und je Fahrt ein Jobs-Abruf.
 * `gh` und `git` kommen aus dem Pfad; ohne Lese-Token bricht der Lauf mit Meldung ab. Schreibt nichts. Mehr: docs/wissen/betrieb.md.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const REPO = 'dernamenlosedaniel/anime-kalender-de'
const DATEN_APP = 'anime-kalender-daten'
const NACHT_LABEL = 'nacht-merger'
const DEPLOY_JOBS = new Set(['deploy_hart', 'deploy_schlank'])

/** Login ohne „[bot]“: GraphQL liefert `anime-kalender-daten`, REST `anime-kalender-daten[bot]`. */
export const login = (l) => String(l ?? '').replace(/\[bot\]$/, '')
const prozent = (a, b) => (b === 0 ? null : Math.round((a / b) * 1000) / 10)
const zeigeProzent = (p) => (p === null ? '–' : `${String(p).replace('.', ',')} %`)
const zeigeMinuten = (m) => (m === null ? '–' : `${String(Math.round(m * 10) / 10).replace('.', ',')} min`)

export function median(zahlen) {
  if (zahlen.length === 0) return null
  const s = [...zahlen].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** Unterschied Europe/Berlin zu UTC in Minuten zum Zeitpunkt `d`. */
function berlinVersatz(d) {
  const t = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d)
  const w = Object.fromEntries(t.map((x) => [x.type, Number(x.value)]))
  return (Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute) - Math.floor(d.getTime() / 60000) * 60000) / 60000
}

/** Montag 00:00 (Berlin) der ISO-Woche `kw` des Jahres `jahr` als UTC-Zeitpunkt. */
export function wochenanfang(jahr, kw) {
  const vierter = new Date(Date.UTC(jahr, 0, 4))
  const montag1 = Date.UTC(jahr, 0, 4 - ((vierter.getUTCDay() + 6) % 7))
  const lokal = montag1 + (kw - 1) * 7 * 86400000
  return new Date(lokal - berlinVersatz(new Date(lokal)) * 60000)
}

export function zeitraum({ kw, jahr, von, bis }) {
  if (kw) {
    const a = wochenanfang(jahr, Number(kw))
    return { von: a, bis: wochenanfang(jahr, Number(kw) + 1) }
  }
  if (von && bis) return { von: new Date(von), bis: new Date(bis) }
  throw new Error('Zeitraum fehlt: --kw <n> oder --von und --bis')
}

const imZeitraum = (pr, z) => pr.mergedAt && new Date(pr.mergedAt) >= z.von && new Date(pr.mergedAt) < z.bis

/** (2) Autonomie. */
export function autonomie(prs, z) {
  const menge = prs.filter((pr) => imZeitraum(pr, z))
  const autonom = (pr) => login(pr.mergedBy?.login) === DATEN_APP || (pr.labels?.nodes ?? []).some((l) => l.name === NACHT_LABEL)
  const ohne = menge.filter((pr) => login(pr.author?.login) !== DATEN_APP)
  const a = menge.filter(autonom).length
  const b = ohne.filter(autonom).length
  return { autonom: a, gesamt: menge.length, prozent: prozent(a, menge.length), ohneDatenAppAutonom: b, ohneDatenAppGesamt: ohne.length, ohneDatenAppProzent: prozent(b, ohne.length) }
}

/** Urteil eines Prüfer-Review-Kommentars: 'ok', 'aendern' oder 'andere' (nicht beurteilt); null, wenn es kein Review ist. */
export function urteilVon(kommentar) {
  if (login(kommentar.author?.login) !== 'github-actions') return null
  const k = /\*\*Prüfer-Review\*\*[^\n]*?Urteil:\s*\*\*([^*]+)\*\*/.exec(String(kommentar.body ?? ''))
  if (!k) return null
  const wort = k[1].trim().toLowerCase()
  if (wort === 'ok' || wort.startsWith('ok,')) return 'ok'
  if (wort === 'aendern' || wort.startsWith('aendern')) return 'aendern'
  return 'andere'
}

/** (3) Fehlerfrei: Runde 1 = erstes Urteil ok oder aendern je PR. */
export function fehlerfrei(prs, z) {
  const menge = prs.filter((pr) => imZeitraum(pr, z) && login(pr.author?.login) !== DATEN_APP)
  let mitReview = 0
  let ok = 0
  let urteilt = 0
  for (const pr of menge) {
    const urteile = (pr.comments?.nodes ?? [])
      .map((k) => ({ t: k.createdAt, u: urteilVon(k) }))
      .filter((x) => x.u !== null)
      .sort((a, b) => String(a.t).localeCompare(String(b.t)))
    if (urteile.length === 0) continue
    mitReview++
    const erstes = urteile.find((x) => x.u === 'ok' || x.u === 'aendern')
    if (!erstes) continue
    urteilt++
    if (erstes.u === 'ok') ok++
  }
  return { ok, urteilt, mitReview, ohneDatenApp: menge.length, prozent: prozent(ok, urteilt) }
}

const istFahrt = (pr) => pr.baseRefName === 'main' && String(pr.headRefName ?? '').startsWith('zug-fahrt')

/**
 * Erster erfolgreicher Dispatch-Lauf nach `ab`, dessen Stand `mergeOid` enthält; `enthaelt(vorfahr, nachfahr)` ist git merge-base --is-ancestor.
 * Läufe: [{ id, created_at, head_sha }] (REST), beliebige Reihenfolge.
 */
export function ersterLauf(laeufe, ab, mergeOid, enthaelt) {
  return [...laeufe]
    .filter((l) => new Date(l.created_at) >= new Date(ab))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .find((l) => enthaelt(mergeOid, l.head_sha))
}

/** Ende eines Laufs: completed_at des erfolgreichen Jobs deploy_hart oder deploy_schlank (früheres, falls beide). */
export function deployEnde(jobs) {
  const zeiten = jobs.filter((j) => DEPLOY_JOBS.has(j.name) && j.conclusion === 'success' && j.completed_at).map((j) => j.completed_at)
  return zeiten.length ? zeiten.sort()[0] : null
}

const minuten = (von, bis) => (new Date(bis) - new Date(von)) / 60000

/** (4) Schnell live. `quelle` = { laeufe, jobsVon(lauf), enthaelt(a, b), squashVon(nummer) }. */
export function schnellLive(prs, z, quelle) {
  const fahrten = prs.filter((pr) => imZeitraum(pr, z) && istFahrt(pr)).sort((a, b) => a.mergedAt.localeCompare(b.mergedAt))
  const endeJeFahrt = new Map()
  const dauerA = []
  for (const f of fahrten) {
    const lauf = ersterLauf(quelle.laeufe, f.mergedAt, f.mergeCommit?.oid, quelle.enthaelt)
    const ende = lauf ? deployEnde(quelle.jobsVon(lauf)) : null
    if (!ende) continue
    endeJeFahrt.set(f.number, ende)
    dauerA.push(minuten(f.mergedAt, ende))
  }
  const live = fahrten.filter((f) => endeJeFahrt.has(f.number))
  const code = prs.filter((pr) => imZeitraum(pr, z) && pr.baseRefName === 'zug' && login(pr.author?.login) !== DATEN_APP)
  const dauerB = []
  for (const pr of code) {
    const squash = quelle.squashVon(pr.number)
    if (!squash) continue
    const f = live.find((x) => x.mergeCommit?.oid && quelle.enthaelt(squash, x.mergeCommit.oid))
    if (f) dauerB.push(minuten(pr.mergedAt, endeJeFahrt.get(f.number)))
  }
  return { fahrten: fahrten.length, a: { medianMin: median(dauerA), n: dauerA.length }, b: { medianMin: median(dauerB), n: dauerB.length, codePrs: code.length } }
}

/** (1) Volle Daten aus der Ausgabe von ohne-weg-gruende.ts --json und der Titelzahl. */
export function volleDaten({ gesamt, ohneWeg, offen }) {
  const mitWeg = gesamt - ohneWeg
  const mitGrund = gesamt - offen
  return { gesamt, ohneWeg, offen, mitWeg, wegProzent: prozent(mitWeg, gesamt), mitWegOderGrund: mitGrund, grundProzent: prozent(mitGrund, gesamt) }
}

export function zeilen(erg) {
  const z = []
  if (erg.daten) {
    const d = erg.daten
    z.push(`Volle Daten: gesamt ${d.gesamt}, ohne Weg ${d.ohneWeg} (offen ${d.offen}), Weg ${d.mitWeg} (${zeigeProzent(d.wegProzent)}), mit Weg oder Grund ${d.mitWegOderGrund} (${zeigeProzent(d.grundProzent)})`)
  }
  const a = erg.autonomie
  z.push(`Autonomie: ${a.autonom}/${a.gesamt} = ${zeigeProzent(a.prozent)}; ohne Daten-App-PRs ${a.ohneDatenAppAutonom}/${a.ohneDatenAppGesamt} = ${zeigeProzent(a.ohneDatenAppProzent)}`)
  const f = erg.fehlerfrei
  z.push(`Fehlerfrei: Prüfer ok in Runde 1 ${f.ok}/${f.urteilt} = ${zeigeProzent(f.prozent)} (mit Review ${f.mitReview} von ${f.ohneDatenApp} PRs ohne Daten-App)`)
  if (erg.schnell) {
    const s = erg.schnell
    z.push(`Schnell live: A Fahrt bis live Median ${zeigeMinuten(s.a.medianMin)} (n ${s.a.n} von ${s.fahrten} Fahrten); B Code-PR auf zug bis live Median ${zeigeMinuten(s.b.medianMin)} (n ${s.b.n} von ${s.b.codePrs})`)
  }
  return z
}

// ---- Abrufe (nur lesend) ----

const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', timeout: 120000, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

const PR_FELDER = `number baseRefName headRefName mergedAt updatedAt author{login} mergedBy{login} mergeCommit{oid} labels(first:20){nodes{name}} comments(first:100){nodes{author{login} createdAt body}}`

/** Gemergte PRs, jüngst aktualisierte zuerst, bis `updatedAt` vor `ab` liegt (ein später gemergter PR ist auch später aktualisiert). */
export function holePrs(ab, abruf = gh) {
  const [eigner, name] = REPO.split('/')
  const alle = []
  let nach = null
  for (;;) {
    const q = `query($nach:String){repository(owner:"${eigner}",name:"${name}"){pullRequests(states:MERGED,first:50,after:$nach,orderBy:{field:UPDATED_AT,direction:DESC}){pageInfo{hasNextPage endCursor} nodes{${PR_FELDER}}}}}`
    const args = ['api', 'graphql', '-f', `query=${q}`]
    if (nach) args.push('-f', `nach=${nach}`)
    const antwort = JSON.parse(abruf(...args)).data.repository.pullRequests
    alle.push(...antwort.nodes)
    const letzter = antwort.nodes[antwort.nodes.length - 1]
    if (!antwort.pageInfo.hasNextPage || !letzter || new Date(letzter.updatedAt) < ab) return alle
    nach = antwort.pageInfo.endCursor
  }
}

function deployQuelle(abruf = gh) {
  const laeufe = []
  for (let seite = 1; seite <= 10; seite++) {
    const r = JSON.parse(abruf('api', `repos/${REPO}/actions/workflows/deploy.yml/runs?event=workflow_dispatch&status=success&per_page=100&page=${seite}`))
    laeufe.push(...r.workflow_runs)
    if (r.workflow_runs.length < 100) break
  }
  const jobs = new Map()
  const enthaelt = (alt, neu) => {
    try { git('merge-base', '--is-ancestor', alt, neu); return true } catch { return false }
  }
  const squash = new Map(git('log', 'origin/zug', '--format=%H\t%s').split('\n').filter(Boolean).map((l) => l.split('\t')).flatMap(([h, s]) => { const m = /\(#(\d+)\)$/.exec(s); return m ? [[Number(m[1]), h]] : [] }))
  return {
    laeufe,
    enthaelt,
    squashVon: (n) => squash.get(n),
    jobsVon: (lauf) => {
      if (!jobs.has(lauf.id)) jobs.set(lauf.id, JSON.parse(abruf('api', `repos/${REPO}/actions/runs/${lauf.id}/jobs?per_page=100`)).jobs)
      return jobs.get(lauf.id)
    },
  }
}

function holeDaten() {
  const roh = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', 'tools/ohne-weg-gruende.ts', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
  const titel = JSON.parse(readFileSync(new URL('../public/data/titles.json', import.meta.url), 'utf8'))
  return volleDaten({ gesamt: Array.isArray(titel) ? titel.length : Object.keys(titel).length, ohneWeg: roh.gesamt, offen: roh.gruende.offen })
}

function optionen(argv) {
  const wert = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined }
  return { kw: wert('--kw'), jahr: Number(wert('--jahr') ?? new Date().getUTCFullYear()), von: wert('--von'), bis: wert('--bis'), aus: wert('--aus'), json: argv.includes('--json'), ohneDaten: argv.includes('--ohne-daten'), ohneSchnell: argv.includes('--ohne-schnell') }
}

function main(argv) {
  const o = optionen(argv)
  try {
    const z = zeitraum(o)
    const prs = o.aus ? JSON.parse(readFileSync(o.aus, 'utf8')) : holePrs(z.von)
    const erg = { zeitraum: { von: z.von.toISOString(), bis: z.bis.toISOString() }, autonomie: autonomie(prs, z), fehlerfrei: fehlerfrei(prs, z) }
    if (!o.ohneDaten) erg.daten = holeDaten()
    if (!o.ohneSchnell && !o.aus) erg.schnell = schnellLive(prs, z, deployQuelle())
    if (o.json) console.log(JSON.stringify(erg, null, 2))
    else console.log([`Zeitraum ${erg.zeitraum.von} bis ${erg.zeitraum.bis}`, ...zeilen(erg)].join('\n'))
  } catch (fehler) {
    console.error(`✖ ziele-messung: ${String(fehler.stderr || fehler.message).trim().split('\n')[0]}`)
    process.exit(1)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
