/**
 * Test zum Tor am PR nach zug (Daniel 07.12.2026: „in zug darf nur gemerged werden, wenn alles grün ist“; Auftrag A): je Torbedingung ein Fall an
 * beiden Toren, Handweg (`pr-nachrechnen` → `zugSperre`, Exit 5/6) und Nacht-Merger (`kandidat`, `lauf` mit Nachzug je Lauf, `hinterZugFeld`).
 * Auftrag C (07.12.2026, Fälle C1–C3): ein Nachzug je Lauf auf zug für update-branch und Union zusammen, keiner bei Kandidat unterwegs oder laufender Fahrt-Kette.
 * Erwartete Werte stehen fest im Test; Attrappen statt gh, kein Netz, kein echter Bestand.
 */
import { lauf, zugNachzug } from './nacht-merger.mjs'
import { echteWelt, hinterZugFeld } from './nacht-merger-welt.mjs'
import { HINTER_ZUG, fahrtWartetGrund, kandidat, ketteErfolgGrund, nurHinterZug, unterwegs, warAbgenommen } from './nacht-merger-wahl.mjs'
import { main as nachrechnenMain } from './pr-nachrechnen.mjs'
import { EXIT_HINTER_ZUG, EXIT_ZUG_SPERRE, hinterZugVon } from './pr-nachrechnen-zug.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(true)

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${typeof info === 'string' ? info : JSON.stringify(info)}`)
  }
}

const KOPF = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const NEU = 'f00dfeedf00dfeedf00dfeedf00dfeedf00dfeed'
const kette = (conclusion, status = 'COMPLETED') => ({ __typename: 'CheckRun', name: 'PR-Prüfkette', workflowName: 'PR-Prüfung', status, conclusion, startedAt: '2026-12-07T10:00:00Z' })
const COMPARE = `api repos/{owner}/{repo}/compare/zug...${KOPF} --jq .behind_by`

pruefe('Exit-Codes: 5 bleibt, 6 neu', EXIT_ZUG_SPERRE === 5 && EXIT_HINTER_ZUG === 6)

// --- Handweg: pr-nachrechnen mit Schalter an, PR auf zug ------------------------------------------------------------------------------
const ZUG_PR = {
  number: 7,
  state: 'OPEN',
  mergeable: 'MERGEABLE',
  headRefOid: KOPF,
  headRefName: 'fix/x',
  commits: [],
  baseRefName: 'zug',
  isDraft: false,
  statusCheckRollup: [kette('SUCCESS')],
  labels: [],
  author: { login: 'derNamenloseDaniel', is_bot: false },
  isCrossRepository: false,
  comments: [{ author: { login: 'github-actions' }, createdAt: '2026-12-07T10:30:00Z', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**` }],
}
/** `hinter`: Antwort von compare (Text) oder ein Error. */
function handweg(pr, hinter) {
  const aufrufe = []
  const meldungen = []
  const gh = (args) => {
    const j = args.join(' ')
    aufrufe.push(j)
    if (args[0] === 'pr' && args[1] === 'view') return JSON.stringify(pr)
    if (args[0] === 'pr' && args[1] === 'list') return '[]'
    if (j === `api repos/{owner}/{repo}/commits/${KOPF} --jq .commit.committer.date`) return '2026-12-07T10:00:00Z\n'
    if (j === COMPARE) {
      if (hinter instanceof Error) throw hinter
      return hinter
    }
    throw new Error(`unbekannt: ${j}`)
  }
  let code
  try {
    code = nachrechnenMain(['7'], gh, (t) => meldungen.push(t), true)
  } catch (e) {
    code = `wurf ${e.message}`
  }
  return { code, meldungen, text: meldungen.join(' | '), aufrufe }
}
{
  const r = handweg(ZUG_PR, '0\n')
  pruefe('Handweg: enthält zug-Spitze, Kette SUCCESS, ok -> Exit 0', r.code === 0 && /frei \(Kette grün, Prüfer-ok, enthält die zug-Spitze\)$/.test(r.text) && r.aufrufe.includes(COMPARE), r)
}
{
  // Anlass PR 6255: Kopf ohne die zug-Spitze ging mit Exit 0 durch
  const r = handweg(ZUG_PR, '1\n')
  pruefe('Handweg: 1 Commit hinter zug, sonst frei -> Exit 6 mit Grund', r.code === 6 && r.text === `PR 7: Sammelzug: nicht frei – ${HINTER_ZUG} (1 Commits dahinter): zug nachziehen, dann Kette und Urteil am neuen Kopf`, r)
}
{
  const r = handweg({ ...ZUG_PR, comments: [] }, '3\n')
  pruefe('Handweg: hinter zug und kein Urteil -> Exit 5 mit beiden Gründen', r.code === 5 && /kein Urteil auf dem Kopf; Kopf enthält die zug-Spitze nicht \(3 Commits/.test(r.text), r)
}
{
  const r = handweg({ ...ZUG_PR, statusCheckRollup: [kette('SKIPPED')] }, '0\n')
  pruefe('Handweg: Prüfkette übersprungen (Entwurf) -> Exit 5, nicht grün', r.code === 5 && r.text === 'PR 7: Sammelzug: nicht frei – Check „PR-Prüfkette“ übersprungen (SKIPPED), nicht grün', r)
}
{
  const r = handweg({ ...ZUG_PR, statusCheckRollup: [kette('SKIPPED')] }, '2\n')
  pruefe('Handweg: übersprungen und hinter zug -> Exit 5 (nicht 6)', r.code === 5 && /übersprungen.*; Kopf enthält die zug-Spitze nicht/.test(r.text), r)
}
{
  const r = handweg({ ...ZUG_PR, statusCheckRollup: [kette('FAILURE')] }, '0\n')
  pruefe('Handweg: Kette rot steht einmal da (sperrGruende), nicht doppelt', r.code === 5 && r.text === 'PR 7: Sammelzug: nicht frei – Kette rot', r)
}
{
  const r = handweg(ZUG_PR, new Error('HTTP 502: compare'))
  pruefe('Handweg: compare scheitert -> Exit 2 (FEHLER), nie still 0', r.code === 2 && /pr-nachrechnen: FEHLER HTTP 502/.test(r.text), r)
  const u = handweg(ZUG_PR, 'null\n')
  pruefe('Handweg: compare ohne Zahl -> Exit 2', u.code === 2 && u.text.includes(`compare zug...${KOPF.slice(0, 9)}: behind_by „null“ unlesbar`), u)
}
{
  const r = handweg({ ...ZUG_PR, baseRefName: 'main', labels: [{ name: 'ausnahme' }] }, new Error('darf nicht gefragt werden'))
  pruefe('Handweg: main-PR mit Ausnahme fragt zug-Stand nicht', r.code === 0 && !r.aufrufe.includes(COMPARE), r)
}
pruefe('hinterZugVon: Zahl aus behind_by, Pfad mit Repo', hinterZugVon((a) => (a.join(' ') === `api repos/o/r/compare/zug...${KOPF} --jq .behind_by` ? '12\n' : 'x'), 'o/r', KOPF) === 12)

// --- ketteErfolgGrund und nurHinterZug ------------------------------------------------------------------------------------------------
pruefe('Kette: SUCCESS frei', ketteErfolgGrund([kette('SUCCESS')]) === null)
pruefe('Kette: fehlt', ketteErfolgGrund([]) === 'Check „PR-Prüfkette“ fehlt am Kopf' && ketteErfolgGrund(undefined) === 'Check „PR-Prüfkette“ fehlt am Kopf')
pruefe('Kette: NEUTRAL ist nicht SUCCESS', ketteErfolgGrund([kette('NEUTRAL')]) === 'Check „PR-Prüfkette“ endete NEUTRAL')
pruefe('Kette: läuft', ketteErfolgGrund([kette('', 'IN_PROGRESS')]) === 'Check „PR-Prüfkette“ läuft noch')
pruefe('Kette: neuester Lauf zählt (alter SUCCESS, neuer SKIPPED)', ketteErfolgGrund([kette('SUCCESS'), { ...kette('SKIPPED'), startedAt: '2026-12-07T11:00:00Z' }]) !== null)
pruefe('Kette: neuester Lauf zählt (alter SKIPPED, neuer SUCCESS)', ketteErfolgGrund([kette('SKIPPED'), { ...kette('SUCCESS'), startedAt: '2026-12-07T11:00:00Z' }]) === null)
pruefe('nurHinterZug: leer nein, gemischt nein, nur hinter ja', !nurHinterZug([]) && !nurHinterZug([`${HINTER_ZUG} (1)`, 'Entwurf']) && nurHinterZug([`${HINTER_ZUG} (1)`]))

// --- Nacht-Merger: kandidat ---------------------------------------------------------------------------------------------------------
const urteil = { login: 'github-actions[bot]', assoc: 'NONE', at: '2026-12-07T10:30:00Z', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**\n\nProtokoll` }
const pr = (nummer, o = {}) => ({
  nummer,
  titel: `Titel ${nummer}`,
  beschreibung: '',
  kopf: KOPF,
  zweig: `fix/t${nummer}`,
  basis: 'zug',
  entwurf: false,
  offen: true,
  erstellt: `2026-12-07T0${nummer % 10}:00:00Z`,
  reviewDecision: '',
  mergeStateStatus: 'CLEAN',
  geaenderteDateien: 2,
  stufe: 1,
  pfade: ['tools/a.mjs'],
  checks: [kette('SUCCESS')],
  kommentare: [urteil],
  zugAktiv: true,
  hinterZug: 0,
  ...o,
})
pruefe('kandidat: zug, hinter 0, alles grün -> Kandidat', kandidat(pr(1)).kandidat === true)
{
  const k = kandidat(pr(1, { hinterZug: 1 }))
  pruefe('kandidat: 1 Commit hinter zug -> nein, nur Nachzug fehlt', k.kandidat === false && k.hinterZug === true && k.grund.startsWith(HINTER_ZUG), k)
}
for (const unlesbar of [null, undefined, -1, 1.5]) {
  const k = kandidat(pr(1, { hinterZug: unlesbar }))
  pruefe(`kandidat: zug-Stand ${unlesbar} -> nein, unlesbar, kein Nachzug`, k.kandidat === false && k.hinterZug === false && /unlesbar/.test(k.grund), k)
}
{
  const k = kandidat(pr(1, { checks: [kette('SKIPPED')] }))
  pruefe('kandidat: Prüfkette übersprungen -> nein (vorher Kandidat)', k.kandidat === false && k.hinterZug === false && /übersprungen/.test(k.grund), k)
}
{
  const k = kandidat(pr(1, { checks: [kette('SKIPPED')], hinterZug: null }))
  pruefe('kandidat: zwei Tor-Gründe mit „; “ getrennt', k.grund === 'Check „PR-Prüfkette“ übersprungen (SKIPPED), nicht grün; zug-Stand am Kopf unlesbar (compare zug...Kopf), nicht frei', k)
}
{
  const k = kandidat(pr(1, { hinterZug: 2, kommentare: [] }))
  pruefe('kandidat: hinter zug ohne Urteil -> Freigabe-Grund, kein Nachzug', k.kandidat === false && k.hinterZug !== true && k.freigabeFehlt === true, k)
}
pruefe('kandidat: main mit Ausnahme braucht keinen zug-Stand', kandidat(pr(1, { basis: 'main', labels: ['ausnahme'], reviewDecision: 'APPROVED', hinterZug: undefined })).kandidat === true)
pruefe('kandidat: Schalter aus, Basis zug ohne zug-Stand wie vorher', kandidat(pr(1, { zugAktiv: false, reviewDecision: 'APPROVED', hinterZug: undefined, checks: [kette('SKIPPED')] })).kandidat === true)

// --- Nacht-Merger: lauf mit Attrappe-Welt ---------------------------------------------------------------------------------------------
function welt(prs, o = {}) {
  const log = { zeilen: [], aufrufe: [] }
  return {
    log,
    zeile: (t) => log.zeilen.push(t),
    offene: () => prs,
    details: (p) => p,
    leicht: (p) => p,
    jetzt: () => 1000,
    warte: () => {},
    kopfVon: (n) => prs.find((p) => p.nummer === n).kopf,
    nachrechnen: (n) => {
      log.aufrufe.push(`nachrechnen ${n}`)
      return o.nachrechnen?.[n] ?? { exit: 0, text: 'Exit 0' }
    },
    mergeStatus: () => 'CLEAN',
    nachziehen: (n, kopf) => {
      log.aufrufe.push(`nachziehen ${n} ${kopf}`)
      return o.nachzug?.[n] === undefined ? NEU : o.nachzug[n]
    },
    ankerRot: () => ({ unklar: null, fehler: [] }),
    bauCommittet: () => false,
    bestandRot: () => o.bestandRot === true,
    merge: (p) => log.aufrufe.push(`merge ${p.nummer}`),
    markiere: () => {},
    pruefungLaeuft: () => false,
    uebernahmeAnstossen: () => {},
    // Auftrag C: `o.stand[n]` = Felder aus zugStand (Error wird geworfen), `o.checks[n]` = Rollup des Fahrt-PR (Error wird geworfen)
    zugStand: (p) => {
      log.aufrufe.push(`zugStand ${p.nummer}`)
      const s = o.stand?.[p.nummer]
      if (s instanceof Error) throw s
      return { ...p, ...s }
    },
    checksVon: (n) => {
      log.aufrufe.push(`checksVon ${n}`)
      const c = o.checks?.[n]
      if (c instanceof Error) throw c
      return c ?? []
    },
    vorgaenger: () => [],
    unionNachziehen: (p, trocken) => {
      log.aufrufe.push(`nachziehen ${p.nummer} union`)
      return { art: trocken ? 'trocken' : 'nachgezogen', neu: NEU, unionDateien: [] }
    },
  }
}
const nachzuege = (w) => w.log.aufrufe.filter((a) => a.startsWith('nachziehen'))
{
  const w = welt([pr(11, { hinterZug: 1 }), pr(12, { hinterZug: 4 }), pr(13, { hinterZug: 2 })])
  const r = lauf(w)
  pruefe('lauf: drei PRs hinter zug -> kein Merge, genau ein Nachzug (der erste)', r.gemergt.length === 0 && nachzuege(w).join() === `nachziehen 11 ${KOPF}`, w.log)
  pruefe('lauf: der Nachzug steht im Protokoll', w.log.zeilen.some((z) => z.startsWith(`NACHGEZOGEN #11: Kopf ${KOPF.slice(0, 9)} -> ${NEU.slice(0, 9)}`)), w.log.zeilen)
  pruefe('lauf: die übrigen warten mit Grund', [12, 13].every((n) => w.log.zeilen.some((z) => z.startsWith(`ÜBERSPRUNGEN #${n}: ${HINTER_ZUG}`) && z.endsWith('Nachzug je Lauf nur für den nächsten Kandidaten (#11)'))), w.log.zeilen)
  pruefe('lauf: kein nachrechnen für PRs hinter zug', !w.log.aufrufe.some((a) => a.startsWith('nachrechnen')), w.log.aufrufe)
}
{
  const w = welt([pr(11, { hinterZug: 1 }), pr(12)])
  const r = lauf(w)
  pruefe('lauf: aktueller PR wird gemergt, der hintere danach nachgezogen (Nachzug enthält den Merge)', r.gemergt.join() === '12' && w.log.aufrufe.join() === `nachrechnen 12,merge 12,nachziehen 11 ${KOPF}`, w.log.aufrufe)
}
{
  const w = welt([pr(11), pr(12)], { nachrechnen: { 11: { exit: 6, text: 'PR 11: Sammelzug: nicht frei – Kopf enthält die zug-Spitze nicht (1 Commits dahinter)' } } })
  const r = lauf(w)
  pruefe('lauf: nachrechnen Exit 6 (zug inzwischen weiter) -> kein Merge, Nachzug nach der Runde', r.gemergt.join() === '12' && w.log.aufrufe.join() === `nachrechnen 11,nachrechnen 12,merge 12,nachziehen 11 ${KOPF}`, w.log.aufrufe)
  pruefe('lauf: Exit 6 schreibt keine ÜBERSPRUNGEN-Zeile für den Nachgezogenen', !w.log.zeilen.some((z) => z.startsWith('ÜBERSPRUNGEN #11')), w.log.zeilen)
}
{
  const sechs = (n) => ({ exit: 6, text: `PR ${n}: Sammelzug: nicht frei – Kopf enthält die zug-Spitze nicht (1 Commits dahinter)` })
  const w = welt([pr(11), pr(12)], { nachrechnen: { 11: sechs(11), 12: sechs(12) } })
  lauf(w)
  pruefe('lauf: zwei Mal Exit 6 -> erster nachgezogen, zweiter wartet mit dem Text aus dem Nachrechnen', nachzuege(w).join() === `nachziehen 11 ${KOPF}` && w.log.zeilen.includes('ÜBERSPRUNGEN #12: nachrechnen Exit 6: PR 12: Sammelzug: nicht frei – Kopf enthält die zug-Spitze nicht (1 Commits dahinter); Nachzug je Lauf nur für den nächsten Kandidaten (#11)'), w.log.zeilen)
}
{
  const w = welt([pr(11, { hinterZug: 1 })])
  lauf(w, { trocken: true })
  pruefe('lauf: Trockenlauf zieht nicht nach und sagt es', nachzuege(w).length === 0 && w.log.zeilen.some((z) => z.startsWith('WÜRDE NACHZIEHEN #11')), w.log.zeilen)
}
{
  const w = welt([pr(11, { hinterZug: 1 })], { nachzug: { 11: null } })
  lauf(w)
  pruefe('lauf: update-branch abgewiesen -> ÜBERSPRUNGEN mit beiden Gründen', w.log.zeilen.some((z) => z.startsWith(`ÜBERSPRUNGEN #11: ${HINTER_ZUG}`) && z.includes('update-branch abgewiesen')), w.log.zeilen)
}
{
  const w = welt([pr(11, { hinterZug: null })])
  lauf(w)
  pruefe('lauf: zug-Stand unlesbar -> ÜBERSPRUNGEN, kein Nachzug', nachzuege(w).length === 0 && w.log.zeilen.some((z) => z.startsWith('ÜBERSPRUNGEN #11: zug-Stand am Kopf unlesbar')), w.log.zeilen)
}

// --- zugNachzug direkt ------------------------------------------------------------------------------------------------------------------
{
  const w = welt([])
  zugNachzug(w, { hinterZug: [], nachzuege: 0, trocken: false })
  pruefe('zugNachzug: niemand wartet -> kein Nachzug, keine Zeile', w.log.aufrufe.length === 0 && w.log.zeilen.length === 0, w.log)
  const z = { hinterZug: [{ pr: pr(21), grund: `${HINTER_ZUG} (1 Commits dahinter)` }, { pr: pr(22), grund: `${HINTER_ZUG} (2 Commits dahinter)` }], nachzuege: 0, trocken: false }
  const v = welt([])
  zugNachzug(v, z)
  pruefe('zugNachzug: erster nachgezogen, zweiter wartet, Riegelzähler +1', v.log.aufrufe.join() === `nachziehen 21 ${KOPF}` && z.nachzuege === 1 && v.log.zeilen.at(-1) === `ÜBERSPRUNGEN #22: ${HINTER_ZUG} (2 Commits dahinter); Nachzug je Lauf nur für den nächsten Kandidaten (#21)`, v.log)
  const r = welt([], { nachzug: { 21: null } })
  zugNachzug(r, { hinterZug: [z.hinterZug[0]], nachzuege: 0, trocken: false })
  pruefe('zugNachzug: abgewiesen -> Zeile mit Tor-Grund und Abweisung', r.log.zeilen.join() === `ÜBERSPRUNGEN #21: ${HINTER_ZUG} (1 Commits dahinter); PR hinter der Basis, update-branch abgewiesen (nicht nachziehbar)`, r.log)
}

// --- Auftrag C (07.12.2026): ein Nachzug je Lauf auf zug, keiner bei Kandidat unterwegs oder laufender Fahrt-Kette ----------------
{
  // Punkt 1: update-branch und Union teilen sich EINEN Nachzug; der erste in der Merge-Reihenfolge (hier der DIRTY-PR, älter)
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY' }), pr(42, { hinterZug: 1 }), pr(43, { mergeStateStatus: 'DIRTY' })])
  lauf(w)
  pruefe('C1: DIRTY und hinter zug zusammen -> genau ein Nachzug, der älteste (#41 per Union)', nachzuege(w).join() === 'nachziehen 41 union', w.log)
  pruefe('C1: PRs der Nachzug-Liste werden nicht auf „unterwegs“ abgefragt', !w.log.aufrufe.some((a) => a.startsWith('zugStand')), w.log.aufrufe)
  pruefe('C1: der update-branch-Kandidat wartet mit Grund', w.log.zeilen.includes(`ÜBERSPRUNGEN #42: ${HINTER_ZUG} (1 Commits dahinter): zug nachziehen, dann Kette und Urteil am neuen Kopf; Nachzug je Lauf nur für den nächsten Kandidaten (#41)`), w.log.zeilen)
  pruefe('C1: der zweite DIRTY-PR wartet mit Grund', w.log.zeilen.includes(`NACHZUG RIEGEL #43 Kopf ${KOPF.slice(0, 9)}: Mergestatus DIRTY, auf zug höchstens ein Nachzug je Lauf (#41), kommt im nächsten Lauf dran`), w.log.zeilen)
  const v = welt([pr(44, { hinterZug: 1 }), pr(45, { mergeStateStatus: 'DIRTY' })])
  lauf(v)
  pruefe('C1: hinter zug älter -> update-branch, Union wartet', nachzuege(v).join() === `nachziehen 44 ${KOPF}` && v.log.zeilen.some((z) => z.startsWith('NACHZUG RIEGEL #45') && z.includes('(#44)')), v.log)
  // Roter Bestandsbau: der PR, der ihn beheben will, kommt auch beim Nachzug zuerst (Merge-Reihenfolge)
  const r = welt([pr(46, { hinterZug: 1 }), pr(47, { mergeStateStatus: 'DIRTY', beschreibung: 'Behebt den roten Bestandsbau' })], { bestandRot: true })
  lauf(r)
  pruefe('C1: Bestandsbau rot -> Vorrang-PR zuerst nachgezogen', nachzuege(r).join() === 'nachziehen 47 union', r.log)
  const g = welt([pr(46, { hinterZug: 1 }), pr(47, { mergeStateStatus: 'DIRTY', beschreibung: 'Behebt den roten Bestandsbau' })])
  lauf(g)
  pruefe('C1: Bestandsbau grün -> Vorrang-Zeile zählt nicht, der ältere zuerst', nachzuege(g).join() === `nachziehen 46 ${KOPF}`, g.log)
}
// Punkt 2: Kandidat unterwegs. #15 war abgenommen (ok zum alten Kopf), hat die zug-Spitze im neuen Kopf und wartet; die Liste weist ihn vorab ab (UNSTABLE)
const altesOk = { ...urteil, body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**` }
const unterwegsPr = (o = {}) => pr(15, { kopf: NEU, mergeStateStatus: 'UNSTABLE', ...o })
const unterwegsStand = (o = {}) => ({ kommentare: [altesOk], checks: [kette('', 'IN_PROGRESS')], hinterZug: 0, ...o })
{
  const w = welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: unterwegsStand() } })
  lauf(w)
  pruefe('C2: Kandidat unterwegs (Kette läuft) -> kein Nachzug', nachzuege(w).length === 0, w.log)
  pruefe('C2: Zeile NACHZUG WARTET #11: Kandidat #15 unterwegs', w.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 unterwegs (wartet auf die Prüfkette)'), w.log.zeilen)
}
{
  const w = welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: unterwegsStand({ checks: [kette('SUCCESS')] }) } })
  lauf(w)
  pruefe('C2: Kette grün, Urteil zum Kopf fehlt -> unterwegs', nachzuege(w).length === 0 && w.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 unterwegs (wartet auf das Prüfer-Urteil)'), w.log.zeilen)
}
{
  const w = welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: unterwegsStand({ checks: [] }) } })
  lauf(w)
  pruefe('C2: Kette noch nicht gestartet -> unterwegs', nachzuege(w).length === 0 && w.log.zeilen.some((z) => z.startsWith('NACHZUG WARTET #11: Kandidat #15 unterwegs')), w.log.zeilen)
}
{
  const aendern = { ...urteil, at: '2026-12-07T11:00:00Z', body: `**Prüfer-Review** für ${NEU.slice(0, 9)} - Urteil: **aendern**` }
  const okNeu = { ...urteil, at: '2026-12-07T11:00:00Z', body: `**Prüfer-Review** für ${NEU.slice(0, 9)} - Urteil: **ok**` }
  const faelle = [
    ['Kette rot', unterwegsStand({ checks: [kette('FAILURE')] })],
    ['Kette abgebrochen', unterwegsStand({ checks: [kette('CANCELLED')] })],
    ['Kette übersprungen', unterwegsStand({ checks: [kette('SKIPPED')] })],
    ['Urteil aendern zum Kopf', unterwegsStand({ kommentare: [altesOk, aendern] })],
    ['Kette grün und ok zum Kopf', unterwegsStand({ checks: [kette('SUCCESS')], kommentare: [altesOk, okNeu] })],
    ['1 Commit hinter zug', unterwegsStand({ hinterZug: 1 })],
    ['nie abgenommen (PR im Bau)', unterwegsStand({ kommentare: [] })],
  ]
  for (const [name, stand] of faelle) {
    const w = welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: stand } })
    lauf(w)
    pruefe(`C2: ${name} -> nicht unterwegs, Nachzug für #11`, nachzuege(w).join() === `nachziehen 11 ${KOPF}` && !w.log.zeilen.some((z) => z.startsWith('NACHZUG WARTET')), w.log)
  }
  for (const p of [unterwegsPr({ entwurf: true }), unterwegsPr({ zweig: 'daten/x' }), unterwegsPr({ basis: 'main' }), unterwegsPr({ zugAktiv: false })]) {
    const w = welt([pr(11, { hinterZug: 1 }), p], { stand: { 15: unterwegsStand() } })
    lauf(w)
    pruefe(`C2: Entwurf, Daten-PR, Basis main, Schalter aus zählen nie (${p.zweig}/${p.basis}/${p.entwurf}/${p.zugAktiv})`, nachzuege(w).length === 1 && !w.log.aufrufe.includes('zugStand 15'), w.log)
  }
}
{
  const w = welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: unterwegsStand({ hinterZug: null }) } })
  lauf(w)
  pruefe('C2: zug-Stand des Kandidaten unlesbar -> wartet (fail closed)', nachzuege(w).length === 0 && w.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 vielleicht unterwegs, zug-Stand am Kopf unlesbar'), w.log.zeilen)
  const v = welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: new Error('HTTP 502: kaputt\nmehr') } })
  lauf(v)
  pruefe('C2: Abruf scheitert -> wartet mit erster Fehlerzeile', nachzuege(v).length === 0 && v.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 vielleicht unterwegs, Stand unlesbar (HTTP 502: kaputt)'), v.log.zeilen)
}
{
  // Gelesener Kandidat (Liste ließ ihn durch, Kette läuft): Details aus der Merge-Runde, kein zweiter Abruf
  // #14 (älter, ungelesen) steht vor #16 in der Liste; gelesene kommen zuerst dran, #14 wird gar nicht abgefragt
  const w = welt([pr(11, { hinterZug: 1 }), pr(14, { mergeStateStatus: 'UNSTABLE' }), pr(16, { kopf: NEU, kommentare: [altesOk], checks: [kette('', 'IN_PROGRESS')] })])
  lauf(w)
  pruefe('C2: gelesener Kandidat unterwegs -> wartet, ohne zugStand-Abruf', nachzuege(w).length === 0 && w.log.zeilen.some((z) => z.startsWith('NACHZUG WARTET #11: Kandidat #16 unterwegs')) && !w.log.aufrufe.some((a) => a.startsWith('zugStand')), w.log)
}
{
  // Nach einem Merge in diesem Lauf enthält kein offener PR die neue Spitze: kein Abruf, Nachzug läuft
  const w = welt([pr(11, { hinterZug: 1 }), pr(12), unterwegsPr()], { stand: { 15: unterwegsStand() } })
  lauf(w)
  pruefe('C2: nach einem Merge im Lauf -> Nachzug ohne Unterwegs-Prüfung', w.log.aufrufe.join() === `nachrechnen 12,merge 12,nachziehen 11 ${KOPF}`, w.log.aufrufe)
}
{
  // Union-Nachzug wartet ebenso
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY' }), unterwegsPr()], { stand: { 15: unterwegsStand() } })
  lauf(w)
  pruefe('C2: DIRTY-PR wartet auch auf den Kandidaten unterwegs', nachzuege(w).length === 0 && w.log.zeilen.includes('NACHZUG WARTET #41: Kandidat #15 unterwegs (wartet auf die Prüfkette)'), w.log.zeilen)
}
// Punkt 3: Fahrt-PR (zug-fahrt -> main) mit laufender Prüfkette
const fahrt = (o = {}) => pr(90, { zweig: 'zug-fahrt', basis: 'main', ...o })
{
  const w = welt([pr(11, { hinterZug: 1 }), fahrt()], { checks: { 90: [kette('', 'QUEUED')] } })
  lauf(w)
  pruefe('C3: Fahrt-Kette wartet -> kein Nachzug auf zug', nachzuege(w).length === 0 && w.log.zeilen.includes('NACHZUG WARTET #11: Fahrt-PR #90: „PR-Prüfkette“ läuft oder wartet'), w.log.zeilen)
  const v = welt([pr(11, { hinterZug: 1 }), fahrt()], { checks: { 90: [kette('', 'IN_PROGRESS')] } })
  lauf(v)
  pruefe('C3: Fahrt-Kette läuft -> kein Nachzug auf zug', nachzuege(v).length === 0, v.log.zeilen)
  const n = welt([pr(11, { hinterZug: 1 }), fahrt()])
  lauf(n)
  pruefe('C3: Fahrt-PR ohne Kette (gerade geöffnet) -> wartet', nachzuege(n).length === 0 && n.log.zeilen.includes('NACHZUG WARTET #11: Fahrt-PR #90: „PR-Prüfkette“ noch nicht gestartet'), n.log.zeilen)
  const f = welt([pr(11, { hinterZug: 1 }), fahrt()], { checks: { 90: new Error('HTTP 502') } })
  lauf(f)
  pruefe('C3: Fahrt-Kette unlesbar -> wartet', nachzuege(f).length === 0 && f.log.zeilen.includes('NACHZUG WARTET #11: Fahrt-PR #90: Prüfkette unlesbar (HTTP 502)'), f.log.zeilen)
  for (const fertig of ['SUCCESS', 'FAILURE']) {
    const g = welt([pr(11, { hinterZug: 1 }), fahrt()], { checks: { 90: [kette(fertig)] } })
    lauf(g)
    pruefe(`C3: Fahrt-Kette fertig (${fertig}) -> Nachzug`, nachzuege(g).join() === `nachziehen 11 ${KOPF}`, g.log)
  }
  const m = welt([pr(11, { hinterZug: 1 }), fahrt({ basis: 'zug' })], { checks: { 90: [kette('', 'IN_PROGRESS')] } })
  lauf(m)
  pruefe('C3: Zweig zug-fahrt mit anderer Basis ist kein Fahrt-PR', !m.log.aufrufe.includes('checksVon 90'), m.log)
  const ohne = welt([pr(11, { hinterZug: 1 })], { checks: { 90: [kette('', 'IN_PROGRESS')] } })
  lauf(ohne)
  pruefe('C3: kein Fahrt-PR offen -> kein Abruf, Nachzug', nachzuege(ohne).length === 1 && !ohne.log.aufrufe.some((a) => a.startsWith('checksVon')), ohne.log)
}
{
  // Basis main bleibt wie sie ist: DIRTY-Ausnahme-PRs auf main warten weder auf Fahrt noch auf Kandidaten
  const aufMain = (n) => pr(n, { basis: 'main', labels: ['ausnahme'], reviewDecision: 'APPROVED', mergeStateStatus: 'DIRTY' })
  const w = welt([aufMain(51), aufMain(52), fahrt(), unterwegsPr()], { checks: { 90: [kette('', 'IN_PROGRESS')] }, stand: { 15: unterwegsStand() } })
  lauf(w)
  pruefe('C: main-PRs unberührt (zwei Union-Nachzüge, keine Sperre)', nachzuege(w).join() === 'nachziehen 51 union,nachziehen 52 union' && !w.log.zeilen.some((z) => z.startsWith('NACHZUG WARTET')), w.log)
  // Schalter aus: Basis zug wie vorher (kein Sammelzug-Riegel)
  const aus = (n) => pr(n, { zugAktiv: false, reviewDecision: 'APPROVED', mergeStateStatus: 'DIRTY' })
  const s = welt([aus(53), aus(54), fahrt()], { checks: { 90: [kette('', 'IN_PROGRESS')] } })
  lauf(s)
  pruefe('C: Schalter aus -> zwei Union-Nachzüge auf zug, keine Sperre', nachzuege(s).join() === 'nachziehen 53 union,nachziehen 54 union' && !s.log.zeilen.some((z) => z.startsWith('NACHZUG WARTET')), s.log)
}

