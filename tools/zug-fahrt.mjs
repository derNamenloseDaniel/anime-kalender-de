/**
 * Fahrt des Sammelzugs (P2b): Ablauf für .github/workflows/zug-fahrt.yml. Entscheidungen stehen als reine Funktionen in tools/zug.mjs, hier nur git und gh.
 *   start     Zug plus main als Schnappschuss bauen und den Weg wählen (fahrtWeg in tools/zug.mjs, Begründung im Log):
 *             schnell, wenn (a) der Baum der zug-Spitze gleich dem Kopf des dort gemergten PR ist und dessen Kette grün war und (b) main nur Pfade der
 *             Datenläufe bringt: Abfahrt ohne Kette im selben Lauf (Vorlauf ≈ Laufzeit des Jobs, wenige Minuten), wie nach grüner Kette;
 *             sonst Kettenweg: als `zug-fahrt` pushen, PR zug-fahrt → main öffnen (die Kette läuft auf dem PR-Kopf), Weg als PR-Kommentar
 *   urteil    Kette auf `zug-fahrt` fertig: grün → Herkunft jedes Zug-Commits prüfen (tools/zug-herkunft.mjs; fremd: keine Fahrt, scharf Halt), dann Fast-Forward
 *             nur `--dry-run`, mit `--schieben` echt (ohne --force, dann bau-deploy); rot → Probe „main allein“ (`zug-probe`) starten.
 *             Kette auf `zug-probe` fertig: Schuldsuche mit Ratschen gegen die Basisgrenzen, Ergebnis im Fahrt-Log. Scharf (Schalter an): genau ein PR → Revert auf
 *             `zug` und Kommentar am PR, sonst einmal je Fahrt-Kopf den roten Job der Fahrt-Kette neu starten (grün → Ausreißer, die Fahrt fährt), erst danach
 *             Halt (Zweig `zug-halt`, tools/zug-halt.mjs); ohne Schalter steht nur der Revert-Plan im Log.
 *   bau-deploy  Bau und Deploy per workflow_dispatch (nach dem echten Schieben; zug-fahrt.yml: modus bau-deploy; urteil --schieben startet es selbst)
 * Aufruf: node tools/zug-fahrt.mjs start|urteil|bau-deploy [--trocken|--auto] [--takt] [--zweig zug-fahrt|zug-probe --lauf <Nr>]
 * `--auto` liest tools/zug-aktiv.json auf origin/main: `start --auto` (Wecker) ist ohne `aktiv: true` trocken, `urteil --auto` (Kettenlauf) schiebt nur mit ihm.
 * `--trocken` schreibt nichts (kein Push, kein PR, kein Kommentar, kein Dispatch). main wird nur mit `--schieben` bewegt (oder `urteil --auto` bei gelegtem Schalter).
 * `--takt` (nur start): Der Wecker hat gestartet. Ohne ihn gilt der Start als von Hand und wird abgewiesen, wenn er einer geplanten Fahrt des Tages den Platz
 *   nähme (handstartSperre). Fracht nur aus Erweiterungs-Dateien zählt nicht in die Grenze und wird von ihr nie aufgehalten.
 * Abfahrt (tools/zug-abfahrt.mjs): höchstens 12 Fahrten je Berliner Tag, Bot-Stand nach grüner Kette nachholen, danach Nachzug von main in den Zug.
 * Steht der Zweig `zug-halt` auf origin (rote Fahrt ohne eindeutigen PR, gescheiterter Revert oder Nachzug), fährt `start` nur eine Probefahrt je neuer
 *   zug-Spitze (probefahrt, urteilBeiHalt): grün löst den Halt und die Fahrt fährt normal, rot schreibt ihn fort; zug unverändert → nichts.
 * Die App (GH_TOKEN) pusht, damit die Kette auf dem Zweig anläuft; Pushes mit dem Workflow-Token lösen keine Läufe aus.
 */
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { mitLimit } from './kind-mit-limit.mjs'
import { logJobs } from './zug-trocken.mjs'
import { leseZugAktiv } from './zug-aktiv.mjs'
import { FAHRT_MERGE, TAGES_GRENZE, ausnahmenZeile, erweiterungsZeile, fahrtenHeute, handstartSperre, holeBotStand, nachzug } from './zug-abfahrt.mjs'
import { nurErweiterungGit } from './pr-nur-erweiterung.mjs'
import { AUSNAHME_LABEL } from './zug-tor.mjs'
import { loeseMergeKonflikt, nenne } from './zug-bau-dateien.mjs'
import { HALT_ZWEIG, aktualisiereHalt, liesHalt, loeseHalt, nimmAusDemZug, probeNoetig, ruecknahmeText, setzeHalt } from './zug-halt.mjs'
import { zugHerkunft, zugPrVonCommit } from './zug-herkunft.mjs'
import { zusammenText } from './zug-zusammenfuehren.mjs'
import { FAHRT_ZWEIG, KETTE_NAME, PROBE_ZWEIG, datenbilanzMeldung, ersteProbeRot, probeNachricht, probeNummer, rotePruefungen, rotReaktion, basisGrenzen, basisRef, bauUndDeployBefehle, fahrtLog, fahrtSchritt, fahrtWeg, ffEntscheidung, ketteArt, ratschenZustand, revertPlan, schuldsuche, zugEintraege, zugStandGeprueft } from './zug.mjs'

const KETTE = 'pr-pruefung.yml'
const SCHALTER_PFAD = 'tools/zug-aktiv.json'
const GIT_LIMIT_MS = 120_000
const PR_TEXT = 'Sammelfahrt des Zugs, wird von zug-fahrt.yml verwaltet, nicht von Hand mergen.\n\nPatch Notes: keine – CI: Fahrt-PR, die Unter-PRs tragen ihre eigenen Patch Notes, 0 Titel/Termine/Meldungen/Wege/Zeilen.'

