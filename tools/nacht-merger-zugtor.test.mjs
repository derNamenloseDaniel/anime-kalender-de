/**
 * Test zum Tor am PR nach zug (Daniel 07.12.2026: „in zug darf nur gemerged werden, wenn alles grün ist“; Auftrag A): je Torbedingung ein Fall an
 * beiden Toren, Handweg (`pr-nachrechnen` → `zugSperre`, Exit 5/6) und Nacht-Merger (`kandidat`, `lauf` mit Nachzug je Lauf, `hinterZugFeld`).
 * Auftrag C (07.12.2026, Fälle C1–C3): ein Nachzug je Lauf auf zug für update-branch und Union zusammen, keiner bei Kandidat unterwegs oder laufender Fahrt-Kette.
 * Erwartete Werte stehen fest im Test; Attrappen statt gh, kein Netz, kein echter Bestand.
 */
import { lauf, zugNachzug } from './nacht-merger.mjs'
import { echteWelt, hinterZugFeld, ketteFehltStandVon, neuAnstossenVon } from './nacht-merger-welt.mjs'
import { HINTER_ZUG, fahrtWartetGrund, kandidat, ketteErfolgGrund, ketteFehltUrteil, nurHinterZug, unterwegs, warAbgenommen } from './nacht-merger-wahl.mjs'
import { main as nachrechnenMain } from './pr-nachrechnen.mjs'
import { COMPARE_DATEIEN_MAX, EXIT_HINTER_ZUG, EXIT_ZUG_SPERRE, ZUG_ABSTAND_JQ, zugAbstandVon, zugPfadeSeit, zugStandAmKopf } from './pr-nachrechnen-zug.mjs'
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
const COMPARE = `api repos/{owner}/{repo}/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}`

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
  pruefe('Handweg: enthält zug-Spitze, Kette SUCCESS, ok -> Exit 0', r.code === 0 && /frei \(Kette grün, Prüfer-ok, zug-Spitze enthalten oder keine Überschneidung\)$/.test(r.text) && r.aufrufe.includes(COMPARE), r)
}
{
  // Anlass PR 6255: Kopf ohne die zug-Spitze ging mit Exit 0 durch
  const r = handweg(ZUG_PR, '1\n')
  pruefe('Handweg: 1 Commit hinter zug, sonst frei -> Exit 6 mit Grund', r.code === 6 && r.text === `PR 7: Sammelzug: nicht frei – ${HINTER_ZUG} (1 Commits dahinter, Überschneidung unlesbar): zug nachziehen, dann Kette und Urteil am neuen Kopf`, r)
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
pruefe('zugAbstandVon: Zahl aus behind_by, Pfad mit Repo, ohne Basis keine Dateiliste', JSON.stringify(zugAbstandVon((a) => (a.join(' ') === `api repos/o/r/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}` ? '12\n' : 'x'), 'o/r', KOPF)) === JSON.stringify({ hinter: 12, basis: null, pfade: null }))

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
    jetzt: () => o.jetzt ?? 1000,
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
    zugTests: () => ({ art: 'frei', zeilen: [] }),
    bauCommittet: () => o.bau === true,
    bestandRot: () => o.bestandRot === true,
    merge: (p) => log.aufrufe.push(`merge ${p.nummer}`),
    markiere: () => {},
    pruefungLaeuft: () => false,
    prueferLaeufe: () => [],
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
    // Hier nie ein Kettenlauf am Kopf; die Fälle mit Lauf stehen in nacht-merger-laufende-kette.test.mjs
    ketteLaeufe: () => [],
    // Nachbesserung C (07.12.2026): `o.fehlt[n]` = { kopfZeit, angestossen } (Error wird geworfen), `o.anstoss[n]` = Error beim Neuanstoß
    ketteFehltStand: (p) => {
      log.aufrufe.push(`ketteFehltStand ${p.nummer}`)
      const s = o.fehlt?.[p.nummer]
      if (s instanceof Error) throw s
      return s ?? {}
    },
    neuAnstossen: (n) => {
      log.aufrufe.push(`neuAnstossen ${n}`)
      if (o.anstoss?.[n] instanceof Error) throw o.anstoss[n]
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
  pruefe('C1: der update-branch-Kandidat wartet mit Grund', w.log.zeilen.includes(`ÜBERSPRUNGEN #42: ${HINTER_ZUG} (1 Commits dahinter, Überschneidung unlesbar): zug nachziehen, dann Kette und Urteil am neuen Kopf; Nachzug je Lauf nur für den nächsten Kandidaten (#41)`), w.log.zeilen)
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
// Feste Uhr der Nachbesserung: 07.12.2026 19:45Z; `vor(m)` = ISO-Zeit m Minuten davor
const T0 = Date.parse('2026-12-07T19:45:00Z')
const vor = (m) => new Date(T0 - m * 60_000).toISOString()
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
  // Seit der Nachbesserung (07.12.2026) nur, solange der Kopf jünger als 15 min ist (Fälle N1–N3 unten)
  const w = welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: unterwegsStand({ checks: [] }) }, jetzt: T0, fehlt: { 15: { kopfZeit: vor(1) } } })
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

