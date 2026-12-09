/**
 * Nacht-Stillstand der Cloud messen (Auftrag Dirigent 09.12.2026): wie viel vom Orchester-Fenster ohne Arbeit verging.
 *
 *   node tools/nacht-stillstand.mjs                 die letzten 7 Fenster als Tabelle
 *   node tools/nacht-stillstand.mjs --naechte 3     die letzten 3 Fenster
 *   node tools/nacht-stillstand.mjs --json          dasselbe als JSON
 *   node tools/nacht-stillstand.mjs --zeile         eine Zeile zur letzten abgeschlossenen Nacht (Tagesbericht)
 *
 * Fenster: Label `orchester-aktiv` an Issue 4420, Beginn `labeled`, Ende das nächste `unlabeled` (fehlt es: bis jetzt, „offen“).
 * Arbeit: Kommentare in 4420 ohne Bots, PR-Eröffnungen und Commits (`commit.committer.date`) von PRs, die keine Workflow-Daten-PRs sind.
 * Stillstand: jede Lücke ab 30 min zwischen Fensterbeginn, Ereignissen und Fensterende. Näheres: docs/wissen/betrieb.md, „Nacht-Stillstand (09.12.2026)“.
 * Nur REST über `gh api` (GraphQL ist in der Cloud gesperrt); `gh` ist injizierbar: (args) => { code, out }.
 */
import { pathToFileURL } from 'node:url'
import { echtesGh, REPO } from './auftrag-issue.mjs'

export const ISSUE = 4420
export const LABEL = 'orchester-aktiv'
export const SCHWELLE_MS = 30 * 60_000
const STUNDE = 3_600_000

const zeit = (iso) => Date.parse(iso)

/** Workflow-Daten-PR (Sammler, Zug-Fahrten): zählt nicht als Arbeit. */
export function istWorkflowPr(pr) {
  const zweig = pr.head?.ref ?? ''
  return /^(daten\/|zug-|fahrt)/.test(zweig) || (pr.title ?? '').startsWith('chore(data)')
}

export const istBot = (kommentar) => (kommentar.user?.login ?? '').endsWith('[bot]')

/** Fenster aus den Label-Ereignissen: [{ beginn, ende, offen }] in ms, aufsteigend. */
export function fensterAusEreignissen(ereignisse, jetzt) {
  const label = ereignisse
    .filter((e) => (e.event === 'labeled' || e.event === 'unlabeled') && e.label?.name === LABEL)
    .sort((a, b) => zeit(a.created_at) - zeit(b.created_at))
  const fenster = []
  let beginn = null
  for (const e of label) {
    if (e.event === 'labeled' && beginn === null) beginn = zeit(e.created_at)
    else if (e.event === 'unlabeled' && beginn !== null) {
      fenster.push({ beginn, ende: zeit(e.created_at), offen: false })
      beginn = null
    }
  }
  if (beginn !== null) fenster.push({ beginn, ende: jetzt, offen: true })
  return fenster
}

/** Lücken ab der Schwelle zwischen Beginn, Ereigniszeiten (ms) und Ende. */
export function lueckenBerechnen(beginn, ende, zeiten, schwelle = SCHWELLE_MS) {
  const punkte = [beginn, ...zeiten.filter((t) => t >= beginn && t <= ende).sort((a, b) => a - b), ende]
  const luecken = []
  for (let i = 1; i < punkte.length; i++) {
    const ms = punkte[i] - punkte[i - 1]
    if (ms >= schwelle) luecken.push({ von: punkte[i - 1], bis: punkte[i], ms })
  }
  return luecken
}

const imFenster = (iso, f) => zeit(iso) >= f.beginn && zeit(iso) <= f.ende // fehlende Zeit (merged_at null) → NaN → nie im Fenster

/**
 * Eine Nacht auswerten. `kommentare` aus Issue 4420, `prs` aus der PR-Liste, `commits` = { [prNummer]: [ISO-Zeit, …] }.
 * Workflow-PRs und Bot-Kommentare fallen heraus, bevor gerechnet wird.
 */
