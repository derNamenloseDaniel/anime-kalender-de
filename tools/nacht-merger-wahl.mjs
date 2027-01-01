/**
 * Auswahlregel des Nacht-Mergers (F99, 01.11.2026): reine Funktionen, kein gh, kein git. Der Läufer (`nacht-merger.mjs`)
 * liest den Stand eines offenen PR und fragt hier, ob er überhaupt Kandidat ist. Erst dann rechnet `pr-nachrechnen` nach
 * (Basis der Kette = jetziger main), erst dann wird gemergt. Im Zweifel nichts tun: jede Abweisung nennt ihren Grund.
 *
 * Kandidat nur, wenn ALLES gilt:
 *  1. offen, kein Entwurf, kein Daten-PR (`daten/`: Sache des Sammlers), mindestens eine geänderte Datei
 *  2. Prüfstufe 0, 1 oder 2 (`tools/pr-stufe.mjs`); unlesbar ist nie Kandidat. Stufe 2 mergt ohne Sondertor wie 0 und 1 (Daniel, 27.11.2026:
 *     F131 aufgehoben, geprüft wird danach über das Label `nachpruefung-offen`, siehe `nacht-merger.mjs`); Workflow-PRs (3) bleiben Handarbeit, außer mit Workflow-Freigabe des Dirigenten (Punkt 3)
 *  3. kein Pfad unter `.github/workflows/` (auch kein Umbenennungs-Ursprung), außer der Inhaber gab den Kopf (oder einen reinen zug-Merge-Vorgänger) mit
 *     `## Workflow-Freigabe (Dirigent) — Kopf <9>` frei (`workflowFreigabe`, 10.12.2026); Kette und Prüfer-ok gelten dann wie bei jedem PR
 *  4. die Prüfkette (`PR-Prüfkette`) ist am aktuellen Kopf grün, kein anderer Check rot, wartend oder abgebrochen
 *  5. Freigabe für genau diesen Kopf: jüngstes CI-Urteil „ok“ zu seinem Kurz-Hash, oder der Nachtrag des Inhabers
 *  6. GitHub meldet APPROVED und CLEAN, BEHIND (wird vor dem Merge nachgezogen) oder noch UNKNOWN (= nicht berechnet, gemessen 14.11.2026 auch bei frisch gemergten PRs);
 *     vor dem Merge bestätigt der Läufer CLEAN per Einzelabfrage, `pr-nachrechnen` MERGEABLE. DIRTY allein (`nurDirty`) ist ein Nachzug-Fall: abgenommen
 *     (`nachzugGrund`), zieht der Läufer die Basis mit Union-Treiber nach (07.12.2026); die Freigabe zählt dann über den Vorgänger-Kopf (`freigabe`)
 *  7. Basis zug bei gelegtem Schalter (Tor am PR, 07.12.2026): der Kopf enthält die zug-Spitze oder liegt ohne Überschneidung dahinter (F176,
 *     11.12.2026: keine Datei des PR hat zug seit der Merge-Basis geändert) und die Prüfkette endete SUCCESS (`zugTorGruende`)
 */
import { INHABER, abnahmeFrei, abnahmeKoepfe } from './abnahme-freigabe.mjs'
import { ZUG } from './zug-aktiv.mjs'
import { AUSNAHME_LABEL } from './zug-tor.mjs'

export const PFLICHT_CHECK = 'PR-Prüfkette'
/** Steht hier, nicht im Läufer: `liegegut-nachpruefung` liest es, und der Läufer lädt über `pr-nachrechnen` → `zug.mjs` → `liegegut` sich sonst selbst (Exit 13). */
export const NACHPRUEFUNG_LABEL = 'nachpruefung-offen'
/** Ordner mit Nutzerwirkung (Daniel 14.12.2026, Antwort F-a): nur ein gemergter Stufe-2-PR, der hier Dateien ändert, bekommt `nachpruefung-offen`. */
export const NUTZERWIRKUNG_ORDNER = ['data/', 'web/', 'shared/', 'worker/', 'extension/']
/** Ändert der PR (Pfade samt Umbenennungs-Ursprüngen) eine Datei mit Nutzerwirkung? Nur tools/, docs/, pipeline/, .claude/ usw. allein: nein. */
export function brauchtNachpruefung(pfade) {
  return pfade.some((p) => NUTZERWIRKUNG_ORDNER.some((o) => p.startsWith(o)))
}
/** Kennzeichen eigener Merges: der Merger mergt mit Daniels PAT, `mergedBy` verrät ihn nicht (Bilanz 05.12.2026, PR 6030). */
export const MERGER_LABEL = 'nacht-merger'
const WORKFLOW_ORDNER = '.github/workflows/'
/** Erste Zeile der Workflow-Freigabe des Dirigenten (10.12.2026); danach mindestens 9 Zeichen eines Kopfs. Nur der Inhaber gibt frei, nie ein Bauer oder das Orchester. */
export const WORKFLOW_FREIGABE_PRAEFIX = '## Workflow-Freigabe (Dirigent) — Kopf '
/** Das CI-Urteil schreibt `github-actions[bot]` (REST-Name, gemessen 01.11.2026 an PR 2639; `gh pr view` zeigt ihn ohne `[bot]`); ein gleich lautender Kommentar anderer Nutzer zählt nie. */
export const PRUEFER_LOGIN = 'github-actions[bot]'
const URTEIL = /^\*\*Prüfer-Review\*\* für ([0-9a-f]{9}) - Urteil: \*\*([^*\r\n]+)\*\*/
/** Zeile in der PR-Beschreibung, die einen PR als Fix für einen roten Bestandsbau ausweist (Vorrang nur, wenn der Bau rot ist). */
export const VORRANG_ZEILE = /^\s*Behebt (den )?roten Bestandsbau\b/im

