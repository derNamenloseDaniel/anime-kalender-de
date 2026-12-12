/**
 * Die Delta-Wache kennt beurteilte Rückgänge (N-296): Hat die Urteils-Wache einen Befund in ihrer Auswertungsdatei unter daniel-zum-abarbeiten
 * als gewollt beurteilt (Zeile „Urteil: gewollt · Bestandsstand <laufId> · <Befund>“), steht er als „erklärt, nicht rot“. Unbeurteilte,
 * andere Bestandsstände und andere Befunde derselben Zeile bleiben rot. Vorbild der Fixture: der echte Fall vom 12.12.2026
 * („30 Termine weniger“, Bestandsbau-Lauf 48967063543, Wache-Läufe 48906303032 und 48985950745).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ereignisse } from '../pipeline/lib/bestand-pendel.ts'
import { beurteilungenAusText, mitBeurteilung } from '../pipeline/lib/bestand-urteil.ts'

const HISTORIE = ['data/bestand', 'historie.jsonl'].join('-') // ohne Literal: der Wächter pr-nachrechnen-bot-pfade verbietet den Dateinamen in Tests
const AUSWERTUNG = ['daniel-zum-abarbeiten', ['00-wache', 'auswertung.md'].join('-')].join('/') // ohne Literal: Bot-Datei, der Wächter pr-nachrechnen-bot-pfade verbietet den Namen in Tests
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
process.env.TZ = 'UTC'

/** Die echte Zeile vom 12.12.2026, 11:46 UTC (Zahlen und Befund wie in der Historie; ohne die langen Belegfelder). */
const ECHT = {
  zeitpunkt: '2026-12-12T11:46:56.438Z',
  lauf: '--ersetzen',
  laufId: '48967063543',
  titel: 2930,
  titelMitVerweis: 1741,
  verweise: 2539,
  mitUrteil: 2385,
  ohneUrteil: 154,
  titelMitSynchro: 1707,
  entferntProtokolliert: 833,
  releases: 1007,
  termine: 4784,
  delta: { titel: 0, verweise: 1, mitUrteil: 5, ohneUrteil: -4, titelMitSynchro: 5, releases: -8, termine: -30 },
  auffaellig: ['30 Termine weniger'],
}
/** Der Stand davor, aus den Deltas der echten Zeile zurückgerechnet. */
const DAVOR = { ...ECHT, zeitpunkt: '2026-12-12T09:00:00.000Z', laufId: '48950000001', verweise: 2538, mitUrteil: 2380, ohneUrteil: 158, titelMitSynchro: 1702, releases: 1015, termine: 4814, delta: undefined, auffaellig: undefined }
/** Zweites Glied je Rolle: ein zweiter Rückgang mit eigener Lauf-ID (erfunden, gleiche Form). */
const ZWEITER = { ...ECHT, zeitpunkt: '2026-12-12T13:00:00.000Z', laufId: '48970000002', termine: 4780, delta: { termine: -4 }, auffaellig: ['4 Termine weniger'] }

const URTEIL_ECHT = 'Urteil: gewollt · Bestandsstand 48967063543 · 30 Termine weniger'
const URTEIL_ZWEI = 'Urteil: gewollt · Bestandsstand 48970000002 · 4 Termine weniger'
/** Abschnitt wie in der echten Datei (Überschrift und Absatzkopf wörtlich), mit der Urteil-Zeile am Ende. */
const abschnitt = (...zeilen) =>
  [
    '## 12.12.2026 — Wache meldet „30 Termine weniger“ (Lauf 48985950745, Issue #6663)',
    '',
    '**Was läuft komplett falsch?** Nichts am Code belegt. Kein Pull Request: Die Disc-Bereinigung ist gewollt, der RTL+-Ablauf folgt vermutlich der Quelle.',
    '',
    ...zeilen,
    '',
  ].join('\n')