export function nachtAuswerten(fenster, { kommentare = [], prs = [], commits = {} }) {
  const menschen = kommentare.filter((k) => !istBot(k) && imFenster(k.created_at, fenster))
  const arbeitsPrs = prs.filter((p) => !istWorkflowPr(p))
  const eroeffnet = arbeitsPrs.filter((p) => imFenster(p.created_at, fenster))
  const zeiten = [
    ...menschen.map((k) => zeit(k.created_at)),
    ...eroeffnet.map((p) => zeit(p.created_at)),
    ...arbeitsPrs.flatMap((p) => (commits[p.number] ?? []).filter((c) => imFenster(c, fenster)).map(zeit)),
  ]
  const luecken = lueckenBerechnen(fenster.beginn, fenster.ende, zeiten)
  const dauerMs = fenster.ende - fenster.beginn
  const stillstandMs = luecken.reduce((s, l) => s + l.ms, 0)
  const bericht = menschen.filter((k) => (k.body ?? '').startsWith('## Nachtbericht')).at(-1)
  return {
    ...fenster,
    dauerMs,
    arbeitMs: dauerMs - stillstandMs,
    stillstandMs,
    anteil: dauerMs > 0 ? stillstandMs / dauerMs : 0,
    laengste: luecken.reduce((m, l) => (m && m.ms >= l.ms ? m : l), null),
    luecken,
    ereignisse: zeiten.length,
    orchesterEnde: bericht ? zeit(bericht.created_at) : null,
    prsEroeffnet: eroeffnet.length,
    prsGemergt: arbeitsPrs.filter((p) => imFenster(p.merged_at, fenster)).length,
  }
}