// --- Welt: hinterZugFeld --------------------------------------------------------------------------------------------------------------
{
  const gefragt = []
  const gh = (a) => {
    gefragt.push(a.join(' '))
    return '5\n'
  }
  pruefe('hinterZugFeld: zug bei Schalter an -> behind_by über compare', hinterZugFeld(gh, 'o/r', pr(1)).hinterZug === 5 && gefragt.join() === `api repos/o/r/compare/zug...${KOPF} --jq .behind_by`, gefragt)
  pruefe('hinterZugFeld: Abruffehler -> null (unlesbar)', hinterZugFeld(() => { throw new Error('HTTP 502') }, 'o/r', pr(1)).hinterZug === null)
  const vorher = gefragt.length
  const leer = [hinterZugFeld(gh, 'o/r', pr(1, { basis: 'main' })), hinterZugFeld(gh, 'o/r', pr(1, { zugAktiv: false }))]
  pruefe('hinterZugFeld: main oder Schalter aus -> kein Feld, kein Abruf', leer.every((f) => !('hinterZug' in f)) && gefragt.length === vorher)
}
{
  // Verdrahtung in der echten Welt: details liest Stufe und zug-Stand (Repo-Pfad, Kopf) für einen zug-PR
  const aufrufe = []
  const gh = (args) => {
    const j = args.join(' ')
    aufrufe.push(j)
    if (j.includes('/files')) return 'tools/a.mjs\n'
    if (j.includes('/comments')) return ''
    if (j.includes('statusCheckRollup')) return JSON.stringify([kette('SUCCESS')])
    if (j === `api repos/o/r/compare/zug...${KOPF} --jq .behind_by`) return '3\n'
    throw new Error(`unbekannt: ${j}`)
  }
  const w = echteWelt({ gh, stufeAus: (args) => (args.at(-1) === '31' ? '{"stufe":0}' : '{"stufe":1}'), repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  const d = w.details(pr(31, { checks: undefined, kommentare: undefined, hinterZug: undefined }))
  pruefe('echteWelt details: zug-Stand aus compare und Stufe aus pr-stufe', d.hinterZug === 3 && d.stufe === 0 && aufrufe.includes(`api repos/o/r/compare/zug...${KOPF} --jq .behind_by`), { d: { h: d.hinterZug, s: d.stufe }, aufrufe })
}

{
  // Verdrahtung zugStand (Auftrag C): Kommentare zuerst; Kette und zug-Stand nur, wenn der PR schon abgenommen war
  const lauf2 = (kommentarZeilen) => {
    const aufrufe = []
    const gh = (args) => {
      const j = args.join(' ')
      aufrufe.push(j)
      if (j.includes('/comments')) return kommentarZeilen
      if (j.includes('statusCheckRollup')) return JSON.stringify([kette('', 'IN_PROGRESS')])
      if (j === `api repos/o/r/compare/zug...${KOPF} --jq .behind_by`) return '0\n'
      throw new Error(`unbekannt: ${j}`)
    }
    const w = echteWelt({ gh, repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
    return { s: w.zugStand(pr(32, { checks: undefined, kommentare: undefined, hinterZug: undefined })), aufrufe }
  }
  const frisch = lauf2('')
  pruefe('echteWelt zugStand: nie abgenommen -> nur die Kommentare (1 Abruf)', frisch.aufrufe.length === 1 && frisch.s.kommentare.length === 0 && frisch.s.hinterZug === undefined, frisch)
  const ab = lauf2(`${JSON.stringify(altesOk)}\n`)
  pruefe('echteWelt zugStand: abgenommen -> Kette und zug-Stand dazu (3 Abrufe)', ab.aufrufe.length === 3 && ab.s.hinterZug === 0 && ab.s.checks.length === 1 && unterwegs(ab.s).art === 'ja', ab)
}
{
  const nachtrag = { login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-07T10:00:00Z', body: `## Nachtrag (Abnahme Dirigent) — Kopf ${KOPF.slice(0, 9)}` }
  pruefe('warAbgenommen: Nachtrag des Inhabers zählt', warAbgenommen([nachtrag]) === true)
  pruefe('warAbgenommen: Nachtrag eines anderen oder ohne OWNER zählt nicht', warAbgenommen([{ ...nachtrag, login: 'x' }]) === false && warAbgenommen([{ ...nachtrag, assoc: 'MEMBER' }]) === false)
  pruefe('warAbgenommen: Urteil aendern zählt nicht, ok-Text eines anderen Nutzers nicht', warAbgenommen([{ ...altesOk, body: altesOk.body.replace('**ok**', '**aendern**') }]) === false && warAbgenommen([{ ...altesOk, login: 'jemand' }]) === false)
  pruefe('warAbgenommen: „ok, Checks rot“ zählt nicht', warAbgenommen([{ ...altesOk, body: altesOk.body.replace('**ok**', '**ok, Checks rot**') }]) === false)
  pruefe('unterwegs: Nachtrag als Abnahme, Kette läuft -> ja', unterwegs({ kopf: NEU, kommentare: [nachtrag], checks: [kette('', 'IN_PROGRESS')], hinterZug: 0 }).art === 'ja')
  pruefe('unterwegs: anderer Check rot, Prüfkette läuft -> nein', unterwegs({ kopf: NEU, kommentare: [altesOk], checks: [kette('', 'IN_PROGRESS'), { __typename: 'CheckRun', name: 'Kette – Logik', workflowName: 'PR-Prüfung', status: 'COMPLETED', conclusion: 'FAILURE', startedAt: '2026-12-07T10:00:00Z' }], hinterZug: 0 }).art === 'nein')
  pruefe('fahrtWartetGrund: fertig null, läuft Text', fahrtWartetGrund([kette('SUCCESS')]) === null && fahrtWartetGrund([kette('SUCCESS'), { ...kette('', 'IN_PROGRESS'), startedAt: '2026-12-07T11:00:00Z' }]) === '„PR-Prüfkette“ läuft oder wartet')
}

console.log(fehler === 0 ? `nacht-merger-zugtor.test: ${anzahl} Fälle grün` : `nacht-merger-zugtor.test: ${fehler} von ${anzahl} rot`)
process.exit(fehler === 0 ? 0 : 1)
