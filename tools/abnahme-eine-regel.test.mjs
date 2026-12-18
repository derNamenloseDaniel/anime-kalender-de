/**
 * Eine Regel für die Abnahme des Inhabers (N-148, 12.12.2026; Anlass PR 6566: Prüfer „aendern“ 18:58:41Z, Bauer-Nachtrag 18:58:52Z, Abnahme
 * „## Nachtrag (Abnahme Dirigent) — Kopf 73f3b0926“: der Nacht-Merger nahm sie an, `pr-nachrechnen` meldete Exit 4, `pr-mergen` stand damit still).
 * Der Fall wird mit der Kommentar-Form von `gh pr view` nachgebaut und durch alle Wege geschickt: Nachrechnen (`nachrechnen`, `main`), pr-mergen
 * (`ablauf` mit dem echten Nachrechnen als Schritt), Nacht-Merger-Wahl (`freigabe`) und die Zug-Sperre (`sperrGruende`). Erwartete Werte stehen fest hier.
 */
import { ablauf } from './pr-mergen.mjs'
import { main, nachrechnen } from './pr-nachrechnen.mjs'
import { freigabe } from './nacht-merger-wahl.mjs'
import { sperrGruende } from './zug.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(false)

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}

const KOPF = '73f3b0926'.padEnd(40, 'a')
const ALT = '5e1d0c7aa'.padEnd(40, 'b')
const FELDER = 'number,state,mergeable,headRefOid,headRefName,comments,commits'
const PRUEFER = { author: { login: 'github-actions' }, authorAssociation: 'NONE', createdAt: '2026-12-11T18:58:41Z', body: '**Prüfer-Review** für 73f3b0926 - Urteil: **aendern** (Runde 1)\nA2 offen' }
const BAUER = { author: { login: 'derNamenloseDaniel' }, authorAssociation: 'OWNER', createdAt: '2026-12-11T18:58:52Z', body: '**Nachtrag zu A2**\nA2 erfüllt in 73f3b0926' }
const abnahme = (zusatz = {}) => ({ author: { login: 'derNamenloseDaniel' }, authorAssociation: 'OWNER', createdAt: '2026-12-11T20:00:00Z', body: '## Nachtrag (Abnahme Dirigent) — Kopf 73f3b0926', ...zusatz })
const COMMITS = [{ oid: KOPF, committedDate: '2026-12-11T18:50:00Z' }]
const prMit = (comments) => ({ number: 7, state: 'OPEN', mergeable: 'MERGEABLE', headRefOid: KOPF, headRefName: 'fix/x', comments, commits: COMMITS })

function kulisse(comments) {
  const meldungen = []
  const antworten = { [`pr view 7 --json ${FELDER}`]: JSON.stringify(prMit(comments)), 'pr list --state open --limit 200 --json number,title,body': '[]' }
  const gh = (args) => {
    const a = antworten[args.join(' ')]
    if (a === undefined) throw new Error(`HTTP 404: ${args.join(' ')}`)
    return a
  }
  return { gh, meldungen, melde: (t) => meldungen.push(t) }
}

/** Die vier Wege auf dieselben Kommentare: { nachrechnen, cli, mergen: { exit, gemergt }, wahl: frei, zug: Gründe } */
function alleWege(comments) {
  const k1 = kulisse(comments)
  const exitNachrechnen = nachrechnen(7, k1.gh, k1.melde, false)
  const k2 = kulisse(comments)
  const exitCli = main(['7'], k2.gh, k2.melde)
  const k3 = kulisse(comments)
  let gemergt = false
  const exitMergen = ablauf('7', {
    lies: (feld) => (feld === 'headRefOid' ? KOPF : 'Titel'),
    prueferLaeufe: () => [],
    rechneNach: () => nachrechnen(7, k3.gh, k3.melde, false),
    merge: () => { gemergt = true; return 0 },
  })
  const wahlKommentare = comments.map((c) => ({ login: c.author.login === 'github-actions' ? 'github-actions[bot]' : c.author.login, assoc: c.authorAssociation, at: c.createdAt, body: c.body }))
  const wahl = freigabe(wahlKommentare, KOPF).frei
  const zug = sperrGruende({ comments, headRefOid: KOPF, kopfZeit: Date.parse('2026-12-11T18:50:00Z'), statusCheckRollup: [{ name: 'PR-Prüfkette', conclusion: 'SUCCESS' }] })
  return { nachrechnen: exitNachrechnen, cli: exitCli, mergen: { exit: exitMergen, gemergt }, wahl, zug, meldung: k1.meldungen.join() }
}

