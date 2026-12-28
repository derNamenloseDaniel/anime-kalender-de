/**
 * Nacht-Merger (F99, Daniel 01.11.2026: „solang es nicht auf meinem PC läuft“): mergt offene PRs, die alle Kandidaten-Regeln
 * aus `nacht-merger-wahl.mjs` erfüllen und die `pr-nachrechnen` als mergebar bestätigt. Läuft als GitHub-Workflow
 * (`.github/workflows/nacht-merger.yml`, vom Cloudflare-Wecker stündlich per workflow_dispatch gestartet), nie auf Daniels Rechner.
 *
 *   node tools/nacht-merger.mjs [--trocken] [--hoechstens N]      (GH_TOKEN und GITHUB_REPOSITORY aus der Umgebung)
 *
 * Riegel: höchstens N Merges je Lauf (Vorgabe 3), danach werden die übrigen PR nicht mehr einzeln geprüft (R3, Ratenlimit); jeder Merge und jede Abweisung steht mit Grund im Protokoll. `pr-nachrechnen`
 * liest nur: ein bewegter main hält einen Kandidaten nicht auf (seit 21.11.2026), nur ein Konflikt; nach einem Merge kommen die übrigen
 * Kandidaten im selben Lauf dran; das Zusammenspiel zeigt der Lauf auf main (`deploy.yml`). Kein `--admin`. Im Trockenlauf wird nichts gemergt.
 * Abgenommene PRs mit Mergestatus DIRTY bekommen nach der Merge-Runde einen Union-Nachzug (`unionNachzugFall`, 07.12.2026), gemergt wird erst danach.
 * Geht auch der nicht (echter Konflikt, Basis zug), meldet `konfliktAlarm` einmal (Label `zug-konflikt`, ein Kommentar); `konfliktLabelAufraeumen` nimmt es ab.
 * PRs auf zug, denen nur die zug-Spitze im Kopf fehlt (Tor am PR, 07.12.2026), bekommen nach der Merge-Runde einen update-branch-Nachzug (`zugNachzug`);
 * seit F176 (11.12.2026) nur noch bei Überschneidung: ohne sie wird ein PR hinter der Spitze gemergt, auf zug bis `ZUG_MERGES_JE_LAUF` je Lauf.
 * Auf zug gilt EIN Nachzug je Lauf für update-branch und Union zusammen, keiner, solange ein Kandidat unterwegs ist oder die Fahrt-Kette läuft
 * (`zugNachzugSperre`, Zeile `NACHZUG WARTET`; Auftrag C, 07.12.2026). Fristen für „unterwegs“ (Kette fehlt, Urteil fehlt): `ketteFehltFall`. Basis main: bis `NACHZUEGE_JE_LAUF` wie bisher.
 * Zeit je PR (N-149, 12.12.2026, Lauf 48868666275 mit 0 Merges in 15 min): jeder PR bekommt eine Zeile `ZEIT #n: lesen …, nachrechnen …, status …, anker …, bau …, merge …`
 * (`nacht-merger-zeit.mjs`); billig gelesen wird zuerst, absehbar langsame Bereite (Kopf hinter der zug-Spitze) kommen nach allen anderen an die teuren Tore, ein Abruffehler
 * oder eine Überschreitung von `PR_LIMIT_MS` überspringt nur den einen PR, und ein dauerhaftes „unklar“ der Ankerprüfung wird nicht nach 20 s wiederholt.
 * Überschneiden sich PR und zug nur in Mutantenlisten, entscheidet der gemergte Stand (`listenStand`, 28.12.2026): in Ordnung heißt kein Nachzug.
 * Auf zug laufen vor dem Merge die Prüfungen, die am PR und an seit der Merge-Basis geänderten zug-Dateien hängen (`zug-tests.mjs`, 22.12.2026); rot sperrt.
 * Exit 0 sonst, 1 wenn ein Merge scheiterte, 2 bei Aufruffehlern.
 */
import { pathToFileURL } from 'node:url'
import { MIN_HASH } from './abnahme-freigabe.mjs'
import { EXIT_HINTER_ZUG } from './pr-nachrechnen-zug.mjs'
import { abrufZeile, auswahl, ereignisAus } from './nacht-merger-ereignis.mjs'
import { konfliktAlarm, konfliktLabelAufraeumen } from './nacht-merger-konflikt.mjs'
import { MERGER_LABEL, NACHPRUEFUNG_LABEL, brauchtNachpruefung, fahrtWartetGrund, freigabeVerworfen, kandidat, ketteFehltUrteil, ketteLaufUrteil, nachzugGrund, nurDirty, reihenfolge, unterwegs, vorabGrund } from './nacht-merger-wahl.mjs'
import { zugTestsFall } from './nacht-merger-zugtests.mjs'
import { PR_LIMIT_MS, messe, neueZeiten, summeOhneKaltstart, zeitZeile } from './nacht-merger-zeit.mjs'
import { FAHRT_ZWEIG } from './zug.mjs'
import { pruefLaufAmKopf, pruefLaufText } from './pruefer-laeuft.mjs'
import { ZUG } from './zug-aktiv.mjs'
import { nurListen } from './zug-listen-stand.mjs'

export const HOECHSTENS_VORGABE = 3
/**
 * Merges je Lauf auf zug (F176, Daniel 11.12.2026): ein PR ohne Überschneidung darf hinter der Spitze liegen, mehrere passen in einen Lauf. Der
 * Workflow reicht `--hoechstens 3` immer mit (Vorgabe in nacht-merger.yml, die Datei bleibt unberührt); steht `hoechstens` auf der Vorgabe,
 * gilt für PRs auf zug darum `ZUG_MERGES_JE_LAUF`, jeder andere Wert (Handstart mit Eingabe) wie angegeben. Nach jedem Merge rechnet `details`
 * den zug-Stand des nächsten Kandidaten gegen die neue Spitze (`hinterZugFeld`).
 */
export const ZUG_MERGES_JE_LAUF = 8