export const gitIn = (cwd) => (args) => mitLimit('git', args, { encoding: 'utf8', cwd, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }, { limitMs: GIT_LIMIT_MS })
export const ghIn = (cwd) => (args) => mitLimit('gh', args, { encoding: 'utf8', cwd, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }, { limitMs: GIT_LIMIT_MS })

/** Meldung und Exit-Code in einem (`melde` darf etwas zurückgeben, z. B. Array.push). */
const ende = (melde, text, code = 0) => {
  melde(text)
  return code
}

const versuche = (fn) => {
  try {
    return fn()
  } catch {
    return null
  }
}

/** Gibt es den Zweig auf origin? (`ls-remote` liefert bei fehlendem Zweig nichts, aber Exit 0.) */
export const remoteHat = (git, zweig) => git(['ls-remote', '--heads', 'origin', zweig]).trim() !== ''

/** Kopf eines Zweigs auf origin oder null. */
const remoteKopf = (git, zweig) => git(['ls-remote', '--heads', 'origin', zweig]).split('\t')[0].trim() || null

/**
 * Liegt dieser Stand (gleicher Zug-Kopf und gleiches main) schon auf zug-fahrt? Der Merge-Commit trägt die Uhrzeit und ist nie gleich,
 * darum zählen die Eltern (der Kopf aus bereiteFahrt hat immer zwei); ein erneuter Push desselben Stands löste ohnehin keine Kette aus.
 */
function schonGefahren(git, kopf) {
  const fern = remoteKopf(git, FAHRT_ZWEIG)
  if (fern === null) return false
  if (fern === kopf) return true
  git(['fetch', '--quiet', 'origin', FAHRT_ZWEIG])
  const eltern = (sha) => git(['rev-list', '--parents', '-n', '1', sha]).trim().split(' ').slice(1)
  const [a, b] = [eltern(fern), eltern(kopf)]
  return a.length === b.length && a.every((e, i) => e === b[i])
}

const istVorfahr = (git, a, b) => versuche(() => git(['merge-base', '--is-ancestor', a, b]) ?? '') !== null

/** zug-Spitze einer Fahrt: erster Elternteil des Schnappschusses (bereiteFahrt setzt main immer als zweiten), für die Marke `Zug-Spitze:` im Halt. */
const ersteEltern = (git, kopf) => git(['rev-parse', `${kopf}^1`]).trim()

/**
 * Zug-Zweig lokal als `zug-fahrt` anlegen und main hereinholen. Rückgabe { art, ... }:
 *   kein-zug (origin/zug fehlt), leer (Zug hat nichts, was main nicht hat), konflikt { dateien }, bereit { kopf, zugVorher, botDateien?, zusammen? }.
 * Konflikte nur in Bot-Dateien (`mainGewinnt`, tools/zug-bau-dateien.mjs) löst der Stand von main, `botDateien` nennt sie; die News-Historie wird zusammengeführt
 * (tools/zug-zusammenfuehren.mjs), `zusammen` meldet es. Ist eine andere Datei im Konflikt oder widersprechen sich Zug und main, wird der
 * Merge abgebrochen (nichts bleibt halb stehen) und `dateien` nennt nur die echten Konfliktdateien.
 */
export function bereiteFahrt(git) {
  git(['fetch', '--quiet', 'origin', 'main'])
  if (!remoteHat(git, 'zug')) return { art: 'kein-zug' }
  git(['fetch', '--quiet', 'origin', 'zug'])
  if (git(['rev-list', '--count', 'origin/main..origin/zug']).trim() === '0') return { art: 'leer' }
  const zugVorher = git(['rev-parse', 'origin/zug']).trim()
  git(['checkout', '-q', '-B', FAHRT_ZWEIG, 'origin/zug'])
  // Steckt main schon im Zug, ist der Merge ein Nichts (kein neuer Commit).
  if (versuche(() => git(['merge', '--no-edit', '-m', "Merge branch 'main' into zug", 'origin/main']) ?? '') === null) {
    const { botDateien, zusammen, dateien } = loeseMergeKonflikt(git)
    if (dateien) return { art: 'konflikt', dateien }
    return { art: 'bereit', kopf: git(['rev-parse', 'HEAD']).trim(), zugVorher, botDateien, zusammen }
  }
  // Ohne neuen Commit trotzdem ein Merge-Commit: er ist die Marke, an der fahrtenHeute die Fahrten des Tages auf main zählt (Baum = Zug).
  if (git(['rev-parse', 'HEAD']).trim() === zugVorher) git(['reset', '-q', '--hard', git(['commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-p', 'origin/main', '-m', FAHRT_MERGE]).trim()])
  return { art: 'bereit', kopf: git(['rev-parse', 'HEAD']).trim(), zugVorher }
}

/** Offener PR mit diesem Kopfzweig gegen main (Nummer) oder null. */
export const offenerPr = (gh, zweig) => JSON.parse(gh(['pr', 'list', '--head', zweig, '--base', 'main', '--state', 'open', '--json', 'number'])).at(0)?.number ?? null

/** Kettenläufe (pull_request) auf einem Zweig, neueste zuerst: [{ databaseId, headSha, status, conclusion, attempt }] (attempt: Versuch, 1 ohne Neustart). */
export const ketteLaeufe = (gh, zweig) =>
  JSON.parse(gh(['run', 'list', '--workflow', KETTE, '--branch', zweig, '--event', 'pull_request', '--limit', '10', '--json', 'databaseId,headSha,status,conclusion,attempt']))

/** Schreibt Zeilen ins Schrittprotokoll (wenn vorhanden) und als Kommentar an den PR (außer trocken). */
export function schreibeLog(zeilen, { gh, pr, trocken, melde, zusammenfassung = process.env.GITHUB_STEP_SUMMARY }) {
  for (const z of zeilen) melde(z)
  if (zusammenfassung) appendFileSync(zusammenfassung, `${zeilen.join('\n')}\n`)
  if (!trocken && pr) gh(['pr', 'comment', String(pr), '--body', zeilen.join('\n')])
}