// --- Nachbesserung C (07.12.2026): Fristen für „unterwegs“ ------------------------------------------------------------------------
// Anlass: PR 6219 um 19:15:11Z per Union nachgezogen (1d886a88f -> 429a72a47), am neuen Kopf entstand nie ein Lauf „PR-Prüfkette“
// (auch nicht nach Schließen/Wiederöffnen um 19:27Z). Ohne Frist bliebe 6219 für immer unterwegs: kein PR käme mehr nach zug.
const ohneKette = (fehlt, o = {}) => welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: unterwegsStand({ checks: [] }) }, jetzt: T0, fehlt: { 15: fehlt }, ...o })
const kopfKurz = NEU.slice(0, 9)
{
  // N1: Kette fehlt, Kopf jünger als 15 min -> unterwegs, kein Neuanstoß
  const w = ohneKette({ kopfZeit: vor(14) })
  lauf(w)
  pruefe('N1: Kette fehlt, Kopf 14 min alt -> wartet, kein Neuanstoß', nachzuege(w).length === 0 && !w.log.aufrufe.some((a) => a.startsWith('neuAnstossen')) && w.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 unterwegs (Prüfkette fehlt, Kopf jünger als 15 min)'), w.log)
}
{
  // N1: Kette läuft -> der Kopf-Stand wird gar nicht erst gelesen
  const w = welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: unterwegsStand() }, jetzt: T0 })
  lauf(w)
  pruefe('N1: Kette läuft -> kein ketteFehltStand-Abruf', nachzuege(w).length === 0 && !w.log.aufrufe.some((a) => a.startsWith('ketteFehltStand')), w.log)
}
{
  // N2a: Kette fehlt seit 16 min, nie angestoßen -> einmal neu anstoßen, wartet weiter
  const w = ohneKette({ kopfZeit: vor(16), angestossen: null })
  lauf(w)
  pruefe('N2: Kette fehlt nach 16 min -> neu angestoßen, Zeile KETTE FEHLT', w.log.aufrufe.filter((a) => a.startsWith('neuAnstossen')).join() === 'neuAnstossen 15' && w.log.zeilen.includes(`KETTE FEHLT #15 Kopf ${kopfKurz}: neu angestoßen`), w.log)
  pruefe('N2: nach dem Neuanstoß wartet der Nachzug', nachzuege(w).length === 0 && w.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 unterwegs (Prüfkette fehlt, neu angestoßen)'), w.log.zeilen)
  // ein Wiederöffnen vor dem Nachzug-Commit zählt nicht als Neuanstoß dieses Kopfes
  const alt = ohneKette({ kopfZeit: vor(16), angestossen: vor(30) })
  lauf(alt)
  pruefe('N2: Wiederöffnen vor dem Kopf-Commit zählt nicht -> neu angestoßen', alt.log.aufrufe.includes('neuAnstossen 15'), alt.log)
  const t = ohneKette({ kopfZeit: vor(16) })
  lauf(t, { trocken: true })
  pruefe('N2: Trockenlauf stößt nicht an', !t.log.aufrufe.some((a) => a.startsWith('neuAnstossen')) && t.log.zeilen.includes(`KETTE FEHLT #15 Kopf ${kopfKurz}: wäre neu angestoßen (Trockenlauf)`), t.log)
  pruefe('N2: Trockenlauf wartet wie der echte Lauf', t.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 unterwegs (Prüfkette fehlt, neu angestoßen)'), t.log.zeilen)
  const f = ohneKette({ kopfZeit: vor(16) }, { anstoss: { 15: new Error('HTTP 502: weg\nmehr') } })
  lauf(f)
  pruefe('N2: Neuanstoß scheitert -> Zeile, wartet (fail closed)', nachzuege(f).length === 0 && f.log.zeilen.includes(`KETTE FEHLT #15 Kopf ${kopfKurz}: Neuanstoß gescheitert (HTTP 502: weg)`), f.log.zeilen)
  pruefe('N2: Neuanstoß scheitert -> Wartegrund nennt es', f.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 unterwegs (Prüfkette fehlt, Neuanstoß gescheitert)'), f.log.zeilen)
  const k = ohneKette({ kopfZeit: 'kaputt' })
  lauf(k)
  pruefe('N1: Kopf-Zeit unlesbar -> wartet mit Grund', nachzuege(k).length === 0 && k.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 vielleicht unterwegs, Commit-Zeit des Kopfes unlesbar'), k.log.zeilen)
  // scheitert der Anstoß immer (z. B. Token ohne Schreibrecht), endet „unterwegs“ 30 min nach dem Kopf-Commit; 29 min wartet noch
  const g = ohneKette({ kopfZeit: vor(30) }, { anstoss: { 15: new Error('HTTP 403: Resource not accessible') } })
  lauf(g)
  pruefe('N2: Neuanstoß scheitert, Kopf 30 min alt -> nicht mehr unterwegs, Nachzug für #11', nachzuege(g).join() === `nachziehen 11 ${KOPF}` && g.log.zeilen.includes(`KETTE FEHLT #15 Kopf ${kopfKurz}: Neuanstoß gescheitert (HTTP 403: Resource not accessible); KETTE FEHLT #15: nicht mehr unterwegs (Kopf älter als 30 min)`), g.log)
  const h = ohneKette({ kopfZeit: vor(29) }, { anstoss: { 15: new Error('HTTP 403') } })
  lauf(h)
  pruefe('N2: Neuanstoß scheitert, Kopf 29 min alt -> wartet', nachzuege(h).length === 0, h.log)
}
{
  // N2b: angestoßen vor 10 min -> wartet, kein zweiter Anstoß; vor 16 min -> nicht mehr unterwegs, #11 zieht nach, #15 bleibt unvermergt
  const w = ohneKette({ kopfZeit: vor(30), angestossen: vor(10) })
  lauf(w)
  pruefe('N2: angestoßen vor 10 min -> wartet ohne zweiten Anstoß', nachzuege(w).length === 0 && !w.log.aufrufe.some((a) => a.startsWith('neuAnstossen')) && w.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 unterwegs (Prüfkette fehlt, neu angestoßen vor weniger als 15 min)'), w.log)
  const v = ohneKette({ kopfZeit: vor(31), angestossen: vor(16) })
  lauf(v)
  pruefe('N2: 15 min nach dem Neuanstoß ohne Kette -> nicht mehr unterwegs, Nachzug für #11', nachzuege(v).join() === `nachziehen 11 ${KOPF}` && v.log.zeilen.includes(`KETTE FEHLT #15: nicht mehr unterwegs (keine Prüfkette am Kopf ${kopfKurz}, 15 min nach dem Neuanstoß)`), v.log)
  pruefe('N2: der hängende PR bleibt unvermergt und wird nicht erneut angestoßen', !v.log.aufrufe.some((a) => a === 'merge 15' || a.startsWith('neuAnstossen')), v.log.aufrufe)
  const u = ohneKette(new Error('HTTP 500: x'))
  lauf(u)
  pruefe('N2: Kopf-Stand unlesbar -> wartet (fail closed)', nachzuege(u).length === 0 && u.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 vielleicht unterwegs, Kopf-Stand unlesbar (HTTP 500: x)'), u.log.zeilen)
}
{
  // N3: Kette grün, Urteil fehlt seit über 60 min -> nicht mehr unterwegs
  const gruen = (m) => welt([pr(11, { hinterZug: 1 }), unterwegsPr()], { stand: { 15: unterwegsStand({ checks: [{ ...kette('SUCCESS'), completedAt: vor(m) }] }) }, jetzt: T0 })
  const w = gruen(61)
  lauf(w)
  pruefe('N3: Kette grün seit 61 min ohne Urteil -> nicht mehr unterwegs, Nachzug für #11', nachzuege(w).join() === `nachziehen 11 ${KOPF}` && w.log.zeilen.includes(`URTEIL FEHLT #15 Kopf ${kopfKurz}: Kette grün seit über 60 min, kein Prüfer-Urteil zum Kopf; nicht mehr unterwegs`), w.log)
  const v = gruen(59)
  lauf(v)
  pruefe('N3: Kette grün seit 59 min ohne Urteil -> wartet', nachzuege(v).length === 0 && v.log.zeilen.includes('NACHZUG WARTET #11: Kandidat #15 unterwegs (wartet auf das Prüfer-Urteil)'), v.log.zeilen)
}
{
  // Grenzen als reine Funktion (Sekunde vor und nach der Frist)
  const s = (sek) => new Date(T0 - sek * 1000).toISOString()
  const kf = (stand) => unterwegs({ kopf: NEU, nummer: 15, kommentare: [altesOk], checks: [], hinterZug: 0, ...stand }, T0)
  pruefe('Grenze: Kette fehlt ohne Kopf-Stand -> art fehlt', kf({}).art === 'fehlt', kf({}))
  pruefe('Grenze Kopf: 14:59 jung, 15:00 nicht mehr', ketteFehltUrteil({ kopfZeit: s(899) }, T0, 15, NEU).art === 'ja' && ketteFehltUrteil({ kopfZeit: s(900) }, T0, 15, NEU).art === 'anstossen')
  pruefe('Grenze Anstoß: 14:59 wartet, 15:00 nicht mehr unterwegs', ketteFehltUrteil({ kopfZeit: s(2000), angestossen: s(899) }, T0, 15, NEU).art === 'ja' && ketteFehltUrteil({ kopfZeit: s(2000), angestossen: s(900) }, T0, 15, NEU).art === 'nein')
  pruefe('Grenze Anstoß: Wiederöffnen genau zur Kopf-Zeit zählt', ketteFehltUrteil({ kopfZeit: s(2000), angestossen: s(2000) }, T0, 15, NEU).art === 'nein')
  pruefe('Kopf-Zeit unlesbar -> unklar', ketteFehltUrteil({ kopfZeit: 'x' }, T0, 15, NEU).art === 'unklar')
  pruefe('Kette fehlt nach dem Anstoß: Grund', ketteFehltUrteil({ kopfZeit: s(2000), angestossen: s(900) }, T0, 15, NEU).grund === 'Prüfkette fehlt nach dem Neuanstoß')
  const gr = (sek) => unterwegs({ kopf: NEU, nummer: 15, kommentare: [altesOk], checks: [{ ...kette('SUCCESS'), completedAt: s(sek) }], hinterZug: 0 }, T0).art
  pruefe('Grenze Urteil: 60:00 wartet, 60:01 nicht mehr', gr(3600) === 'ja' && gr(3601) === 'nein')
  const spaet = unterwegs({ kopf: NEU, nummer: 15, kommentare: [altesOk], checks: [{ ...kette('SUCCESS'), completedAt: s(3601) }], hinterZug: 0 }, T0)
  pruefe('Urteil fehlt: Grund', spaet.grund === 'Urteil fehlt seit über 60 min', spaet)
  const okNeuKopf = { ...urteil, at: '2026-12-07T11:00:00Z', body: `**Prüfer-Review** für ${NEU.slice(0, 9)} - Urteil: **ok**` }
  const da = unterwegs({ kopf: NEU, kommentare: [altesOk, okNeuKopf], checks: [kette('SUCCESS')], hinterZug: 0 }, T0)
  pruefe('Kette grün, Urteil zum Kopf da: Grund', da.art === 'nein' && da.grund === 'Kette grün, Urteil zum Kopf da', da)
  pruefe('Urteil: Ende unlesbar oder ohne Uhr -> wartet wie bisher', unterwegs({ kopf: NEU, kommentare: [altesOk], checks: [kette('SUCCESS')], hinterZug: 0 }, T0).art === 'ja' && unterwegs({ kopf: NEU, kommentare: [altesOk], checks: [{ ...kette('SUCCESS'), completedAt: s(9999) }], hinterZug: 0 }).art === 'ja')
}

// --- Welt: hinterZugFeld --------------------------------------------------------------------------------------------------------------
{
  const gefragt = []
  const gh = (a) => {
    gefragt.push(a.join(' '))
    return '5\n'
  }
  pruefe('hinterZugFeld: zug bei Schalter an -> behind_by über compare', hinterZugFeld(gh, 'o/r', pr(1)).hinterZug === 5 && gefragt.join() === `api repos/o/r/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}`, gefragt)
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
    if (j === `api repos/o/r/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}`) return '3\n'
    throw new Error(`unbekannt: ${j}`)
  }
  const w = echteWelt({ gh, stufeAus: (args) => (args.at(-1) === '31' ? '{"stufe":0}' : '{"stufe":1}'), repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  const d = w.details(pr(31, { checks: undefined, kommentare: undefined, hinterZug: undefined }))
  pruefe('echteWelt details: zug-Stand aus compare und Stufe aus pr-stufe', d.hinterZug === 3 && d.stufe === 0 && aufrufe.includes(`api repos/o/r/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}`), { d: { h: d.hinterZug, s: d.stufe }, aufrufe })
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
      if (j === `api repos/o/r/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}`) return '0\n'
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
{
  // Verdrahtung der Nachbesserung in der echten Welt: Kopf-Zeit und jüngstes Wiederöffnen (2 Abrufe), Neuanstoß = schließen, öffnen
  const aufrufe = []
  const gh = (args) => {
    const j = args.join(' ')
    aufrufe.push(j)
    if (j === `api repos/o/r/commits/${NEU} --jq .commit.committer.date`) return '2026-12-07T19:15:11Z\n'
    if (j.startsWith('api repos/o/r/issues/6219/events?per_page=100 --paginate --jq')) return '2026-12-07T19:27:40Z\n2026-12-01T08:00:00Z\n'
    throw new Error(`unbekannt: ${j}`)
  }
  const s = ketteFehltStandVon(gh, 'o/r', { nummer: 6219, kopf: NEU })
  pruefe('ketteFehltStandVon: Kopf-Zeit und jüngstes Wiederöffnen', s.kopfZeit === '2026-12-07T19:15:11Z' && s.angestossen === '2026-12-07T19:27:40Z' && aufrufe.length === 2 && aufrufe[1].includes('select(.event == "reopened")'), { s, aufrufe })
  const nie = ketteFehltStandVon((a) => (a.join(' ').includes('/events') ? '' : '2026-12-07T19:15:11Z'), 'o/r', { nummer: 1, kopf: NEU })
  pruefe('ketteFehltStandVon: nie wiedergeöffnet -> leer', nie.angestossen === '', nie)
  // Anlassfall 6219 mit den echten Zeiten: 19:45 wartet (Anstoß 19:27 jünger als 15 min), 19:43 nicht mehr
  pruefe('Anlass 6219: 19:40Z wartet, 19:43Z nicht mehr unterwegs', ketteFehltUrteil(s, Date.parse('2026-12-07T19:40:00Z'), 6219, NEU).art === 'ja' && ketteFehltUrteil(s, Date.parse('2026-12-07T19:43:00Z'), 6219, NEU).art === 'nein')
  const patch = []
  neuAnstossenVon((a) => patch.push(a.join(' ')), 'o/r', 6219)
  pruefe('neuAnstossenVon: erst schließen, dann öffnen, Kopf unberührt', patch.join('|') === 'api -X PATCH repos/o/r/pulls/6219 -f state=closed --jq .state|api -X PATCH repos/o/r/pulls/6219 -f state=open --jq .state', patch)
  let zaehler = 0
  const zweiter = []
  neuAnstossenVon((a) => {
    zweiter.push(a.at(-3))
    if (a.includes('state=open') && zaehler++ === 0) throw new Error('HTTP 502')
  }, 'o/r', 6219)
  pruefe('neuAnstossenVon: Öffnen scheitert einmal -> zweiter Versuch', zweiter.join() === 'state=closed,state=open,state=open', zweiter)
  let meldung = ''
  try {
    neuAnstossenVon((a) => {
      if (a.includes('state=open')) throw new Error('HTTP 502\nmehr')
    }, 'o/r', 6219)
  } catch (e) {
    meldung = e.message
  }
  pruefe('neuAnstossenVon: Öffnen scheitert zweimal -> Fehler „PR geschlossen“', meldung === 'PR geschlossen, Wiederöffnen gescheitert: HTTP 502', meldung)
  let geoeffnet = false
  let schliessFehler = ''
  try {
    neuAnstossenVon((a) => {
      if (a.includes('state=closed')) throw new Error('HTTP 403')
      geoeffnet = true
    }, 'o/r', 6219)
  } catch (e) {
    schliessFehler = e.message
  }
  pruefe('neuAnstossenVon: Schließen scheitert -> kein Öffnen, Fehler', geoeffnet === false && schliessFehler === 'HTTP 403', schliessFehler)
  const echt = []
  const w = echteWelt({
    gh: (a) => {
      const j = a.join(' ')
      echt.push(j)
      if (j === `api repos/o/r/commits/${NEU} --jq .commit.committer.date`) return '2026-12-07T19:15:11Z'
      if (j.startsWith('api repos/o/r/issues/6219/events?')) return '2026-12-07T19:27:40Z\n'
      if (j.startsWith('api -X PATCH repos/o/r/pulls/6219 ')) return 'open'
      throw new Error(`unbekannt: ${j}`)
    },
    repo: 'o/r',
    zeileAus: () => {},
    zugAktiv: () => true,
  })
  const ws = w.ketteFehltStand({ nummer: 6219, kopf: NEU })
  pruefe('echteWelt: ketteFehltStand mit Repo, Kopf und Nummer', ws.kopfZeit === '2026-12-07T19:15:11Z' && ws.angestossen === '2026-12-07T19:27:40Z', { ws, echt })
  echt.length = 0
  w.neuAnstossen(6219)
  pruefe('echteWelt: neuAnstossen schließt und öffnet genau diesen PR', echt.join('|') === 'api -X PATCH repos/o/r/pulls/6219 -f state=closed --jq .state|api -X PATCH repos/o/r/pulls/6219 -f state=open --jq .state', echt)
}

// --- N-369 (13.12.2026): Bau-Tor nur für PRs mit Basis main ---------------------------------------------------------------------------
// Der Bestandsbau baut ref main und schreibt nur nach main; Merges nach zug lösen ihn nicht aus. Ein laufender Bau hielt zug-PRs bisher grundlos an.
{
  const aufMain = (n) => pr(n, { basis: 'main', labels: ['ausnahme'], reviewDecision: 'APPROVED' })
  const w = welt([pr(61), pr(62), aufMain(63), aufMain(64)], { bau: true })
  const r = lauf(w)
  pruefe('N-369: Bau läuft -> beide zug-PRs gemergt, beide main-PRs nicht', r.gemergt.join() === '61,62' && w.log.aufrufe.filter((a) => a.startsWith('merge')).join() === 'merge 61,merge 62', w.log)
  pruefe('N-369: main-PRs mit Bau-Grund abgewiesen', [63, 64].every((n) => w.log.zeilen.some((z) => z.startsWith(`ÜBERSPRUNGEN #${n}: Bestandsbau committet gerade`))), w.log.zeilen)
  pruefe('N-369: zug-PRs ohne Bau-Zeile', !w.log.zeilen.some((z) => /#6[12]: Bestandsbau/.test(z)), w.log.zeilen)
  const f = welt([pr(65), pr(66), aufMain(67), aufMain(68)])
  pruefe('N-369: ohne Bau alle vier gemergt (Kontrolle)', lauf(f, { hoechstens: 5 }).gemergt.join() === '65,66,67,68', f.log)
  // Schalter aus: Basis zug zählt nicht als Sammelzug, der Bau-Riegel gilt wie vorher
  const aus = welt([pr(69, { zugAktiv: false }), pr(70, { zugAktiv: false })], { bau: true })
  pruefe('N-369: Schalter aus -> zug-PRs bleiben vom Bau gehalten', lauf(aus).gemergt.length === 0, aus.log)
}

console.log(fehler === 0 ? `nacht-merger-zugtor.test: ${anzahl} Fälle grün` : `nacht-merger-zugtor.test: ${fehler} von ${anzahl} rot`)
process.exit(fehler === 0 ? 0 : 1)