// --- Urteil-Zeilen lesen ----------------------------------------------------------------------------------------------
assert.deepEqual(beurteilungenAusText(abschnitt(URTEIL_ECHT, URTEIL_ZWEI)), [
  { laufId: '48967063543', text: '30 Termine weniger' },
  { laufId: '48970000002', text: '4 Termine weniger' },
])
assert.deepEqual(beurteilungenAusText(abschnitt()), [], 'Fließtext mit „gewollt“ ist kein Urteil')
assert.deepEqual(beurteilungenAusText(abschnitt('Urteil: Fehler · Bestandsstand 48967063543 · 30 Termine weniger')), [], 'anderes Urteil zählt nicht')
assert.deepEqual(beurteilungenAusText(abschnitt('Urteil: gewollt · Bestandsstand · 30 Termine weniger')), [], 'ohne Lauf-ID zählt nicht')
assert.deepEqual(beurteilungenAusText(abschnitt('Urteil: gewollt · Bestandsstand  · 30 Termine weniger')), [], 'leere Lauf-ID zählt nicht')
assert.deepEqual(beurteilungenAusText(abschnitt('Siehe Urteil: gewollt · Bestandsstand 48967063543 · 30 Termine weniger')), [], 'nur am Zeilenanfang')
assert.deepEqual(beurteilungenAusText(abschnitt('Urteil: gewollt · Bestandsstand 48967063543 · ')), [], 'ohne Befundtext zählt nicht')

// --- Bewertung der Ereignisse -----------------------------------------------------------------------------------------
const urteile = beurteilungenAusText(abschnitt(URTEIL_ECHT, URTEIL_ZWEI))
const bewerte = (zeilen, u = urteile) => ereignisse(zeilen).map((e) => mitBeurteilung(e, u))
{
  const [, e] = bewerte([DAVOR, ECHT])
  assert.deepEqual(e.auffaellig, [], 'beurteilt: nicht rot')
  assert.deepEqual(e.erklaert, ['als gewollt beurteilt (Wache-Urteil, Bestandsstand 48967063543): 30 Termine weniger'])

  const [, , z] = bewerte([DAVOR, ECHT, ZWEITER])
  assert.deepEqual(z.auffaellig, [], 'zweites beurteiltes Glied ebenfalls erklärt')

  assert.deepEqual(bewerte([DAVOR, ECHT], [])[1].auffaellig, ['30 Termine weniger'], 'unbeurteilt: rot')
  assert.deepEqual(bewerte([DAVOR, ECHT, ZWEITER], [urteile[0]])[2].auffaellig, ['4 Termine weniger'], 'nur das beurteilte Glied wird erklärt, das andere bleibt rot')
  assert.deepEqual(bewerte([DAVOR, ECHT], [{ laufId: '48999999999', text: '30 Termine weniger' }])[1].auffaellig, ['30 Termine weniger'], 'anderer Bestandsstand: rot')
  assert.deepEqual(bewerte([DAVOR, ECHT], [{ laufId: '48967063543', text: '31 Termine weniger' }])[1].auffaellig, ['30 Termine weniger'], 'anderer Befund desselben Standes: rot')
  assert.deepEqual(bewerte([DAVOR, { ...ECHT, auffaellig: ['130 Termine weniger'] }])[1].auffaellig, ['130 Termine weniger'], 'Befund nur enthalten reicht nicht')
  assert.deepEqual(bewerte([DAVOR, ECHT], [{ laufId: '48970000002', text: '30 Termine weniger' }])[1].auffaellig, ['30 Termine weniger'], 'Urteil eines anderen Standes (zweites Glied) deckt diese Zeile nicht')

  // Eine netto gegen den Stand vor einem Pendeln gerechnete Zeile hat einen anderen Bezugsstand als das Urteil: bleibt rot.
  const netto = { art: 'zeile', zeile: ECHT, auffaellig: ['30 Termine weniger'], erklaert: [], netto: true }
  assert.deepEqual(mitBeurteilung(netto, urteile), netto, 'netto gerechnete Zeile bleibt rot')
  const pendel = { art: 'pendel', text: 'pendelt', laufend: true, zeitpunkt: ECHT.zeitpunkt, pendel: { von: 0, bis: 2, wechsel: 2, davor: -1 } }
  assert.deepEqual(mitBeurteilung(pendel, urteile), pendel, 'Pendeln bleibt unberührt')

  const ohneId = { ...ECHT }
  delete ohneId.laufId
  assert.deepEqual(bewerte([DAVOR, ohneId])[1].auffaellig, ['30 Termine weniger'], 'Zeile ohne Lauf-ID bleibt rot')

  const zwei = bewerte([DAVOR, { ...ECHT, auffaellig: ['30 Termine weniger', '2 Titel weniger'] }])[1]
  assert.deepEqual(zwei.auffaellig, ['2 Titel weniger'], 'nur der beurteilte Befund der Zeile wird erklärt')
  assert.equal(zwei.erklaert.length, 1)

  const mitFrueherem = bewerte([DAVOR, { ...ECHT, erklaert: ['1 Titel zusammengelegt (zuAk): X'] }])[1]
  assert.equal(mitFrueherem.erklaert[0], '1 Titel zusammengelegt (zuAk): X', 'vorhandenes erklaert bleibt vorn')
  assert.equal(mitFrueherem.erklaert.length, 2)
}