console.log('abnahme-eine-regel: Fall PR 6566 nachgebaut, Abnahme zum Kopf')
{
  const w = alleWege([PRUEFER, BAUER, abnahme()])
  pruefe('Nachrechnen: Exit 0', w.nachrechnen === 0, w)
  pruefe('Nachrechnen-CLI (main): Exit 0', w.cli === 0, w)
  pruefe('pr-mergen: nachrechnen 0, Merge wird gerufen', w.mergen.exit === 0 && w.mergen.gemergt === true, w)
  pruefe('Nacht-Merger-Wahl: frei', w.wahl === true, w)
  pruefe('Zug-Sperre: kein „Prüfer: ändern“, kein „kein Urteil“', w.zug.length === 0, w.zug)
  pruefe('Meldung nennt mergebar und den Kopf', /^PR 7: mergebar, kein Konflikt mit main \(Kopf 73f3b0926\)/.test(w.meldung), w.meldung)
}

console.log('abnahme-eine-regel: Gegenfälle, alle Wege halten')
const GEGEN = [
  ['Abnahme zu altem Kopf', [PRUEFER, BAUER, abnahme({ body: '## Nachtrag (Abnahme Dirigent) — Kopf 5e1d0c7aa' })]],
  ['Abnahme von fremdem Konto', [PRUEFER, BAUER, abnahme({ author: { login: 'fremd' }, authorAssociation: 'NONE' })]],
  ['Abnahme mit Login des Inhabers ohne OWNER', [PRUEFER, BAUER, abnahme({ authorAssociation: 'CONTRIBUTOR' })]],
  ['Abnahme ohne wörtliches Präfix', [PRUEFER, BAUER, abnahme({ body: 'Nachtrag (Abnahme Dirigent) — Kopf 73f3b0926' })]],
  ['Abnahme mit zu kurzem Kopf (8 Zeichen)', [PRUEFER, BAUER, abnahme({ body: '## Nachtrag (Abnahme Dirigent) — Kopf 73f3b092' })]],
  ['nur der Bauer-Nachtrag, keine Abnahme', [PRUEFER, BAUER]],
]
for (const [name, comments] of GEGEN) {
  const w = alleWege(comments)
  pruefe(`${name}: Nachrechnen Exit 4`, w.nachrechnen === 4 && w.cli === 4, w)
  pruefe(`${name}: pr-mergen merged nicht, gibt Exit 4`, w.mergen.exit === 4 && w.mergen.gemergt === false, w)
  pruefe(`${name}: Nacht-Merger-Wahl nicht frei`, w.wahl === false, w)
  pruefe(`${name}: Zug-Sperre nennt „Prüfer: ändern“`, w.zug.includes('Prüfer: ändern'), w.zug)
}

console.log('abnahme-eine-regel: kein Prüfer-Urteil')
{
  const w = alleWege([BAUER])
  pruefe('ohne Urteil und ohne Abnahme: Nachrechnen sperrt nicht (Stufe 0), Wahl nicht frei, Zug „kein Urteil“', w.nachrechnen === 0 && w.wahl === false && w.zug.includes('kein Urteil auf dem Kopf'), w)
  const mit = alleWege([BAUER, abnahme()])
  pruefe('ohne Urteil, mit Abnahme zum Kopf: Wahl frei, Zug ohne Grund', mit.wahl === true && mit.zug.length === 0, mit)
}

if (fehler.length > 0) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('abnahme-eine-regel: alle Fälle bestanden')