/** Höchstzahl Merges je Lauf, an der `pr` gemessen wird: auf zug bei gelegtem Schalter `zugHoechstens`, sonst `hoechstens`. */
export const mergeRiegel = (pr, hoechstens, zugHoechstens) => (pr.zugAktiv === true && pr.basis === ZUG ? zugHoechstens : hoechstens)
/** Übernahme-Anstöße (Prüfer-Läufe) je Lauf: jeder ist ein Actions-Lauf, nicht mehr als beim Merge */
export const UEBERNAHMEN_JE_LAUF = 3
/** Wartezeit vor der einen Wiederholung, wenn GitHub die Mergebarkeit noch rechnet (UNKNOWN, gemessen 07.11.2026 bei #2994/#3049: wenig später CLEAN). */
export const UNKNOWN_WARTE_MS = Number(process.env.NACHT_MERGER_WARTE_MS) || 20_000 // Umgebungswert nur für den Prozesstest (wie WACHE_LIMIT_MS)
/** Zeitbudget je Lauf: der Job hat 20 min (nacht-merger.yml), je UNKNOWN-PR kommen bis zu 40 s Wartezeit dazu; danach geordnet aufhören. */
export const BUDGET_MS = 15 * 60_000
/** Nachzüge (update-branch, je einer startet die Kette am neuen Kopf) je Lauf: wie die Übernahme-Anstöße begrenzt. */
export const NACHZUEGE_JE_LAUF = 3
/**
 * Warten, wenn der Bestandsbau gerade committet (ein Merge erzwänge einen zweiten Bau; am 04.12.2026 blieben dadurch mindestens 6 Läufe ohne Merge):
 * alle 30 s erneut fragen, im ganzen Lauf höchstens 5 min und nie über das Zeitbudget hinaus. Der Job hat 20 min (nacht-merger.yml); die Wartezeit steht
 * unter den 15 min Budget, die Ankerprüfung (siehe `nacht-merger-anker.mjs`) kommt dazu.
 */
export const BAU_WARTE_SCHRITT_MS = 30_000
export const BAU_WARTE_MAX_MS = 5 * 60_000
/** Mehr Befunde der Ankerprüfung stehen nicht im Grund (der Rest steht im PR-Lauf der Kette). */
const MAX_BEFUNDE = 3
const NOCH_NICHT_BERECHNET = /noch nicht berechnet/

/** `pr-nachrechnen` mit genau einer Wiederholung, wenn die Mergebarkeit oder der Test-Merge noch nicht berechnet war (Exit 2, nichts angestoßen). */
export function nachrechnenMitWiederholung(welt, nummer) {
  const erst = welt.nachrechnen(nummer)
  if (erst.exit !== 2 || !NOCH_NICHT_BERECHNET.test(erst.text)) return erst
  welt.warte(UNKNOWN_WARTE_MS)
  return welt.nachrechnen(nummer)
}

/** Einzelabfrage des Mergestatus vor dem Merge: null = CLEAN, sonst { grund, unentschieden }; UNKNOWN wird einmal nach Wartezeit wiederholt und ist als einziger Status technisch unentschieden (DIRTY/BLOCKED sind echte Abweisungen). */
export function mergeStatusGrund(welt, nummer) {
  let status = welt.mergeStatus(nummer)
  if (status === 'UNKNOWN') {
    welt.warte(UNKNOWN_WARTE_MS)
    status = welt.mergeStatus(nummer)
  }
  return status === 'CLEAN' ? null : { grund: `Mergestatus in der Einzelabfrage ${status}, nicht CLEAN`, unentschieden: status === 'UNKNOWN', hinter: status === 'BEHIND' }
}

/** Rückgabe von `nachzugFall`, wenn der PR in diesem Lauf nicht gemergt wird, aber nicht abgewiesen ist (Nachzug erledigt, gemeldet oder aufgeschoben). */
const ERLEDIGT = Object.freeze({ erledigt: true })

/**
 * PR hinter der Basis (BEHIND): vor dem Merge per update-branch nachziehen, statt die Freigabe still verfallen zu lassen (PR 5246). Der Kopf ändert
 * sich damit: Kette und Prüfer-Ok müssen am neuen Kopf neu entstehen, gemergt wird darum erst in einem späteren Lauf (kein ÜBERSPRUNGEN, der Nachzug
 * ist der Fall). `welt.nachziehen(nummer, kopf)` liefert den neuen Kopf, null bei Abweisung (4xx) und wirft bei unklarem Ausgang.
 * Rückgabe: ERLEDIGT (Nachzug erledigt, gemeldet oder aufgeschoben: der PR wird in diesem Lauf nicht gemergt) oder ein Abweisungsgrund { grund }.
 */
export function nachzugFall(welt, pr, z) {
  const wo = `#${pr.nummer} Kopf ${pr.kopf.slice(0, MIN_HASH)}`
  if (z.nachzuege >= NACHZUEGE_JE_LAUF) {
    welt.zeile(`NACHZUG RIEGEL ${wo}: höchstens ${NACHZUEGE_JE_LAUF} Nachzüge je Lauf, kommt im nächsten Lauf dran`)
    return ERLEDIGT
  }
  if (z.trocken) {
    z.nachzuege += 1
    welt.zeile(`WÜRDE NACHZIEHEN ${wo}: PR hinter der Basis (Trockenlauf)`)
    return ERLEDIGT
  }
  let neu
  try {
    neu = welt.nachziehen(pr.nummer, pr.kopf)
  } catch (e) {
    welt.zeile(`NACHZUG FEHLGESCHLAGEN ${wo}: ${String(e.message).split('\n')[0]}`)
    return ERLEDIGT
  }
  if (neu === null) return { grund: 'PR hinter der Basis, update-branch abgewiesen (nicht nachziehbar)' }
  z.nachzuege += 1
  welt.zeile(`NACHGEZOGEN #${pr.nummer}: Kopf ${pr.kopf.slice(0, MIN_HASH)} -> ${neu.slice(0, MIN_HASH)}, hinter der Basis; Kette und Prüfer-Ok am neuen Kopf abwarten, kommt in einem späteren Lauf dran`)
  return ERLEDIGT
}

/** Mergestatus-Tor: Abweisungsgrund, ERLEDIGT (PR war hinter der Basis, siehe `nachzugFall`) oder null für „frei“. */
function statusTor(welt, pr, z) {
  const statusGrund = mergeStatusGrund(welt, pr.nummer)
  if (statusGrund === null) return null
  if (!statusGrund.hinter) return statusGrund
  return nachzugFall(welt, pr, z)
}

/**
 * Mutationsanker gegen Basis+PR (Vorschlag 1 des Nachtberichts vom 04.12.2026: zwei je grüne PRs ergaben tote Anker auf zug, 5895 nach der Q6af-Liste,
 * 5900 nach 5889). `welt.ankerRot(pr)` -> { unklar: null | Text, fehler: [Zeilen] }; „unklar“ = der Test-Merge des PR gilt nicht gegen die jetzige
 * Basis (einmal nach Wartezeit wiederholt, dann unentschieden); ein Abruffehler wird wie „unklar“ behandelt (im Zweifel nichts mergen).
 */
export function ankerTor(welt, pr) {
  const frage = () => {
    try {
      return welt.ankerRot(pr)
    } catch (e) {
      return { unklar: `Abruf fehlgeschlagen: ${String(e.message).split('\n')[0]}` }
    }
  }
  let a = frage()
  // Dauerhaftes „unklar“ (z. B. Vergleich mit 300 oder mehr Dateien) ändert sich durch Warten nicht: keine zweite Frage (Lauf 48868666275: 14 PR je 20 s Wartezeit umsonst)
  if (a.unklar && a.dauerhaft !== true) {
    welt.warte(UNKNOWN_WARTE_MS)
    a = frage()
  }
  if (a.unklar) return { grund: `Mutationsanker-Prüfung gegen Basis+PR nicht möglich (${a.unklar})`, unentschieden: true }
  if (a.fehler.length === 0) return null
  return { grund: `Basis+PR: ${a.fehler.length} Mutationsanker nicht auffindbar: ${a.fehler.slice(0, MAX_BEFUNDE).join('; ')}` }
}

