/**
 * Test zu Auftrag merger-ereignis-0812: (2) Nachzug gleich nach dem Merge im selben Lauf, mit einer Welt, in der der Merge die zug-Spitze wirklich
 * bewegt (der nächste PR enthielt sie vorher); (3) Konflikt-Alarm (`nacht-merger-konflikt.mjs`): Label `zug-konflikt` und genau ein Kommentar je
 * Kopf für abgenommene DIRTY-PRs auf zug ohne Union-Nachzug, Label weg, sobald der PR nicht mehr DIRTY ist.
 * Erwartete Werte stehen fest im Test; Attrappen statt gh, kein Netz, kein echter Bestand.
 */
import { lauf } from './nacht-merger.mjs'
import { KONFLIKT_LABEL, alarmKommentar, konfliktLabelAufraeumen } from './nacht-merger-konflikt.mjs'
import { echteWelt } from './nacht-merger-welt.mjs'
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
const VORG = 'b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0'
const NEU = 'f00dfeedf00dfeedf00dfeedf00dfeedf00dfeed'
const TEXT = 'Konflikt mit zug, Freigabe liegt vor: bitte zug einmergen und Konflikt lösen (Kopf a1b2c3d4e)'
const kette = (conclusion) => ({ __typename: 'CheckRun', name: 'PR-Prüfkette', workflowName: 'PR-Prüfung', status: 'COMPLETED', conclusion, startedAt: '2026-12-07T10:00:00Z' })
const urteilZu = (kopf) => ({ login: 'github-actions[bot]', assoc: 'NONE', at: '2026-12-07T10:30:00Z', body: `**Prüfer-Review** für ${kopf.slice(0, 9)} - Urteil: **ok**\n\nProtokoll` })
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
  kommentare: [urteilZu(KOPF)],
  labels: [],
  zugAktiv: true,
  hinterZug: 0,
  ...o,
})

/**
 * Attrappe-Welt. `details` rechnet `hinterZug` wie die echte Welt (compare zug...Kopf) zur Zeit des Abrufs: hat der Lauf schon gemergt, liegt
 * jeder Kopf, der vorher die Spitze enthielt, einen Commit dahinter. `o.union[n]`: Ergebnis von unionNachziehen; `o.wirft[name]`: Error.
 */
function welt(prs, o = {}) {
  const log = { zeilen: [], aufrufe: [] }
  let merges = 0
  const wirf = (name) => {
    if (o.wirft?.[name]) throw o.wirft[name]
  }
  return {
    log,
    zeile: (t) => log.zeilen.push(t),
    offene: () => prs,
    details: (p) => ({ ...p, hinterZug: p.hinterZug + merges }),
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
      if (o.nachziehenWirft?.includes(n)) throw new Error('HTTP 500: Server\nZweite Zeile')
      return o.nachziehenNull?.includes(n) ? null : NEU
    },
    ankerRot: () => ({ unklar: null, fehler: [] }),
    zugTests: () => ({ art: 'frei', zeilen: [] }),
    bauCommittet: () => false,
    bestandRot: () => false,
    merge: (p) => {
      merges += 1
      log.aufrufe.push(`merge ${p.nummer}`)
    },
    markiere: (n, label) => {
      // Nur das Alarm-Label zählt hier; `nacht-merger` nach jedem Merge steht nicht in den Aufrufen
      if (label !== KONFLIKT_LABEL) return
      wirf('markiere')
      log.aufrufe.push(`markiere ${n} ${label}`)
    },
    kommentiere: (n, text) => {
      wirf('kommentiere')
      log.aufrufe.push(`kommentiere ${n} ${text}`)
    },
    labelEntfernen: (n, label) => {
      wirf('labelEntfernen')
      log.aufrufe.push(`labelEntfernen ${n} ${label}`)
    },
    pruefungLaeuft: () => false,
    prueferLaeufe: () => [],
    uebernahmeAnstossen: () => {},
    zugStand: (p) => p,
    checksVon: () => [],
    ketteLaeufe: () => [],
    ketteFehltStand: () => ({}),
    neuAnstossen: () => {},
    vorgaenger: (p) => o.vorgaenger?.[p.nummer] ?? [],
    unionNachziehen: (p, trocken) => {
      log.aufrufe.push(`nachziehen ${p.nummer} union`)
      return o.union?.[p.nummer] ?? { art: trocken ? 'trocken' : 'nachgezogen', neu: NEU, unionDateien: [] }
    },
  }
}
const alarmAufrufe = (w) => w.log.aufrufe.filter((a) => /^(kommentiere|markiere|labelEntfernen) /.test(a))
const KONFLIKT = { art: 'konflikt', dateien: ['web/src/a.ts'] }