/**
 * Tagesgrenze der Webseite für die Fahrt mit Kopf `kopf`: null = sie darf fahren, sonst die Meldung. Schreibt die Zahlen des Tages ins Log. `ctx.takt`: vom
 * Wecker gestartet; fehlt es, gilt der Start als von Hand.
 */
function tagesgrenze(ctx, kopf, jetzt) {
  const { git, gh, melde } = ctx
  const heute = fahrtenHeute(git, jetzt)
  melde(`Fahrten heute (Berliner Tag): ${heute.gezaehlt} von ${TAGES_GRENZE}`)
  melde(erweiterungsZeile(ctx, jetzt, AUSNAHME_LABEL, heute.nurErweiterung))
  melde(ausnahmenZeile(gh, jetzt, AUSNAHME_LABEL))
  if (nurErweiterungGit(git, 'origin/main', kopf).ja) {
    melde('Fracht nur Erweiterung: zählt nicht in die Tagesgrenze')
    return null
  }
  if (heute.gezaehlt >= TAGES_GRENZE) return 'Tagesgrenze erreicht: keine Fahrt bis Mitternacht (Berlin)'
  const hand = ctx.takt === true ? null : handstartSperre(heute.gezaehlt, jetzt)
  return hand === null ? null : `::warning::${hand}`
}

/** Fahrt starten: Schnappschuss bauen und PR öffnen. Eine laufende Fahrt wird nicht gestört. */
export function start(ctx) {
  const { gh, git, melde, trocken, jetzt = new Date() } = ctx
  const pr = offenerPr(gh, FAHRT_ZWEIG)
  if (pr !== null && ketteLaeufe(gh, FAHRT_ZWEIG).some((l) => l.status !== 'completed')) {
    melde(`Fahrt läuft (PR #${pr}), keine neue`)
    return 0
  }
  const halt = liesHalt(git)
  const spitze = halt ? remoteKopf(git, 'zug') : null
  if (halt && !probeNoetig(halt, spitze)) return ende(melde, ohneProbe(halt, spitze))
  const fahrt = bereiteFahrt(git)
  if (fahrt.art === 'kein-zug') return ende(melde, 'Zweig zug fehlt auf origin: keine Fahrt (P2a legt ihn an)')
  if (fahrt.art === 'leer') return ende(melde, 'Zug ist leer (nichts, was main nicht hat): keine Fahrt')
  if (fahrt.art === 'konflikt') {
    melde(`FEHLER main lässt sich nicht in den Zug holen, Konflikt in: ${fahrt.dateien.join(', ')}`)
    return 1
  }
  melde(`Fahrt ${fahrt.kopf.slice(0, 9)}: Zug ${fahrt.zugVorher.slice(0, 9)} plus main`)
  if (fahrt.botDateien?.length) melde(`Bot-Datei(en) vom Stand main übernommen: ${nenne(fahrt.botDateien)}`)
  const laut = zusammenText(fahrt.zusammen)
  if (laut) melde(laut)
  const grenze = tagesgrenze(ctx, fahrt.kopf, jetzt)
  if (grenze !== null) return ende(melde, grenze)
  if (halt) return probefahrt(ctx, fahrt, halt, pr)
  const weg = waehleWeg(ctx, fahrt)
  for (const z of weg.zeilen) melde(z)
  if (laut) weg.zeilen.push(laut) // auch in Schrittzusammenfassung und PR-Kommentar
  if (weg.art === 'schnell') return schnelleFahrt(ctx, fahrt.kopf, weg, pr)
  if (trocken) return ende(melde, 'trocken: kein Push, kein PR')
  if (schonGefahren(git, fahrt.kopf)) return ende(melde, 'Zug und main unverändert seit der letzten Fahrt: keine neue (ein Push desselben Kopfs löste keine Kette aus)')
  pushMitPr({ gh, git }, FAHRT_ZWEIG, fahrt.kopf, 'chore(zug): Fahrt', pr)
  schreibeLog([`## Fahrt ${fahrt.kopf.slice(0, 9)}: Kettenweg`, ...weg.zeilen], { gh, pr: offenerPr(gh, FAHRT_ZWEIG), trocken, melde: () => {} })
  return 0
}

/** Warum bei stehendem Halt keine Probefahrt startet (probeNoetig nein). */
function ohneProbe(halt, spitze) {
  const kopf = `Zug steht (Zweig ${HALT_ZWEIG} auf origin, Grund: ${halt.grund})`
  if (!halt.spitze) return `${kopf}: Halt ohne Zug-Spitze (vor der Selbstheilung gesetzt), keine Probe, von Hand lösen`
  if (!spitze) return `${kopf}: Zweig zug fehlt, keine Probe`
  if (spitze === halt.spitze) return `${kopf}: zug ${spitze.slice(0, 9)} unverändert seit dem Halt, keine Probe`
  return `${kopf}: Probe auf zug ${spitze.slice(0, 9)} schon gestartet, keine zweite`
}

/**
 * Probefahrt bei stehendem Halt (zug hat eine neue Spitze): immer Kettenweg (volle Prüfkette, kein schneller Weg), main bleibt bis zum Urteil unberührt.
 * Die Spitze steht vor dem Push als `Probe:` im Halt, damit keine zweite Probe auf ihr startet; das Urteil fällt in urteilBeiHalt.
 */
function probefahrt(ctx, fahrt, halt, pr) {
  const { gh, git, melde, trocken } = ctx
  const spitze = fahrt.zugVorher
  if (!probeNoetig(halt, spitze)) return ende(melde, ohneProbe(halt, spitze))
  const zeile = `## Probefahrt ${fahrt.kopf.slice(0, 9)}: zug ${spitze.slice(0, 9)} ist neu seit dem Halt (${halt.spitze.slice(0, 9)}), volle Kette; grün löst den Halt, rot schreibt ihn fort`
  if (trocken) return ende(melde, `${zeile}; trocken: kein Push, kein PR, Halt unverändert`)
  melde(aktualisiereHalt(git, halt, { ...halt, probe: spitze }))
  pushMitPr({ gh, git }, FAHRT_ZWEIG, fahrt.kopf, 'chore(zug): Fahrt', pr)
  schreibeLog([zeile], { gh, pr: offenerPr(gh, FAHRT_ZWEIG), trocken, melde })
  return 0
}