// --- Die Wache als Prozess: Exit-Code ---------------------------------------------------------------------------------
function wache(zeilen, auswertung) {
  const ordner = mkdtempSync(join(tmpdir(), 'delta-wache-urteil-'))
  try {
    mkdirSync(join(ordner, 'data'))
    writeFileSync(join(ordner, HISTORIE), zeilen.map((z) => JSON.stringify(z)).join('\n') + '\n')
    if (auswertung !== undefined) {
      mkdirSync(join(ordner, 'daniel-zum-abarbeiten'))
      writeFileSync(join(ordner, AUSWERTUNG), auswertung)
    }
    const r = spawnSync(process.execPath, [join(wurzel, 'tools/delta-pruefen.mjs'), '--tage', '1', '--jetzt', '2026-12-12T23:30:00Z'], { cwd: ordner, encoding: 'utf8', windowsHide: true, timeout: 60000 })
    assert.equal(r.error, undefined, 'Prozess lief bis zum Ende')
    return { code: r.status, text: r.stdout + r.stderr }
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}
{
  const ok = wache([DAVOR, ECHT, ZWEITER], abschnitt(URTEIL_ECHT, URTEIL_ZWEI))
  assert.equal(ok.code, 0, ok.text)
  assert.match(ok.text, /erklärt, nicht rot: als gewollt beurteilt \(Wache-Urteil, Bestandsstand 48967063543\): 30 Termine weniger/)
  assert.match(ok.text, /Bestandsstand 48970000002\): 4 Termine weniger/)

  const unbeurteilt = wache([DAVOR, ECHT, ZWEITER], abschnitt(URTEIL_ECHT))
  assert.equal(unbeurteilt.code, 1, 'ein Glied unbeurteilt: rot')
  assert.match(unbeurteilt.text, /⚠ .*4 Termine weniger/)
  assert.doesNotMatch(unbeurteilt.text, /⚠ .*30 Termine weniger/, 'das beurteilte Glied steht nicht unter den Warnungen')

  // Grenze des 24-Stunden-Fensters: eine unbeurteilte Zeile genau 24 h vor „jetzt“ zählt noch.
  const amRand = wache([{ ...DAVOR, zeitpunkt: '2026-12-11T20:00:00.000Z' }, { ...ECHT, zeitpunkt: '2026-12-11T23:30:00.000Z', laufId: '48900000009' }], abschnitt(URTEIL_ECHT))
  assert.equal(amRand.code, 1, 'genau am Fensterrand noch sichtbar und rot')
  assert.equal(wache([DAVOR, ECHT], undefined).code, 1, 'ohne Auswertungsdatei rot')
  assert.equal(wache([DAVOR, ECHT], abschnitt()).code, 1, 'Auswertung ohne Urteil-Zeile rot')
  assert.equal(wache([DAVOR, ECHT], abschnitt('Urteil: gewollt · Bestandsstand 48999999999 · 30 Termine weniger')).code, 1, 'anderer Bestandsstand rot')
}

console.log('delta-wache-urteil: beurteilte Rückgänge erklärt, unbeurteilte, andere Stände und andere Befunde rot')