const BERLIN = { timeZone: 'Europe/Berlin' }
const uhr = (ms) => new Intl.DateTimeFormat('de-DE', { ...BERLIN, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms)
const tagMonat = (ms) => new Intl.DateTimeFormat('de-DE', { ...BERLIN, day: '2-digit', month: '2-digit' }).format(ms)
const stunden = (ms) => (ms / STUNDE).toFixed(1).replace('.', ',')
const prozent = (anteil) => `${Math.round(anteil * 100)} %`
const spanne = (l) => (l ? `${uhr(l.von)}–${uhr(l.bis)}` : '–')
const dauerText = (ms) => `${Math.floor(ms / STUNDE)}:${String(Math.floor((ms % STUNDE) / 60_000)).padStart(2, '0')}`

/** „08./09.12.“ bzw. „30.11./01.12.“: Abend vor und Morgen nach der Nacht (Berliner Zeit, Beginn vor Mittag zählt zur Vornacht). */
export function nachtName(beginn) {
  const abend = tagMonat(beginn - 12 * STUNDE)
  const morgen = tagMonat(beginn + 12 * STUNDE)
  return abend.slice(3) === morgen.slice(3) ? `${abend.slice(0, 3)}/${morgen}` : `${abend}/${morgen}`
}

export function zeileFormatieren(n) {
  return `Nacht ${nachtName(n.beginn)}: Arbeit ${stunden(n.arbeitMs)} h / Stillstand ${stunden(n.stillstandMs)} h (${prozent(n.anteil)}), längste Lücke ${spanne(n.laengste)}`
}

export function tabelleFormatieren(naechte) {
  const zeilen = []
  for (const n of naechte) {
    const ende = n.offen ? `jetzt ${uhr(n.ende)}, offen` : uhr(n.ende)
    zeilen.push(`Nacht ${nachtName(n.beginn)}  Fenster ${uhr(n.beginn)}–${ende} (${stunden(n.dauerMs)} h)  Arbeit ${stunden(n.arbeitMs)} h  Stillstand ${stunden(n.stillstandMs)} h (${prozent(n.anteil)})`)
    zeilen.push(`  längste Lücke ${spanne(n.laengste)}  Orchester-Ende ${n.orchesterEnde ? uhr(n.orchesterEnde) : '–'}  PRs eröffnet ${n.prsEroeffnet} / gemergt ${n.prsGemergt}  Ereignisse ${n.ereignisse}`)
    zeilen.push(`  Lücken: ${n.luecken.map((l) => `${spanne(l)} (${dauerText(l.ms)})`).join(', ') || 'keine'}`)
  }
  return zeilen.join('\n')
}

/** Welche Fenster: die letzten n, bei `nurAbgeschlossen` ohne das offene. */
export function fensterWaehlen(alle, { naechte, nurAbgeschlossen }) {
  const kandidaten = nurAbgeschlossen ? alle.filter((f) => !f.offen) : alle
  return kandidaten.slice(-naechte)
}

/** Seitenweise lesen, bis eine Seite kürzer als 100 ist oder `genug(seite)` stimmt. */
async function seiten(gh, pfad, zaehler, genug = () => false) {
  const alle = []
  for (let seite = 1; ; seite++) {
    const trenner = pfad.includes('?') ? '&' : '?'
    const r = await gh(['api', `${pfad}${trenner}per_page=100&page=${seite}`])
    zaehler.abrufe++
    if (r.code !== 0) throw new Error(`gh api ${pfad} fehlgeschlagen: ${r.out.slice(0, 200)}`)
    const teil = JSON.parse(r.out || '[]')
    alle.push(...teil)
    if (teil.length < 100 || genug(teil)) return alle
  }
}

/** Abruf für die gewählten Fenster. Commits nur von Arbeits-PRs, die vor Fensterende eröffnet und danach noch bewegt wurden. */
export async function abrufen({ gh = echtesGh, naechte = 7, nurAbgeschlossen = false, jetzt }) {
  const zaehler = { abrufe: 0 }
  const ereignisse = await seiten(gh, `repos/${REPO}/issues/${ISSUE}/events`, zaehler)
  const fenster = fensterWaehlen(fensterAusEreignissen(ereignisse, jetzt), { naechte, nurAbgeschlossen })
  if (!fenster.length) return { naechte: [], abrufe: zaehler.abrufe }
  const ab = fenster[0].beginn
  const seit = new Date(ab).toISOString()
  const kommentare = await seiten(gh, `repos/${REPO}/issues/${ISSUE}/comments?since=${seit}`, zaehler)
  const prs = (await seiten(gh, `repos/${REPO}/pulls?state=all&sort=updated&direction=desc`, zaehler, (s) => zeit(s.at(-1).updated_at) < ab))
    .filter((p) => !istWorkflowPr(p))
  const commits = {}
  for (const p of prs) {
    if (!fenster.some((f) => zeit(p.created_at) <= f.ende && zeit(p.updated_at) >= f.beginn)) continue
    const liste = await seiten(gh, `repos/${REPO}/pulls/${p.number}/commits`, zaehler)
    commits[p.number] = liste.map((c) => c.commit?.committer?.date).filter(Boolean)
  }
  return { naechte: fenster.map((f) => nachtAuswerten(f, { kommentare, prs, commits })), abrufe: zaehler.abrufe }
}

export function optionenLesen(argv) {
  const o = { naechte: 7, json: false, zeile: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--json') o.json = true
    else if (argv[i] === '--zeile') o.zeile = true
    else if (argv[i] === '--naechte') o.naechte = Number(argv[++i])
    else throw new Error(`unbekannte Option: ${argv[i]}`)
  }
  if (!Number.isInteger(o.naechte) || o.naechte < 1) throw new Error('--naechte braucht eine ganze Zahl ab 1')
  return o
}

/** Ausgabetext zum Aufruf; `gh` und `jetzt` injizierbar. */
export async function ausfuehren(argv, { gh = echtesGh, jetzt = Date.now() } = {}) {
  const o = optionenLesen(argv)
  const r = await abrufen({ gh, jetzt, naechte: o.zeile ? 1 : o.naechte, nurAbgeschlossen: o.zeile })
  if (o.zeile) return r.naechte.length ? zeileFormatieren(r.naechte[0]) : 'Nacht: kein abgeschlossenes Fenster gefunden'
  if (o.json) return JSON.stringify(r, null, 2)
  return `${tabelleFormatieren(r.naechte)}\n(${r.abrufe} GitHub-Abrufe, Zeiten Berlin, Lücke ab 30 min)`
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  ausfuehren(process.argv.slice(2)).then((t) => console.log(t), (e) => { console.error(e.message); process.exit(1) })
}