/**
 * Bedingung (a) lesen: PR, dessen Merge-Commit die zug-Spitze ist (zugPrVonCommit), Baum seines Kopfs (git fetch refs/pull/<N>/head),
 * Kettenläufe auf genau dem Kopf (nur bei gleichem Baum). Jeder Lese- oder Abruffehler ist kein Beleg (fail closed): { ok: false, grund }.
 */
export function zugStandBeleg({ gh, git }, zugSpitze) {
  try {
    const pr = zugPrVonCommit(gh, zugSpitze) ?? null
    const zugBaum = git(['rev-parse', `${zugSpitze}^{tree}`]).trim()
    const kopf = pr?.head?.sha
    if (!kopf) return zugStandGeprueft({ zugBaum, pr, kopfBaum: null, laeufe: [] })
    git(['fetch', '--quiet', 'origin', `refs/pull/${pr.number}/head`])
    const kopfBaum = git(['rev-parse', `${kopf}^{tree}`]).trim()
    const laeufe = kopfBaum === zugBaum ? JSON.parse(gh(['run', 'list', '--workflow', KETTE, '--commit', kopf, '--event', 'pull_request', '--limit', '10', '--json', 'databaseId,headSha,status,conclusion,workflowName'])) : []
    return zugStandGeprueft({ zugBaum, pr, kopfBaum, laeufe })
  } catch (e) {
    return { ok: false, grund: `Beleg nicht lesbar: ${String(e?.stderr || e?.message || e).trim().split('\n')[0]}` }
  }
}

/** Weg der Fahrt (fahrtWeg in tools/zug.mjs): (a) aus zugStandBeleg, (b) was der Schnappschuss gegenüber der zug-Spitze ändert, also was main zusätzlich bringt. */
function waehleWeg(ctx, fahrt) {
  const geprueft = zugStandBeleg(ctx, fahrt.zugVorher)
  const pfade = ctx.git(['diff', '--no-renames', '--name-only', fahrt.zugVorher, fahrt.kopf]).split('\n').filter(Boolean)
  return fahrtWeg({ geprueft, pfade })
}

/**
 * Schneller Weg: den Schnappschuss ohne Kette abfahren (abfahrt: Herkunft, Fast-Forward, Bot-Stand; danach nachAbfahrt), im selben Lauf wie der Start.
 * Scharf nur bei gelegtem Schalter auf main und nicht trocken, sonst Dry-Run. Kein Push auf zug-fahrt (er startete die Kette); das Log geht in die
 * Schrittzusammenfassung und, falls ein Fahrt-PR offen ist, als Kommentar an ihn.
 */
function schnelleFahrt(ctx, kopf, weg, pr) {
  const scharf = { ...ctx, schieben: !ctx.trocken && zugAktivAufMain(ctx.git) }
  const schritt = { art: 'ff-pruefen' }
  const herkunft = abfahrt(scharf, kopf, schritt)
  const log = [`## Fahrt ${kopf.slice(0, 9)}: schneller Weg, Schritt ${schritt.art}${schritt.grund ? ` (${schritt.grund})` : ''}`, ...weg.zeilen]
  if (herkunft) log.push(herkunft.zeile)
  return nachAbfahrt(scharf, { log, schritt, halt: herkunft?.halt === true, pr })
}

/**
 * Kopf auf den Zweig pushen (der Push der App löst die Kette aus). Gibt es noch keinen PR, geht ein Platzhalter voraus: das Workflow-Token öffnet den PR,
 * aber ein PR, den es öffnet, startet keine Kette; erst der Push danach (synchronize) tut es. Den PR mit dem App-Token anzulegen sperrt app-token-sperre.
 */
export function pushMitPr({ gh, git }, zweig, kopf, titel, vorhandenerPr) {
  const push = (sha) => git(['push', '--force', 'origin', `${sha}:refs/heads/${zweig}`])
  if (vorhandenerPr === null) {
    push(git(['commit-tree', 'origin/main^{tree}', '-p', 'origin/main', '-m', 'Platzhalter: die Kette startet mit dem nächsten Push']).trim())
    gh(['pr', 'create', '--base', 'main', '--head', zweig, '--title', titel, '--body', PR_TEXT])
  }
  push(kopf)
}

/** Datei am Basisstand lesen oder null (git show). */
const liesAm = (git, ref) => (datei) => versuche(() => git(['show', `${ref}:${datei}`]))

const zugPrsVon = (git) =>
  zugEintraege(git(['log', '-m', '--first-parent', '--name-only', '--format=%x01%H%x09%P%x09%s', `origin/main..origin/${FAHRT_ZWEIG}`])).filter((e) => e.nr !== null)

/** Texte der Unter-PRs (Nummer → Beschreibung), nur wenn ein Job die Datenbilanz meldet (je PR ein Abruf); nicht lesbar → fehlt, keine Zuordnung. */
function prTexteBeiDatenbilanz(gh, zugPrs, jobs) {
  const texte = {}
  if (!jobs.some((j) => datenbilanzMeldung(j.meldung))) return texte
  for (const p of zugPrs) {
    const body = versuche(() => JSON.parse(gh(['pr', 'view', String(p.nr), '--json', 'body'])).body)
    if (typeof body === 'string') texte[p.nr] = body
  }
  return texte
}

function grenzenDerFahrt(git) {
  const [, , zweiter] = git(['rev-list', '--parents', '-n', '1', `origin/${FAHRT_ZWEIG}`]).trim().split(' ')
  // Die Marke (main steckte schon im Zug) hat zwei Eltern, holte aber nichts: Basis wie ohne Merge.
  const eltern = zweiter && !istVorfahr(git, zweiter, `origin/${FAHRT_ZWEIG}^1`) ? 2 : 1
  return basisGrenzen(liesAm(git, basisRef(eltern)))
}