// --- (2) Nachzug gleich nach dem Merge ---------------------------------------------------------------------------------------------
{
  // 12 und 13 enthalten beide die zug-Spitze, beide abgenommen; 12 ist älter und wird gemergt, danach liegt 13 dahinter
  const w = welt([pr(12), pr(13)])
  const r = lauf(w)
  pruefe('Nachzug nach Merge: 12 gemergt, 13 im selben Lauf nachgezogen', r.gemergt.join() === '12' && w.log.aufrufe.join() === `nachrechnen 12,merge 12,nachziehen 13 ${KOPF}`, w.log.aufrufe)
  pruefe('Nachzug nach Merge: Zeile NACHGEZOGEN #13', w.log.zeilen.some((z) => z.startsWith(`NACHGEZOGEN #13: Kopf ${KOPF.slice(0, 9)} -> ${NEU.slice(0, 9)}`)), w.log.zeilen)
}
{
  // Gegenprobe: ohne Merge (12 nicht bestätigt) liegt 13 nicht hinter zug, wird selbst gemergt, kein Nachzug
  const w = welt([pr(12), pr(13)], { nachrechnen: { 12: { exit: 1, text: 'Konflikt' } } })
  const r = lauf(w)
  pruefe('Gegenprobe ohne Merge: kein Nachzug, 13 gemergt', r.gemergt.join() === '13' && !w.log.aufrufe.some((a) => a.startsWith('nachziehen')), w.log.aufrufe)
}
{
  // Union-Nachzug eines abgenommenen DIRTY-PR kommt ebenso gleich nach dem Merge (der Nachzug enthält ihn)
  const w = welt([pr(12), pr(41, { mergeStateStatus: 'DIRTY' })])
  lauf(w)
  pruefe('Nachzug nach Merge: DIRTY-PR 41 per Union im selben Lauf', w.log.aufrufe.join() === 'nachrechnen 12,merge 12,nachziehen 41 union', w.log.aufrufe)
}
{
  // Höchstens ein Nachzug je Lauf bleibt: nach dem Merge von 12 wartet 14 hinter 13
  const w = welt([pr(12), pr(13), pr(14)])
  lauf(w)
  pruefe('Nachzug nach Merge: genau einer (13), 14 wartet', w.log.aufrufe.filter((a) => a.startsWith('nachziehen')).join() === `nachziehen 13 ${KOPF}` && w.log.zeilen.some((z) => z.startsWith('ÜBERSPRUNGEN #14:') && z.endsWith('(#13)')), w.log)
}