/** PR mit Basis `zug` bei aktivem Sammelzug (Basis aus den PR-Daten, `zugAktiv` aus `echteWelt`). */
const aufZug = (pr) => pr.zugAktiv === true && pr.basis === ZUG

/**
 * Wartet, solange der Bestandsbau committet (siehe BAU_WARTE_MAX_MS); `z.bauWarteRest` ist die Restzeit des ganzen Laufs, nicht je PR.
 * Rückgabe { blockiert: true } (committet auch nach der Wartezeit noch) oder { gewartet } (frei; gewartet = es wurde gewartet).
 */
function bauBlockiert(welt, z) {
  let gewartet = false
  while (welt.bauCommittet()) {
    if (z.bauWarteRest <= 0 || welt.jetzt() - z.start > z.budgetMs) return { blockiert: true }
    welt.warte(BAU_WARTE_SCHRITT_MS)
    z.bauWarteRest -= BAU_WARTE_SCHRITT_MS
    gewartet = true
  }
  return { gewartet }
}

/**
 * Einmaliges Vorladen der Listen der Basis (N-357): `welt.ankerVorladen(pr)` liefert true, wenn es gerade gearbeitet hat (erster PR einer Basis im Lauf);
 * die Dauer steht als eigener Schritt „kaltstart“ in der Zeitzeile und zählt nicht für `PR_LIMIT_MS`. Fehlt die Funktion (Attrappe), passiert nichts.
 */
function kaltstartBuchen(welt, zeiten, pr) {
  const t0 = welt.jetzt()
  if (welt.ankerVorladen?.(pr) === true) zeiten.set('kaltstart', welt.jetzt() - t0)
}

/**
 * Die Tore zwischen Kopfprüfung und Merge: nachrechnen, Mergestatus (mit Nachzug), Ankerprüfung gegen Basis+PR, auf zug die Prüfungen am gemergten Stand
 * (`zugTestsFall`), Bestandsbau (mit Warten; danach Mergestatus erneut). Rückgabe null (alle offen), `{ erledigt: true }` (Nachzug) oder `{ grund, unentschieden }` (Abweisung).
 */
function toreVorMerge(welt, pr, z) {
  const zeiten = zeitenVon(z, pr.nummer)
  // 18.12.2026 (PR 7246): läuft für diesen Kopf noch ein Prüfer, wird nicht gemergt (ein Abruffehler wirft: „Abruf fehlgeschlagen“). Warten ist kein technischer Stillstand (19.12.2026: Lauf rot).
  const lauf = pruefLaufAmKopf(welt.prueferLaeufe(), pr.nummer, pr.kopf)
  if (lauf !== null) return { grund: pruefLaufText(lauf) }
  const r = messe(welt, zeiten, 'nachrechnen', () => nachrechnenMitWiederholung(welt, pr.nummer))
  // Exit 6: zug ist seit der Einzelprüfung weitergerückt, nur der Nachzug fehlt (`zugNachzug`)
  if (r.exit === EXIT_HINTER_ZUG) return { grund: `nachrechnen Exit ${r.exit}: ${r.text}`, hinterZug: true }
  if (r.exit !== 0) {
    return { grund: `nicht als mergebar bestätigt (nachrechnen Exit ${r.exit}): ${r.text}`, unentschieden: r.exit === 2 && NOCH_NICHT_BERECHNET.test(r.text) }
  }
  const status = messe(welt, zeiten, 'status', () => statusTor(welt, pr, z))
  if (status !== null) return status
  kaltstartBuchen(welt, zeiten, pr)
  const anker = messe(welt, zeiten, 'anker', () => ankerTor(welt, pr))
  if (anker !== null) return anker
  if (summeOhneKaltstart(zeiten) > PR_LIMIT_MS) return { grund: `Zeitgrenze je PR (${PR_LIMIT_MS / 1000} s) überschritten, nur dieser PR kommt im nächsten Lauf dran`, unentschieden: true }
  // Nach der Zeitgrenze und mit eigener Frist: die Prüfungen auf zug + PR dürfen länger dauern als alle Tore davor zusammen
  const zusammen = aufZug(pr) ? messe(welt, zeiten, 'zugtests', () => zugTestsFall(welt, pr, z)) : null
  if (zusammen !== null) return zusammen
  // N-369: Der Bestandsbau baut main und schreibt nur nach main; ein Merge nach zug löst keinen Bau aus, der Bau-Riegel gilt nur für Basis main
  const bau = aufZug(pr) ? { gewartet: false } : messe(welt, zeiten, 'bau', () => bauBlockiert(welt, z))
  if (bau.blockiert) {
    return { grund: `Bestandsbau committet gerade, auch nach ${BAU_WARTE_MAX_MS / 1000} s Wartezeit je Lauf noch; ein Merge erzwänge einen zweiten Bau` }
  }
  return bau.gewartet ? messe(welt, zeiten, 'status', () => statusTor(welt, pr, z)) : null
}

/**
 * Gemergter Stufe-2-PR bekommt das Label (Daniel 27.11.2026: Prüfung nach dem Merge statt Tor davor), seit 14.12.2026 (Antwort F-a) nur bei Nutzerwirkung
 * (`brauchtNachpruefung(pfade)`); sonst steht „KEINE NACHPRÜFUNG“ im Protokoll. Scheitert das Label, steht der Fehler im Protokoll, der Merge gilt.
 */
export function markiereNachpruefung(welt, nummer, pfade) {
  if (!brauchtNachpruefung(pfade)) {
    welt.zeile(`KEINE NACHPRÜFUNG #${nummer} (keine Nutzerwirkung)`)
    return
  }
  try {
    welt.markiere(nummer, NACHPRUEFUNG_LABEL)
    welt.zeile(`NACHPRÜFUNG OFFEN #${nummer}: Label ${NACHPRUEFUNG_LABEL} gesetzt`)
  } catch (e) {
    welt.zeile(`NACHPRÜFUNG-LABEL FEHLGESCHLAGEN #${nummer}: ${String(e.message).split('\n')[0]}`)
  }
}

/** Jeder gemergte PR bekommt das Label `nacht-merger` (Erkennungsmerkmal eigener Merges); scheitert es, nur eine Warnzeile: der Merge gilt, der Lauf bleibt grün. */
export function markiereMerger(welt, nummer) {
  try {
    welt.markiere(nummer, MERGER_LABEL)
  } catch (e) {
    welt.zeile(`MERGER-LABEL FEHLGESCHLAGEN #${nummer}: ${String(e.message).split('\n')[0]}`)
  }
}