/**
 * Fast-Forward von main auf den Zug-Kopf. Ohne `schieben` (und mit `trocken`) nur als Dry-Run; mit `schieben` der echte Push ohne `--force`:
 * ist main nicht mehr Vorfahr, lehnt der Server ab und nichts bewegt sich ('main-holen'). Ändert `schritt` und gibt es zurück.
 */
function schiebeMain({ git, trocken, schieben }, zugKopf, schritt) {
  const echt = schieben === true && !trocken
  const ergebnis = versuche(() => git(['push', ...(echt ? [] : ['--dry-run']), 'origin', `${zugKopf}:refs/heads/main`]))
  if (ergebnis === null) return Object.assign(schritt, { art: 'main-holen', grund: `${echt ? 'Push' : 'Dry-Run'} abgelehnt: main ist weitergelaufen` })
  if (echt) return Object.assign(schritt, { art: 'geschoben', grund: 'main steht jetzt auf dem Zug-Kopf (Fast-Forward), Bau und Deploy werden gestartet' })
  return Object.assign(schritt, { grund: 'Dry-Run ok, geschoben wird nur mit --schieben (der Dry-Run prüft das Ruleset nicht)' })
}

/** main ist weitergelaufen: Bot-Stand nachholen (tools/zug-abfahrt.mjs); geholt → 'geschoben', sonst bleibt 'main-holen' mit Grund. */
function holeBotStandIn(git, zugKopf, schritt) {
  const r = holeBotStand(git, zugKopf)
  let geloest = r.botDateien?.length ? `; Konflikt gelöst, vom Stand main übernommen: ${nenne(r.botDateien)}` : ''
  if (r.zusammen?.length) geloest += `; ${zusammenText(r.zusammen)}`
  if (r.grenzen?.length) geloest += `; neue Grenze von main nachgerechnet und eingehalten: ${r.grenzen.join(', ')}`
  if (r.art === 'geholt') return Object.assign(schritt, { art: 'geschoben', grund: `main steht auf ${r.kopf.slice(0, 9)} (geprüfter Zug-Kopf plus Bot-Stand), Bau und Deploy werden gestartet${geloest}` })
  return Object.assign(schritt, { grund: `${schritt.grund}; keine Fahrt: ${r.grund}` })
}

/**
 * Herkunft jedes Zug-Commits vor dem Schieben (tools/zug-herkunft.mjs; `zug` hat kein Ruleset): fremd → keine Fahrt, scharf Halt;
 * unlesbar → keine Fahrt, kein Halt. Ändert `schritt`, Rückgabe { zeile, halt }.
 */
function pruefeHerkunft(ctx, zugKopf, schritt) {
  const r = zugHerkunft(ctx, zugKopf)
  if (r.art === 'ok') return { zeile: `Herkunft: ${r.zahl} Commits geprüft (PR ${r.je.pr}, main ${r.je.main}, Revert ${r.je.revert})`, halt: false }
  Object.assign(schritt, { art: r.art === 'fremd' ? 'halt' : 'herkunft-offen', grund: r.grund })
  if (r.art !== 'fremd') return { zeile: 'Keine Fahrt: die nächste Fahrt prüft die Herkunft neu', halt: false }
  if (ctx.schieben !== true || ctx.trocken) return { zeile: 'Halt nicht gesetzt (nur scharf: Schalter an oder --schieben)', halt: false }
  return { zeile: setzeHalt(ctx.git, zugKopf, r.grund, ersteEltern(ctx.git, zugKopf)), halt: true }
}

/**
 * Abfahrt eines geprüften Kopfs: Herkunft prüfen, Fast-Forward prüfen und, nur mit `schieben`, main wirklich auf `zugKopf` setzen
 * (ist main weitergelaufen: Bot-Stand nachholen). Ändert `schritt`; Rückgabe: Ergebnis von pruefeHerkunft oder null (bei 'neu-fahren').
 */
function abfahrt(ctx, zugKopf, schritt) {
  const herkunft = schritt.art === 'neu-fahren' ? null : pruefeHerkunft(ctx, zugKopf, schritt)
  if (schritt.art === 'ff-pruefen') schiebeMain(ctx, zugKopf, schritt)
  if (schritt.art === 'main-holen' && ctx.schieben === true && !ctx.trocken) holeBotStandIn(ctx.git, zugKopf, schritt)
  return herkunft
}

/** Kette der Fahrt grün: Abfahrt des Fahrt-Kopfs (abfahrt), Log mit Ratschen-Stand. */
function fahrtGruen(ctx, lauf) {
  const { git } = ctx
  git(['fetch', '--quiet', 'origin', 'main', FAHRT_ZWEIG])
  const zugKopf = git(['rev-parse', `origin/${FAHRT_ZWEIG}`]).trim()
  const ff = ffEntscheidung({ mainImZug: istVorfahr(git, 'origin/main', `origin/${FAHRT_ZWEIG}`), kettenKopf: lauf.headSha, zugKopf })
  const schritt = fahrtSchritt({ kette: 'gruen', ff })
  const herkunft = abfahrt(ctx, zugKopf, schritt)
  const log = fahrtLog({ kopf: zugKopf, kette: 'grün', schritt, grenzeBasis: grenzenDerFahrt(git) })
  if (lauf.attempt > 1) log.push(ausreisserZeile(ctx, lauf))
  if (herkunft) log.push(herkunft.zeile)
  return { log, schritt, halt: herkunft?.halt === true }
}

/** Kette nach der Wiederholung grün (reagiereAufRot): der rote Job des Versuchs davor war ein Ausreißer. Log unlesbar → `?`. */
function ausreisserZeile({ gh }, lauf) {
  const text = versuche(() => gh(['run', 'view', String(lauf.databaseId), '--attempt', String(lauf.attempt - 1), '--log-failed']))
  const rot = text ? rotePruefungen(logJobs(text)) : []
  return `Ausreißer: ${rot.join(', ') || '?'} (Versuch ${lauf.attempt - 1} rot, Versuch ${lauf.attempt} grün, kein Halt)`
}

