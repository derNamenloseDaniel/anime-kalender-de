/**
 * Test zu tools/nacht-merger-ereignis.mjs (Ereignis-Lauf und Abrufzähler, 10.12.2026) und zur Zählung in `echteWelt` (nacht-merger-welt.mjs).
 * Den Ablauf über `starte`/`lauf` prüft nacht-merger.test.mjs (Abschnitt Ereignis-Lauf), den Prozess nacht-merger-prozess.test.mjs.
 */
import { abrufArt, abrufZeile, auswahl, ereignisAus, kontingentVon, mitZaehler, zielPr } from './nacht-merger-ereignis.mjs'
import { echteWelt, ghEcht, ghMitWiederholung } from './nacht-merger-welt.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(false)

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

// --- ereignisAus ------------------------------------------------------------------------------------------------
pruefe('ohne Umgebung: kein Ereignis (Vollscan)', ereignisAus({}) === null)
pruefe('workflow_dispatch (Wecker): kein Ereignis, auch mit SHA', ereignisAus({ MERGER_EREIGNIS: 'workflow_dispatch', EREIGNIS_SHA: 'a'.repeat(40) }) === null)
pruefe('workflow_run: SHA, Zweig, Titel', JSON.stringify(ereignisAus({ MERGER_EREIGNIS: 'workflow_run', EREIGNIS_SHA: 's', EREIGNIS_ZWEIG: 'z', EREIGNIS_TITEL: 't' })) === '{"sha":"s","zweig":"z","titel":"t"}')
pruefe('workflow_run ohne Felder: leere Texte', JSON.stringify(ereignisAus({ MERGER_EREIGNIS: 'workflow_run' })) === '{"sha":"","zweig":"","titel":""}')

// --- zielPr -----------------------------------------------------------------------------------------------------
const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const MAIN_SHA = 'f'.repeat(40)
const offene = [
  { nummer: 5, kopf: A, zweig: 'fix/a', basis: 'zug' },
  { nummer: 6, kopf: B, zweig: 'fix/b', basis: 'zug' },
  { nummer: 7, kopf: 'c'.repeat(40), zweig: 'main', basis: 'zug' },
  { nummer: 8, kopf: 'd'.repeat(40), zweig: 'zug', basis: 'main' },
]
const e = (o) => ({ sha: '', zweig: '', titel: '', ...o })
const nr = (p) => p?.nummer ?? null
pruefe('Kette: PR über den Kopf-SHA', nr(zielPr(offene, e({ sha: B, zweig: 'fix/b' }))) === 6)
pruefe('Kopf-SHA schlägt den Zweig', nr(zielPr(offene, e({ sha: B, zweig: 'fix/a' }))) === 6)
pruefe('Kette eines älteren Kopfs: PR über den Zweig', nr(zielPr(offene, e({ sha: MAIN_SHA, zweig: 'fix/a' }))) === 5)
pruefe('Prüfer: PR über den Laufnamen, SHA und Zweig von main', nr(zielPr(offene, e({ sha: MAIN_SHA, zweig: 'main', titel: `PR-Prüfer #6 ${B}` }))) === 6)
pruefe('Prüfer-Laufname schlägt einen passenden SHA', nr(zielPr(offene, e({ sha: A, zweig: 'fix/a', titel: 'PR-Prüfer #6 x' }))) === 6)
pruefe('Prüfer zu geschlossenem PR: null, kein Rückfall auf SHA', zielPr(offene, e({ sha: A, zweig: 'fix/a', titel: 'PR-Prüfer #99 x' })) === null)
pruefe('Laufname nur ähnlich (ohne Leerzeichen danach): kein Prüfer-Treffer', nr(zielPr(offene, e({ sha: A, titel: 'PR-Prüfer #6' }))) === 5)
pruefe('Laufname mit Text davor: kein Prüfer-Treffer', nr(zielPr(offene, e({ sha: A, titel: 'x PR-Prüfer #6 y' }))) === 5)
pruefe('Lauf auf main (Dispatch, Nachtrag per Kommentar): kein PR, auch wenn ein Zweig main hieße', zielPr(offene, e({ sha: MAIN_SHA, zweig: 'main' })) === null)
pruefe('Lauf auf zug: kein PR, auch wenn ein Zweig zug hieße', zielPr(offene, e({ sha: MAIN_SHA, zweig: 'zug' })) === null)
pruefe('unbekannter SHA und Zweig: null', zielPr(offene, e({ sha: MAIN_SHA, zweig: 'fix/weg' })) === null)
pruefe('leeres Ereignis: null', zielPr(offene, e({})) === null)

