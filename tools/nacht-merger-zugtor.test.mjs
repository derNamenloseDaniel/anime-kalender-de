/**
 * Test zum Tor am PR nach zug (Daniel 07.12.2026: „in zug darf nur gemerged werden, wenn alles grün ist“; Auftrag A): je Torbedingung ein Fall an
 * beiden Toren, Handweg (`pr-nachrechnen` → `zugSperre`, Exit 5/6) und Nacht-Merger (`kandidat`, `lauf` mit Nachzug je Lauf, `hinterZugFeld`).
 * Erwartete Werte stehen fest im Test; Attrappen statt gh, kein Netz, kein echter Bestand.
 */
import { lauf, zugNachzug } from './nacht-merger.mjs'
import { echteWelt, hinterZugFeld } from './nacht-merger-welt.mjs'
import { HINTER_ZUG, kandidat, ketteErfolgGrund, nurHinterZug } from './nacht-merger-wahl.mjs'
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
    bestandRot: () => false,
    merge: (p) => log.aufrufe.push(`merge ${p.nummer}`),
    markiere: () => {},
    pruefungLaeuft: () => false,
    uebernahmeAnstossen: () => {},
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

console.log(fehler === 0 ? `nacht-merger-zugtor.test: ${anzahl} Fälle grün` : `nacht-merger-zugtor.test: ${fehler} von ${anzahl} rot`)
process.exit(fehler === 0 ? 0 : 1)