/** Urteil „ok“ mit oder ohne Hinweis auf noch laufende oder unbekannte Checks; „ok, Checks rot“ und „aendern…“ sind nicht frei. */
export const urteilIstOk = (titel) => /^ok(,|$)/.test(titel) && !/rot/i.test(titel)

/** Gibt es einen Nachtrag des Inhabers (`## Nachtrag (Abnahme Dirigent` mit Kopf-Präfix) zu genau diesem Kopf? Eine Regel für Nacht-Merger und liegegut. */
export const hatNachtrag = abnahmeFrei

/**
 * Gilt die Workflow-Freigabe des Dirigenten für `kopf`? Erste Zeile eines Inhaber-Kommentars (OWNER) beginnt mit `WORKFLOW_FREIGABE_PRAEFIX` und nennt einen
 * Kopf-Präfix (>= 9 Zeichen) des aktuellen Kopfs oder eines der `vorgaenger` (reine zug-Merges davor, `vorgaengerKette`: jede eigene Änderung bricht die
 * Kette, die Freigabe verfällt). `fehlt`: es gibt eine Freigabe, aber keinen Treffer (der Läufer soll dann die Vorgänger-Köpfe lesen).
 */
export function workflowFreigabe(kommentare, kopf, vorgaenger = []) {
  const praefixe = kommentare
    .filter((k) => k.login === INHABER && k.assoc === 'OWNER')
    .map((k) => String(k.body).split('\n', 1)[0])
    .filter((zeile) => zeile.startsWith(WORKFLOW_FREIGABE_PRAEFIX))
    .flatMap((zeile) => zeile.slice(WORKFLOW_FREIGABE_PRAEFIX.length).match(/\b[0-9a-f]{9,40}\b/g) ?? [])
  return { frei: [kopf, ...vorgaenger].some((k) => praefixe.some((h) => k.startsWith(h))), fehlt: praefixe.length > 0 }
}

/** Freigabe genau für `kopf` wie `freigabe`, dazu `urteilDa`: es gibt ein Urteil oder einen Nachtrag zu diesem Kopf (dann entscheidet er, kein Vorgänger). */
function freigabeKopf(kommentare, kopf) {
  if (hatNachtrag(kommentare, kopf)) return { frei: true, urteilDa: true, weg: 'nachtrag', grund: 'Nachtrag des Dirigenten zum Kopf' }
  const urteile = kommentare
    .filter((k) => k.login === PRUEFER_LOGIN)
    .map((k) => ({ at: k.at, treffer: URTEIL.exec(k.body) }))
    .filter((u) => u.treffer !== null && kopf.startsWith(u.treffer[1]))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  const letztes = urteile.at(-1)
  if (letztes === undefined) return { frei: false, urteilDa: false, weg: null, grund: 'kein Prüfer-Urteil zu diesem Kopf (alter Kopf oder noch nicht geprüft)' }
  const titel = letztes.treffer[2].trim()
  if (!urteilIstOk(titel)) return { frei: false, urteilDa: true, weg: null, grund: `Prüfer-Urteil „${titel}“` }
  return { frei: true, urteilDa: true, weg: 'pruefer', grund: 'Prüfer-Urteil ok zum Kopf' }
}

