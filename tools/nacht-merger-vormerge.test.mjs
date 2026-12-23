/**
 * Test zu den Toren vor dem Merge in tools/nacht-merger.mjs (Q7a, Nachtliste 04.12.2026): PR hinter der Basis wird per update-branch
 * nachgezogen statt abgewiesen, Mutationsanker gegen Basis+PR vor jedem Merge, Warten (mit fester Obergrenze) bei „Bestandsbau committet gerade“.
 * Eigene Attrappe-Welt, über `lauf` mit dem echten Ablauf; erwartete Werte stehen fest im Test (Zahlen, Zeilen, Reihenfolge der Aufrufe).
 */
import * as merger from './nacht-merger.mjs'
import { ghMitWiederholung } from './nacht-merger-welt.mjs'
import { vorabGrund } from './nacht-merger-wahl.mjs'

const { lauf, exitCode } = merger
let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

const KOPF = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const NEU = 'f00dfeedf00dfeedf00dfeedf00dfeedf00dfeed'
const gruen = [
  { __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS' },
  { __typename: 'CheckRun', name: 'Prüfer-Review', status: 'COMPLETED', conclusion: 'SUCCESS' },
]
const urteil = { login: 'github-actions[bot]', assoc: 'NONE', at: '2026-11-01T10:00:00Z', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**\n\nProtokoll` }
const pr = (nummer, o = {}) => ({
  nummer,
  titel: `Titel ${nummer}`,
  beschreibung: '',
  kopf: KOPF,
  zweig: 'fix/etwas',
  basis: 'zug',
  entwurf: false,
  offen: true,
  erstellt: `2026-11-01T0${nummer % 10}:00:00Z`,
  reviewDecision: '',
  mergeStateStatus: 'CLEAN',
  geaenderteDateien: 2,
  stufe: 1,
  pfade: ['tools/a.mjs', 'docs/x.md'],
  checks: gruen,
  kommentare: [urteil],
  zugAktiv: true,
  hinterZug: 0,
  ...o,
})
const drei = () => [pr(11), pr(12), pr(13)]
const vier = () => [pr(11), pr(12), pr(13), pr(14)]
// N-369: der Bau-Riegel gilt nur für Basis main (Ausnahme-PRs); die Bau-Fälle unten laufen mit solchen PRs
const main = (n) => pr(n, { basis: 'main', labels: ['ausnahme'], reviewDecision: 'APPROVED' })
const dreiMain = () => [main(11), main(12), main(13)]
const vierMain = () => [main(11), main(12), main(13), main(14)]

/** Attrappe-Welt: `o.status` = Folge der Einzelabfragen je PR, `o.nachzug`/`o.anker` = Antworten je PR, `o.bauFolge` = Folge von bauCommittet, `o.bau` = dauerhaft. */
function welt(prs, o = {}) {
  const log = { zeilen: [], aufrufe: [], gemergt: [] }
  let uhr = 1000
  return {
    log,
    zeile: (t) => log.zeilen.push(t),
    offene: () => prs,
    details: (p) => p,
    leicht: (p) => p,
    jetzt: () => uhr,
    warte: (ms) => {
      uhr += ms
      log.aufrufe.push(`warte ${ms}`)
    },
    kopfVon: (n) => {
      uhr += o.proPr ?? 0
      return o.neuerKopf?.[n] ?? prs.find((p) => p.nummer === n).kopf
    },
    nachrechnen: (n) => {
      log.aufrufe.push(`nachrechnen ${n}`)
      return { exit: 0, text: 'Exit 0' }
    },
    mergeStatus: (n) => {
      log.aufrufe.push(`status ${n}`)
      const folge = o.status?.[n]
      return folge !== undefined && folge.length > 0 ? folge.shift() : 'CLEAN'
    },
    nachziehen: (n, kopf) => {
      log.aufrufe.push(`nachziehen ${n} ${kopf}`)
      const a = o.nachzug?.[n]
      if (a instanceof Error) throw a
      return a === undefined ? NEU : a
    },
    ankerRot: (p) => {
      log.aufrufe.push(`anker ${p.nummer}`)
      const folge = o.anker?.[p.nummer]
      if (folge === undefined || folge.length === 0) return { unklar: null, fehler: [] }
      const a = folge.shift()
      if (a instanceof Error) throw a
      return a
    },
    zugTests: () => ({ art: 'frei', zeilen: [] }),
    bauCommittet: () => (o.bauFolge !== undefined ? (o.bauFolge.shift() ?? false) : o.bau === true),
    bestandRot: () => false,
    merge: (p) => {
      log.aufrufe.push(`merge ${p.nummer}`)
      log.gemergt.push(p.nummer)
    },
    markiere: () => {},
    pruefungLaeuft: () => false,
    prueferLaeufe: () => [],
    uebernahmeAnstossen: () => {},
  }
}
const aufrufe = (w, muster) => w.log.aufrufe.filter((a) => muster.test(a))
const zeilen = (w, muster) => w.log.zeilen.filter((z) => muster.test(z))

// --- Vorauswahl: BEHIND ist kein Abweisungsgrund mehr, sondern ein Nachzug-Fall --------------------------------------
pruefe('vorabGrund: BEHIND lässt durch (wird nachgezogen)', vorabGrund(pr(1, { mergeStateStatus: 'BEHIND' })) === null)
pruefe('vorabGrund: DIRTY, BLOCKED, UNSTABLE, leer weisen weiter ab', ['DIRTY', 'BLOCKED', 'UNSTABLE', ''].every((s) => vorabGrund(pr(1, { mergeStateStatus: s })) !== null))

// --- Nachziehen --------------------------------------------------------------------------------------------------
{
  const w = welt(drei(), { status: { 11: ['BEHIND'] } })
  const r = lauf(w)
  pruefe('Nachzug: PR hinter der Basis wird mit seinem Kopf nachgezogen, nicht gemergt', aufrufe(w, /^nachziehen/).join() === `nachziehen 11 ${KOPF}` && !w.log.gemergt.includes(11), w.log.aufrufe)
  pruefe('Nachzug: die übrigen Kandidaten werden gemergt', r.gemergt.join() === '12,13')
  pruefe('Nachzug: Protokollzeile nennt alten und neuen Kopf', zeilen(w, /^NACHGEZOGEN #11/).length === 1 && zeilen(w, /^NACHGEZOGEN #11/)[0].includes('Kopf a1b2c3d4e -> f00dfeedf, hinter der Basis'), w.log.zeilen)
  pruefe('Nachzug: keine ÜBERSPRUNGEN-Zeile für den Nachzug, Exit 0', zeilen(w, /^ÜBERSPRUNGEN #11/).length === 0 && exitCode(r) === 0)
}
{
  const w = welt([pr(21, { mergeStateStatus: 'BEHIND' }), pr(22)], { status: { 21: ['BEHIND'] } })
  lauf(w)
  pruefe('Nachzug: BEHIND schon in der Liste (Vorauswahl) führt zum Nachzug', aufrufe(w, /^nachziehen 21/).length === 1 && w.log.gemergt.join() === '22')
}
{
  const w = welt(vier(), { status: { 11: ['BEHIND'], 12: ['BEHIND'], 13: ['BEHIND'], 14: ['BEHIND'] } })
  const r = lauf(w)
  pruefe('Nachzug: höchstens 3 je Lauf, der vierte meldet NACHZUG RIEGEL', aufrufe(w, /^nachziehen/).length === 3 && zeilen(w, /^NACHZUG RIEGEL #14/).length === 1 && merger.NACHZUEGE_JE_LAUF === 3 && r.gemergt.length === 0)
}
{
  const w = welt(drei(), { status: { 11: ['BEHIND'] } })
  const r = lauf(w, { trocken: true })
  pruefe('Nachzug: Trockenlauf zieht nie nach und sagt es', aufrufe(w, /^nachziehen/).length === 0 && zeilen(w, /^WÜRDE NACHZIEHEN #11/).length === 1 && r.gemergt.join() === '12,13')
}
{
  const w = welt(vier(), { status: { 11: ['BEHIND'], 12: ['BEHIND'], 13: ['BEHIND'], 14: ['BEHIND'] } })
  lauf(w, { trocken: true })
  pruefe('Nachzug: Trockenlauf zählt gegen den Riegel (3 × WÜRDE NACHZIEHEN, dann NACHZUG RIEGEL)', zeilen(w, /^WÜRDE NACHZIEHEN/).length === 3 && zeilen(w, /^NACHZUG RIEGEL #14/).length === 1)
}
{
  const w = welt(drei(), { status: { 11: ['BEHIND'], 12: ['BEHIND'] }, nachzug: { 11: null, 12: new Error('update-branch mit unklarem Ausgang (HTTP 502)\nZweite Zeile') } })
  const r = lauf(w)
  pruefe('Nachzug: abgewiesen (4xx) wird ÜBERSPRUNGEN mit Grund, kein Stillstand', zeilen(w, /^ÜBERSPRUNGEN #11.*update-branch abgewiesen/).length === 1 && r.stillstand === false)
  pruefe('Nachzug: Fehler steht mit erster Zeile im Protokoll, der Lauf macht mit #13 weiter, Exit 0', zeilen(w, /^NACHZUG FEHLGESCHLAGEN #12 Kopf a1b2c3d4e: update-branch mit unklarem Ausgang \(HTTP 502\)$/).length === 1 && r.gemergt.join() === '13' && exitCode(r) === 0)
}
{
  const w = welt([pr(31)], { status: { 31: ['DIRTY'] } })
  lauf(w)
  pruefe('Nachzug: DIRTY wird nie nachgezogen, nur abgewiesen', aufrufe(w, /^nachziehen/).length === 0 && zeilen(w, /^ÜBERSPRUNGEN #31.*DIRTY/).length === 1)
}

// --- Mutationsanker gegen Basis+PR ------------------------------------------------------------------------------------
{
  const w = welt(drei())
  lauf(w, { hoechstens: 1 })
  pruefe('Anker: Prüfung steht zwischen Mergestatus und Merge', w.log.aufrufe.join() === 'nachrechnen 11,status 11,anker 11,merge 11', w.log.aufrufe)
}
{
  const tot = { unklar: null, fehler: ['Mutationsanker: tools/mutationen/q6af.json: „m1“: Anker nicht gefunden'] }
  const w = welt(drei(), { anker: { 11: [tot] } })
  const r = lauf(w)
  pruefe('Anker: toter Anker gegen Basis+PR: nicht gemergt, Grund nennt die Liste', !w.log.gemergt.includes(11) && zeilen(w, /^ÜBERSPRUNGEN #11.*Mutationsanker.*q6af\.json/).length === 1, w.log.zeilen)
  pruefe('Anker: die übrigen Kandidaten kommen dran, toter Anker ist kein Stillstand', r.gemergt.join() === '12,13' && exitCode(r) === 0)
  const allein = welt([pr(15)], { anker: { 15: [tot] } })
  const ra = lauf(allein)
  pruefe('Anker: auch als einziger Kandidat mit totem Anker: 0 Merges, aber kein Stillstand und Exit 0 (der Fehler liegt am PR, nicht am Lauf)', ra.gemergt.length === 0 && ra.stillstand === false && exitCode(ra) === 0)
}
{
  const unklar = { unklar: 'Test-Merge noch nicht gegen die jetzige Basis gerechnet', fehler: [] }
  const einmal = welt([pr(41)], { anker: { 41: [unklar] } })
  lauf(einmal)
  pruefe('Anker: Test-Merge veraltet: einmal 20 s warten, zweite Prüfung grün, gemergt', aufrufe(einmal, /^anker 41/).length === 2 && aufrufe(einmal, /^warte 20000/).length === 1 && einmal.log.gemergt.join() === '41')
  const dauer = welt([pr(42)], { anker: { 42: [unklar, unklar] } })
  const r = lauf(dauer)
  pruefe('Anker: dauerhaft unklar: nicht gemergt, unentschieden, Stillstand-Warnung und Exit 1', dauer.log.gemergt.length === 0 && zeilen(dauer, /^ÜBERSPRUNGEN #42.*nicht möglich/).length === 1 && r.stillstand === true && exitCode(r) === 1)
}
{
  const w = welt([pr(51), pr(52)], { anker: { 51: [new Error('HTTP 502: Bad Gateway\nZweite Zeile'), new Error('HTTP 502: Bad Gateway\nZweite Zeile')] } })
  const r = lauf(w)
  pruefe('Anker: Abruffehler: nicht gemergt (im Zweifel nichts tun), erste Zeile im Grund, #52 kommt dran', zeilen(w, /^ÜBERSPRUNGEN #51.*HTTP 502: Bad Gateway\)$/).length === 1 && r.gemergt.join() === '52')
}
{
  const w = welt([pr(61)], { anker: { 61: [{ unklar: null, fehler: ['BEFUND-1', 'BEFUND-2', 'BEFUND-3', 'BEFUND-4', 'BEFUND-5'] }] } })
  lauf(w)
  pruefe('Anker: Grund nennt die Zahl (5) und höchstens drei Befunde', zeilen(w, /^ÜBERSPRUNGEN #61: .*5 Mutationsanker nicht auffindbar: BEFUND-1; BEFUND-2; BEFUND-3$/).length === 1 && !zeilen(w, /^ÜBERSPRUNGEN #61/)[0].includes('BEFUND-4'))
}

// --- Warten bei „Bestandsbau committet gerade“ --------------------------------------------------------------------------
{
  const w = welt(dreiMain(), { bauFolge: [true, true, false] })
  const r = lauf(w)
  pruefe('Bau: committet 2 Abfragen lang: zweimal 30 s warten, dann gemergt', aufrufe(w, /^warte 30000/).length === 2 && r.gemergt.join() === '11,12,13', w.log.aufrufe)
  pruefe('Bau: nach dem Warten wird der Mergestatus erneut gelesen (zwei Abfragen für #11)', aufrufe(w, /^status 11/).length === 2)
  pruefe('Bau: kein Warten, wenn der Bau nicht committet (#12, #13 je eine Statusabfrage)', aufrufe(w, /^status 12/).length === 1 && aufrufe(w, /^status 13/).length === 1)
}
{
  const w = welt(dreiMain(), { bau: true })
  const r = lauf(w)
  pruefe('Bau: dauerhaft committet: höchstens 300 s gewartet (10 × 30 s) für den ganzen Lauf, nicht je PR', aufrufe(w, /^warte 30000/).length === 10, aufrufe(w, /^warte/))
  pruefe('Bau: nichts gemergt, Grund nennt Bestandsbau und Wartezeit, kein Stillstand', r.gemergt.length === 0 && zeilen(w, /^ÜBERSPRUNGEN #1\d: Bestandsbau committet gerade.*300 s/).length === 3 && r.stillstand === false, w.log.zeilen)
  pruefe('Bau: die Obergrenze steht fest (300 s, Schritt 30 s)', merger.BAU_WARTE_MAX_MS === 300_000 && merger.BAU_WARTE_SCHRITT_MS === 30_000)
}
{
  const w = welt([main(71)], { bau: true })
  lauf(w, { budgetMs: 70_000 })
  pruefe('Bau: Zeitbudget des Laufs begrenzt das Warten (70 s Budget: 3 Schritte, dann Schluss)', aufrufe(w, /^warte 30000/).length === 3 && w.log.gemergt.length === 0, aufrufe(w, /^warte/))
}
{
  const w = welt([main(72)], { bau: true })
  lauf(w, { budgetMs: 60_000 })
  pruefe('Bau: Budget genau erreicht (60 s) zählt noch nicht als erschöpft: Schritte bei 0, 30 und 60 s', aufrufe(w, /^warte 30000/).length === 3, aufrufe(w, /^warte/))
}
{
  const w = welt([main(81)], { bau: true })
  lauf(w, { trocken: true })
  pruefe('Bau: auch im Trockenlauf wird gewartet und nichts gemergt', aufrufe(w, /^warte 30000/).length === 10 && w.log.gemergt.length === 0)
}

{
  // Nach dem Warten wird der Mergestatus erneut gelesen; ist der PR inzwischen hinter der Basis, wird er jetzt nachgezogen
  const w = welt([main(93)], { bauFolge: [true, false], status: { 93: ['CLEAN', 'BEHIND'] } })
  const r = lauf(w)
  pruefe('Bau: nach dem Warten BEHIND: nachgezogen statt gemergt', aufrufe(w, /^nachziehen 93/).length === 1 && r.gemergt.length === 0 && zeilen(w, /^NACHGEZOGEN #93/).length === 1, w.log.aufrufe)
}

{
  // Der Nachzug nach dem Bau-Warten zählt gegen denselben Riegel (3 je Lauf) wie der Nachzug aus der ersten Abfrage
  const folge = {}
  for (const n of [11, 12, 13, 14]) folge[n] = ['CLEAN', 'BEHIND']
  const w = welt(vierMain(), { bauFolge: [true, false, true, false, true, false, true, false], status: folge })
  lauf(w)
  pruefe('Bau: Nachzüge nach dem Warten zählen gegen den Riegel (3 Nachzüge, der vierte meldet NACHZUG RIEGEL)', aufrufe(w, /^nachziehen/).length === 3 && zeilen(w, /^NACHZUG RIEGEL #14/).length === 1, w.log.aufrufe)
}

// --- Zeitbudget und Kopfprüfung (vor den neuen Toren, hier mit genauem Wortlaut) ------------------------------------------
{
  const w = welt([main(91), main(92)], { bau: true })
  const r = lauf(w, { budgetMs: 60_000 })
  pruefe('Budget: nach dem Warten (90 s) ist das Budget von 1 min erschöpft: zweiter PR mit genauem Grund, unentschieden, Stillstand', zeilen(w, /^ÜBERSPRUNGEN #92: Zeitbudget 1 min erschöpft, kommt im nächsten Lauf dran$/).length === 1 && r.stillstand === true, w.log.zeilen)
}
{
  const w = welt([pr(94)], { neuerKopf: { 94: '0badc0de0badc0de0badc0de0badc0de0badc0de' } })
  lauf(w)
  pruefe('Kopf geändert: Grund nennt beide Kurz-Hashes, nichts nachgerechnet', zeilen(w, /^ÜBERSPRUNGEN #94: Kopf hat sich geändert \(a1b2c3d4e -> 0badc0de0\), nächster Lauf$/).length === 1 && aufrufe(w, /^nachrechnen/).length === 0, w.log.zeilen)
}
{
  const w = welt([pr(95), pr(96)], { proPr: 5 })
  const r = lauf(w)
  pruefe('Vorgabe-Budget: 15 min tragen zwei PR mit je 5 ms Abfragezeit (Vorgabe nicht 0)', r.gemergt.join() === '95,96', w.log.zeilen)
}

{
  // Auflage A1 (Prüfer 5981): die Hülle der echten Welt wiederholt GitHub-5xx, aber nie den PUT update-branch
  const f502 = () => new Error('HTTP 502: Bad Gateway')
  const zaehler = { put: 0, andere: 0 }
  const h = ghMitWiederholung((args) => {
    if (args.some((a) => /\/update-branch$/.test(a))) zaehler.put++
    else zaehler.andere++
    throw f502()
  }, () => {})
  let geworfen = false
  try {
    h(['api', '-X', 'PUT', 'repos/o/r/pulls/7/update-branch', '-f', `expected_head_sha=${KOPF}`])
  } catch {
    geworfen = true
  }
  pruefe('Hülle: 5xx beim PUT update-branch löst genau einen PUT aus, Fehler wird weitergereicht', geworfen && zaehler.put === 1, JSON.stringify(zaehler))
  try {
    h(['api', 'repos/o/r/pulls/7'])
  } catch {
    // erwartet: zweiter Fehler wird weitergereicht
  }
  pruefe('Hülle: andere api-Aufrufe werden bei 5xx weiter einmal wiederholt (zwei Aufrufe)', zaehler.andere === 2, JSON.stringify(zaehler))
}

if (fehler > 0) {
  console.error(`nacht-merger-vormerge.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-vormerge.test: ${anzahl} Fälle grün (Nachzug, Mutationsanker vor dem Merge, Warten bei Bestandsbau)`)