/**
 * REVIEW_REQUIRED nach einem Main-Nachzug (Ruleset `dismiss_stale`, Dirigent-Nachtrag 7218441221): Das Prüfer-Ok liegt am Vorgänger-Kopf, die Kette am neuen
 * ist grün. Dann startet der Merger den Prüfer-Lauf (`pr-pruefer.yml`, seine Übernahme schreibt bei gleichem eigenem Diff das Ok neu), sofern nicht schon
 * einer läuft; im nächsten Lauf kommt der PR als Kandidat dran. Rückgabe { fall, angestossen }: `fall` = der PR ist ein solcher Fall (keine ÜBERSPRUNGEN-Zeile).
 */
export function uebernahmeFall(welt, pr, { trocken, frei }) {
  const voll = welt.leicht(pr)
  if (!freigabeVerworfen(voll)) return { fall: false, angestossen: false }
  const wo = `#${pr.nummer} Kopf ${voll.kopf.slice(0, MIN_HASH)}`
  if (welt.pruefungLaeuft(pr.nummer)) {
    welt.zeile(`ÜBERNAHME WARTET ${wo}: Freigabe nach Main-Nachzug verworfen, ein Prüfer-Lauf steht schon in der Warteschlange oder läuft`)
    return { fall: true, angestossen: false }
  }
  if (!frei) {
    welt.zeile(`ÜBERNAHME RIEGEL ${wo}: höchstens ${UEBERNAHMEN_JE_LAUF} Anstöße je Lauf, kommt im nächsten Lauf dran`)
    return { fall: true, angestossen: false }
  }
  if (trocken === true) {
    welt.zeile(`WÜRDE ÜBERNAHME ANSTOSSEN ${wo}: Freigabe nach Main-Nachzug verworfen (Trockenlauf)`)
    return { fall: true, angestossen: true }
  }
  try {
    welt.uebernahmeAnstossen(pr.nummer, voll.kopf)
    welt.zeile(`ÜBERNAHME ANGESTOSSEN ${wo}: Freigabe nach Main-Nachzug verworfen, Prüfer-Ok am Vorgänger-Kopf`)
    return { fall: true, angestossen: true }
  } catch (e) {
    welt.zeile(`ÜBERNAHME FEHLGESCHLAGEN ${wo}: ${String(e.message).split('\n')[0]}`)
    return { fall: true, angestossen: false }
  }
}

/** Warnzeile (GitHub-Anmerkung), wenn ein Lauf nichts merget, obwohl PRs technisch nicht entschieden werden konnten; sonst null. */
export function stillstandWarnung(gemergt, unentschieden) {
  if (gemergt > 0 || unentschieden.length === 0) return null
  return `::warning::Nacht-Merger: 0 Merges, ${unentschieden.length} PR technisch nicht entschieden (${unentschieden.join(', ')})`
}

/**
 * Erste Runde eines Laufs über die offenen PRs (`offene`, von `lauf` gelesen): Übernahme-Fälle anstoßen, die PRs sammeln, die schon die Liste nicht abweist (Vor-Kandidaten, ohne weitere Abrufe);
 * jede Abweisung steht mit Grund im Protokoll. Die Einzelprüfung (Dateien, Checks, Kommentare, Prüfstufe: 4 bis 5 Abrufe je PR) macht `lauf` erst in der
 * Reihenfolge des Merges und nur, solange der Riegel offen ist (R3). PRs, die nur DIRTY sind (`nurDirty`), gehen ohne Zeile in `dirty`: sie kommen nach der
 * Merge-Runde an den Union-Nachzug (`unionNachzuege`). Ein Abruffehler der Übernahme-Prüfung trifft nur seinen PR: er kommt mit Grund ins Protokoll und in
 * `unentschieden` (von `lauf` in die Liste des Laufs übernommen), die Runde geht weiter (N-224). Rückgabe { vorKandidaten, dirty, unentschieden }.
 */
function sammleVorKandidaten(welt, trocken, offene) {
  const abgewiesen = (pr, grund) => welt.zeile(`ÜBERSPRUNGEN #${pr.nummer}: ${grund}`)
  const vorKandidaten = []
  const dirty = []
  const unentschieden = []
  let uebernahmen = 0
  for (const pr of offene) {
    if (nurDirty(pr)) {
      dirty.push(pr)
      continue
    }
    const vorab = vorabGrund(pr)
    if (vorab !== null) {
      let u
      try {
        u = pr.reviewDecision === 'REVIEW_REQUIRED' ? uebernahmeFall(welt, pr, { trocken, frei: uebernahmen < UEBERNAHMEN_JE_LAUF }) : { fall: false }
      } catch (e) {
        // Ein Abruffehler der Übernahme-Prüfung trifft nur diesen PR (technisch unentschieden), die Runde geht weiter
        unentschieden.push(`#${pr.nummer}`)
        abgewiesen(pr, `${vorab}; Abruf fehlgeschlagen bei der Übernahme-Prüfung (${ersteZeile(e)}), nur dieser PR kommt im nächsten Lauf dran`)
        continue
      }
      if (u.angestossen) uebernahmen += 1
      if (!u.fall) abgewiesen(pr, vorab)
      continue
    }
    vorKandidaten.push(pr)
  }
  return { vorKandidaten, dirty, unentschieden }
}

/**
 * Vorgänger-Köpfe, deren Freigabe weiter zählt (`vorgaengerKette` in `nacht-merger-union.mjs`, über `welt.vorgaenger`); nur gefragt, wenn die Freigabe zum Kopf
 * fehlt und es überhaupt Urteile oder Nachträge gibt. Ein Fehler heißt: keine Vorgänger (bisherige Regel), mit Zeile im Protokoll.
 */
export function mitVorgaengern(welt, voll) {
  if (voll.kommentare.length === 0) return voll
  try {
    return { ...voll, vorgaenger: welt.vorgaenger(voll) }
  } catch (e) {
    welt.zeile(`VORGÄNGER-PRÜFUNG FEHLGESCHLAGEN #${voll.nummer}: ${String(e.message).split('\n')[0]}`)
    return voll
  }
}

/**
 * Einzelprüfung eines Vor-Kandidaten (4 bis 6 Abrufe): Kandidat mit Grund oder Abweisung mit Grund ins Protokoll; null bei Abweisung. Fehlt nur die
 * zug-Spitze im Kopf (`hinterZug`), kommt der PR ohne Zeile in `z.hinterZug`: `zugNachzug` zieht nach der Merge-Runde den ersten nach und meldet alle.
 * Stehen nur Mutantenlisten im Weg, urteilt `kandidat` ein zweites Mal mit dem Beleg am gemergten Stand (`welt.listenStand`).
 */