// --- Nachzug-Platz (N-309): ein abgewiesener update-branch (Rückgabe null) belegt den Platz je Lauf nicht ---------------------------
{
  const hinten = (n) => pr(n, { hinterZug: 2, zugUeberschneidung: ['tools/a.mjs'] })
  const aufrufeNachziehen = (w) => w.log.aufrufe.filter((a) => a.startsWith('nachziehen')).join()
  const platzZeilen = (w) => w.log.zeilen.filter((z) => z.includes('Nachzug je Lauf nur für'))
  // #13 abgewiesen: der Platz geht an #14 (vorher: #14 bekam „Nachzug je Lauf nur für ... (#13)“)
  const w = welt([hinten(13), hinten(14), hinten(15)], { nachziehenNull: [13] })
  lauf(w)
  pruefe('Platz: #13 abgewiesen (null) -> #14 wird nachgezogen', aufrufeNachziehen(w) === `nachziehen 13 ${KOPF},nachziehen 14 ${KOPF}`, w.log.aufrufe)
  pruefe('Platz: #13 meldet die Abweisung, #14 NACHGEZOGEN', w.log.zeilen.some((z) => z.startsWith('ÜBERSPRUNGEN #13:') && z.includes('update-branch abgewiesen')) && w.log.zeilen.some((z) => z.startsWith('NACHGEZOGEN #14:')), w.log.zeilen)
  pruefe('Platz: #15 wartet auf den Platz von #14, nicht von #13', platzZeilen(w).length === 1 && platzZeilen(w)[0].startsWith('ÜBERSPRUNGEN #15:') && platzZeilen(w)[0].endsWith('(#14)'), w.log.zeilen)
  // beide abgewiesen: beide versucht, kein Nachzug, kein Platz vergeben
  const zwei = welt([hinten(23), hinten(24)], { nachziehenNull: [23, 24] })
  lauf(zwei)
  pruefe('Platz: beide abgewiesen -> beide versucht, keine Platzzeile, kein NACHGEZOGEN', aufrufeNachziehen(zwei) === `nachziehen 23 ${KOPF},nachziehen 24 ${KOPF}` && platzZeilen(zwei).length === 0 && !zwei.log.zeilen.some((z) => z.startsWith('NACHGEZOGEN')), zwei.log)
  // Gegenprobe: ein Fehler beim Nachziehen belegt den Platz weiter (Riegel), der zweite wartet
  const fehl = welt([hinten(33), hinten(34)], { nachziehenWirft: [33] })
  lauf(fehl)
  pruefe('Platz: Fehler beim Nachziehen belegt den Platz weiter, #34 nicht versucht', aufrufeNachziehen(fehl) === `nachziehen 33 ${KOPF}` && platzZeilen(fehl).length === 1 && platzZeilen(fehl)[0].endsWith('(#33)'), fehl.log)
  // Gegenprobe: gelungener Nachzug belegt den Platz, der zweite wartet
  const ok = welt([hinten(43), hinten(44)])
  lauf(ok)
  pruefe('Platz: gelungener Nachzug belegt den Platz, #44 nicht versucht', aufrufeNachziehen(ok) === `nachziehen 43 ${KOPF}` && platzZeilen(ok).length === 1 && platzZeilen(ok)[0].endsWith('(#43)'), ok.log)
}