/**
 * Freigabe für `kopf` aus den Kommentaren (`{ login, assoc, at, body }`): { frei, weg, grund }.
 * Der Nachtrag des Inhabers (`## Nachtrag (Abnahme Dirigent` mit Kopf-Präfix) gibt frei; sonst entscheidet das jüngste CI-Urteil zu diesem Kopf.
 * `vorgaenger` (Union-Nachzug, 07.12.2026): Köpfe, von denen `kopf` nur ein reiner Basis-Merge ist (nachgerechnet von `vorgaengerKette` in
 * `nacht-merger-union.mjs`), der nächste zuerst. Hat `kopf` selbst weder Urteil noch Nachtrag, zählt der nächste Vorgänger, der eins hat;
 * ist das nicht frei, bleibt es nicht frei.
 */
export function freigabe(kommentare, kopf, vorgaenger = []) {
  const eigen = freigabeKopf(kommentare, kopf)
  if (eigen.urteilDa) return { frei: eigen.frei, weg: eigen.weg, grund: eigen.grund }
  for (const v of vorgaenger) {
    const f = freigabeKopf(kommentare, v)
    if (!f.urteilDa) continue
    if (!f.frei) return { frei: false, weg: null, grund: `${f.grund} am Vorgänger-Kopf ${v.slice(0, 9)}` }
    return { frei: true, weg: f.weg, grund: `${f.grund.replace(/ zum Kopf$/, '')} zum Vorgänger-Kopf ${v.slice(0, 9)}, Kopf ${kopf.slice(0, 9)} nur Basis-Merge` }
  }
  return { frei: false, weg: null, grund: eigen.grund }
}

const ERFOLG = new Set(['SUCCESS', 'SKIPPED', 'NEUTRAL'])
const checkName = (c) => c.name ?? c.context

/** 'ok' | 'laeuft' | 'rot' eines einzelnen Checks. */
function checkStand(c) {
  if (c.__typename === 'StatusContext') return c.state === 'SUCCESS' ? 'ok' : c.state === 'PENDING' ? 'laeuft' : 'rot'
  if (c.status !== 'COMPLETED') return 'laeuft'
  return ERFOLG.has(c.conclusion) ? 'ok' : 'rot'
}

/**
 * Das `statusCheckRollup` trägt alle Läufe des Kopfs, auch abgebrochene und frühere (gemessen 01.11.2026 an PR 2625: 221 Einträge, 17 davon `Kette – Logik`).
 * Es zählt je Workflow und Name der neueste Eintrag; ein laufender ist immer der neueste (sein `completedAt` ist „0001-01-01“, `startedAt` kann leer sein).
 */
export function neuesteJeCheck(checks) {
  const je = new Map()
  const laeuft = (c) => checkStand(c) === 'laeuft'
  const juenger = (a, b) => (laeuft(a) !== laeuft(b) ? laeuft(a) : Date.parse(a.startedAt ?? '') > Date.parse(b.startedAt ?? ''))
  for (const c of checks) {
    const schluessel = `${c.workflowName ?? ''}|${checkName(c)}`
    const alt = je.get(schluessel)
    if (alt === undefined || juenger(c, alt)) je.set(schluessel, c)
  }
  return [...je.values()]
}

/** Zustand der Checks (`statusCheckRollup` von gh) am Kopf: { gruen, grund }. Fehlt der Pflicht-Check, ist es nicht grün. */
export function ketteStand(rollup) {
  const checks = neuesteJeCheck(rollup)
  const pflicht = checks.find((c) => checkName(c) === PFLICHT_CHECK)
  if (pflicht === undefined) return { gruen: false, grund: `Check „${PFLICHT_CHECK}“ fehlt am Kopf` }
  const rot = checks.filter((c) => checkStand(c) === 'rot').map(checkName)
  if (rot.length > 0) return { gruen: false, grund: `Check rot: ${rot.join(', ')}` }
  const laeuft = checks.filter((c) => checkStand(c) === 'laeuft').map(checkName)
  if (laeuft.length > 0) return { gruen: false, grund: `Check läuft noch: ${laeuft.join(', ')}` }
  return { gruen: true, grund: 'Kette grün' }
}

/**
 * Tor am PR nach `zug` (Daniel 07.12.2026: „in zug darf nur gemerged werden, wenn alles grün ist“, „aktuellen stand vom zug mergen dann alle
 * checks grün, erst dann ist merge in zug erlaubt“). Eine Regel für beide Tore: `kandidat` hier (Nacht-Merger) und `zugSperre` in
 * `pr-nachrechnen-zug.mjs` (Handweg). Fail closed: (1) der Kopf enthält die zug-Spitze (`compare/zug...<kopf>`: `behind_by` 0, unlesbar = nicht frei)
 * oder liegt seit F176 (11.12.2026) dahinter ohne Überschneidung (`hinterZugGrund`, Überschneidung unlesbar = Nachzug);
 * (2) der neueste Lauf der Prüfkette auf genau diesem Kopf endete SUCCESS (übersprungen, fehlend, laufend, rot = nicht grün).
 * Prüfer-ok bzw. Übernahme-Urteil zum Kopf prüfen die Tore wie bisher.
 */
