/**
 * Test: Der Nacht-Merger hält eine laufende Prüfkette nicht für fehlend (N171). Anlass 27.12.2026, Merger-Lauf 52095801083: PR 8354, Kopf c7d14fd43,
 * Kettenlauf 52094158870 seit 10:21:21Z in Arbeit; der Sammel-Check „PR-Prüfkette“ entsteht erst am Kettenende, darum „KETTE FEHLT … neu angestoßen“
 * um 10:37Z und zwölf abgebrochene Jobs. Die Fälle fahren `zugNachzugSperre` mit der echten Welt (`echteWelt`) und einer gh-Attrappe; Zeiten,
 * Kennungen und Felder stammen aus den echten Antworten. Kein Netz, feste Uhr.
 */
import { zugNachzugSperre } from './nacht-merger.mjs'
import { echteWelt } from './nacht-merger-welt.mjs'
import * as wahl from './nacht-merger-wahl.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (ok) return
  fehler++
  console.error(`✗ ${name} ${JSON.stringify(info)}`)
}

const KOPF = 'c7d14fd432c6e32b1a4d4997d97ad5340f165f3c'
const ALT = '7308495b38bbb2431daf6c0416b2bb15c68776f1'
const JETZT = Date.parse('2026-12-27T10:37:00Z')
const vor = (sek) => new Date(JETZT - sek * 1000).toISOString()
const LAEUFE_PFAD = `api repos/o/r/actions/workflows/pr-pruefung.yml/runs?head_sha=${KOPF}&per_page=100 --jq `
const COMMIT = `api repos/o/r/commits/${KOPF} --jq .commit.committer.date`
const ANSTOSS = ['api -X PATCH repos/o/r/pulls/8354 -f state=closed --jq .state', 'api -X PATCH repos/o/r/pulls/8354 -f state=open --jq .state']

const job = (name, status, conclusion = '') => ({ __typename: 'CheckRun', name, workflowName: 'PR-Prüfkette', status, conclusion, startedAt: '2026-12-27T10:26:36Z' })
/** Checks am Kopf um 10:36Z: Teiljobs fertig, in Arbeit und wartend, kein Sammel-Check. */
const TEILJOBS = [job('Kette – Umfang', 'COMPLETED', 'SUCCESS'), job('PR-Aussehen – Ansichten', 'IN_PROGRESS'), job('PR-Aussehen – Bühne-Messen 4/5', 'IN_PROGRESS'), job('PR-Aussehen – Panel', 'QUEUED'), job('PR-Aussehen – Leerlauf', 'QUEUED')]
const echterLauf = (o = {}) => ({ kopf: KOPF, status: 'in_progress', ergebnis: null, start: '2026-12-27T10:21:21Z', ende: '2026-12-27T10:36:18Z', ...o })
const abgebrochen = echterLauf({ status: 'completed', ergebnis: 'cancelled' })
const OK_ALT = { login: 'github-actions[bot]', assoc: 'NONE', at: '2026-12-27T09:00:00Z', body: `**Prüfer-Review** für ${ALT.slice(0, 9)} - Urteil: **ok**` }

