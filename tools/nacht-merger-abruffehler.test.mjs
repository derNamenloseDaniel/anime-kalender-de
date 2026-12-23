/**
 * Test zu den Abruffehlern in tools/nacht-merger.mjs (N-224, 12.12.2026; Anlass Lauf 48705069916: ein einziger 403 „rate limit“ bei einem PR beendete den ganzen Lauf):
 * Ein Abruf- oder Netzfehler bei EINEM PR (Übernahme-Prüfung in `sammleVorKandidaten`, Einzelabruf im Union-Nachzug `unionNachzugFall`) zählt den PR als technisch
 * unentschieden (Zeile mit Grund, Stillstand-Warnung, Exit 1 bei 0 Merges), die Schleife geht mit den übrigen weiter. Fehler, die den Lauf selbst betreffen
 * (Liste der offenen PRs, Bestandsstand der Wache), beenden den Lauf weiterhin: ohne sie gibt es nichts Sinnvolles zu entscheiden, und der rote Lauf fällt auf.
 * Eigene Attrappe-Welt über `lauf`; erwartete Werte stehen fest im Test (Fehler bei 1 von 3, bei zwei von drei, beim Listenabruf).
 */
import { NACHZUEGE_JE_LAUF, exitCode, lauf } from './nacht-merger.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