// --- auswahl ----------------------------------------------------------------------------------------------------
{
  const voll = auswahl(offene, null)
  pruefe('ohne Ereignis: alle offenen, keine Zeile', voll.prs === offene && voll.zeile === null)
  const ziel = auswahl(offene, e({ sha: A, zweig: 'fix/a', titel: 'PR-Prüfkette' }))
  pruefe('Ereignis mit zug-PR: genau dieser', ziel.prs.length === 1 && ziel.prs[0].nummer === 5 && ziel.zeile === 'EREIGNIS: nur #5 geprüft (Lauf „PR-Prüfkette“, Zweig fix/a, Kopf aaaaaaaaa), die übrigen 3 offenen PRs prüft der Wecker-Lauf', ziel.zeile)
  const leer = auswahl(offene, e({ sha: MAIN_SHA, zweig: 'main' }))
  pruefe('Ereignis ohne PR: leer, Zeile mit Grund', leer.prs.length === 0 && leer.zeile.startsWith('EREIGNIS ohne offenen PR (Lauf „“, Zweig main, Kopf fffffffff)'), leer.zeile)
  const ohneFelder = auswahl(offene, e({}))
  pruefe('Ereignis ohne Felder: Zeile mit Fragezeichen', ohneFelder.zeile.includes('Zweig ?, Kopf ?'), ohneFelder.zeile)
  const main = auswahl(offene, e({ sha: 'd'.repeat(40) }))
  pruefe('Ereignis zu PR mit Basis main: leer', main.prs.length === 0 && main.zeile === 'EREIGNIS #8 hat Basis main, nicht zug: kein Scan, der Wecker-Lauf prüft alle', main.zeile)
}

