/**
 * Test zu tools/nacht-merger-zeit.mjs und zum Ablauf in tools/nacht-merger.mjs (N-149, 12.12.2026; Anlass Lauf 48868666275: 0 Merges in 15 min):
 *  - Zeitprotokoll: je PR eine Zeile `ZEIT #n: …` mit allen Schritten (Attrappe-Uhr, feste Dauern),
 *  - Reihenfolge: Bereite vor absehbar langsamen (Kopf hinter der zug-Spitze), Nicht-Bereite kosten kein teures Tor,
 *  - ein Abruffehler oder eine Zeitüberschreitung überspringt nur diesen PR,
 *  - dauerhaftes „unklar“ der Ankerprüfung wird nicht nach 20 s wiederholt, vorübergehendes schon.
 * Der Ablauf läuft über `lauf` mit einer Attrappe-Welt; erwartete Werte stehen fest im Test.
 */
import { lauf } from './nacht-merger.mjs'
import { zeitZeile } from './nacht-merger-zeit.mjs'
import { AUSNAHME_LABEL } from './zug-tor.mjs'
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

const KOPF = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const gruen = [
  { __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS' },
  { __typename: 'CheckRun', name: 'Prüfer-Review', status: 'COMPLETED', conclusion: 'SUCCESS' },
]
const rotKette = [{ __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'FAILURE' }]
const urteil = { login: 'github-actions[bot]', assoc: 'NONE', at: '2026-11-01T10:00:00Z', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**\n\nProtokoll` }
const pr = (nummer, o = {}) => ({
  nummer,
  titel: `Titel ${nummer}`,
  beschreibung: '',
  kopf: KOPF,
  zweig: 'fix/etwas',
  entwurf: false,
  offen: true,
  erstellt: `2026-11-01T0${nummer % 10}:00:00Z`,
  reviewDecision: 'APPROVED',
  mergeStateStatus: 'CLEAN',
  geaenderteDateien: 2,
  stufe: 1,
  pfade: ['web/src/a.tsx', 'docs/x.md'],
  checks: gruen,
  kommentare: [urteil],
  ...o,
})

/**
 * Attrappe-Welt mit Uhr: `o.dauer` = ms je Schritt (lesen, nachrechnen, status, anker, zugtests, merge), `o.wirft` = { schritt: [Nummern] },
 * `o.anker` = Antwort je PR (sonst sauber).
 */
function welt(prs, o = {}) {
  const log = { zeilen: [], aufrufe: [], gemergt: [] }
  let uhr = 1_000_000
  const dauer = { lesen: 0, nachrechnen: 0, status: 0, anker: 0, zugtests: 0, merge: 0, ...o.dauer }
  const schritt = (name, n, f) => {
    log.aufrufe.push(`${name} ${n}`)
    uhr += dauer[name]
    if (o.wirft?.[name]?.includes(n)) throw new Error(`HTTP 502: ${name}\nZweite Zeile`)
    return f()
  }
  return {
    log,
    zeile: (t) => log.zeilen.push(t),
    offene: () => prs,
    details: (p) => schritt('lesen', p.nummer, () => p),
    leicht: (p) => p,
    jetzt: () => uhr,
    warte: (ms) => {
      uhr += ms
      log.aufrufe.push(`warte ${ms}`)
    },
    kopfVon: (n) => prs.find((p) => p.nummer === n).kopf,
    mergeStatus: (n) => schritt('status', n, () => 'CLEAN'),
    nachrechnen: (n) => schritt('nachrechnen', n, () => ({ exit: 0, text: 'Exit 0' })),
    ankerRot: (p) => schritt('anker', p.nummer, () => o.anker?.[p.nummer] ?? { unklar: null, fehler: [] }),
    zugTests: (p) => schritt('zugtests', p.nummer, () => o.zugTests?.[p.nummer] ?? { art: 'frei', zeilen: [] }),
    bauCommittet: () => false,
    bestandRot: () => false,
    merge: (p) => schritt('merge', p.nummer, () => log.gemergt.push(p.nummer)),
    markiere: () => {},
    pruefungLaeuft: () => false,
    prueferLaeufe: () => [],
  }
}
const zeilen = (w, muster) => w.log.zeilen.filter((z) => muster.test(z))
const reihe = (w, muster) => w.log.aufrufe.filter((a) => muster.test(a)).map((a) => a.split(' ')[1]).join(',')

// --- zeitZeile (reine Funktion, feste Werte) ----------------------------------------------------------------------
pruefe('zeitZeile: alle Schritte in Einfügereihenfolge, Summe und Laufzeit', zeitZeile(7, new Map([['lesen', 1000], ['anker', 2500]]), 95_250) === 'ZEIT #7: lesen 1.0 s, anker 2.5 s, gesamt 3.5 s, seit Laufbeginn 95.3 s', zeitZeile(7, new Map([['lesen', 1000], ['anker', 2500]]), 95_250))
pruefe('zeitZeile: ohne Schritt nur die Summe', zeitZeile(8, new Map(), 0) === 'ZEIT #8: gesamt 0.0 s, seit Laufbeginn 0.0 s')

// --- Zeitprotokoll im Lauf -------------------------------------------------------------------------------------------
{
  const w = welt([pr(11), pr(12)], { dauer: { lesen: 1000, nachrechnen: 8000, status: 500, anker: 1500, merge: 300 } })
  const r = lauf(w, { hoechstens: 3 })
  pruefe('Zeit: beide gemergt', r.gemergt.join() === '11,12')
  const z11 = zeilen(w, /^ZEIT #11:/)
  pruefe('Zeit: genau eine Zeile je PR', z11.length === 1 && zeilen(w, /^ZEIT #12:/).length === 1, JSON.stringify(w.log.zeilen))
  pruefe('Zeit: Zeile von #11 nennt jeden Schritt mit seiner Dauer (Summe 11,3 s)', z11[0] === 'ZEIT #11: lesen 1.0 s, nachrechnen 8.0 s, status 0.5 s, anker 1.5 s, bau 0.0 s, merge 0.3 s, gesamt 11.3 s, seit Laufbeginn 11.3 s', z11[0])
  pruefe('Zeit: #12 zeigt die Laufzeit seit Beginn (zwei PR: 22,6 s)', /seit Laufbeginn 22\.6 s$/.test(zeilen(w, /^ZEIT #12:/)[0]), zeilen(w, /^ZEIT #12:/)[0])
}
{
  // Auch ein abgewiesener PR (Prüfer-Kette rot) bekommt seine Zeile, mit dem Schritt, der ihn kostete
  const w = welt([pr(21, { checks: rotKette }), pr(22)], { dauer: { lesen: 2000 } })
  lauf(w, { hoechstens: 3 })
  pruefe('Zeit: abgewiesener PR hat eine Zeile mit „lesen“', zeilen(w, /^ZEIT #21: lesen 2\.0 s, gesamt 2\.0 s/).length === 1, JSON.stringify(w.log.zeilen))
}

// --- Reihenfolge: Bereite zuerst, absehbar Langsame danach ------------------------------------------------------------
{
  // #31 (älter) liegt 5 Commits hinter der zug-Spitze, #32 und #34 sind aktuell, #33 ist nicht bereit (Kette rot)
  const w = welt([pr(31, { hinterZug: 5 }), pr(32, { hinterZug: 0 }), pr(33, { checks: rotKette }), pr(34, { hinterZug: 0 })])
  const r = lauf(w, { hoechstens: 5 })
  pruefe('Reihenfolge: gemergt wird 32, 34, dann der langsame 31', r.gemergt.join() === '32,34,31', r.gemergt.join())
  pruefe('Reihenfolge: nachrechnen (teures Tor) in dieser Folge', reihe(w, /^nachrechnen/) === '32,34,31', reihe(w, /^nachrechnen/))
  pruefe('Reihenfolge: der nicht bereite #33 kostet kein teures Tor', !w.log.aufrufe.some((a) => /^(nachrechnen|status|anker) 33$/.test(a)))
}
{
  // Ohne zug-Stand (hinterZug fehlt) bleibt die Reihenfolge nach Alter wie bisher
  const w = welt([pr(41), pr(42), pr(43)])
  lauf(w, { hoechstens: 5 })
  pruefe('Reihenfolge: ohne zug-Stand nach Alter 41, 42, 43', reihe(w, /^nachrechnen/) === '41,42,43', reihe(w, /^nachrechnen/))
}
{
  // Zurückgestellte zählen beim Riegel: höchstens 2 Merges, die zwei aktuellen gehen vor, der langsame #51 wird nicht mehr geprüft
  const w = welt([pr(51, { hinterZug: 9 }), pr(52, { hinterZug: 0 }), pr(53, { hinterZug: 0 })])
  const r = lauf(w, { hoechstens: 2 })
  pruefe('Riegel: 52 und 53 gemergt, 51 bleibt (kein teures Tor)', r.gemergt.join() === '52,53' && reihe(w, /^nachrechnen/) === '52,53', `${r.gemergt} / ${reihe(w, /^nachrechnen/)}`)
  pruefe('Riegel: #51 steht mit Riegelgrund im Protokoll', zeilen(w, /^ÜBERSPRUNGEN #51: Riegel/).length === 1)
  pruefe('Riegel: #51 wurde gelesen und hat darum seine Zeitzeile', zeilen(w, /^ZEIT #51: lesen 0\.0 s, gesamt 0\.0 s/).length === 1, JSON.stringify(zeilen(w, /^ZEIT/)))
}
{
  // Ein PR, den der Riegel schon vor dem Lesen stoppt, hat keinen Zeitstand und keine ZEIT-Zeile; die Riegelzeile steht trotzdem
  const w = welt([pr(54), pr(55), pr(56)])
  lauf(w, { hoechstens: 1 })
  pruefe('Riegel: nur #54 gelesen und gemergt, #55 und #56 ohne Zeitzeile mit Riegelgrund', zeilen(w, /^ZEIT #/).length === 1 && zeilen(w, /^ÜBERSPRUNGEN #5[56]: Riegel/).length === 2 && reihe(w, /^lesen/) === '54', JSON.stringify(w.log.zeilen))
}
{
  // Riegel auf zug (`zugHoechstens`) gilt in Runde 1 und in Runde 2 für die zurückgestellten
  const aufZug = (nummer, o) => pr(nummer, { zugAktiv: true, basis: 'zug', zugUeberschneidung: [], ...o })
  const eins = welt([aufZug(111, { hinterZug: 0, erstellt: '2026-11-01T01:00:00Z' }), aufZug(112, { hinterZug: 0, erstellt: '2026-11-01T02:00:00Z' })])
  const r1 = lauf(eins, { hoechstens: 5, zugHoechstens: 1 })
  pruefe('Zug-Riegel 1: #111 gemergt, #112 mit Riegelgrund (Runde 1)', r1.gemergt.join() === '111' && zeilen(eins, /^ÜBERSPRUNGEN #112: Riegel: höchstens 1 Merges/).length === 1, JSON.stringify(eins.log.zeilen))
  const zwei = welt([aufZug(114, { hinterZug: 0, erstellt: '2026-11-01T01:00:00Z' }), aufZug(115, { hinterZug: 2, erstellt: '2026-11-01T02:00:00Z' })])
  const r2 = lauf(zwei, { hoechstens: 5, zugHoechstens: 2 })
  pruefe('Zug-Riegel 2: beide gemergt, der zurückgestellte #115 in Runde 2 noch innerhalb des Riegels', r2.gemergt.join() === '114,115', r2.gemergt.join())
  const drei = welt([aufZug(117, { hinterZug: 0, erstellt: '2026-11-01T02:00:00Z' }), aufZug(118, { hinterZug: 2, erstellt: '2026-11-01T01:00:00Z' })])
  const r3 = lauf(drei, { hoechstens: 5, zugHoechstens: 1 })
  pruefe('Zug-Riegel 1: der zurückgestellte #118 trifft in Runde 2 auf den Riegel', r3.gemergt.join() === '117' && zeilen(drei, /^ÜBERSPRUNGEN #118: Riegel: höchstens 1 Merges/).length === 1 && zeilen(drei, /^ZEIT #118:/).length === 1, JSON.stringify(drei.log.zeilen))
}

{
  // Prüfungen auf zug + PR (`zug-tests.mjs`, 22.12.2026): letztes Tor, eigene Zeit (200 s sprengen die 180 s je PR nicht), rot sperrt nur diesen PR und zieht zug nach
  const aufZug = (nummer) => pr(nummer, { zugAktiv: true, basis: 'zug', zugUeberschneidung: [], hinterZug: 2, erstellt: `2026-11-01T01:00:${nummer - 100}Z` })
  const w = welt([aufZug(121), aufZug(122), aufZug(123), pr(124)], { dauer: { zugtests: 200_000 }, zugTests: { 122: { art: 'rot', grund: 'tools/a.test.ts', zeilen: [] } } })
  w.nachziehen = () => 'f'.repeat(40)
  const r = lauf(w, { hoechstens: 5 })
  pruefe('Zug-Tests: rot hält nur #122 auf', r.gemergt.join() === '124,121,123', JSON.stringify([r.gemergt, w.log.zeilen]))
  pruefe('Zug-Tests: gefragt wird nur für PRs auf zug, nach der Ankerprüfung', reihe(w, /^zugtests/) === '121,122,123' && w.log.aufrufe.indexOf('anker 121') < w.log.aufrufe.indexOf('zugtests 121'), JSON.stringify(w.log.aufrufe))
  pruefe('Zug-Tests: #122 nennt die Prüfung und wird nachgezogen', zeilen(w, /^NICHT GEMERGT #122: ZUG-TESTS ROT: tools\/a\.test\.ts$/).length === 1 && zeilen(w, /^NACHGEZOGEN #122:/).length === 1, JSON.stringify(w.log.zeilen))
  const spaet = welt([aufZug(125)])
  spaet.offene = () => {
    spaet.warte(800_001)
    return [aufZug(125)]
  }
  pruefe('Zug-Tests: 800 s nach Laufbeginn reicht die Zeit bis zum Job-Ende nicht, der PR kommt im nächsten Lauf dran', lauf(spaet, { hoechstens: 5 }).gemergt.length === 0 && zeilen(spaet, /^ÜBERSPRUNGEN #125: Zeit bis zum Job-Ende reicht nicht/).length === 1 && reihe(spaet, /^zugtests/) === '', JSON.stringify(spaet.log.zeilen))
  pruefe('Zug-Tests: eigener Schritt in der Zeitzeile', /anker 0\.0 s, zugtests 200\.0 s/.test(zeilen(w, /^ZEIT #121:/)[0]), zeilen(w, /^ZEIT #121:/)[0])
}
{
  // Grenze: schon ein Commit hinter der Spitze zählt als absehbar langsam, null nicht
  const w = welt([pr(36, { hinterZug: 1 }), pr(37, { hinterZug: 0 })])
  lauf(w, { hoechstens: 5 })
  pruefe('Reihenfolge: hinterZug 1 wird zurückgestellt, hinterZug 0 nicht (37 vor 36)', reihe(w, /^nachrechnen/) === '37,36', reihe(w, /^nachrechnen/))
}
{
  // Zurückgestellter PR auf zug: nach einem Merge des Laufs wird sein zug-Stand frisch gelesen (zweites Lesen), ohne Merge nicht
  const aufZug = (nummer, o) => pr(nummer, { zugAktiv: true, basis: 'zug', zugUeberschneidung: [], ...o })
  const mit = welt([aufZug(102, { hinterZug: 3, erstellt: '2026-11-01T01:00:00Z' }), aufZug(101, { hinterZug: 0, erstellt: '2026-11-01T02:00:00Z' })])
  const r = lauf(mit, { hoechstens: 5 })
  pruefe('Zug: der zurückgestellte #102 wird nach dem Merge von #101 erneut gelesen (2 Lesezugriffe), #101 einmal', r.gemergt.join() === '101,102' && reihe(mit, /^lesen/) === '102,101,102', `${r.gemergt} / ${reihe(mit, /^lesen/)}`)
  const ohne = welt([aufZug(103, { hinterZug: 3 })])
  lauf(ohne, { hoechstens: 5 })
  pruefe('Zug: ohne Merge dazwischen bleibt es beim einen Lesen des zurückgestellten PR', reihe(ohne, /^lesen/) === '103' && ohne.log.gemergt.join() === '103', reihe(ohne, /^lesen/))
  const zeit = welt([aufZug(102, { hinterZug: 3, erstellt: '2026-11-01T01:00:00Z' }), aufZug(101, { hinterZug: 0, erstellt: '2026-11-01T02:00:00Z' })], { dauer: { lesen: 1000 } })
  lauf(zeit, { hoechstens: 5 })
  pruefe('Zug: die zwei Lesezugriffe von #102 stehen summiert in der Zeitzeile (lesen 2.0 s bei 1.0 s je Zugriff)', zeilen(zeit, /^ZEIT #102: lesen 2\.0 s,/).length === 1 && zeilen(zeit, /^ZEIT #101: lesen 1\.0 s,/).length === 1, JSON.stringify(zeit.log.zeilen.filter((t) => /^ZEIT/.test(t))))
  // Nur beide Merkmale zusammen (Schalter gelegt und Basis zug) lösen das zweite Lesen aus
  for (const [nummer, o] of [[106, { zugAktiv: true, basis: 'main', labels: [AUSNAHME_LABEL] }], [108, { zugAktiv: false, basis: 'zug' }]]) {
    const halb = welt([pr(nummer, { hinterZug: 3, erstellt: '2026-11-01T01:00:00Z', ...o }), pr(nummer + 1, { hinterZug: 0, erstellt: '2026-11-01T02:00:00Z' })])
    lauf(halb, { hoechstens: 5 })
    pruefe(`Zug: nur ${JSON.stringify(o)} reicht für kein zweites Lesen`, reihe(halb, /^lesen/) === `${nummer},${nummer + 1}`, reihe(halb, /^lesen/))
  }
  const keinZug = welt([pr(105, { hinterZug: 3, erstellt: '2026-11-01T01:00:00Z' }), pr(104, { hinterZug: 0, erstellt: '2026-11-01T02:00:00Z' })])
  lauf(keinZug, { hoechstens: 5 })
  pruefe('Ohne zug-Basis kein zweites Lesen (hinterZugFeld ist dort leer)', reihe(keinZug, /^lesen/) === '105,104', reihe(keinZug, /^lesen/))
}

// --- Abruffehler überspringt nur diesen PR -----------------------------------------------------------------------------
for (const [schritt, nummern] of [['nachrechnen', [61]], ['status', [61]], ['anker', [61]], ['lesen', [61]]]) {
  const w = welt([pr(61), pr(62), pr(63)], { wirft: { [schritt]: nummern } })
  const r = lauf(w, { hoechstens: 5 })
  pruefe(`Fehler bei ${schritt}: #62 und #63 werden trotzdem gemergt`, r.gemergt.join() === '62,63', r.gemergt.join())
  pruefe(`Fehler bei ${schritt}: #61 nicht gemergt, mit Zeile „Abruf fehlgeschlagen“ oder „nicht möglich“ und Erste-Zeile-Grund`, w.log.gemergt.includes(61) === false && zeilen(w, /^ÜBERSPRUNGEN #61: .*(Abruf fehlgeschlagen|nicht möglich).*HTTP 502/).length === 1, JSON.stringify(zeilen(w, /#61/)))
  pruefe(`Fehler bei ${schritt}: kein Lauf-Abbruch (Schlusszeile da, Fehlerzahl 0)`, r.fehler === 0 && zeilen(w, /^Nacht-Merger: 2 gemergt, 0 Fehler/).length === 1, JSON.stringify(w.log.zeilen.at(-1)))
}
for (const schritt of ['nachrechnen', 'lesen']) {
  const w = welt([pr(66), pr(67)], { wirft: { [schritt]: [66, 67] } })
  const r = lauf(w, { hoechstens: 5 })
  pruefe(`Fehler bei ${schritt} in jedem PR: nichts gemergt, beide unentschieden, Stillstand-Warnung statt Abbruch`, r.gemergt.length === 0 && r.stillstand === true && zeilen(w, /^::warning::.*#66, #67/).length === 1, JSON.stringify(w.log.zeilen.slice(-2)))
}
{
  // Kopfabfrage wirft: dasselbe
  const w = welt([pr(71), pr(72)])
  const kopf = w.kopfVon
  w.kopfVon = (n) => {
    if (n === 71) throw new Error('HTTP 502: kopf')
    return kopf(n)
  }
  const r = lauf(w, { hoechstens: 5 })
  pruefe('Fehler bei kopfVon: #72 gemergt, #71 mit Zeile', r.gemergt.join() === '72' && zeilen(w, /^ÜBERSPRUNGEN #71: Abruf fehlgeschlagen/).length === 1)
}

// --- Zeitgrenze je PR -------------------------------------------------------------------------------------------------
{
  // #81: Ankerprüfung dauert 200 s (Grenze 180 s): nur dieser PR wird übersprungen; #82 mit Dauer 0 kommt dran (die Dauer gilt je Aufruf, darum nur #81 langsam)
  const w = welt([pr(81), pr(82)])
  const anker = w.ankerRot
  w.ankerRot = (p) => {
    const a = anker(p)
    if (p.nummer === 81) w.warte(200_000)
    return a
  }
  const r = lauf(w, { hoechstens: 5 })
  pruefe('Zeitgrenze: #81 nicht gemergt, Grund „Zeitgrenze je PR“', r.gemergt.join() === '82' && zeilen(w, /^ÜBERSPRUNGEN #81: Zeitgrenze je PR \(180 s\) überschritten/).length === 1, JSON.stringify(w.log.zeilen))
  // Grenzen: bis einschließlich 180 s gemergt (genau 180 s und 179 s), erst darüber (181 s) übersprungen
  for (const [nummer, ms, soll] of [[83, 179_000, true], [84, 180_000, true], [85, 181_000, false]]) {
    const v = welt([pr(nummer)])
    const a = v.ankerRot
    v.ankerRot = (p) => {
      v.warte(ms)
      return a(p)
    }
    const rv = lauf(v, { hoechstens: 5 })
    pruefe(`Zeitgrenze: ${ms / 1000} s Ankerprüfung ${soll ? 'wird noch gemergt' : 'wird übersprungen'}`, (rv.gemergt.join() === String(nummer)) === soll)
    // Eine Überschreitung ist technisch unentschieden (Stillstand-Warnung, wenn sonst nichts gemergt wird), keine Abweisung in der Sache
    pruefe(`Zeitgrenze: ${ms / 1000} s: Stillstand-Warnung nur bei Überschreitung`, rv.stillstand === !soll, String(rv.stillstand))
  }
}
{
  // Ein Schritt, der wirft, wird trotzdem gebucht (die Zeile zeigt, welcher Abruf die Zeit fraß)
  const w = welt([pr(87)], { dauer: { nachrechnen: 2000 }, wirft: { nachrechnen: [87] } })
  lauf(w, { hoechstens: 5 })
  pruefe('Zeit: der werfende Schritt steht mit seiner Dauer in der Zeile', zeilen(w, /^ZEIT #87: lesen 0\.0 s, nachrechnen 2\.0 s, gesamt 2\.0 s/).length === 1, JSON.stringify(w.log.zeilen))
}

// --- Kaltstart der Ankerprüfung (N-357): fällt nicht in die Zeit des ersten PR -------------------------------------------------
/**
 * Attrappe mit `ankerVorladen`: der erste Aufruf je Basis dauert `kaltMs` und liefert true, jeder weitere false (wie `echteWelt`); `zaehler.vorladen` zählt die Aufrufe.
 * Die Ankerprüfung selbst dauert `ankerMs` (Uhr der Attrappe).
 */
function weltMitKaltstart(prs, { kaltMs, ankerMs = 2000 }) {
  const w = welt(prs, { dauer: { anker: ankerMs } })
  const geladen = new Set()
  w.zaehler = { vorladen: 0 }
  w.ankerVorladen = (p) => {
    w.zaehler.vorladen++
    if (geladen.has(p.basis ?? 'main')) return false
    geladen.add(p.basis ?? 'main')
    w.warte(kaltMs)
    return true
  }
  return w
}
{
  // Anlass: erster PR 253 s „anker“ (Lauf 03:45 UTC, #6698) gegen 180 s Grenze. Mit dem Kaltstart als eigenem Schritt gilt nur die Zeit des PR selbst.
  const w = weltMitKaltstart([pr(201), pr(202)], { kaltMs: 250_000 })
  const r = lauf(w, { hoechstens: 5 })
  pruefe('Kaltstart 250 s: beide PR gemergt (erster und folgender)', r.gemergt.join() === '201,202' && r.stillstand !== true, `${r.gemergt} ${r.stillstand}`)
  const z1 = zeilen(w, /^ZEIT #201:/)[0] ?? ''
  const z2 = zeilen(w, /^ZEIT #202:/)[0] ?? ''
  pruefe('Kaltstart: die Zeile des ersten PR nennt „kaltstart 250.0 s“ vor „anker 2.0 s“, die des zweiten keinen Kaltstart', /status 0\.0 s, kaltstart 250\.0 s, anker 2\.0 s, bau/.test(z1) && !/kaltstart/.test(z2), `${z1} || ${z2}`)
  pruefe('Kaltstart: „anker“ des ersten PR ist dem des zweiten gleich (2.0 s)', /anker 2\.0 s/.test(z1) && /anker 2\.0 s/.test(z2))
  pruefe('Kaltstart: je geprüftem PR eine Frage an die Welt (zwei Fragen, nur die erste arbeitet)', w.zaehler.vorladen === 2, String(w.zaehler.vorladen))
}
{
  // Die Grenze gilt weiter für den PR selbst: Kaltstart 250 s plus Ankerprüfung 181 s = Überschreitung, Kaltstart 250 s plus 180 s noch gut
  for (const [nummer, ankerMs, soll] of [[211, 180_000, true], [212, 181_000, false]]) {
    const w = weltMitKaltstart([pr(nummer)], { kaltMs: 250_000, ankerMs })
    const r = lauf(w, { hoechstens: 5 })
    pruefe(`Kaltstart + Ankerprüfung ${ankerMs / 1000} s: ${soll ? 'gemergt' : 'übersprungen (Zeitgrenze)'}`, (r.gemergt.join() === String(nummer)) === soll && (soll || zeilen(w, /^ÜBERSPRUNGEN #212: Zeitgrenze je PR/).length === 1), JSON.stringify(w.log.zeilen))
  }
}
{
  // Ein PR, der vor dem Anker abgewiesen wird (Kette rot), löst keinen Kaltstart aus; ohne `ankerVorladen` in der Welt läuft alles wie bisher
  const w = weltMitKaltstart([pr(221, { checks: rotKette }), pr(222)], { kaltMs: 5_000 })
  lauf(w, { hoechstens: 5 })
  pruefe('Kaltstart: nur der PR, der die Tore bis zum Anker erreicht, fragt (222), nicht der abgewiesene (221)', w.zaehler.vorladen === 1 && !zeilen(w, /^ZEIT #221:/).some((z) => /kaltstart/.test(z)) && /kaltstart 5\.0 s/.test(zeilen(w, /^ZEIT #222:/)[0] ?? ''), JSON.stringify(zeilen(w, /^ZEIT/)))
  const ohne = welt([pr(223)])
  lauf(ohne, { hoechstens: 5 })
  pruefe('Ohne ankerVorladen in der Welt: keine Kaltstart-Spalte', !/kaltstart/.test(zeilen(ohne, /^ZEIT #223:/)[0] ?? ''))
}

// --- Ankerprüfung: dauerhaft unklar nicht wiederholen ---------------------------------------------------------------------
{
  const dauerhaft = { unklar: 'Vergleich Basis gegen PR-Kopf hat 300 oder mehr Dateien, möglicherweise abgeschnitten', fehler: [], dauerhaft: true }
  const w = welt([pr(91), pr(92)], { anker: { 91: dauerhaft, 92: dauerhaft } })
  const r = lauf(w, { hoechstens: 5 })
  pruefe('Anker dauerhaft unklar: je PR genau eine Frage, kein 20-s-Warten', reihe(w, /^anker/) === '91,92' && w.log.aufrufe.filter((a) => a === 'warte 20000').length === 0, JSON.stringify(w.log.aufrufe))
  pruefe('Anker dauerhaft unklar: nichts gemergt, beide unentschieden (Stillstand-Warnung)', r.gemergt.length === 0 && r.stillstand === true)
}
{
  const vorueber = { unklar: 'Test-Merge noch nicht berechnet', fehler: [] }
  const w = welt([pr(95)], { anker: { 95: vorueber } })
  lauf(w, { hoechstens: 5 })
  pruefe('Anker vorübergehend unklar: eine Wiederholung nach 20 s', reihe(w, /^anker/) === '95,95' && w.log.aufrufe.filter((a) => a === 'warte 20000').length === 1, JSON.stringify(w.log.aufrufe))
}

console.log(`nacht-merger-zeit.test: ${anzahl} Fälle, ${fehler} rot`)
if (fehler > 0) process.exit(1)