export const HINTER_ZUG = `Kopf enthält die ${ZUG}-Spitze nicht`

/** null = der neueste Lauf der Prüfkette auf dem Kopf ist SUCCESS; sonst der Grund. */
export function ketteErfolgGrund(rollup) {
  const pflicht = neuesteJeCheck(rollup ?? []).filter((c) => checkName(c) === PFLICHT_CHECK)
  if (pflicht.length === 0) return `Check „${PFLICHT_CHECK}“ fehlt am Kopf`
  const nicht = pflicht.find((c) => c.status !== 'COMPLETED' || c.conclusion !== 'SUCCESS')
  if (nicht === undefined) return null
  if (nicht.status !== 'COMPLETED') return `Check „${PFLICHT_CHECK}“ läuft noch`
  return `Check „${PFLICHT_CHECK}“ ${nicht.conclusion === 'SKIPPED' ? 'übersprungen (SKIPPED), nicht grün' : `endete ${nicht.conclusion || 'ohne Ergebnis'}`}`
}

/** Dateien aus `prPfade`, die auch in `zugPfade` stehen (sortiert, ohne Doppelte). */
export function ueberschneidung(prPfade, zugPfade) {
  const zug = new Set(zugPfade)
  return [...new Set(prPfade)].filter((p) => zug.has(p)).sort()
}

const UEBER_IM_GRUND = 5

/**
 * Grund zu `hinter` (Commits, die zug dem Kopf voraus hat; keine ganze Zahl = unlesbar); null = frei. Frei ist der Kopf, wenn er die zug-Spitze
 * enthält oder (F176, Daniel 11.12.2026: „prs müssen konfliktfrei und fehlerfrei sein, eine 100% commitspitze ist nicht notwendig“) dahinter liegt und
 * `ueber` (Dateien des PR, die zug seit der Merge-Basis auch geändert hat) leer ist. Überschneidung oder unlesbar (`ueber` kein Array): Nachzug wie bisher.
 */
export function hinterZugGrund(hinter, ueber = null) {
  if (!Number.isInteger(hinter) || hinter < 0) return `${ZUG}-Stand am Kopf unlesbar (compare ${ZUG}...Kopf), nicht frei`
  if (hinter === 0 || (Array.isArray(ueber) && ueber.length === 0)) return null
  const mehr = Array.isArray(ueber) && ueber.length > UEBER_IM_GRUND ? ` und ${ueber.length - UEBER_IM_GRUND} weitere` : ''
  const warum = Array.isArray(ueber) ? `überschneidet sich mit ${ZUG} in ${ueber.slice(0, UEBER_IM_GRUND).join(', ')}${mehr}` : 'Überschneidung unlesbar'
  return `${HINTER_ZUG} (${hinter} Commits dahinter, ${warum}): ${ZUG} nachziehen, dann Kette und Urteil am neuen Kopf`
}

/** Alle Gründe des Tors, Prüfkette zuerst (leer = frei). */
export const zugTorGruende = ({ hinter, ueber, rollup }) => [ketteErfolgGrund(rollup), hinterZugGrund(hinter, ueber)].filter((g) => g !== null)

/** Fehlt nur Punkt 1 (Kopf hinter zug)? Dann genügt ein Nachzug. */
export const nurHinterZug = (gruende) => gruende.length > 0 && gruende.every((g) => g.startsWith(HINTER_ZUG))

/**
 * Nachzug auf zug, immer nur ein Kandidat unterwegs (Auftrag C, Daniel 07.12.2026: „der zug darf nicht blockiert werden“, „zug wird nicht unnötig
 * blockiert, und verspätet sich nicht“). Anlass: der Lauf vom 07.12. 17:10Z zog zug in 6215, 6216 und 6217 zugleich nach; nach dem ersten Merge
 * lagen die anderen wieder hinter zug, ihre Ketten waren umsonst.
 */

/** War der PR schon einmal abgenommen (Prüfer-Urteil „ok“ oder Nachtrag des Inhabers, zu irgendeinem Kopf)? Frische PRs im Bau sind kein Kandidat. */
export const warAbgenommen = (kommentare) =>
  kommentare.some((k) => abnahmeKoepfe({ autor: k.login, assoziation: k.assoc, text: k.body }) !== null || (k.login === PRUEFER_LOGIN && urteilIstOk(URTEIL.exec(k.body)?.[2]?.trim() ?? '')))