// --- (3) Konflikt-Alarm --------------------------------------------------------------------------------------------------------------
{
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY' })], { union: { 41: KONFLIKT } })
  const r = lauf(w)
  pruefe('Alarm: Kommentar mit festem Text und Kopf, dann Label', alarmAufrufe(w).join('|') === `kommentiere 41 ${TEXT}|markiere 41 ${KONFLIKT_LABEL}`, w.log.aufrufe)
  pruefe('Alarm: Zeile KONFLIKT-ALARM #41', w.log.zeilen.includes('KONFLIKT-ALARM #41 Kopf a1b2c3d4e: Freigabe liegt vor, echter Konflikt mit zug; Label zug-konflikt gesetzt, Kommentar geschrieben'), w.log.zeilen)
  pruefe('Alarm: ÜBERSPRUNGEN-Zeile mit Dateien bleibt', w.log.zeilen.includes('ÜBERSPRUNGEN #41: Mergestatus DIRTY, nicht CLEAN; echter Konflikt mit zug, auch mit Union-Treiber, in: web/src/a.ts'), w.log.zeilen)
  pruefe('Alarm: Lauf bleibt ohne Fehler', r.fehler === 0 && r.stillstand === false, r)
  pruefe('Alarm: Text der Vorgabe wörtlich', alarmKommentar(KOPF) === TEXT)
}
{
  // Nicht bei jedem Lauf erneut: das Label aus der PR-Liste sagt „schon gemeldet“
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY', labels: [KONFLIKT_LABEL] })], { union: { 41: KONFLIKT } })
  lauf(w)
  pruefe('Alarm einmalig: Label steht -> kein Kommentar, kein Label, keine Alarmzeile', alarmAufrufe(w).length === 0 && !w.log.zeilen.some((z) => z.startsWith('KONFLIKT-ALARM')), w.log)
}
{
  // Kommentar zu diesem Kopf steht schon (Label-Setzen scheiterte im Vorlauf): nur das Label
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY', kommentare: [urteilZu(KOPF), { login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-07T11:00:00Z', body: TEXT }] })], { union: { 41: KONFLIKT } })
  lauf(w)
  pruefe('Alarm: Kommentar zum Kopf schon da -> nur Label', alarmAufrufe(w).join('|') === `markiere 41 ${KONFLIKT_LABEL}` && w.log.zeilen.some((z) => z.endsWith('Kommentar stand schon da')), w.log)
}
{
  // Kommentar nur zu einem älteren Kopf: neuer Kopf, neuer Konflikt -> neuer Kommentar
  const alt = TEXT.replace('a1b2c3d4e', '999999999')
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY', kommentare: [urteilZu(KOPF), { login: 'x', assoc: 'OWNER', at: '2026-12-07T11:00:00Z', body: alt }] })], { union: { 41: KONFLIKT } })
  lauf(w)
  pruefe('Alarm: Kommentar nur zu altem Kopf -> neuer Kommentar', alarmAufrufe(w)[0] === `kommentiere 41 ${TEXT}`, w.log.aufrufe)
}
{
  // Freigabe nur über den Vorgänger-Kopf (Kopf ist reiner Basis-Merge): Alarm ebenso
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY', kommentare: [urteilZu(VORG)] })], { union: { 41: KONFLIKT }, vorgaenger: { 41: [VORG] } })
  lauf(w)
  pruefe('Alarm: Freigabe über Vorgänger -> Alarm', alarmAufrufe(w).length === 2, w.log)
}
{
  // Ohne Freigabe: kein Union-Versuch, kein Alarm
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY', kommentare: [] })], { union: { 41: KONFLIKT } })
  lauf(w)
  pruefe('kein Alarm ohne Freigabe', alarmAufrufe(w).length === 0 && !w.log.zeilen.some((z) => z.startsWith('KONFLIKT-ALARM')), w.log)
}
{
  // Union-Nachzug gelingt: kein Alarm
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY' })])
  lauf(w)
  pruefe('kein Alarm, wenn der Union-Nachzug geht', alarmAufrufe(w).length === 0 && w.log.aufrufe.includes('nachziehen 41 union'), w.log)
}
{
  // Basis main (Ausnahme): kein zug-Alarm
  const w = welt([pr(51, { basis: 'main', labels: ['ausnahme'], reviewDecision: 'APPROVED', mergeStateStatus: 'DIRTY' })], { union: { 51: KONFLIKT } })
  lauf(w)
  pruefe('kein Alarm bei Basis main', alarmAufrufe(w).length === 0 && w.log.zeilen.some((z) => z.startsWith('ÜBERSPRUNGEN #51:') && z.includes('echter Konflikt')), w.log)
}
{
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY' })], { union: { 41: KONFLIKT } })
  lauf(w, { trocken: true })
  pruefe('Alarm im Trockenlauf: nur Zeile, nichts gesetzt', alarmAufrufe(w).length === 0 && w.log.zeilen.includes('KONFLIKT-ALARM #41 Kopf a1b2c3d4e: Label zug-konflikt und Kommentar fielen an (Trockenlauf, nichts gesetzt)'), w.log)
}
{
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY' })], { union: { 41: KONFLIKT }, wirft: { kommentiere: new Error('HTTP 403\nmehr') } })
  const r = lauf(w)
  pruefe('Alarm: Kommentar scheitert -> Zeile, kein Label, Lauf grün', alarmAufrufe(w).length === 0 && w.log.zeilen.includes('KONFLIKT-ALARM #41 Kopf a1b2c3d4e: Melden fehlgeschlagen (HTTP 403), nächster Lauf versucht es neu') && r.fehler === 0, w.log)
}
{
  // Zwei Konflikt-PRs: jeder bekommt seinen Alarm (der Union-Versuch belegt den einen Nachzug je Lauf nicht)
  const w = welt([pr(41, { mergeStateStatus: 'DIRTY' }), pr(42, { mergeStateStatus: 'DIRTY' })], { union: { 41: KONFLIKT, 42: KONFLIKT } })
  lauf(w)
  pruefe('Alarm: zwei Konflikt-PRs -> zwei Alarme', w.log.zeilen.filter((z) => z.startsWith('KONFLIKT-ALARM #')).length === 2, w.log.zeilen)
}