function pruefeKandidat(welt, pr, z) {
  let voll = messe(welt, zeitenVon(z, pr.nummer), 'lesen', () => welt.details(pr))
  let urteil = kandidat(voll)
  if (urteil.freigabeFehlt === true) {
    voll = mitVorgaengern(welt, voll)
    urteil = kandidat(voll)
  }
  if (urteil.hinterZug === true && nurListen(voll.zugUeberschneidung)) {
    voll = { ...voll, ...messe(welt, zeitenVon(z, pr.nummer), 'listen', () => welt.listenStand(voll)) }
    urteil = kandidat(voll)
  }
  z.gelesen.set(pr.nummer, voll)
  if (urteil.kandidat) return { ...voll, grund: urteil.grund }
  if (urteil.hinterZug === true) z.hinterZug.push({ pr: voll, grund: urteil.grund })
  else welt.zeile(`ÜBERSPRUNGEN #${pr.nummer}: ${urteil.grund}`)
  return null
}

/** Offene PRs auf zug, die unterwegs sein können (kein Entwurf, kein Daten-PR, nicht selbst in der Nachzug-Liste); schon gelesene zuerst (ohne Abruf). */
function moeglichUnterwegs(z, ausser) {
  const prs = (z.offene ?? []).filter((p) => p.zugAktiv === true && p.basis === ZUG && !p.entwurf && !p.zweig.startsWith('daten/') && !ausser.has(p.nummer))
  const ungelesen = (p) => (z.gelesen?.has(p.nummer) ? 0 : 1)
  return prs.sort((a, b) => ungelesen(a) - ungelesen(b))
}

/** Zeitstand (Schritt -> ms) des PR in diesem Lauf. */
function zeitenVon(z, nummer) {
  if (!z.zeiten.has(nummer)) z.zeiten.set(nummer, neueZeiten())
  return z.zeiten.get(nummer)
}

const ersteZeile = (e) => String(e?.message ?? e).split('\n')[0]

/**
 * Darf auf zug gerade nachgezogen werden (Auftrag C, Daniel 07.12.2026: „der zug darf nicht blockiert werden“)? null = ja, sonst der Grund für
 * „NACHZUG WARTET“. (1) Ein offener Fahrt-PR (zug-fahrt → main), dessen Prüfkette läuft oder wartet: die Runner gehören der Fahrt. (2) Ein Kandidat
 * unterwegs (`unterwegs` in `nacht-merger-wahl.mjs`): jeder weitere Nachzug veraltete mit seinem Merge. Hat dieser Lauf schon gemergt, enthält kein
 * offener PR die neue Spitze, (2) entfällt ohne Abruf. Unlesbares sperrt (fail closed), mit Grund; der nächste Lauf fragt neu.
 */
export function zugNachzugSperre(welt, z, ausser) {
  const fahrt = (z.offene ?? []).find((p) => p.zweig === FAHRT_ZWEIG && p.basis === 'main')
  if (fahrt !== undefined) {
    let grund
    try {
      grund = fahrtWartetGrund(welt.checksVon(fahrt.nummer))
    } catch (e) {
      grund = `Prüfkette unlesbar (${ersteZeile(e)})`
    }
    if (grund !== null) return `Fahrt-PR #${fahrt.nummer}: ${grund}`
  }
  if ((z.gemergt ?? []).length > 0) return null
  for (const pr of moeglichUnterwegs(z, ausser)) {
    let u
    try {
      u = unterwegs(z.gelesen?.get(pr.nummer) ?? welt.zugStand(pr), welt.jetzt())
    } catch (e) {
      u = { art: 'unklar', grund: `Stand unlesbar (${ersteZeile(e)})` }
    }
    if (u.art === 'fehlt') u = ketteFehltFall(welt, z, pr)
    if (u.zeile !== undefined) welt.zeile(u.zeile)
    if (u.art === 'ja') return `Kandidat #${pr.nummer} unterwegs (${u.grund})`
    if (u.art !== 'nein') return `Kandidat #${pr.nummer} vielleicht unterwegs, ${u.grund}`
  }
  return null
}

/**
 * Kandidat ohne Check „PR-Prüfkette“ am Kopf (Nachbesserung C, 07.12.2026, Anlass PR 6219): zuerst die Kettenläufe am Kopf (1 Abruf,
 * `ketteLaufUrteil`: läuft oder wartet einer, bleibt er unangetastet), nur ohne Lauf Commit-Zeit und Wiederöffnen (2 weitere), `ketteFehltUrteil`
 * entscheidet. 'anstossen': einmal schließen und wieder öffnen (Kopf unverändert), danach unterwegs; scheitert der Anstoß, unterwegs mit Zeile
 * (fail closed, der nächste Lauf versucht es neu). Unlesbares stößt nie an. Rückgabe wie `unterwegs`, ggf. mit `zeile`.
 */
function ketteFehltFall(welt, z, pr) {
  let u
  let was = 'Kettenläufe'
  try {
    u = ketteLaufUrteil(welt.ketteLaeufe(pr), welt.jetzt(), pr.nummer, pr.kopf)
    was = 'Kopf-Stand'
    u ??= ketteFehltUrteil(welt.ketteFehltStand(pr), welt.jetzt(), pr.nummer, pr.kopf)
  } catch (e) {
    return { art: 'unklar', grund: `${was} unlesbar (${ersteZeile(e)})` }
  }
  if (u.art !== 'anstossen') return u
  const wo = `KETTE FEHLT #${pr.nummer} Kopf ${pr.kopf.slice(0, MIN_HASH)}`
  if (z.trocken) return { art: 'ja', grund: u.grund, zeile: `${wo}: wäre neu angestoßen (Trockenlauf)` }
  try {
    welt.neuAnstossen(pr.nummer)
  } catch (e) {
    const zeile = `${wo}: Neuanstoß gescheitert (${ersteZeile(e)})`
    if (u.spaet) return { art: 'nein', zeile: `${zeile}; KETTE FEHLT #${pr.nummer}: nicht mehr unterwegs (Kopf älter als 30 min)` }
    return { art: 'ja', grund: 'Prüfkette fehlt, Neuanstoß gescheitert', zeile }
  }
  return { art: 'ja', grund: u.grund, zeile: `${wo}: neu angestoßen` }
}

/**
 * update-branch-Nachzug eines PR hinter zug; true (Platz belegt) nur bei `ERLEDIGT` von `nachzugFall`: wirklich nachgezogen, Fehler beim Nachziehen
 * (Riegel) oder Trockenlauf. Weist GitHub den update-branch ab (`{ grund }`, z. B. HTTP 422), wurde nichts nachgezogen, der Platz bleibt frei
 * für den nächsten Kandidaten (N-309; am 12.12.2026 blockierte so #6528 in 2 von 6 Läufen alle übrigen).
 */
function updateNachzug(welt, e, z) {
  const fall = nachzugFall(welt, e.pr, z)
  if (fall.erledigt === true) return true
  welt.zeile(`ÜBERSPRUNGEN #${e.pr.nummer}: ${e.grund}; ${fall.grund}`)
  return false
}