/**
 * Ist ein offener PR auf zug „unterwegs“: abgenommen, die zug-Spitze im Kopf oder ohne Überschneidung dahinter (`hinterZugGrund`) und wartet auf
 * seine Prüfkette (läuft, wartet) oder auf das Prüfer-Urteil zum Kopf (Kette SUCCESS, kein Urteil, höchstens `URTEIL_FRIST_MS` nach dem Kettenende, gemessen an `jetzt`)? Rote Kette,
 * übersprungene Kette oder ein Urteil zum Kopf, das nicht „ok“ ist: nicht unterwegs. zug-Stand unlesbar: 'unklar' (der Läufer zieht dann nicht nach,
 * fail closed). Fehlt der Check am Kopf ganz: 'fehlt' (`ketteLaufUrteil`, dann Fristen in `ketteFehltUrteil`). Rückgabe { art: 'ja' | 'nein' | 'unklar' | 'fehlt', grund, zeile? }.
 */
export function unterwegs(pr, jetzt) {
  const nein = (grund) => ({ art: 'nein', grund })
  const kommentare = pr.kommentare ?? []
  if (!warAbgenommen(kommentare)) return nein('nie abgenommen')
  if (!Number.isInteger(pr.hinterZug) || pr.hinterZug < 0) return { art: 'unklar', grund: `${ZUG}-Stand am Kopf unlesbar` }
  if (hinterZugGrund(pr.hinterZug, pr.zugUeberschneidung) !== null) return nein(HINTER_ZUG)
  const eigen = freigabeKopf(kommentare, pr.kopf)
  if (eigen.urteilDa && !eigen.frei) return nein(eigen.grund)
  const checks = neuesteJeCheck(pr.checks ?? [])
  const roteChecks = checks.filter((c) => checkStand(c) === 'rot').map(checkName)
  if (roteChecks.length > 0) return nein(`Check rot: ${roteChecks.join(', ')}`)
  const erfolg = ketteErfolgGrund(checks)
  if (erfolg === null) return eigen.urteilDa ? nein('Kette grün, Urteil zum Kopf da') : urteilWartet(checks, jetzt, pr)
  if (checks.every((c) => checkName(c) !== PFLICHT_CHECK)) return { art: 'fehlt' }
  if (/läuft noch$/.test(erfolg)) return { art: 'ja', grund: 'wartet auf die Prüfkette' }
  return nein(erfolg)
}

/**
 * Fristen für „unterwegs“ (Nachbesserung zu Auftrag C, 07.12.2026). Anlass: PR 6219 um 19:15:11Z per Union nachgezogen (1d886a88f -> 429a72a47);
 * am neuen Kopf entstand nie ein Lauf „PR-Prüfkette“, auch nicht nach Schließen und Wiederöffnen um 19:27Z (GitHub legte ab 19:14:51Z im Repo keine
 * Läufe an). Ohne Frist bliebe er für immer unterwegs und kein PR käme mehr nach zug. Fail closed bleibt: ohne grüne Kette am Kopf kein Merge.
 */
export const KETTE_FEHLT_FRIST_MS = 15 * 60 * 1000
export const URTEIL_FRIST_MS = 60 * 60 * 1000

/** Kette grün, Urteil zum Kopf fehlt: unterwegs, außer die Kette endete vor mehr als `URTEIL_FRIST_MS` (Ende oder Uhr unlesbar: wartet wie bisher). */
function urteilWartet(checks, jetzt, pr) {
  const ende = Date.parse(checks.find((c) => checkName(c) === PFLICHT_CHECK)?.completedAt ?? '')
  if (!(jetzt - ende > URTEIL_FRIST_MS)) return { art: 'ja', grund: 'wartet auf das Prüfer-Urteil' }
  return { art: 'nein', grund: 'Urteil fehlt seit über 60 min', zeile: `URTEIL FEHLT #${pr.nummer} Kopf ${String(pr.kopf).slice(0, 9)}: Kette grün seit über 60 min, kein Prüfer-Urteil zum Kopf; nicht mehr unterwegs` }
}

/**
 * So lange nach seinem Start hält ein offener Kettenlauf den Zug an, wie `URTEIL_FRIST_MS`. Gemessen 28.12.2026 an 178 grünen Ketten in 32 h: Median
 * 20 min, drei über 60 min (längste 84 min). Danach dürfen andere nachziehen; abgebrochen oder neu angestoßen wird der Lauf auch dann nicht.
 */
export const KETTE_LAEUFT_FRIST_MS = 60 * 60 * 1000