// --- (3) Label entfernen -------------------------------------------------------------------------------------------------------------
for (const status of ['CLEAN', 'BEHIND', 'BLOCKED']) {
  const w = welt([pr(43, { mergeStateStatus: status, labels: [KONFLIKT_LABEL], kommentare: [] })])
  lauf(w)
  pruefe(`Label weg bei ${status}`, alarmAufrufe(w).join() === `labelEntfernen 43 ${KONFLIKT_LABEL}` && w.log.zeilen.includes(`KONFLIKT-ALARM ENDE #43: Mergestatus ${status}, Label zug-konflikt entfernt`), w.log)
}
{
  // Der Trockenlauf-Schalter kommt aus `lauf` an (Verdrahtung, nicht nur die Funktion)
  const w = welt([pr(43, { labels: [KONFLIKT_LABEL], kommentare: [] })])
  lauf(w, { trocken: true })
  pruefe('lauf im Trockenlauf: Label bleibt, nur Zeile', alarmAufrufe(w).length === 0 && w.log.zeilen.includes('KONFLIKT-ALARM ENDE #43: Mergestatus CLEAN, Label zug-konflikt fiele weg (Trockenlauf)'), w.log)
}
for (const status of ['DIRTY', 'UNKNOWN']) {
  const w = welt([])
  konfliktLabelAufraeumen(w, [pr(43, { mergeStateStatus: status, labels: [KONFLIKT_LABEL] })], { trocken: false })
  pruefe(`Label bleibt bei ${status}`, alarmAufrufe(w).length === 0 && w.log.zeilen.length === 0, w.log)
}
{
  const w = welt([])
  konfliktLabelAufraeumen(w, [pr(43, { labels: ['anderes'] })], { trocken: false })
  pruefe('ohne Label: nichts zu entfernen', alarmAufrufe(w).length === 0 && w.log.zeilen.length === 0, w.log)
  const t = welt([])
  konfliktLabelAufraeumen(t, [pr(43, { labels: [KONFLIKT_LABEL] })], { trocken: true })
  pruefe('Label weg im Trockenlauf: nur Zeile', alarmAufrufe(t).length === 0 && t.log.zeilen.join() === 'KONFLIKT-ALARM ENDE #43: Mergestatus CLEAN, Label zug-konflikt fiele weg (Trockenlauf)', t.log)
  const f = welt([], { wirft: { labelEntfernen: new Error('HTTP 404') } })
  konfliktLabelAufraeumen(f, [pr(43, { labels: [KONFLIKT_LABEL] })], { trocken: false })
  pruefe('Label entfernen scheitert -> Zeile', f.log.zeilen.join() === 'KONFLIKT-ALARM ENDE #43: Mergestatus CLEAN, Label entfernen fehlgeschlagen (HTTP 404)', f.log)
}

// --- echte Welt: Endpunkte für Kommentar und Label-Entfernen (gh-Attrappe) -----------------------------------------------------------
{
  const aufrufe = []
  const gh = (args) => {
    aufrufe.push(args)
    return '1\n'
  }
  const w = echteWelt({ gh, repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  w.kommentiere(41, TEXT)
  w.labelEntfernen(41, KONFLIKT_LABEL)
  pruefe('echte Welt: Kommentar per POST issues/41/comments, Text als -f body', JSON.stringify(aufrufe[0]) === JSON.stringify(['api', '-X', 'POST', 'repos/o/r/issues/41/comments', '-f', `body=${TEXT}`, '--jq', '.id']), aufrufe[0])
  pruefe('echte Welt: Label per DELETE issues/41/labels/zug-konflikt', JSON.stringify(aufrufe[1]) === JSON.stringify(['api', '-X', 'DELETE', 'repos/o/r/issues/41/labels/zug-konflikt']), aufrufe[1])
}

if (fehler > 0) {
  console.error(`nacht-merger-konflikt.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-konflikt.test: ${anzahl} Fälle grün (Nachzug nach Merge, Konflikt-Alarm einmalig, Label entfernen)`)