/** Probe „main allein“: main-Kopf plus leerer Commit, PR gegen main; die Kette läuft darauf ohne Unter-PRs. */
export function starteProbe({ gh, git, melde, trocken }, { nr = 1, rot = [] } = {}) {
  if (trocken) return ende(melde, `trocken: Probe ${nr} main allein würde starten`)
  git(['fetch', '--quiet', 'origin', 'main'])
  const kopf = git(['commit-tree', 'origin/main^{tree}', '-p', 'origin/main', '-m', probeNachricht(nr, rot)]).trim()
  pushMitPr({ gh, git }, PROBE_ZWEIG, kopf, 'chore(zug): Probe main allein', offenerPr(gh, PROBE_ZWEIG))
  return 0
}

/** Roten Job der Fahrt-Kette einmal neu starten (rotReaktion 'wiederholen'); Rückgabe: null bei Erfolg, sonst der Grund. */
function wiederholeFahrtKette({ gh }, fahrtLauf, log, rot) {
  try {
    gh(['run', 'rerun', String(fahrtLauf.databaseId), '--failed'])
  } catch (e) {
    return `Wiederholung gescheitert: ${String(e?.stderr || e?.message || e).trim().split('\n')[0]}`
  }
  log.push(`Wiederholung: roter Job der Fahrt-Kette (Lauf ${fahrtLauf.databaseId}) neu gestartet, rot: ${rot.join('; ') || '?'}. Grün → Ausreißer, die Fahrt fährt; wieder rot → Halt (einmal je Fahrt-Kopf).`)
  return null
}

/**
 * Folge der Schuldsuche, nur scharf (Schalter an), nach rotReaktion: genau ein PR → aus dem Zug nehmen und am PR kommentieren; ohne eindeutigen PR im ersten
 * Versuch → roten Job der Fahrt-Kette einmal neu starten (das Urteil fällt, wenn sie fertig ist: urteil auf zug-fahrt); sonst oder bei Fehlschlag → Halt
 * (tools/zug-halt.mjs). Ohne Schalter bleibt es beim Revert-Plan im Log. Rückgabe: true, wenn der Zug angehalten wurde.
 */
function reagiereAufRot(ctx, { urteil, zugPrs, fahrtLauf, log, rot = [] }) {
  const { gh, git } = ctx
  const fahrtKopf = fahrtLauf.headSha
  const plan = urteil.art === 'pr' ? revertPlan(zugPrs, [urteil.nr]) : null
  if (ctx.schieben !== true || ctx.trocken) {
    for (const b of plan?.befehle ?? []) log.push(`Revert-Plan (nicht ausgeführt): ${b.befehl}, spätere Eingriffe in dieselben Dateien: ${b.risiko.join(' ') || 'keine'}`)
    return false
  }
  const reaktion = rotReaktion({ urteil, versuch: fahrtLauf.attempt })
  const ohnePr = urteil.art === 'datenbilanz' ? urteil.text : `Schuldsuche ohne eindeutigen PR (${urteil.art})`
  const gescheitert = reaktion.art === 'wiederholen' ? wiederholeFahrtKette(ctx, fahrtLauf, log, rot) : null
  if (reaktion.art === 'wiederholen' && gescheitert === null) return false
  const r = plan ? nimmAusDemZug(git, plan) : { art: 'nein', grund: [ohnePr, reaktion.grund, gescheitert].filter(Boolean).join(', ') }
  if (r.art === 'zurueckgenommen') {
    log.push(`Aus dem Zug genommen: #${urteil.nr}, zug steht auf ${r.kopf.slice(0, 9)}`)
    try {
      gh(['pr', 'comment', String(urteil.nr), '--body', ruecknahmeText(urteil.nr, fahrtKopf, r.kopf)])
    } catch (e) {
      log.push(`Kommentar an #${urteil.nr} gescheitert: ${String(e?.message ?? e).split('\n')[0]}`)
    }
    return false
  }
  log.push(setzeHalt(git, `origin/${FAHRT_ZWEIG}`, `rote Fahrt ${fahrtKopf.slice(0, 9)}, ${r.grund}${rot.length ? `, rot: ${rot.join('; ')}` : ''}`, ersteEltern(git, `origin/${FAHRT_ZWEIG}`)))
  return true
}

/**
 * Probe fertig. Erste Probe rot → zweite starten (kein Urteil, kein Halt); zweite grün → Ausreißer ins Log (kein Halt); sonst Schuldsuche der roten Fahrt
 * mit dem Urteil „main allein“, dann reagiereAufRot. Die Probe-Nummer steht in der Commit-Nachricht des Probe-Kopfs; unlesbar → altes Verhalten.
 * Rückgabe { log, halt, wiederholt }.
 */