/**
 * Fehlt der Check „PR-Prüfkette“ wirklich (art 'fehlt'), oder läuft die Kette noch? Der Sammeljob entsteht erst, wenn alle Teiljobs fertig sind
 * (27.12.2026, PR 8354: Lauf 52094158870 lief seit 16 min, galt als fehlend, der Neuanstoß brach zwölf Jobs ab). `laeufe` = Läufe von pr-pruefung.yml
 * als [{ kopf, status, ergebnis, start, ende }]. Offen (alles außer `completed`, auch in der Warteschlange): 'ja' bis `KETTE_LAEUFT_FRIST_MS`, dann
 * 'nein' mit Zeile. Eben erst fertig (die Checks wurden davor gelesen): 'ja', nächster Lauf. null = kein solcher Lauf, `ketteFehltUrteil` entscheidet.
 * Keine Liste: Fehler (nie „kein Lauf“).
 */
export function ketteLaufUrteil(laeufe, jetzt, nummer, kopf) {
  if (!Array.isArray(laeufe)) throw new Error('keine Liste')
  const amKopf = laeufe.filter((l) => l.kopf === kopf)
  const offen = amKopf.filter((l) => l.status !== 'completed')
  if (offen.length > 0) {
    const alter = jetzt - Math.max(...offen.map((l) => Date.parse(l.start ?? '')))
    if (!Number.isFinite(alter)) return { art: 'unklar', grund: 'Startzeit des Kettenlaufs unlesbar' }
    if (alter < KETTE_LAEUFT_FRIST_MS) return { art: 'ja', grund: 'Prüfkette läuft oder wartet, Sammel-Check noch nicht da' }
    return { art: 'nein', grund: 'Prüfkette seit 60 min offen', zeile: `KETTE HÄNGT #${nummer} Kopf ${String(kopf).slice(0, 9)}: läuft oder wartet seit 60 min oder länger; nicht mehr unterwegs, kein Neuanstoß` }
  }
  const ebenFertig = amKopf.some((l) => ['success', 'failure'].includes(l.ergebnis) && jetzt - Date.parse(l.ende ?? '') < KETTE_FEHLT_FRIST_MS)
  return ebenFertig ? { art: 'ja', grund: 'Prüfkette eben fertig, Ergebnis liest der nächste Lauf' } : null
}

/**
 * Kandidat ohne Lauf „PR-Prüfkette“ am Kopf (`unterwegs` → art 'fehlt', und `ketteLaufUrteil` fand keinen). `kopfZeit` = Committer-Datum des Kopfes (der Nachzug-Commit), `angestossen` =
 * jüngstes Wiederöffnen des PR (zählt nur ab `kopfZeit`). Kopf jünger als 15 min: 'ja'. Danach einmal 'anstossen' (der Läufer schließt und öffnet den
 * PR, Typ reopened in pr-pruefung.yml); 15 min nach dem Anstoß ohne Lauf: 'nein' (der nächste Kandidat darf nachziehen, der PR bleibt offen und
 * unvermergt). Kopf-Zeit unlesbar: 'unklar'.
 */
export function ketteFehltUrteil({ kopfZeit, angestossen }, jetzt, nummer, kopf) {
  const k = Date.parse(kopfZeit ?? '')
  if (!Number.isFinite(k) || !Number.isFinite(jetzt)) return { art: 'unklar', grund: 'Commit-Zeit des Kopfes unlesbar' }
  if (jetzt - k < KETTE_FEHLT_FRIST_MS) return { art: 'ja', grund: 'Prüfkette fehlt, Kopf jünger als 15 min' }
  const a = Date.parse(angestossen ?? '')
  // `spaet`: scheitert der Anstoß, endet „unterwegs“ trotzdem 30 min nach dem Kopf-Commit (sonst hinge der Zug wieder, z. B. Token ohne Schreibrecht)
  if (!Number.isFinite(a) || a < k) return { art: 'anstossen', grund: 'Prüfkette fehlt, neu angestoßen', spaet: jetzt - k >= 2 * KETTE_FEHLT_FRIST_MS }
  if (jetzt - a < KETTE_FEHLT_FRIST_MS) return { art: 'ja', grund: 'Prüfkette fehlt, neu angestoßen vor weniger als 15 min' }
  return { art: 'nein', grund: 'Prüfkette fehlt nach dem Neuanstoß', zeile: `KETTE FEHLT #${nummer}: nicht mehr unterwegs (keine Prüfkette am Kopf ${String(kopf).slice(0, 9)}, 15 min nach dem Neuanstoß)` }
}

/**
 * Fahrt-PR (zug-fahrt → main): null = seine Prüfkette ist fertig (gleich wie); sonst der Grund, warum ein Nachzug auf zug wartet. Ohne `neuesteJeCheck`:
 * ein laufender Lauf ist dort immer der neueste, „irgendeiner läuft“ ist also dieselbe Frage.
 */
