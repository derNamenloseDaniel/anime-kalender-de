/**
 * Test zur Merge-Sperre „Prüfer läuft noch“ (18.12.2026, Anlass PR 7246: gemergt auf lokales „freigeben“, der CI-Prüfer desselben Kopfes schrieb danach „ändern“).
 * Geprüft: `tools/pruefer-laeuft.mjs` (Titelform „PR-Prüfer #<PR> <sha>“ wie `run-name` in pr-pruefer.yml), der Handweg `ablauf` aus `tools/pr-mergen.mjs`
 * und der Nacht-Merger (`lauf` mit Attrappe-Welt). Erwartete Werte stehen fest im Test; der Abruf ist ein einziger Aufruf je Merge.
 */
import { EXIT_PRUEFER_ABRUF, EXIT_PRUEFER_LAEUFT, ablauf } from './pr-mergen.mjs'
import { PRUEFER_ABRUF, pruefLaeufeLesen, pruefLaufAmKopf } from './pruefer-laeuft.mjs'
import { exitCode, lauf } from './nacht-merger.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

const KOPF = '502bd6981aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const ALT = 'c84cb7765bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'
const lauft = (titel, status = 'in_progress') => ({ displayTitle: titel, status })

// --- reine Erkennung
pruefe('läuft auf dem Kopf (9 Zeichen): gefunden', pruefLaufAmKopf([lauft('PR-Prüfer #7246 502bd6981')], 7246, KOPF) !== null)
pruefe('läuft auf dem Kopf (voller SHA): gefunden', pruefLaufAmKopf([lauft(`PR-Prüfer #7246 ${KOPF}`, 'queued')], '7246', KOPF) !== null)
pruefe('leerer Titel-SHA = aktueller Kopf: gefunden', pruefLaufAmKopf([lauft('PR-Prüfer #7246 ', 'queued'), lauft('PR-Prüfer #7246')], 7246, KOPF) !== null)
pruefe('alter Kopf: kein Hindernis', pruefLaufAmKopf([lauft('PR-Prüfer #7246 c84cb7765')], 7246, KOPF) === null)
pruefe('fertig (completed): kein Hindernis', pruefLaufAmKopf([lauft('PR-Prüfer #7246 502bd6981', 'completed')], 7246, KOPF) === null)
pruefe('anderer PR (#72460, #724): kein Hindernis', pruefLaufAmKopf([lauft('PR-Prüfer #72460 502bd6981'), lauft('PR-Prüfer #724 502bd6981')], 7246, KOPF) === null)
pruefe('leere Liste: kein Hindernis', pruefLaufAmKopf([], 7246, KOPF) === null)
pruefe('keine Liste: wirft', (() => { try { pruefLaufAmKopf({ message: 'rate limit' }, 7246, KOPF); return false } catch { return true } })())
pruefe('Abruf: eine Anfrage, feste Adresse', (() => {
  const aufrufe = []
  pruefLaeufeLesen((args) => { aufrufe.push(args); return '[]' })
  return aufrufe.length === 1 && aufrufe[0][1] === PRUEFER_ABRUF
})())
pruefe('Abruf: gh-Fehler wirft, unlesbare Antwort wirft', (() => {
  const w = (f) => { try { pruefLaeufeLesen(f); return false } catch { return true } }
  return w(() => { throw new Error('HTTP 403') }) && w(() => 'kein json')
})())