// --- Zähler -----------------------------------------------------------------------------------------------------
pruefe('abrufArt: gh pr … ist GraphQL', abrufArt(['pr', 'view', '1']) === 'graphql')
pruefe('abrufArt: gh api graphql ist GraphQL', abrufArt(['api', 'graphql', '-f', 'query=x']) === 'graphql')
pruefe('abrufArt: gh api repos/… ist REST', abrufArt(['api', 'repos/o/r/issues/1/comments']) === 'rest')
pruefe('abrufArt: gh run list ist REST', abrufArt(['run', 'list']) === 'rest')
{
  const z = mitZaehler((args) => {
    if (args[1] === 'kaputt') throw new Error('HTTP 502')
    return 'ok'
  })
  z(['api', 'repos/o/r/pulls/1'])
  z(['api', 'repos/o/r/pulls/2'])
  z(['pr', 'list'])
  z(['api', 'rate_limit'])
  let geworfen = ''
  try {
    z(['api', 'kaputt'])
  } catch (e) {
    geworfen = e.message
  }
  pruefe('mitZaehler: je Art gezählt, rate_limit nicht, ein Fehlschlag zählt und wird durchgereicht', JSON.stringify(z.zaehler) === '{"rest":3,"graphql":1}' && geworfen === 'HTTP 502', JSON.stringify(z.zaehler))
  pruefe('mitZaehler: reicht das Ergebnis durch', z(['run', 'list']) === 'ok')
}
const RATE = JSON.stringify({ resources: { core: { remaining: 4321 }, graphql: { remaining: 4999 } } })
pruefe('kontingentVon: REST und GraphQL', JSON.stringify(kontingentVon(() => RATE)) === '{"rest":4321,"graphql":4999}')
pruefe('kontingentVon: Fehler -> erste Fehlerzeile', JSON.stringify(kontingentVon(() => { throw new Error('HTTP 401\nzweite') })) === '{"fehler":"HTTP 401"}')
pruefe('kontingentVon: unlesbar -> Fehler', typeof kontingentVon(() => '{}').fehler === 'string')
pruefe('abrufZeile: Rest vorher, nachher und Verbrauch (negativ)', abrufZeile({ rest: 30, graphql: 2 }, { rest: 4000, graphql: 5000 }, { rest: 3965, graphql: 4997 }) === 'GitHub-Abrufe dieses Laufs: REST 30, GraphQL 2 (ohne pr-stufe); x-ratelimit-remaining REST 4000 -> 3965 (-35), GraphQL 5000 -> 4997 (-3)')
pruefe('abrufZeile: Kontingent vorher unlesbar, Grund steht da', abrufZeile({ rest: 1, graphql: 0 }, { fehler: 'HTTP 401' }, { rest: 1, graphql: 2 }).endsWith('REST unbekannt (HTTP 401), GraphQL unbekannt (HTTP 401)'))
pruefe('abrufZeile: Kontingent nachher unlesbar, Grund steht da', abrufZeile({ rest: 1, graphql: 0 }, { rest: 1, graphql: 2 }, { fehler: 'HTTP 5' }).endsWith('REST unbekannt (HTTP 5), GraphQL unbekannt (HTTP 5)'))

// --- echteWelt zählt jeden Aufruf ihrer Seiteneffekte -----------------------------------------------------------
{
  const aufrufe = []
  const gh = (args) => {
    aufrufe.push(args.join(' '))
    if (args[1] === 'rate_limit') return RATE
    if (args[0] === 'pr') return '[]'
    return ''
  }
  const w = echteWelt({ gh: mitZaehler(gh), repo: 'o/r', zugAktiv: () => false })
  w.offene()
  w.kommentareVon(3)
  w.leicht({ nummer: 3 }) // files (REST), checks (GraphQL), Kommentare (REST)
  pruefe('echteWelt: Zähler je Art über alle Aufrufe', JSON.stringify(w.abrufe()) === '{"rest":3,"graphql":2}', JSON.stringify(w.abrufe()))
  pruefe('echteWelt: kontingent liest rate_limit und zählt ihn nicht', JSON.stringify(w.kontingent()) === '{"rest":4321,"graphql":4999}' && w.abrufe().rest === 3 && aufrufe.includes('api rate_limit'))
  pruefe('echteWelt: abrufe ist eine Kopie, kein lebender Verweis', (() => { const vor = w.abrufe(); w.kommentareVon(4); return vor.rest === 3 && w.abrufe().rest === 4 })())
}

{
  // Bauweise von ghEcht: der Zähler sitzt unter der 5xx-Wiederholung, die Wiederholung kostet und zählt
  let n = 0
  const z = mitZaehler(() => {
    n += 1
    if (n === 1) throw new Error('HTTP 502: Bad Gateway')
    return 'ok'
  })
  const mitW = ghMitWiederholung(z, () => {})
  pruefe('Wiederholung nach 5xx zählt als zweiter Abruf', mitW(['api', 'repos/o/r/pulls/1']) === 'ok' && z.zaehler.rest === 2)
  pruefe('ghEcht trägt einen Zähler (welt.abrufe liest ihn)', JSON.stringify(ghEcht.zaehler) === '{"rest":0,"graphql":0}')
}

if (fehler > 0) {
  console.error(`nacht-merger-ereignis.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-ereignis.test: ${anzahl} Fälle grün (Ereignis, Ziel-PR, Auswahl, Zähler, Abrufzeile)`)