/**
 * Nachzug auf zug (Tor am PR, 07.12.2026; Auftrag C, 07.12.2026): PRs, denen nur die zug-Spitze im Kopf fehlt (`z.hinterZug`, update-branch), und
 * DIRTY-PRs auf zug (`dirty`, Union-Nachzug) teilen sich EINEN Nachzug je Lauf: den ersten in der Merge-Reihenfolge, der wirklich nachgezogen wird
 * (jeder Nachzug startet eine volle Kette am neuen Kopf, und nach dem nächsten Merge veraltet er ohnehin). Läuft nach der Merge-Runde, damit der
 * Nachzug die Merges dieses Laufs schon enthält; gemergt wird erst in einem späteren Lauf. Sperrt `zugNachzugSperre`, wartet die ganze Liste.
 * Jede Abweisung steht mit Grund im Protokoll.
 */
export function zugNachzug(welt, z, dirty = []) {
  const eintraege = [...z.hinterZug.map((w) => ({ ...w, update: true })), ...dirty.map((pr) => ({ pr }))]
  if (eintraege.length === 0) return
  const liste = reihenfolge(eintraege.map((e) => e.pr), z.bestandRot === true).map((p) => eintraege.find((e) => e.pr === p))
  const sperre = zugNachzugSperre(welt, z, new Set(liste.map((e) => e.pr.nummer)))
  if (sperre !== null) {
    for (const e of liste) welt.zeile(`NACHZUG WARTET #${e.pr.nummer}: ${sperre}`)
    return
  }
  let belegt = null
  for (const e of liste) {
    if (belegt === null) {
      if (e.update ? updateNachzug(welt, e, z) : unionNachzugFall(welt, e.pr, z)) belegt = e.pr.nummer
    } else if (e.update) welt.zeile(`ÜBERSPRUNGEN #${e.pr.nummer}: ${e.grund}; Nachzug je Lauf nur für den nächsten Kandidaten (#${belegt})`)
    else welt.zeile(`NACHZUG RIEGEL #${e.pr.nummer} Kopf ${e.pr.kopf.slice(0, MIN_HASH)}: Mergestatus DIRTY, auf ${ZUG} höchstens ein Nachzug je Lauf (#${belegt}), kommt im nächsten Lauf dran`)
  }
}

/**
 * Ein Kandidat in der zweiten Runde (der Riegel „höchstens N Merges“ steht davor in `lauf`): Zeitbudget, Kopf, die Tore (`toreVorMerge`), dann Merge. `z` ist der Laufzustand
 * { start, budgetMs, hoechstens, trocken, gemergt, unentschieden, nachzuege, bauWarteRest }. Rückgabe true, wenn der Merge scheiterte (der Lauf endet dann), sonst false oder nichts.
 */
function mergeKandidat(welt, pr, z) {
  const abgewiesen = (grund) => welt.zeile(`ÜBERSPRUNGEN #${pr.nummer}: ${grund}`)
  if (welt.jetzt() - z.start > z.budgetMs) {
    z.unentschieden.push(`#${pr.nummer}`)
    abgewiesen(`Zeitbudget ${Math.round(z.budgetMs / 60_000)} min erschöpft, kommt im nächsten Lauf dran`)
    return false
  }
  let tor
  try {
    const kopf = welt.kopfVon(pr.nummer)
    if (kopf !== pr.kopf) {
      abgewiesen(`Kopf hat sich geändert (${pr.kopf.slice(0, 9)} -> ${kopf.slice(0, 9)}), nächster Lauf`)
      return false
    }
    tor = toreVorMerge(welt, pr, z)
  } catch (e) {
    // Ein Abruffehler trifft nur diesen PR (Lauf 48705069916 endete ganz an einem einzigen): übersprungen, der nächste PR kommt dran
    z.unentschieden.push(`#${pr.nummer}`)
    abgewiesen(`Abruf fehlgeschlagen (${ersteZeile(e)}), nur dieser PR kommt im nächsten Lauf dran`)
    return false
  }
  if (tor !== null) {
    if (tor.hinterZug === true) z.hinterZug.push({ pr, grund: tor.grund })
    else if (tor.erledigt !== true) {
      if (tor.unentschieden) z.unentschieden.push(`#${pr.nummer}`)
      abgewiesen(tor.grund)
    }
    return false
  }
  if (z.trocken) {
    z.gemergt.push(pr.nummer)
    welt.zeile(`WÜRDE MERGEN #${pr.nummer}: ${pr.grund} (Trockenlauf)`)
    return false
  }
  try {
    messe(welt, zeitenVon(z, pr.nummer), 'merge', () => welt.merge(pr))
  } catch (e) {
    welt.zeile(`MERGE FEHLGESCHLAGEN #${pr.nummer}: ${String(e.message).split('\n')[0]}`)
    return true
  }
  z.gemergt.push(pr.nummer)
  welt.zeile(`GEMERGT #${pr.nummer}: ${pr.grund}`)
  markiereMerger(welt, pr.nummer)
  if (pr.stufe === 2) markiereNachpruefung(welt, pr.nummer, pr.pfade)
}

/** Ergebniszeile eines Union-Nachzugs (`welt.unionNachziehen`: art trocken oder nachgezogen). */
function nachzugZeile(pr, r) {
  const union = r.unionDateien.length > 0 ? `, Union-Konflikt in ${r.unionDateien.join(', ')}` : ''
  if (r.art === 'trocken') return `WÜRDE NACHZIEHEN #${pr.nummer} Kopf ${pr.kopf.slice(0, MIN_HASH)}: Mergestatus DIRTY, ${pr.basis} per Union-Treiber konfliktfrei${union} (Trockenlauf)`
  return `NACHGEZOGEN #${pr.nummer}: Kopf ${pr.kopf.slice(0, MIN_HASH)} -> ${r.neu.slice(0, MIN_HASH)}, ${pr.basis} per Union-Treiber gemergt${union}; nachgezogen, Kette läuft neu, kommt in einem späteren Lauf dran`
}

/**
 * Union-Nachzug eines DIRTY-PR (Nachtbericht 07.12.2026: 11 abgenommene PRs hingen 02:36–10:00 UTC an Konflikten nur in Union-Listen). Ist er abgenommen
 * (`nachzugGrund`), mergt `welt.unionNachziehen(pr, trocken)` die Basis mit dem Union-Treiber in den Zweig und pusht ohne `--force`; gemergt wird erst in
 * einem späteren Lauf, wenn die Kette am neuen Kopf grün ist (die Freigabe zählt dort über die Vorgänger-Köpfe weiter). Ein echter Konflikt bleibt
 * ÜBERSPRUNGEN, mit Dateiliste. Teilt sich den Riegel `NACHZUEGE_JE_LAUF` mit dem update-branch-Nachzug.
 */