// --- Handweg pr-mergen
function handweg(prueferLaeufe) {
  const w = { gemergt: false, nachgerechnet: 0 }
  const stderr = console.error
  const meldungen = []
  console.error = (t) => meldungen.push(t)
  try {
    w.exit = ablauf('7246', {
      lies: (feld) => (feld === 'headRefOid' ? KOPF : feld === 'isDraft' ? 'false' : 'Titel'),
      prueferLaeufe,
      rechneNach: () => { w.nachgerechnet++; return 0 },
      merge: () => { w.gemergt = true; return 0 },
    })
  } finally {
    console.error = stderr
  }
  return { ...w, meldung: meldungen.join('\n') }
}
{
  const l = handweg(() => [lauft('PR-Prüfer #7246 502bd6981')])
  pruefe('Handweg: Lauf läuft -> Exit 8, kein Merge, nicht nachgerechnet, Meldung nennt Lauf und „warte auf Prüfer“', l.exit === EXIT_PRUEFER_LAEUFT && !l.gemergt && l.nachgerechnet === 0 && /PR-Prüfer #7246 502bd6981/.test(l.meldung) && /warte auf Prüfer/.test(l.meldung), l)
  const q = handweg(() => [lauft('PR-Prüfer #7246 502bd6981', 'queued')])
  pruefe('Handweg: Lauf wartet (queued) -> Exit 8', q.exit === 8 && !q.gemergt, q)
  const f = handweg(() => [lauft('PR-Prüfer #7246 502bd6981', 'completed')])
  pruefe('Handweg: Lauf fertig -> Merge wie bisher', f.exit === 0 && f.gemergt && f.nachgerechnet === 1, f)
  const a = handweg(() => [lauft('PR-Prüfer #7246 c84cb7765')])
  pruefe('Handweg: Lauf auf altem Kopf -> Merge wie bisher', a.exit === 0 && a.gemergt, a)
  const x = handweg(() => { throw new Error('HTTP 502: Bad Gateway\nZweite Zeile') })
  pruefe('Handweg: Abruffehler -> Exit 9, kein Merge, Meldung nennt den Fehler', x.exit === EXIT_PRUEFER_ABRUF && !x.gemergt && x.nachgerechnet === 0 && /nicht abrufbar/.test(x.meldung) && /Bad Gateway/.test(x.meldung), x)
}

// --- Nacht-Merger: eigener Merge-Weg über `lauf`
const gruen = [
  { __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS' },
  { __typename: 'CheckRun', name: 'Prüfer-Review', status: 'COMPLETED', conclusion: 'SUCCESS' },
]
const pr = {
  nummer: 7246,
  titel: 'Titel',
  beschreibung: '',
  kopf: KOPF,
  zweig: 'fix/x',
  basis: 'main',
  entwurf: false,
  offen: true,
  erstellt: '2026-12-18T10:00:00Z',
  mergeStateStatus: 'CLEAN',
  geaenderteDateien: 1,
  stufe: 1,
  pfade: ['tools/x.mjs'],
  checks: gruen,
  reviewDecision: 'APPROVED',
  zugAktiv: false,
  hinterZug: 0,
  fremd: false,
  kommentare: [{ login: 'github-actions[bot]', assoc: 'NONE', at: '2026-12-18T11:00:00Z', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**\n\nProtokoll` }],
}
function merger(prueferLaeufe, { prs = [pr], status = () => 'CLEAN' } = {}) {
  const log = { zeilen: [], gemergt: [], abrufe: 0, nachgerechnet: 0 }
  const welt = {
    log,
    zeile: (t) => log.zeilen.push(t),
    offene: () => prs,
    details: (p) => p,
    leicht: (p) => p,
    jetzt: () => 1000,
    warte: () => {},
    kopfVon: (n) => prs.find((p) => p.nummer === n).kopf,
    nachrechnen: () => { log.nachgerechnet++; return { exit: 0, text: 'Exit 0' } },
    mergeStatus: status,
    ankerRot: () => ({ unklar: null, fehler: [] }),
    bauCommittet: () => false,
    bestandRot: () => false,
    merge: (p) => { log.gemergt.push(p.nummer) },
    abrufe: () => ({ rest: 0, graphql: 0 }),
    kontingent: () => ({ rest: 4000, graphql: 4900 }),
    pruefungLaeuft: () => false,
    prueferLaeufe: () => { log.abrufe++; return prueferLaeufe() },
    uebernahmeAnstossen: () => {},
    markiere: () => {},
  }
  try { log.ergebnis = lauf(welt, { trocken: false, hoechstens: 1, budgetMs: 600000 }) } catch (e) { log.wirft = String(e.message) }
  return log
}
{
  const l = merger(() => [lauft('PR-Prüfer #7246 502bd6981')])
  pruefe('Nacht-Merger: Lauf läuft -> kein Merge, kein Nachrechnen, Zeile „warte auf Prüfer“', l.gemergt.length === 0 && l.nachgerechnet === 0 && l.zeilen.some((z) => /ÜBERSPRUNGEN #7246.*warte auf Prüfer/.test(z)), l)
  const f = merger(() => [lauft('PR-Prüfer #7246 502bd6981', 'completed')])
  pruefe('Nacht-Merger: Lauf fertig -> Merge wie bisher, ein Abruf', f.gemergt.join() === '7246' && f.abrufe === 1, f)
  const a = merger(() => [lauft('PR-Prüfer #7246 c84cb7765')])
  pruefe('Nacht-Merger: Lauf auf altem Kopf -> Merge', a.gemergt.join() === '7246', a)
  const x = merger(() => { throw new Error('HTTP 403: API rate limit exceeded\nZweite Zeile') })
  pruefe('Nacht-Merger: Abruffehler -> kein Merge, Zeile „Abruf fehlgeschlagen“', x.gemergt.length === 0 && x.zeilen.some((z) => /ÜBERSPRUNGEN #7246: Abruf fehlgeschlagen/.test(z)), x)
}
{
  // 19.12.2026 (Lauf 50436509118): Warten auf den Prüfer ist kein technischer Stillstand, der Lauf bleibt grün.
  const zwei = [pr, { ...pr, nummer: 7247, erstellt: '2026-12-18T10:05:00Z' }]
  const beide = () => [lauft('PR-Prüfer #7246 502bd6981', 'queued'), lauft('PR-Prüfer #7247 502bd6981')]
  const w = merger(beide, { prs: zwei })
  pruefe('Nacht-Merger: zwei PR warten auf den Prüfer -> kein Stillstand, Exit 0, keine Warnung', w.gemergt.length === 0 && w.ergebnis.stillstand === false && exitCode(w.ergebnis) === 0 && w.zeilen.filter((z) => z.includes('warte auf Prüfer')).length === 2 && w.zeilen.every((z) => !z.startsWith('::warning')), w)
  const g = merger(() => [lauft('PR-Prüfer #7246 502bd6981')], { prs: zwei, status: () => 'UNKNOWN' })
  pruefe('Nacht-Merger: daneben bleibt ein echtes UNKNOWN ein Stillstand, die Warnung nennt nur diesen PR', g.ergebnis.stillstand === true && exitCode(g.ergebnis) === 1 && g.zeilen.includes('::warning::Nacht-Merger: 0 Merges, 1 PR technisch nicht entschieden (#7247)'), g)
}

console.log(fehler === 0 ? `pruefer-laeuft.test: ${anzahl} Fälle grün` : `pruefer-laeuft.test: ${fehler} von ${anzahl} rot`)
process.exit(fehler === 0 ? 0 : 1)