function probeFertig(ctx, probe) {
  const { gh, git } = ctx
  // Nur der neueste Kettenlauf gehört zur Probe (Liste: neueste zuerst). Ein älterer roter Lauf eines früheren Fahrt-Kopfs ist kein Beleg (18.12.2026: falscher Halt).
  const fahrtLauf = ketteLaeufe(gh, FAHRT_ZWEIG).at(0)
  if (!fahrtLauf) return { log: ['Probe fertig, aber keine Fahrt gefunden: nichts zu tun'], halt: false }
  if (ketteArt(fahrtLauf) !== 'rot') return { log: [`Probe fertig, Fahrt-Kopf ${fahrtLauf.headSha.slice(0, 9)} nicht rot (${fahrtLauf.status}/${fahrtLauf.conclusion || '-'}, Versuch ${fahrtLauf.attempt ?? 1}): nichts zu tun`], halt: false }
  git(['fetch', '--quiet', 'origin', 'main', FAHRT_ZWEIG])
  const jobs = logJobs(gh(['run', 'view', String(fahrtLauf.databaseId), '--log-failed']))
  const grenzeBasis = grenzenDerFahrt(git)
  const zugPrs = zugPrsVon(git)
  const mainAllein = ketteArt(probe)
  versuche(() => git(['fetch', '--quiet', 'origin', PROBE_ZWEIG]))
  const nachricht = versuche(() => git(['log', '-1', '--format=%s', probe.headSha]))
  const nr = probeNummer(nachricht)
  const probeRot = mainAllein === 'rot' ? rotePruefungen(logJobs(gh(['run', 'view', String(probe.databaseId), '--log-failed']))) : []
  const ersteRot = ersteProbeRot(nachricht)
  const rot = [`Fahrt: ${rotePruefungen(jobs).join(', ') || '?'}`, ...(ersteRot ? [`erste Probe: ${ersteRot}`] : []), ...(probeRot.length ? [`Probe ${nr ?? '?'}: ${probeRot.join(', ')}`] : [])]
  const schritt = fahrtSchritt({ kette: 'rot', mainAllein, probe: nr })
  if (schritt.art === 'probe-wiederholen' || schritt.art === 'ausreisser') {
    const log = fahrtLog({ kopf: fahrtLauf.headSha, kette: 'rot', schritt, grenzeBasis, rot: schritt.art === 'ausreisser' ? [`erste Probe: ${ersteRot || '?'}`] : rot })
    log.push(`Probe ${nr} main allein: ${mainAllein}`)
    if (schritt.art === 'ausreisser') return { log, halt: false }
    starteProbe(ctx, { nr: 2, rot: probeRot })
    return { log, halt: false, wiederholt: true }
  }
  const urteil = schuldsuche({ zugPrs, fehlschlag: { jobs }, mainAllein, grenzeBasis, prTexte: prTexteBeiDatenbilanz(gh, zugPrs, jobs) })
  const log = fahrtLog({ kopf: fahrtLauf.headSha, kette: 'rot', schritt, ratschen: ratschenZustand(jobs, grenzeBasis), grenzeBasis, urteil, rot })
  log.push(`Probe main allein: ${mainAllein}`)
  const halt = reagiereAufRot(ctx, { urteil, zugPrs, fahrtLauf, log, rot })
  return { log, halt }
}

/**
 * Probe-Zweig löschen, mit dem Push des Checkouts (App-Token, contents: write). `gh pr close --delete-branch` lief mit dem Workflow-Token (contents: read)
 * und scheiterte mit HTTP 403, der Zweig blieb liegen. Nur `zug-probe`; fehlt er schon, passiert nichts; scheitert ls-remote oder das Löschen, steht eine Warnung im Log.
 */
function loescheProbeZweig({ git, melde }) {
  const vorhanden = versuche(() => git(['ls-remote', '--heads', 'origin', PROBE_ZWEIG]))
  if (vorhanden === null) return melde(`⚠ WARNUNG Probe-Zweig ${PROBE_ZWEIG} nicht geprüft (ls-remote scheiterte), er kann noch liegen`)
  if (!vorhanden?.trim()) return
  if (versuche(() => git(['push', 'origin', '--delete', PROBE_ZWEIG])) === null) melde(`⚠ WARNUNG Probe-Zweig ${PROBE_ZWEIG} nicht gelöscht (Push --delete scheiterte)`)
}

/**
 * Nach der Abfahrt: Log schreiben (Schrittzusammenfassung, Kommentar an `pr`), nach dem echten Push Bau/Deploy und Nachzug.
 * Rückgabe: Exit-Code (1 bei Halt aus der Herkunft oder gescheitertem Nachzug).
 */
function nachAbfahrt(ctx, { log, schritt, halt, pr }) {
  const { melde } = ctx
  let kommentarFehler = null
  try {
    schreibeLog(log, { ...ctx, pr })
  } catch (e) {
    kommentarFehler = e
  }
  // Nach dem echten Push startet Bau/Deploy auch, wenn der Kommentar scheitert.
  const exit = schritt.art === 'geschoben' ? bauDeploy(ctx) : 0
  const nach = schritt.art === 'geschoben' ? nachzug(ctx.git) : null
  if (nach) melde(nach.zeile)
  // Nachzug gescheitert: die nächste Fahrt hätte denselben Konflikt, darum steht der Zug, bis jemand ihn löst.
  if (nach?.alarm) melde(setzeHalt(ctx.git, 'origin/main', `Nachzug gescheitert: ${nach.zeile}`))
  if (kommentarFehler) throw kommentarFehler
  return nach?.alarm || halt ? 1 : exit
}

/**
 * Kette auf zug-fahrt fertig, während der Halt steht. Beurteilt wird nur seine Probefahrt (erster Elternteil des Kettenkopfs = `Probe:` im Halt):
 * grün → Halt löschen (loeseHalt), danach fährt die Fahrt normal (fahrtGruen, nachAbfahrt); rot → Halt bleibt, Grund und Zug-Spitze neu, keine Probe
 * „main allein“. Jeder andere Lauf: kein Urteil, nichts geschoben. Rückgabe: Exit-Code.
 */
function urteilBeiHalt(ctx, { lauf, kette, halt, pr }) {
  const { gh, git, melde, trocken } = ctx
  versuche(() => git(['fetch', '--quiet', 'origin', FAHRT_ZWEIG]))
  const spitze = versuche(() => git(['rev-parse', '--verify', '-q', `${lauf.headSha}^1`]).trim())
  if (!spitze || spitze !== halt.probe) return ende(melde, `Zug steht (Zweig ${HALT_ZWEIG}): Lauf ${lauf.databaseId} ist nicht die Probefahrt des Halts, kein Urteil, nichts geschoben`)
  const kopf = lauf.headSha.slice(0, 9)
  if (trocken) return ende(melde, `trocken: Probefahrt ${kopf} ${kette === 'gruen' ? 'grün, der Halt würde gelöst' : 'rot, der Halt bliebe'}`)
  if (kette === 'gruen') {
    melde(loeseHalt(git))
    const gruen = fahrtGruen(ctx, lauf)
    gruen.log.unshift(`Probefahrt ${kopf} grün: Halt gelöst (zug ${spitze.slice(0, 9)}), die Fahrt fährt normal`)
    return nachAbfahrt(ctx, { ...gruen, pr })
  }
  const rot = rotePruefungen(logJobs(versuche(() => gh(['run', 'view', String(lauf.databaseId), '--log-failed'])) ?? ''))
  const grund = `Probefahrt ${kopf} auf zug ${spitze.slice(0, 9)} rot${rot.length ? `, rot: ${rot.join(', ')}` : ''}`
  schreibeLog([`## Probefahrt ${kopf}: rot, Halt bleibt`, aktualisiereHalt(git, halt, { grund, spitze, probe: null })], { ...ctx, pr })
  return 1
}