export function unionNachzugFall(welt, pr, z) {
  const wo = `#${pr.nummer} Kopf ${pr.kopf.slice(0, MIN_HASH)}`
  const ohneNachzug = (text) => {
    welt.zeile(text)
    return false
  }
  const ueber = (grund) => ohneNachzug(`ÜBERSPRUNGEN #${pr.nummer}: Mergestatus DIRTY, nicht CLEAN; ${grund}`)
  if (welt.jetzt() - z.start > z.budgetMs) return ueber(`Zeitbudget ${Math.round(z.budgetMs / 60_000)} min erschöpft, Nachzug im nächsten Lauf`)
  if (z.nachzuege >= NACHZUEGE_JE_LAUF) return ohneNachzug(`NACHZUG RIEGEL ${wo}: Mergestatus DIRTY, höchstens ${NACHZUEGE_JE_LAUF} Nachzüge je Lauf, kommt im nächsten Lauf dran`)
  let voll
  try {
    voll = welt.leicht(pr)
  } catch (e) {
    // Ein Abruffehler trifft nur diesen PR (technisch unentschieden), der Nachzug-Platz bleibt frei für den nächsten
    z.unentschieden.push(`#${pr.nummer}`)
    return ueber(`Abruf fehlgeschlagen (${ersteZeile(e)}), nur dieser PR kommt im nächsten Lauf dran`)
  }
  if (nachzugGrund(voll)?.startsWith('nicht abgenommen')) voll = mitVorgaengern(welt, voll)
  const grund = nachzugGrund(voll)
  if (grund !== null) return ueber(grund)
  let r
  try {
    r = welt.unionNachziehen(voll, z.trocken)
  } catch (e) {
    const text = String(e.message).split('\n')[0]
    welt.zeile(`NACHZUG FEHLGESCHLAGEN ${wo}: ${text}${/workflow/i.test(text) ? '; Token ohne Workflows-Recht?' : ''}`)
    return true
  }
  if (r.art === 'konflikt') {
    ueber(`echter Konflikt mit ${pr.basis}, auch mit Union-Treiber, in: ${r.dateien.join(', ')}`)
    konfliktAlarm(welt, voll, z)
    return false
  }
  if (r.art === 'kopf') return ueber(`Kopf hat sich geändert (${pr.kopf.slice(0, MIN_HASH)} -> ${r.jetzt.slice(0, MIN_HASH)}), nächster Lauf`)
  z.nachzuege += 1
  welt.zeile(nachzugZeile(pr, r))
  return true
}

/** Die Zeile `ZEIT #n: …` eines PR ins Protokoll (Zeitprotokoll, N-149); ohne Zeitstand (der PR wurde in diesem Lauf nie gelesen) keine Zeile. */
function zeigeZeit(welt, z, nummer) {
  const zeiten = z.zeiten.get(nummer)
  if (zeiten !== undefined) welt.zeile(zeitZeile(nummer, zeiten, welt.jetzt() - z.start))
}

/** `pruefeKandidat` für einen PR; ein Abruffehler trifft nur diesen PR (Zeile, unentschieden), nie den ganzen Lauf. Rückgabe wie `pruefeKandidat`. */
function lesePr(welt, z, vor) {
  try {
    return pruefeKandidat(welt, vor, z)
  } catch (e) {
    z.unentschieden.push(`#${vor.nummer}`)
    welt.zeile(`ÜBERSPRUNGEN #${vor.nummer}: Abruf fehlgeschlagen beim Lesen (${ersteZeile(e)}), nur dieser PR kommt im nächsten Lauf dran`)
    return null
  }
}

/**
 * Nach dem Lesen absehbar langsam: der Kopf liegt hinter der zug-Spitze (`hinterZug` = behind_by > 0). Dann gilt der Test-Merge von GitHub nicht gegen die
 * jetzige Basis, und die Ankerprüfung liest die Überlagerung selbst (mehr Abrufe; bei 300 und mehr Dateien im Vergleich ohne Ergebnis, Lauf 48868666275:
 * 14 PR je 35 s). Solche Bereiten kommen erst nach allen anderen an die teuren Tore.
 */
export const erwartetLangsam = (pr) => Number.isInteger(pr.hinterZug) && pr.hinterZug > 0

/**
 * Ein Vor-Kandidat im Merge: Riegel, billige Bereitschaftsprüfung (Lesen), teure Tore und Merge, je PR mit Zeitzeile. `e` = { vor, pr?, gemergtBeimLesen? }; mit
 * `erste` wird ein absehbar langsamer PR (`erwartetLangsam`) nur gelesen und zurückgestellt. Rückgabe 'fehler' (Merge scheiterte, der Lauf endet), 'spaeter' oder null.
 */
function bearbeite(welt, z, e, zugHoechstens, erste) {
  const r = bearbeiteEinzeln(welt, z, e, zugHoechstens, erste)
  // `fertig`: der PR hat in diesem Lauf sein Urteil bekommen (Zeile oder Merge); nur ein zurückgestellter (`spaeter`) noch nicht
  if (r !== 'spaeter') e.fertig = true
  return r
}

/** Der Rumpf von `bearbeite`. */
function bearbeiteEinzeln(welt, z, e, zugHoechstens, erste) {
  const riegel = mergeRiegel(e.vor, z.hoechstens, zugHoechstens)
  if (z.gemergt.length >= riegel) {
    // Riegel erreicht: der Rest wird nicht mehr einzeln geprüft (spart je PR 4 bis 5 Abrufe), die Reihenfolge entscheidet wie bisher
    welt.zeile(`ÜBERSPRUNGEN #${e.vor.nummer}: Riegel: höchstens ${riegel} Merges je Lauf, nicht geprüft, kommt im nächsten Lauf dran`)
    zeigeZeit(welt, z, e.vor.nummer)
    z.ungeprueft += 1
    return null
  }
  // Ein Merge dieses Laufs bewegt die Basis: der zug-Stand (`hinterZugFeld`) eines schon gelesenen PR auf zug wird dann frisch gelesen
  const veraltet = e.pr !== undefined && e.vor.zugAktiv === true && e.vor.basis === ZUG && z.gemergt.length > e.gemergtBeimLesen
  if (e.pr === undefined || veraltet) {
    e.pr = lesePr(welt, z, e.vor)
    e.gemergtBeimLesen = z.gemergt.length
  }
  if (e.pr === null) {
    zeigeZeit(welt, z, e.vor.nummer)
    return null
  }
  if (erste && erwartetLangsam(e.pr)) return 'spaeter'
  z.kandidaten += 1
  const gescheitert = mergeKandidat(welt, e.pr, z)
  zeigeZeit(welt, z, e.pr.nummer)
  return gescheitert === true ? 'fehler' : null
}

/**
 * Eine Runde über `liste` ({ vor }-Einträge): `bearbeite` je PR; mit `spaeter` (Liste) kommen absehbar langsame Bereite dorthin statt an die teuren Tore (Runde 1),
 * ohne (null) ist es Runde 2 über die zurückgestellten. Rückgabe true, wenn ein Merge scheiterte (der Lauf endet dann).
 */