export function fahrtWartetGrund(rollup) {
  const fahrtKette = (rollup ?? []).filter((c) => checkName(c) === PFLICHT_CHECK)
  if (fahrtKette.length === 0) return `„${PFLICHT_CHECK}“ noch nicht gestartet`
  return fahrtKette.some((c) => checkStand(c) === 'laeuft') ? `„${PFLICHT_CHECK}“ läuft oder wartet` : null
}

/**
 * Sammelzug (01.12.2026): Bei gelegtem Schalter (`pr.zugAktiv`) mergt der Merger nur PRs auf `zug`, Ausnahmen auf main (Label `ausnahme`) und seit
 * 28.12.2026 PRs auf main, die nur die Erweiterung ändern (`pr.nurErweiterung`, von `offene` in nacht-merger-welt.mjs gelesen; fehlt es: nein);
 * die Fahrt selbst (`zug-fahrt` auf main) mergt `zug-fahrt.yml`. Schalter aus: null (wie vorher). null = Basis in Ordnung.
 */
export function basisGrund(pr) {
  if (pr.zugAktiv !== true) return null
  if (pr.basis === ZUG) return null
  if (pr.basis === 'main' && (pr.labels ?? []).includes(AUSNAHME_LABEL)) return null
  if (pr.basis === 'main' && pr.fremd !== true && pr.nurErweiterung?.ja === true) return null
  const warum = pr.nurErweiterung ? ` (nicht nur Erweiterung: ${pr.nurErweiterung.grund})` : ''
  return `Basis ${pr.basis || 'leer'}: bei gelegtem Sammelzug nur ${ZUG} oder main mit Label ${AUSNAHME_LABEL}${warum}`
}

/** Abweisungen, die schon die Liste der offenen PRs zeigt (ohne weitere Abrufe); null = weiterlesen. */
export function vorabGrund(pr) {
  if (!pr.offen) return 'nicht offen'
  if (pr.entwurf) return 'Entwurf'
  if (pr.zweig.startsWith('daten/')) return 'Daten-PR (Sache des Sammlers)'
  if (!(pr.geaenderteDateien > 0)) return 'leer (Inhalt schon auf main?)'
  const basis = basisGrund(pr)
  if (basis !== null) return basis
  // `zug` hat kein Ruleset (gemessen 01.12.2026: main-pruefweg gilt nur für den Standardzweig), dort gibt es kein APPROVED; die Freigabe kommt vom Prüfer-Urteil
  const ohneReview = pr.zugAktiv === true && pr.basis === ZUG
  if (pr.reviewDecision !== 'APPROVED' && !ohneReview) return `Review-Stand ${pr.reviewDecision || 'leer'}, nicht APPROVED`
  // BEHIND (hinter der Basis) ist kein Mangel des PR: der Läufer zieht ihn per update-branch nach, bevor er mergt (`nacht-merger.mjs`, `nachzugFall`)
  if (!['CLEAN', 'UNKNOWN', 'BEHIND'].includes(pr.mergeStateStatus)) return `Mergestatus ${pr.mergeStateStatus}, nicht CLEAN`
  return null
}

/**
 * Ist der PR Kandidat? `pr`: { nummer, offen, entwurf, zweig, geaenderteDateien, kopf, stufe, pfade, checks, kommentare, reviewDecision, mergeStateStatus,
 * vorgaenger?, hinterZug?, zugUeberschneidung? }. Rückgabe { kandidat, grund, weg }; die erste Abweisung zählt. `freigabeFehlt`: nur die Freigabe fehlt
 * (der Läufer prüft dann Vorgänger-Köpfe). Basis zug bei gelegtem Schalter: zuletzt das Tor am PR (`zugTorGruende`; `hinterZug` = behind_by aus
 * `compare/zug...<kopf>`, `zugUeberschneidung` = Dateien des PR, die zug seit der Merge-Basis auch änderte, F176); `hinterZug: true` im Ergebnis heißt,
 * nur der zug-Stand fehlt (der Läufer zieht dann zug nach, höchstens einen PR je Lauf).
 */