const ALT = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const NEU = 'f00dfeedf00dfeedf00dfeedf00dfeedf00dfeed'
const gruen = [
  { __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS' },
  { __typename: 'CheckRun', name: 'Prüfer-Review', status: 'COMPLETED', conclusion: 'SUCCESS' },
]
const urteil = (kopf) => ({ login: 'github-actions[bot]', assoc: 'NONE', at: '2026-12-07T02:00:00Z', body: `**Prüfer-Review** für ${kopf.slice(0, 9)} - Urteil: **ok**\n\nProtokoll` })
const nachtrag = (kopf) => ({ login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-07T03:00:00Z', body: `## Nachtrag (Abnahme Dirigent) — Kopf ${kopf.slice(0, 9)}` })
const grundPr = (nummer, o = {}) => ({
  nummer,
  titel: `Titel ${nummer}`,
  beschreibung: '',
  kopf: ALT,
  zweig: `test/r${nummer}`,
  basis: 'zug',
  entwurf: false,
  offen: true,
  erstellt: `2026-12-06T2${nummer % 10}:00:00Z`,
  mergeStateStatus: 'DIRTY',
  geaenderteDateien: 3,
  stufe: 1,
  pfade: ['tools/x.test.mjs', 'tools/check-logic-liste.txt'],
  checks: [],
  kommentare: [nachtrag(ALT)],
  reviewDecision: '',
  zugAktiv: true,
  hinterZug: 0,
  fremd: false,
  ...o,
})
/** DIRTY-PR auf zug (Union-Nachzug über `zugNachzug`). */
const dirtyZug = (nummer) => grundPr(nummer)
/** DIRTY-PR auf main (Union-Nachzug direkt in `lauf`). */
const dirtyMain = (nummer) => grundPr(nummer, { basis: 'main', zugAktiv: false, reviewDecision: 'APPROVED' })
/** REVIEW_REQUIRED mit Prüfer-Ok am Vorgänger-Kopf: Übernahme-Fall in `sammleVorKandidaten`. */
const uebernahme = (nummer) => grundPr(nummer, { basis: 'main', zugAktiv: false, mergeStateStatus: 'CLEAN', reviewDecision: 'REVIEW_REQUIRED', checks: gruen, kommentare: [urteil('0123456789abcdef0123456789abcdef01234567')] })

/** Attrappe-Welt: `o.leichtWirft` = Nummern, deren `leicht` mit 403 scheitert; `o.offeneWirft`, `o.bestandWirft` = Fehler des Laufs. */
function welt(prs, o = {}) {
  const log = { zeilen: [], aufrufe: [] }
  return {
    log,
    zeile: (t) => log.zeilen.push(t),
    offene: () => {
      if (o.offeneWirft) throw new Error('HTTP 403: API rate limit exceeded\nZweite Zeile')
      return prs
    },
    details: (p) => p,
    leicht: (p) => {
      log.aufrufe.push(`leicht ${p.nummer}`)
      if (o.leichtWirft?.includes(p.nummer)) throw new Error('HTTP 403: API rate limit exceeded\nZweite Zeile')
      return p
    },
    jetzt: () => 1000,
    warte: () => {},
    kopfVon: (n) => prs.find((p) => p.nummer === n).kopf,
    nachrechnen: () => ({ exit: 0, text: 'Exit 0' }),
    mergeStatus: () => 'CLEAN',
    ankerRot: () => ({ unklar: null, fehler: [] }),
    zugTests: () => ({ art: 'frei', zeilen: [] }),
    bauCommittet: () => false,
    bestandRot: () => {
      if (o.bestandWirft) throw new Error('HTTP 500: Wache\nZweite Zeile')
      return false
    },
    merge: (p) => log.aufrufe.push(`merge ${p.nummer}`),
    markiere: () => {},
    pruefungLaeuft: () => false,
    prueferLaeufe: () => [],
    uebernahmeAnstossen: (n) => log.aufrufe.push(`anstoss ${n}`),
    vorgaenger: () => [],
    unionNachziehen: (p) => {
      log.aufrufe.push(`nachziehen ${p.nummer}`)
      return { art: 'nachgezogen', neu: NEU, unionDateien: [] }
    },
  }
}
const zeilen = (w, muster) => w.log.zeilen.filter((z) => muster.test(z))
const aufrufe = (w, muster) => w.log.aufrufe.filter((a) => muster.test(a))
const FEHLER_403 = 'Abruf fehlgeschlagen'

// --- Übernahme-Prüfung (`uebernahmeFall` ruft `welt.leicht`): Fehler bei einem PR von dreien -------------------------------------
{
  const w = welt([uebernahme(11), uebernahme(12), uebernahme(13)], { leichtWirft: [11] })
  const r = lauf(w, { hoechstens: 3 })
  pruefe('Übernahme, Fehler bei 1 von 3: Anstöße für #12 und #13, #11 nicht', aufrufe(w, /^anstoss/).join() === 'anstoss 12,anstoss 13', JSON.stringify(w.log.aufrufe))
  pruefe('Übernahme, Fehler bei 1 von 3: Zeile nennt #11, Übernahme-Prüfung und erste Zeile des Fehlers', zeilen(w, /^ÜBERSPRUNGEN #11: .*Abruf fehlgeschlagen bei der Übernahme-Prüfung \(HTTP 403: API rate limit exceeded\)/).length === 1, JSON.stringify(w.log.zeilen))
  pruefe('Übernahme, Fehler bei 1 von 3: kein Lauf-Abbruch, Schlusszeile da, #11 unentschieden mit Warnung und Exit 1', zeilen(w, /^Nacht-Merger: 0 gemergt, 0 Fehler/).length === 1 && r.stillstand === true && zeilen(w, /^::warning::.* 1 PR technisch nicht entschieden \(#11\)/).length === 1 && exitCode(r) === 1, JSON.stringify(w.log.zeilen.slice(-3)))
}
{
  const w = welt([uebernahme(21), uebernahme(22), uebernahme(23)], { leichtWirft: [21, 22] })
  const r = lauf(w, { hoechstens: 3 })
  pruefe('Übernahme, Fehler bei 2 von 3: #23 bekommt trotzdem seinen Anstoß', aufrufe(w, /^anstoss/).join() === 'anstoss 23', JSON.stringify(w.log.aufrufe))
  pruefe('Übernahme, Fehler bei 2 von 3: beide Fehler gezählt (Warnung nennt #21, #22), Exit 1', zeilen(w, /^::warning::.* 2 PR technisch nicht entschieden \(#21, #22\)/).length === 1 && exitCode(r) === 1, JSON.stringify(w.log.zeilen.slice(-2)))
}

{
  // Der Fehler-PR verbraucht keinen der drei Anstöße je Lauf: bei vier PRs mit Fehler beim ersten kommen #12, #13 und #14 dran
  const w = welt([uebernahme(101), uebernahme(102), uebernahme(103), uebernahme(104)], { leichtWirft: [101] })
  lauf(w, { hoechstens: 3 })
  pruefe('Übernahme, Fehler bei 1 von 4: der Fehler verbraucht keinen Anstoß-Platz (drei Anstöße für #102 bis #104, kein RIEGEL)', aufrufe(w, /^anstoss/).join() === 'anstoss 102,anstoss 103,anstoss 104' && zeilen(w, /^ÜBERNAHME RIEGEL/).length === 0, JSON.stringify(w.log.aufrufe))
}

// --- Union-Nachzug auf zug (`zugNachzug`, ein Nachzug je Lauf): Fehler im Einzelabruf ------------------------------------------
{
  const w = welt([dirtyZug(31), dirtyZug(32), dirtyZug(33)], { leichtWirft: [31] })
  const r = lauf(w, { hoechstens: 3 })
  pruefe('Nachzug zug, Fehler bei 1 von 3: der Platz geht an #32, #31 verbraucht ihn nicht', aufrufe(w, /^nachziehen/).join() === 'nachziehen 32', JSON.stringify(w.log.aufrufe))
  pruefe('Nachzug zug, Fehler bei 1 von 3: Zeile für #31 mit Grund, #33 meldet den Riegel (#32)', zeilen(w, /^ÜBERSPRUNGEN #31: Mergestatus DIRTY, nicht CLEAN; Abruf fehlgeschlagen \(HTTP 403: API rate limit exceeded\)/).length === 1 && zeilen(w, /^NACHZUG RIEGEL #33 .*\(#32\)/).length === 1, JSON.stringify(w.log.zeilen))
  pruefe('Nachzug zug, Fehler bei 1 von 3: Lauf ohne Merge meldet #31 als unentschieden, Exit 1', zeilen(w, /^::warning::.* 1 PR technisch nicht entschieden \(#31\)/).length === 1 && exitCode(r) === 1, JSON.stringify(w.log.zeilen.slice(-2)))
}
{
  const w = welt([dirtyZug(41), dirtyZug(42), dirtyZug(43)], { leichtWirft: [41, 42] })
  const r = lauf(w, { hoechstens: 3 })
  pruefe('Nachzug zug, Fehler bei 2 von 3: der Platz geht an #43', aufrufe(w, /^nachziehen/).join() === 'nachziehen 43', JSON.stringify(w.log.aufrufe))
  pruefe('Nachzug zug, Fehler bei 2 von 3: beide gezählt, Exit 1', zeilen(w, /^::warning::.* 2 PR technisch nicht entschieden \(#41, #42\)/).length === 1 && exitCode(r) === 1, JSON.stringify(w.log.zeilen.slice(-2)))
}

// --- Union-Nachzug auf main (je PR, bis zum Riegel) --------------------------------------------------------------------------------
{
  const w = welt([dirtyMain(51), dirtyMain(52), dirtyMain(53)], { leichtWirft: [51] })
  const r = lauf(w, { hoechstens: 3 })
  pruefe(`Nachzug main, Fehler bei 1 von 3: #52 und #53 werden nachgezogen (Riegel ${NACHZUEGE_JE_LAUF})`, aufrufe(w, /^nachziehen/).join() === 'nachziehen 52,nachziehen 53', JSON.stringify(w.log.aufrufe))
  pruefe('Nachzug main, Fehler bei 1 von 3: #51 mit Zeile, unentschieden; mit Nachzügen im Lauf bleibt der Exit bei 0 Merges 1 (Stillstand-Regel unverändert)', zeilen(w, /^ÜBERSPRUNGEN #51: .*Abruf fehlgeschlagen \(HTTP 403/).length === 1 && zeilen(w, /\(#51\)/).length === 1 && exitCode(r) === 1, JSON.stringify(w.log.zeilen.slice(-3)))
}
{
  const w = welt([dirtyMain(61), dirtyMain(62), dirtyMain(63)], { leichtWirft: [61, 63] })
  lauf(w, { hoechstens: 3 })
  pruefe('Nachzug main, Fehler bei 2 von 3: #62 wird trotzdem nachgezogen', aufrufe(w, /^nachziehen/).join() === 'nachziehen 62', JSON.stringify(w.log.aufrufe))
  pruefe('Nachzug main, Fehler bei 2 von 3: Warnung nennt #61, #63', zeilen(w, /^::warning::.* 2 PR technisch nicht entschieden \(#61, #63\)/).length === 1, JSON.stringify(w.log.zeilen.slice(-2)))
}

// --- Fehler, die den Lauf selbst betreffen, beenden ihn weiterhin (Abgrenzung) ------------------------------------------------------
{
  let geworfen = null
  const w = welt([dirtyMain(71), dirtyMain(72)], { offeneWirft: true })
  try {
    lauf(w, { hoechstens: 3 })
  } catch (e) {
    geworfen = e
  }
  pruefe('zug-/Listen-Abruf scheitert: der Lauf endet mit dem Fehler (kein stilles Weitermachen), nichts angefasst', geworfen !== null && /rate limit/.test(geworfen.message) && w.log.aufrufe.length === 0, String(geworfen))
}
{
  let geworfen = null
  const w = welt([dirtyMain(81), dirtyMain(82)], { bestandWirft: true })
  try {
    lauf(w, { hoechstens: 3 })
  } catch (e) {
    geworfen = e
  }
  pruefe('Bestandsstand (Lauf-Ebene) scheitert: der Lauf endet mit dem Fehler, kein Nachzug', geworfen !== null && /Wache/.test(geworfen.message) && aufrufe(w, /^nachziehen/).length === 0, String(geworfen))
}

// --- Kontrolle: ohne Fehler bleibt alles beim Alten --------------------------------------------------------------------------------
{
  const w = welt([uebernahme(91), uebernahme(92)])
  const r = lauf(w, { hoechstens: 3 })
  pruefe('ohne Fehler: beide Anstöße, keine Fehlerzeile, kein Stillstand', aufrufe(w, /^anstoss/).length === 2 && zeilen(w, new RegExp(FEHLER_403)).length === 0 && r.stillstand === false && exitCode(r) === 0, JSON.stringify(w.log.zeilen))
}

console.log(`nacht-merger-abruffehler.test: ${anzahl} Fälle, ${fehler} rot`)
if (fehler > 0) process.exit(1)