/** Fährt die Sperre für die Nachzug-Liste #8331. `laeufe`: Antwort der Kettenläufe (Array, Text oder Error); `auf`: Wiederöffnen; `kopfZeit`: Commit-Zeit. */
function fahre(laeufe, { auf = '', kopfZeit = '2026-12-27T10:19:41Z', checks = TEILJOBS, trocken = false } = {}) {
  const aufrufe = []
  const zeilen = []
  const gh = (args) => {
    const j = args.join(' ')
    aufrufe.push(j)
    if (j.startsWith(LAEUFE_PFAD)) {
      if (laeufe instanceof Error) throw laeufe
      return typeof laeufe === 'string' ? laeufe : JSON.stringify(laeufe)
    }
    if (j.startsWith('api repos/o/r/issues/8354/comments')) return `${JSON.stringify(OK_ALT)}\n`
    if (j.startsWith('pr view 8354 --json statusCheckRollup')) return JSON.stringify(checks)
    if (j.startsWith(`api repos/o/r/compare/zug...${KOPF}`)) return '0\n'
    if (j === COMMIT) return `${kopfZeit}\n`
    if (j.startsWith('api repos/o/r/issues/8354/events')) return auf
    if (ANSTOSS.includes(j)) return 'ok'
    throw new Error(`unbekannt: ${j}`)
  }
  const welt = { ...echteWelt({ gh, repo: 'o/r', zeileAus: (t) => zeilen.push(t), zugAktiv: () => true }), jetzt: () => JETZT }
  const pr = (nummer, kopf) => ({ nummer, kopf, zweig: `feat/t${nummer}`, basis: 'zug', entwurf: false, zugAktiv: true })
  const sperre = zugNachzugSperre(welt, { offene: [pr(8331, ALT), pr(8354, KOPF)], gemergt: [], trocken }, new Set([8331]))
  // Die drei Abrufe für Kommentare, Checks und zug-Stand gab es schon; hier zählt, was der Fall „Check fehlt“ kostet
  const mehr = aufrufe.filter((a) => !/\/comments|statusCheckRollup|\/compare\//.test(a))
  return { sperre, zeilen, mehr, angestossen: mehr.filter((a) => ANSTOSS.includes(a)).length, laeufe: mehr.filter((a) => a.startsWith(LAEUFE_PFAD)).length }
}
const LAEUFT = 'Kandidat #8354 unterwegs (Prüfkette läuft oder wartet, Sammel-Check noch nicht da)'
const NEU = 'Kandidat #8354 unterwegs (Prüfkette fehlt, neu angestoßen)'

{
  const r = fahre([echterLauf()])
  pruefe('8354: Kette läuft seit 16 min, kein Sammel-Check -> kein Neuanstoß', r.angestossen === 0 && r.zeilen.length === 0, r)
  pruefe('8354: gilt als unterwegs', r.sperre === LAEUFT, r)
  pruefe('8354: genau ein Abruf statt vier (Commit, Ereignisse, zweimal PATCH)', r.mehr.length === 1 && r.laeufe === 1, r)
}
for (const status of ['queued', 'pending', 'waiting', 'requested']) {
  const r = fahre([echterLauf({ status, ende: '2026-12-27T10:21:21Z' })], { checks: [] })
  pruefe(`Lauf wartet (${status}), noch kein Job -> unterwegs, kein Neuanstoß`, r.angestossen === 0 && r.sperre === LAEUFT, r)
}
{
  const r = fahre([abgebrochen], { checks: [] })
  pruefe('Lauf abgebrochen, kein Check -> Neuanstoß wie bisher', r.angestossen === 2 && r.sperre === NEU && r.zeilen.includes('KETTE FEHLT #8354 Kopf c7d14fd43: neu angestoßen'), r)
  const t = fahre([abgebrochen], { checks: [], trocken: true })
  pruefe('Lauf abgebrochen, Trockenlauf -> kein Neuanstoß', t.angestossen === 0 && t.sperre === NEU, t)
  const n = fahre([echterLauf({ start: '2026-12-27T10:36:00Z', status: 'queued' }), abgebrochen], { checks: [] })
  pruefe('alter Lauf abgebrochen, neuer wartet -> unterwegs', n.angestossen === 0 && n.sperre === LAEUFT, n)
}
{
  const r = fahre([], { checks: [] })
  pruefe('kein Lauf -> Neuanstoß wie bisher', r.angestossen === 2 && r.sperre === NEU, r)
  pruefe('kein Lauf -> genau ein Abruf mehr (Läufe, Commit, Ereignisse, zweimal PATCH)', r.mehr.length === 5 && r.laeufe === 1, r)
  const jung = fahre([], { checks: [], kopfZeit: vor(60) })
  pruefe('kein Lauf, Kopf 1 min alt -> wartet wie bisher', jung.angestossen === 0 && jung.sperre === 'Kandidat #8354 unterwegs (Prüfkette fehlt, Kopf jünger als 15 min)', jung)
  const nie = fahre([], { checks: [], auf: `${vor(900)}\n` })
  pruefe('kein Lauf 15 min nach dem Anstoß -> Platz frei wie bisher', nie.angestossen === 0 && nie.sperre === null && nie.zeilen.some((z) => z.startsWith('KETTE FEHLT #8354: nicht mehr unterwegs')), nie)
}
{
  const r = fahre([echterLauf({ kopf: ALT }), echterLauf({ kopf: ALT, status: 'queued' })], { checks: [] })
  pruefe('Läufe nur zum alten Kopf -> Neuanstoß wie bisher', r.angestossen === 2 && r.sperre === NEU, r)
}
{
  const unlesbar = (r, grund) => r.angestossen === 0 && r.laeufe === 1 && r.mehr.length === 1 && r.sperre === `Kandidat #8354 vielleicht unterwegs, Kettenläufe unlesbar (${grund})`
  const http = fahre(new Error('HTTP 502: Bad Gateway\nmehr'))
  pruefe('Abruf scheitert -> kein Neuanstoß, Grund genannt', unlesbar(http, 'HTTP 502: Bad Gateway'), http)
  const liste = fahre('null')
  pruefe('Antwort ohne Liste -> kein Neuanstoß, Grund genannt', unlesbar(liste, 'keine Liste'), liste)
  const text = fahre('<html>')
  pruefe('Antwort kein JSON -> kein Neuanstoß, Grund genannt', text.angestossen === 0 && /vielleicht unterwegs, Kettenläufe unlesbar \(.*JSON/.test(text.sperre), text)
  const start = fahre([echterLauf({ start: null })])
  pruefe('offener Lauf ohne Startzeit -> kein Neuanstoß, Grund genannt', start.angestossen === 0 && start.sperre === 'Kandidat #8354 vielleicht unterwegs, Startzeit des Kettenlaufs unlesbar', start)
}
{
  const knapp = fahre([echterLauf({ start: vor(3599) })])
  pruefe('Lauf 59:59 offen -> unterwegs', knapp.sperre === LAEUFT, knapp)
  const haengt = fahre([echterLauf({ start: vor(3600) }), echterLauf({ start: vor(9000) })])
  pruefe('Lauf 60:00 offen -> Zug frei, Zeile, kein Neuanstoß', haengt.sperre === null && haengt.angestossen === 0 && haengt.zeilen.join() === 'KETTE HÄNGT #8354 Kopf c7d14fd43: läuft oder wartet seit 60 min oder länger; nicht mehr unterwegs, kein Neuanstoß', haengt)
  const zwei = fahre([echterLauf({ start: vor(9000) }), echterLauf({ start: vor(300) }), echterLauf({ start: vor(9000) })])
  pruefe('mehrere offene Läufe -> der jüngste zählt', zwei.sperre === LAEUFT, zwei)
}
{
  // Die Checks liest der Merger bis zu 15 min vor dieser Frage: eine inzwischen fertige Kette ist nicht „fehlend“
  const FERTIG = 'Kandidat #8354 unterwegs (Prüfkette eben fertig, Ergebnis liest der nächste Lauf)'
  for (const ergebnis of ['success', 'failure']) {
    const r = fahre([abgebrochen, echterLauf({ status: 'completed', ergebnis, ende: vor(899) })])
    pruefe(`Kette eben fertig (${ergebnis}) -> kein Neuanstoß`, r.angestossen === 0 && r.sperre === FERTIG, r)
  }
  const alt = fahre([echterLauf({ status: 'completed', ergebnis: 'success', ende: vor(900) })], { checks: [] })
  pruefe('Kette 15 min fertig, Check fehlt weiter -> Neuanstoß', alt.angestossen === 2, alt)
}
{
  const u = wahl.ketteLaufUrteil?.([echterLauf({ start: vor(3600) })], JETZT, 8354, KOPF)
  pruefe('ketteLaufUrteil: hängender Lauf nennt den Grund', u?.art === 'nein' && u.grund === 'Prüfkette seit 60 min offen', u)
  const s = wahl.ketteLaufUrteil?.([echterLauf({ start: 'x' })], JETZT, 8354, KOPF)
  pruefe('ketteLaufUrteil: Startzeit unlesbar ist „unklar“', s?.art === 'unklar', s)
}

console.log(fehler === 0 ? `nacht-merger-laufende-kette.test: ${anzahl} Fälle grün` : `nacht-merger-laufende-kette.test: ${fehler} von ${anzahl} rot`)
process.exit(fehler === 0 ? 0 : 1)