export function kandidat(pr) {
  const nein = (grund) => ({ kandidat: false, grund })
  const vorab = vorabGrund(pr)
  if (vorab !== null) return nein(vorab)
  if (![0, 1, 2].includes(pr.stufe)) return nein(`Prüfstufe ${pr.stufe} unlesbar: nur von Hand`)
  const workflow = pr.pfade.find((p) => p.startsWith('.github/workflows/'))
  if (workflow !== undefined) {
    const wfFrei = workflowFreigabe(pr.kommentare, pr.kopf, pr.vorgaenger)
    if (!wfFrei.frei) return { ...nein(`berührt ${workflow}: Workflow-PR nur von Hand`), freigabeFehlt: wfFrei.fehlt && pr.vorgaenger === undefined }
  }
  const kette = ketteStand(pr.checks)
  if (!kette.gruen) return nein(kette.grund)
  const frei = freigabe(pr.kommentare, pr.kopf, pr.vorgaenger)
  if (!frei.frei) return { ...nein(frei.grund), freigabeFehlt: true }
  if (pr.zugAktiv === true && pr.basis === ZUG) {
    const tor = zugTorGruende({ hinter: pr.hinterZug, ueber: pr.zugUeberschneidung, rollup: pr.checks })
    if (tor.length > 0) return { ...nein(tor.join('; ')), hinterZug: nurHinterZug(tor) }
  }
  return { kandidat: true, grund: `Stufe ${pr.stufe}, ${kette.grund}, ${frei.grund}`, weg: frei.weg }
}

/**
 * DIRTY und sonst nichts, was die Liste schon abweist? Dann prüft der Läufer einen Union-Nachzug (`nachzugGrund`). Daten-PRs, Entwürfe, falsche Basis
 * und fehlende Review bleiben Abweisungen wie bisher.
 */
export const nurDirty = (pr) => pr.mergeStateStatus === 'DIRTY' && vorabGrund({ ...pr, mergeStateStatus: 'CLEAN' }) === null

/**
 * Darf der Merger die Basis in einen DIRTY-PR mergen und pushen (Union-Nachzug, 07.12.2026)? null = ja, sonst der Grund. Nur abgenommene PRs
 * (Freigabe zum Kopf oder zu einem Vorgänger, von dem der Kopf nur ein Basis-Merge ist): in einen Zweig, an dem noch gebaut wird, pusht er nie.
 * Die Kette zählt hier nicht: ein PR mit Konflikt bekommt keine (pull_request-Läufe brauchen den Merge-Ref), sie läuft nach dem Nachzug neu.
 */
export function nachzugGrund(pr) {
  if (pr.fremd === true) return 'Zweig aus einem Fork: nicht nachziehbar'
  const workflow = pr.pfade.find((p) => p.startsWith(WORKFLOW_ORDNER))
  if (workflow !== undefined) return `berührt ${workflow}: Workflow-PR nur von Hand`
  const frei = freigabe(pr.kommentare, pr.kopf, pr.vorgaenger)
  return frei.frei ? null : `nicht abgenommen (${frei.grund})`
}

/** Reihenfolge der Kandidaten: bei rotem Bestandsbau zuerst die, die ihn beheben wollen; sonst der älteste PR zuerst. */
export function reihenfolge(prs, bestandRot) {
  const vorrang = (p) => (bestandRot && VORRANG_ZEILE.test(p.beschreibung ?? '') ? 0 : 1)
  return [...prs].sort((a, b) => vorrang(a) - vorrang(b) || Date.parse(a.erstellt) - Date.parse(b.erstellt) || a.nummer - b.nummer)
}

/**
 * Freigabe nach einem Main-Nachzug verworfen (27.11.2026, Dirigent-Nachtrag 7218441221): Das Ruleset verwirft die Freigabe bei jedem Push (`dismiss_stale`),
 * auch bei einem reinen Main-Merge. Der PR ist dann REVIEW_REQUIRED, obwohl die Kette am Kopf grün ist und das jüngste Prüfer-Urteil „ok“ lautet,
 * nur zu einem früheren Kopf. Nur dann soll der Merger die Übernahme (Prüfer-Lauf) anstoßen; jeder andere Grund für REVIEW_REQUIRED bleibt Abweisung.
 */
export function freigabeVerworfen(pr) {
  if (!pr.offen || pr.entwurf || pr.zweig.startsWith('daten/') || pr.reviewDecision !== 'REVIEW_REQUIRED') return false
  if (pr.mergeStateStatus === 'DIRTY' || pr.pfade.some((p) => p.startsWith(WORKFLOW_ORDNER))) return false
  if (!ketteStand(pr.checks).gruen || freigabe(pr.kommentare, pr.kopf).frei) return false
  const urteile = pr.kommentare.filter((k) => k.login === PRUEFER_LOGIN && URTEIL.test(k.body))
  if (urteile.length === 0) return false
  // Das jüngste Urteil gilt; bei gleicher Zeit das spätere in der Liste
  const juengstes = urteile.reduce((a, b) => (Date.parse(b.at) >= Date.parse(a.at) ? b : a))
  const [, kopf9, titel] = URTEIL.exec(juengstes.body)
  return urteilIstOk(titel.trim()) && !pr.kopf.startsWith(kopf9)
}
