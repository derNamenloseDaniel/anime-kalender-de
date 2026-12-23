/**
 * Test zum Union-Nachzug im Ablauf von tools/nacht-merger.mjs und zur Freigabe über Vorgänger-Köpfe in tools/nacht-merger-wahl.mjs
 * (Nachtbericht 07.12.2026: 11 abgenommene PRs hingen 02:36–10:00 UTC als „ÜBERSPRUNGEN #6220: Mergestatus DIRTY, nicht CLEAN“).
 * Eigene Attrappe-Welt über `lauf`; erwartete Zeilen und Aufrufe stehen fest im Test. Das Git dahinter prüft tools/nacht-merger-union.test.mjs.
 */
import { NACHZUEGE_JE_LAUF, lauf } from './nacht-merger.mjs'
import { freigabe, kandidat, nachzugGrund, nurDirty } from './nacht-merger-wahl.mjs'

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
const NOCH_NEUER = 'c0ffee00c0ffee00c0ffee00c0ffee00c0ffee00'
const gruen = [{ __typename: 'CheckRun', name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS' }]
const urteil = (kopf, titel = 'ok', at = '2026-12-07T02:00:00Z') => ({ login: 'github-actions[bot]', assoc: 'NONE', at, body: `**Prüfer-Review** für ${kopf.slice(0, 9)} - Urteil: **${titel}**\n\nProtokoll` })
const nachtrag = (kopf) => ({ login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-07T03:00:00Z', body: `## Nachtrag (Abnahme Dirigent) — Kopf ${kopf.slice(0, 9)}` })
const pr = (nummer, o = {}) => ({
  nummer,
  titel: `Titel ${nummer}`,
  beschreibung: '',
  kopf: ALT,
  zweig: `test/r${nummer}`,
  basis: 'zug',
  entwurf: false,
  offen: true,
  erstellt: `2026-12-06T2${nummer % 10}:00:00Z`,
  reviewDecision: '',
  mergeStateStatus: 'DIRTY',
  geaenderteDateien: 3,
  stufe: 1,
  pfade: ['tools/x.test.mjs', 'tools/check-logic-liste.txt'],
  checks: [],
  kommentare: [nachtrag(ALT)],
  zugAktiv: true,
  hinterZug: 0,
  fremd: false,
  ...o,
})

/** Attrappe-Welt: `o.nachzug[n]` = Antwort von unionNachziehen (Error wird geworfen), `o.vorgaenger[n]` = Vorgänger-Köpfe. */
function welt(prs, o = {}) {
  const log = { zeilen: [], aufrufe: [] }
  return {
    log,
    zeile: (t) => log.zeilen.push(t),
    offene: () => prs,
    details: (p) => p,
    leicht: (p) => {
      log.aufrufe.push(`leicht ${p.nummer}`)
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
    bestandRot: () => false,
    merge: (p) => log.aufrufe.push(`merge ${p.nummer}`),
    markiere: () => {},
    pruefungLaeuft: () => false,
    prueferLaeufe: () => [],
    uebernahmeAnstossen: () => {},
    vorgaenger: (p) => {
      log.aufrufe.push(`vorgaenger ${p.nummer}`)
      const v = o.vorgaenger?.[p.nummer]
      if (v instanceof Error) throw v
      return v ?? []
    },
    unionNachziehen: (p, trocken) => {
      log.aufrufe.push(`nachziehen ${p.nummer}${trocken ? ' trocken' : ''}`)
      const a = o.nachzug?.[p.nummer] ?? { art: trocken ? 'trocken' : 'nachgezogen', neu: NEU, unionDateien: ['tools/check-logic-liste.txt'] }
      if (a instanceof Error) throw a
      return a
    },
  }
}
const zeilen = (w, muster) => w.log.zeilen.filter((z) => muster.test(z))
const aufrufe = (w, muster) => w.log.aufrufe.filter((a) => muster.test(a))

// --- Fall „nur Union-Konflikt -> nachgezogen“ (Kernfall des Nachtberichts) ----------------------------------------------------
{
  const w = welt([pr(6220)])
  const e = lauf(w)
  pruefe('nur Union-Konflikt: nachgezogen', aufrufe(w, /^nachziehen 6220$/).length === 1, JSON.stringify(w.log.aufrufe))
  pruefe('nur Union-Konflikt: Zeile NACHGEZOGEN mit Kopf, Union-Datei und „Kette läuft neu“',
    zeilen(w, /^NACHGEZOGEN #6220: Kopf a1b2c3d4e -> f00dfeedf, zug per Union-Treiber gemergt, Union-Konflikt in tools\/check-logic-liste\.txt; nachgezogen, Kette läuft neu/).length === 1, JSON.stringify(w.log.zeilen))
  pruefe('nur Union-Konflikt: nicht gemergt, kein ÜBERSPRUNGEN', aufrufe(w, /^merge/).length === 0 && zeilen(w, /ÜBERSPRUNGEN #6220/).length === 0 && e.gemergt.length === 0)
  pruefe('nur Union-Konflikt: Lauf grün', e.fehler === 0 && e.stillstand === false)
}

// --- Fall „echter Konflikt -> übersprungen“, mit Dateiliste ------------------------------------------------------------------
{
  const w = welt([pr(6221)], { nachzug: { 6221: { art: 'konflikt', dateien: ['web/src/a.tsx', 'shared/b.ts'] } } })
  lauf(w)
  pruefe('echter Konflikt: ÜBERSPRUNGEN mit Dateiliste',
    zeilen(w, /^ÜBERSPRUNGEN #6221: Mergestatus DIRTY, nicht CLEAN; echter Konflikt mit zug, auch mit Union-Treiber, in: web\/src\/a\.tsx, shared\/b\.ts$/).length === 1, JSON.stringify(w.log.zeilen))
  pruefe('echter Konflikt: keine NACHGEZOGEN-Zeile, kein Merge', zeilen(w, /NACHGEZOGEN/).length === 0 && aufrufe(w, /^merge/).length === 0)
}

// --- Trockenlauf, Kopfwechsel, Fehler -----------------------------------------------------------------------------------------
{
  const w = welt([pr(1)])
  lauf(w, { trocken: true })
  pruefe('Trockenlauf: unionNachziehen mit trocken, Zeile WÜRDE NACHZIEHEN', aufrufe(w, /^nachziehen 1 trocken$/).length === 1 && zeilen(w, /^WÜRDE NACHZIEHEN #1 Kopf a1b2c3d4e: Mergestatus DIRTY, zug per Union-Treiber konfliktfrei, Union-Konflikt in tools\/check-logic-liste\.txt \(Trockenlauf\)$/).length === 1, JSON.stringify(w.log.zeilen))
}
{
  const w = welt([pr(2)], { nachzug: { 2: { art: 'kopf', jetzt: NOCH_NEUER } } })
  lauf(w)
  pruefe('Kopf bewegt: ÜBERSPRUNGEN, nächster Lauf', zeilen(w, /^ÜBERSPRUNGEN #2: Mergestatus DIRTY, nicht CLEAN; Kopf hat sich geändert \(a1b2c3d4e -> c0ffee00c\), nächster Lauf$/).length === 1, JSON.stringify(w.log.zeilen))
}
{
  const w = welt([pr(3)], { nachzug: { 3: new Error("git push Exit 1: ! [remote rejected] (refusing to allow a Personal Access Token to create or update workflow `.github/workflows/x.yml` without `workflow` scope)") } })
  const e = lauf(w)
  pruefe('Push abgewiesen (Workflow-Recht): Zeile mit Hinweis, Lauf grün', zeilen(w, /^NACHZUG FEHLGESCHLAGEN #3 Kopf a1b2c3d4e: git push Exit 1: .*; Token ohne Workflows-Recht\?$/).length === 1 && e.fehler === 0, JSON.stringify(w.log.zeilen))
}

// --- Nur abgenommene PRs werden nachgezogen ---------------------------------------------------------------------------------
{
  const w = welt([pr(4, { kommentare: [] }), pr(5, { kommentare: [urteil(ALT, 'aendern')] }), pr(6, { pfade: ['.github/workflows/a.yml'] }), pr(7, { fremd: true })])
  lauf(w)
  pruefe('ohne Freigabe, mit aendern, Workflow-PR, Fork: nie nachgezogen', aufrufe(w, /^nachziehen/).length === 0, JSON.stringify(w.log.aufrufe))
  pruefe('ohne Freigabe: Grund im Protokoll', zeilen(w, /^ÜBERSPRUNGEN #4: Mergestatus DIRTY, nicht CLEAN; nicht abgenommen \(kein Prüfer-Urteil zu diesem Kopf/).length === 1, JSON.stringify(w.log.zeilen))
  pruefe('aendern: Grund im Protokoll', zeilen(w, /^ÜBERSPRUNGEN #5: .*nicht abgenommen \(Prüfer-Urteil „aendern“\)$/).length === 1)
  pruefe('Workflow-PR: nur von Hand', zeilen(w, /^ÜBERSPRUNGEN #6: .*berührt \.github\/workflows\/a\.yml: Workflow-PR nur von Hand$/).length === 1)
  pruefe('Fork: nicht nachziehbar', zeilen(w, /^ÜBERSPRUNGEN #7: .*Zweig aus einem Fork/).length === 1)
  pruefe('ohne Freigabe: Vorgänger gefragt (nur dort, wo es Kommentare gibt)', aufrufe(w, /^vorgaenger/).join() === 'vorgaenger 5')
}
{
  // Entwurf und Daten-PR bleiben Abweisungen der Liste (alte Zeile), auch wenn DIRTY
  const w = welt([pr(8, { entwurf: true }), pr(9, { zweig: 'daten/x' })])
  lauf(w)
  pruefe('Entwurf/Daten-PR: alte Abweisung, kein leicht()', zeilen(w, /^ÜBERSPRUNGEN #8: Entwurf$/).length === 1 && zeilen(w, /^ÜBERSPRUNGEN #9: Daten-PR/).length === 1 && aufrufe(w, /^leicht/).length === 0)
}

// --- Riegel: höchstens NACHZUEGE_JE_LAUF je Lauf auf main (Ausnahme-PRs); auf zug nur einer (Auftrag C, 07.12.2026) -------------
{
  const aufMain = (n) => pr(n, { basis: 'main', labels: ['ausnahme'], reviewDecision: 'APPROVED' })
  const w = welt([11, 12, 13, 14, 15].map(aufMain))
  lauf(w)
  pruefe(`Riegel main: genau ${NACHZUEGE_JE_LAUF} Nachzüge`, aufrufe(w, /^nachziehen/).length === NACHZUEGE_JE_LAUF, JSON.stringify(w.log.aufrufe))
  pruefe('Riegel main: Rest mit NACHZUG RIEGEL', zeilen(w, /^NACHZUG RIEGEL #1[45] Kopf a1b2c3d4e: Mergestatus DIRTY, höchstens 3 Nachzüge je Lauf/).length === 2, JSON.stringify(w.log.zeilen))
  // Ein echter Konflikt verbraucht keinen Platz im Riegel
  const w2 = welt([21, 22, 23, 24].map(aufMain), { nachzug: { 21: { art: 'konflikt', dateien: ['a'] } } })
  lauf(w2)
  pruefe('Riegel main: Konflikt zählt nicht mit', aufrufe(w2, /^nachziehen/).length === 4)
}
{
  // Anlass: Lauf 07.12.2026 17:10:38Z zog zug zugleich in 6215, 6216 und 6217 nach; drei volle Ketten, zwei davon umsonst
  const w = welt([pr(6215), pr(6216), pr(6217)])
  lauf(w)
  pruefe('Riegel zug: genau ein Union-Nachzug je Lauf (der älteste)', aufrufe(w, /^nachziehen/).join() === 'nachziehen 6215', JSON.stringify(w.log.aufrufe))
  pruefe('Riegel zug: die übrigen mit NACHZUG RIEGEL und dem Nachgezogenen',
    zeilen(w, /^NACHZUG RIEGEL #621[67] Kopf a1b2c3d4e: Mergestatus DIRTY, auf zug höchstens ein Nachzug je Lauf \(#6215\), kommt im nächsten Lauf dran$/).length === 2, JSON.stringify(w.log.zeilen))
  // Ein echter Konflikt oder ein nicht abgenommener PR belegt den Platz nicht: der nächste kommt dran
  const w2 = welt([pr(21, { kommentare: [] }), pr(22), pr(23), pr(24)], { nachzug: { 22: { art: 'konflikt', dateien: ['a'] } } })
  lauf(w2)
  pruefe('Riegel zug: Konflikt und fehlende Abnahme belegen den Platz nicht', aufrufe(w2, /^nachziehen/).join() === 'nachziehen 22,nachziehen 23' && zeilen(w2, /^NACHZUG RIEGEL #24 .*\(#23\)/).length === 1, JSON.stringify(w2.log))
  // Ein Nachzug mit unklarem Ausgang (Push-Fehler) belegt ihn (vielleicht ist er durch)
  const w3 = welt([pr(31), pr(32)], { nachzug: { 31: new Error('git push Exit 128: timeout') } })
  lauf(w3)
  pruefe('Riegel zug: Push-Fehler belegt den Platz', aufrufe(w3, /^nachziehen/).join() === 'nachziehen 31' && zeilen(w3, /^NACHZUG RIEGEL #32 .*\(#31\)/).length === 1, JSON.stringify(w3.log))
}

// --- Freigabe über Vorgänger-Köpfe (Punkt 3) -----------------------------------------------------------------------------------
pruefe('freigabe: ok am Vorgänger zählt für den Nachzug-Kopf', freigabe([urteil(ALT)], NEU, [ALT]).frei === true)
pruefe('freigabe: Grund nennt Vorgänger und Basis-Merge', freigabe([urteil(ALT)], NEU, [ALT]).grund === 'Prüfer-Urteil ok zum Vorgänger-Kopf a1b2c3d4e, Kopf f00dfeedf nur Basis-Merge')
pruefe('freigabe: Nachtrag am Vorgänger zählt (Weg nachtrag)', freigabe([nachtrag(ALT)], NEU, [ALT]).weg === 'nachtrag')
pruefe('freigabe: ohne Vorgänger bleibt die bisherige Regel', freigabe([urteil(ALT)], NEU).frei === false)
pruefe('freigabe: aendern am neuen Kopf schlägt ok am Vorgänger', freigabe([urteil(ALT), urteil(NEU, 'aendern', '2026-12-07T05:00:00Z')], NEU, [ALT]).frei === false)
pruefe('freigabe: aendern am Vorgänger bleibt nicht frei', freigabe([urteil(ALT, 'aendern')], NEU, [ALT]).grund === 'Prüfer-Urteil „aendern“ am Vorgänger-Kopf a1b2c3d4e')
pruefe('freigabe: zwei Nachzüge, ok am zweiten Vorgänger', freigabe([urteil(ALT)], NOCH_NEUER, [NEU, ALT]).frei === true)
pruefe('freigabe: nächster Vorgänger mit aendern schlägt ältere Freigabe', freigabe([urteil(ALT), urteil(NEU, 'aendern')], NOCH_NEUER, [NEU, ALT]).frei === false)
{
  const k = kandidat({ ...pr(30, { kopf: NEU, mergeStateStatus: 'CLEAN', checks: gruen, kommentare: [urteil(ALT)] }) })
  pruefe('kandidat: ohne Vorgänger nicht frei, Kennzeichen freigabeFehlt', k.kandidat === false && k.freigabeFehlt === true, JSON.stringify(k))
  pruefe('kandidat: mit Vorgänger Kandidat', kandidat({ ...pr(30, { kopf: NEU, mergeStateStatus: 'CLEAN', checks: gruen, kommentare: [urteil(ALT)], vorgaenger: [ALT] }) }).kandidat === true)
  pruefe('kandidat: rote Kette ist kein Freigabe-Fall', kandidat(pr(31, { mergeStateStatus: 'CLEAN', checks: [] })).freigabeFehlt === undefined)
}

// --- Nach dem Nachzug: nächster Lauf mergt mit der Freigabe des Vorgängers ------------------------------------------------------
{
  const nachher = pr(6220, { kopf: NEU, mergeStateStatus: 'CLEAN', checks: gruen, kommentare: [nachtrag(ALT)] })
  const w = welt([nachher], { vorgaenger: { 6220: [ALT] } })
  const e = lauf(w)
  pruefe('nächster Lauf: Vorgänger gefragt, gemergt', aufrufe(w, /^vorgaenger 6220$/).length === 1 && e.gemergt.join() === '6220', JSON.stringify(w.log))
  pruefe('nächster Lauf: GEMERGT-Zeile nennt den Vorgänger', zeilen(w, /^GEMERGT #6220: Stufe 1, Kette grün, Nachtrag des Dirigenten zum Vorgänger-Kopf a1b2c3d4e, Kopf f00dfeedf nur Basis-Merge$/).length === 1, JSON.stringify(w.log.zeilen))
  const w2 = welt([{ ...nachher }], { vorgaenger: { 6220: [] } })
  pruefe('nächster Lauf: kein reiner Basis-Merge -> bisherige Regel, nicht gemergt', lauf(w2).gemergt.length === 0 && zeilen(w2, /^ÜBERSPRUNGEN #6220: kein Prüfer-Urteil zu diesem Kopf/).length === 1)
  const w3 = welt([{ ...nachher }], { vorgaenger: { 6220: new Error('git fetch Exit 128: kaputt') } })
  pruefe('Vorgänger-Prüfung scheitert: Zeile, bisherige Regel', lauf(w3).gemergt.length === 0 && zeilen(w3, /^VORGÄNGER-PRÜFUNG FEHLGESCHLAGEN #6220: git fetch Exit 128: kaputt$/).length === 1)
}

// --- Reine Regeln ------------------------------------------------------------------------------------------------------------
pruefe('nurDirty: DIRTY ohne anderen Mangel', nurDirty(pr(40)) === true)
pruefe('nurDirty: CLEAN, BLOCKED, Entwurf, falsche Basis nein', [pr(41, { mergeStateStatus: 'CLEAN' }), pr(42, { mergeStateStatus: 'BLOCKED' }), pr(43, { entwurf: true }), pr(44, { basis: 'fix/x' })].every((p) => nurDirty(p) === false))
pruefe('nachzugGrund: abgenommen -> null', nachzugGrund(pr(45)) === null)

if (fehler > 0) {
  console.error(`nacht-merger-dirty.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-dirty.test: ${anzahl} Fälle grün (Union-Nachzug im Ablauf, Freigabe über Vorgänger-Köpfe)`)