/** Kette auf einem Fahrt- oder Probe-Zweig ist fertig. `lauf`: Nummer des Kettenlaufs (workflow_run.id). */
export function urteil(ctx, zweig, laufNr) {
  const { gh, melde, trocken } = ctx
  const lauf = JSON.parse(gh(['run', 'view', String(laufNr), '--json', 'databaseId,headSha,status,conclusion,workflowName,headBranch,attempt']))
  if (lauf.workflowName !== KETTE_NAME || lauf.headBranch !== zweig) return ende(melde, `Lauf ${laufNr} ist nicht die Kette auf ${zweig} (${lauf.workflowName}/${lauf.headBranch}): kein Urteil, nichts geschoben`, 2)
  const kette = ketteArt(lauf)
  if (kette === 'offen') return ende(melde, `Kette ${laufNr} auf ${zweig}: kein Urteil (${lauf.status}/${lauf.conclusion || '-'})`)
  const pr = offenerPr(gh, FAHRT_ZWEIG)
  if (zweig === PROBE_ZWEIG) {
    const { log, halt, wiederholt } = probeFertig(ctx, lauf)
    schreibeLog(log, { ...ctx, pr })
    if (wiederholt) return 0 // die zweite Probe läuft auf demselben Zweig und PR; aufgeräumt wird nach ihr
    const probePr = offenerPr(gh, PROBE_ZWEIG)
    if (!trocken && probePr !== null) gh(['pr', 'close', String(probePr)])
    if (!trocken) loescheProbeZweig(ctx)
    return halt ? 1 : 0
  }
  const halt = liesHalt(ctx.git)
  if (halt) return urteilBeiHalt(ctx, { lauf, kette, halt, pr })
  if (kette === 'gruen') return nachAbfahrt(ctx, { ...fahrtGruen(ctx, lauf), pr })
  schreibeLog(fahrtLog({ kopf: lauf.headSha, kette: 'rot', schritt: fahrtSchritt({ kette: 'rot' }) }), { ...ctx, pr })
  return starteProbe(ctx)
}

/** Bau und Deploy starten (nach dem Schieben). */
export function bauDeploy({ gh, melde, trocken }) {
  for (const befehl of bauUndDeployBefehle()) {
    melde(`${trocken ? 'trocken: ' : ''}gh ${befehl.join(' ')}`)
    if (!trocken) gh(befehl)
  }
  return 0
}

const wert = (args, name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)

/** Der Schalter, wie er auf origin/main steht (nicht im Arbeitsbaum); fehlt oder ist kaputt → aus. */
export function zugAktivAufMain(git) {
  git(['fetch', '--quiet', 'origin', 'main'])
  return leseZugAktiv(SCHALTER_PFAD, { readFileSync: () => git(['show', `origin/main:${SCHALTER_PFAD}`]) })
}

/**
 * `--auto` liest den Schalter auf main: beim Wecker-Start (start) entscheidet er trocken, beim Kettenlauf-Urteil nur das Schieben;
 * das Urteil bleibt sonst unverändert (Kommentar, Probe bei Rot), auch bei Schalter aus.
 */
function schalterVon(args, git, melde) {
  const trocken = args.includes('--trocken')
  const schieben = args.includes('--schieben')
  if (trocken || !args.includes('--auto')) return { trocken, schieben }
  const aktiv = zugAktivAufMain(git)
  if (args[0] === 'urteil') {
    melde(`Schalter ${SCHALTER_PFAD} auf main: ${aktiv ? 'an, bei Grün fährt der Zug ab' : 'aus, bei Grün nur Dry-Run'}`)
    return { trocken: false, schieben: schieben || aktiv }
  }
  melde(`Schalter ${SCHALTER_PFAD} auf main: ${aktiv ? 'an, die Fahrt ist scharf' : 'aus, darum trocken'}`)
  return { trocken: !aktiv, schieben }
}

/** Einstieg; Rückgabe ist der Exit-Code (0 ok oder nichts zu tun, 1 Fahrt nicht möglich, 2 Aufruf oder Abruffehler). */
export function main(args, { gh = ghIn(process.cwd()), git = gitIn(process.cwd()), melde = (z) => console.log(z), jetzt } = {}) {
  const ctx = { gh, git, melde, trocken: false, schieben: false, takt: args.includes('--takt'), jetzt }
  try {
    Object.assign(ctx, schalterVon(args, git, melde))
    if (args[0] === 'start') return start(ctx)
    if (args[0] === 'bau-deploy') return bauDeploy(ctx)
    if (args[0] === 'urteil' && [FAHRT_ZWEIG, PROBE_ZWEIG].includes(wert(args, '--zweig')) && /^\d+$/.test(wert(args, '--lauf') ?? '')) return urteil(ctx, wert(args, '--zweig'), wert(args, '--lauf'))
  } catch (e) {
    melde(`zug-fahrt: FEHLER ${e.message}`)
    return 2
  }
  melde('Aufruf: node tools/zug-fahrt.mjs start|bau-deploy|urteil --zweig zug-fahrt|zug-probe --lauf <Nr> [--trocken] [--schieben] [--auto] [--takt]')
  return 2
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exit(main(process.argv.slice(2)))