function mergeRunde(welt, z, liste, zugHoechstens, spaeter) {
  return liste.some((e) => {
    const r = bearbeite(welt, z, e, zugHoechstens, spaeter !== null)
    if (r === 'spaeter') spaeter.push(e)
    return r === 'fehler'
  })
}

/**
 * Endete der Lauf an einem gescheiterten Merge (`mergeRunde` bricht ab), blieben die übrigen PRs ohne jede Zeile (stiller Ausstieg, N-329): jeder, der kein
 * Urteil bekam (`fertig`), steht jetzt mit Grund im Protokoll und zählt als technisch unentschieden.
 */
function ungeprueftMelden(welt, z, erste) {
  for (const e of erste.filter((x) => x.fertig !== true)) {
    welt.zeile(`ÜBERSPRUNGEN #${e.vor.nummer}: Lauf nach gescheitertem Merge beendet, nicht geprüft, kommt im nächsten Lauf dran`)
    z.unentschieden.push(`#${e.vor.nummer}`)
  }
}

/**
 * Ein Lauf. `welt` bringt alle Seiteneffekte mit (im Test eine Attrappe):
 *   offene() -> PRs der Liste; details(pr) -> pr + { kopf, stufe, pfade, checks, kommentare }; kopfVon(n);
 *   nachrechnen(n) -> { exit, text }; zugTests(pr) -> Urteil von `zug-tests.mjs`; bauCommittet(); bestandRot(); merge(pr); zeile(text);
 *   vorgaenger(pr) -> [Köpfe]; unionNachziehen(pr, trocken) -> Ergebnis von `unionNachzug` (`nacht-merger-union.mjs`);
 *   kommentiere(n, text), markiere(n, label), labelEntfernen(n, label) (Konflikt-Alarm, `nacht-merger-konflikt.mjs`).
 * `ereignis` (`ereignisAus` in `nacht-merger-ereignis.mjs`): mit Ereignis nur der PR des auslösenden Laufs (Basis zug), ohne passenden PR kein Scan;
 * `z.offene` bleibt die ganze Liste (die Nachzug-Sperre fragt nach anderen Kandidaten unterwegs).
 * Rückgabe { gemergt: [Nummern], fehler: Zahl, stillstand }.
 */
export function lauf(welt, { hoechstens = HOECHSTENS_VORGABE, zugHoechstens = hoechstens === HOECHSTENS_VORGABE ? ZUG_MERGES_JE_LAUF : hoechstens, trocken = false, budgetMs = BUDGET_MS, ereignis = null } = {}) {
  const z = { start: welt.jetzt(), budgetMs, hoechstens, trocken, gemergt: [], unentschieden: [], nachzuege: 0, bauWarteRest: BAU_WARTE_MAX_MS, hinterZug: [], gelesen: new Map(), zeiten: new Map(), kandidaten: 0, ungeprueft: 0 }
  const offene = welt.offene()
  const { prs, zeile } = auswahl(offene, ereignis)
  if (zeile !== null) welt.zeile(zeile)
  if (prs.length === 0) return { gemergt: [], fehler: 0, stillstand: false }
  const { vorKandidaten, dirty, unentschieden } = sammleVorKandidaten(welt, trocken, prs)
  z.unentschieden.push(...unentschieden)
  z.offene = offene
  konfliktLabelAufraeumen(welt, prs, z)
  z.bestandRot = welt.bestandRot()
  let fehler = 0
  // Runde 1: billige Bereitschaftsprüfung (Lesen) je PR in Merge-Reihenfolge; nicht Bereite kosten kein teures Tor, absehbar langsame Bereite (`erwartetLangsam`)
  // werden zurückgestellt. Runde 2: die zurückgestellten, wie bisher mit frischem Lesen nach einem Merge.
  const spaeter = []
  const erste = reihenfolge(vorKandidaten, z.bestandRot).map((vor) => ({ vor }))
  if (mergeRunde(welt, z, erste, zugHoechstens, spaeter) || mergeRunde(welt, z, spaeter, zugHoechstens, null)) fehler += 1
  ungeprueftMelden(welt, z, erste)
  const { kandidaten, ungeprueft } = z
  // Nach der Merge-Runde: ein Merge in diesem Lauf bewegt die Basis, der Nachzug holt dann gleich den neuen Stand
  zugNachzug(welt, z, dirty.filter(aufZug))
  for (const pr of dirty.filter((p) => !aufZug(p))) unionNachzugFall(welt, pr, z)
  welt.zeile(`Nacht-Merger: ${z.gemergt.length} ${trocken ? 'wären gemergt' : 'gemergt'}, ${fehler} Fehler, ${kandidaten} Kandidaten${ungeprueft > 0 ? `, ${ungeprueft} nach dem Riegel nicht geprüft` : ''}`)
  const warnung = stillstandWarnung(z.gemergt.length, z.unentschieden)
  if (warnung !== null) welt.zeile(warnung)
  return { gemergt: z.gemergt, fehler, stillstand: warnung !== null }
}

/** Exit 1 bei einem fehlgeschlagenen Merge oder bei Stillstand (0 Merges, PR technisch unentschieden): der rote Lauf fällt der Wache auf. */
export const exitCode = (ergebnis) => (ergebnis.fehler > 0 || ergebnis.stillstand ? 1 : 0)

/** Argumente: `--trocken`, `--hoechstens N`; sonst null (Aufruffehler). */
export function argumente(argv) {
  const opt = { trocken: false, hoechstens: HOECHSTENS_VORGABE }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--trocken') opt.trocken = true
    else if (argv[i] === '--hoechstens' && /^[1-9]\d?$/.test(argv[i + 1] ?? '')) opt.hoechstens = Number(argv[++i])
    else return null
  }
  return opt
}

/**
 * Startlogik: Argumente lesen, `weltHole()` erst bei gültigen Argumenten rufen, Lauf mit den Optionen und dem Ereignis aus `env`; danach die Abrufzeile
 * (`welt.abrufe()`, `welt.kontingent()` vor und nach dem Lauf) ins Protokoll. Rückgabe ist der Prozess-Exit (2 = Aufruffehler).
 */
export function starte(argv, weltHole, env = process.env) {
  const opt = argumente(argv)
  if (opt === null) {
    console.error('Aufruf: node tools/nacht-merger.mjs [--trocken] [--hoechstens N]')
    return 2
  }
  const welt = weltHole()
  const vor = welt.kontingent()
  const ergebnis = lauf(welt, { ...opt, ereignis: ereignisAus(env) })
  welt.zeile(abrufZeile(welt.abrufe(), vor, welt.kontingent()))
  return exitCode(ergebnis)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { echteWelt } = await import('./nacht-merger-welt.mjs')
  process.exit(starte(process.argv.slice(2), echteWelt))
}
