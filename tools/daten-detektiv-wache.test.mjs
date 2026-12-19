/** Test für tools/daten-detektiv/wache.ts: neue Funde, Festschreiben und Lesen/Schreiben der Bekannt-Liste (Fixture in Temp). */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WEICHE_REGELN, bekanntBefunde, festzuschreiben, ladeBekannt, ladeOffen, neueFunde, schreibeBekannt, wacheAusgabe } from './daten-detektiv/wache.ts'

const tr = (k) => ({ schluessel: k, text: `Text ${k}` })
const regeln = [
  { id: 'DD-02', name: 'a', folge: 'f', geprueft: 3, treffer: [tr('b'), tr('a'), tr('neu')] },
  { id: 'DD-01', name: 'hart', folge: 'f', geprueft: 3, treffer: [tr('hart1')] },
  { id: 'DD-17', name: 'c', folge: 'f', geprueft: 1, treffer: [] },
]
assert.ok(WEICHE_REGELN.includes('DD-02') && !WEICHE_REGELN.includes('DD-01'))

// DD-07 (doppelte Werke) läuft wöchentlich mit: ein neuer Fund meldet sich, ein bekannter bleibt still, ein Fund einer Nachbarregel ohne Eintrag (DD-04) nicht.
const dd07 = [
  { id: 'DD-07', name: 'Doppelte Werke', folge: 'f', geprueft: 9, treffer: [tr('aniSearch:902|13|2004'), tr('MAL:501|TV|13|2004')] },
  { id: 'DD-04', name: 'Kennzahl', folge: 'f', geprueft: 9, treffer: [tr('k')] },
]
assert.ok(WEICHE_REGELN.includes('DD-07'))
assert.deepEqual(
  neueFunde(dd07, { 'DD-07': { 'MAL:501|TV|13|2004': { grund: 'gewollt', geprueft: '2026-12-10', ablauf: '2027-03-10' } } }),
  [{ id: 'DD-07', schluessel: 'aniSearch:902|13|2004', text: 'Text aniSearch:902|13|2004' }],
  'DD-07: nur der unbekannte Schlüssel wird gemeldet, DD-04 bleibt unbeachtet',
)

const e = (grund) => ({ grund, geprueft: '2026-11-01', ablauf: '2027-02-01' })
const bekannt = { 'DD-02': { a: e('ga'), b: e('gb') } }
assert.deepEqual(neueFunde(regeln, bekannt), [{ id: 'DD-02', schluessel: 'neu', text: 'Text neu' }], 'nur der unbekannte Schlüssel einer weichen Regel')
assert.deepEqual(neueFunde(regeln, { 'DD-02': { a: e('ga'), b: e('gb'), neu: e('gn') } }), [], 'alles bekannt: grün')

assert.deepEqual(festzuschreiben(regeln, bekannt, null), { 'DD-02': { a: e('ga'), b: e('gb') } }, 'ohne Aufnahme bleibt es beim Bekannten samt Grund und Datum (ohne harte Regel)')
const neue = { grund: 'gewollt', heute: '2026-12-03', ablauf: '2027-03-03' }
assert.deepEqual(
  festzuschreiben(regeln, bekannt, neue),
  { 'DD-02': { a: e('ga'), b: e('gb'), neu: { grund: 'gewollt', geprueft: '2026-12-03', ablauf: '2027-03-03' } } },
  'mit Aufnahme bekommt nur der neue Schlüssel Grund und Datum, Bekanntes behält seinen Eintrag',
)
assert.deepEqual(festzuschreiben([{ ...regeln[0], treffer: [] }], bekannt, neue), {}, 'Regel ohne Treffer fällt aus der Liste')

// --nur: nur DD-02 ist gelaufen (bekannt a, neu n); DD-16 und DD-10 sind nicht gelaufen und behalten ihre Einträge unverändert
const nurDD02 = [{ id: 'DD-02', name: 'a', folge: 'f', geprueft: 2, treffer: [tr('a'), tr('n')] }]
const bekanntNur = { 'DD-02': { a: e('ga'), weg: e('gw') }, 'DD-16': { x: e('gx'), y: e('gy') }, 'DD-10': { p: e('gp'), q: e('gq') } }
assert.deepEqual(
  festzuschreiben(nurDD02, bekanntNur, neue),
  { 'DD-02': { a: e('ga'), n: { grund: 'gewollt', geprueft: '2026-12-03', ablauf: '2027-03-03' } }, 'DD-16': { x: e('gx'), y: e('gy') }, 'DD-10': { p: e('gp'), q: e('gq') } },
  'nicht gelaufene weiche Regeln bleiben mit allen Schlüsseln, die gelaufene folgt ihren Treffern',
)
assert.deepEqual(festzuschreiben(nurDD02, bekanntNur, null)['DD-16'], { x: e('gx'), y: e('gy') }, 'auch ohne Aufnahme bleiben sie')

// --regel/--schluessel: nur die gewählten Regeln werden angefasst; tote Einträge anderer weicher Regeln bleiben (N-568: DD-03 räumte DD-16 ab)
const beideRegeln = [
  { id: 'DD-03', name: 'a', folge: 'f', geprueft: 1, treffer: [tr('a'), tr('n')] },
  { id: 'DD-16', name: 'b', folge: 'f', geprueft: 1, treffer: [tr('x')] },
]
const bekanntTot = { 'DD-03': { a: e('ga'), tot3: e('g3') }, 'DD-16': { x: e('gx'), tot16: e('g16') } }
const nachRegel = festzuschreiben(beideRegeln, bekanntTot, { ...neue, regeln: ['DD-03'] })
assert.deepEqual(nachRegel['DD-16'], { x: e('gx'), tot16: e('g16') }, 'mit --regel DD-03 bleibt der tote Eintrag von DD-16')
assert.deepEqual(nachRegel['DD-03'], { a: e('ga'), n: { grund: 'gewollt', geprueft: '2026-12-03', ablauf: '2027-03-03' } }, 'die gewählte Regel wird wie bisher aufgeräumt und ergänzt')
const nachSchluessel = festzuschreiben(beideRegeln, bekanntTot, { ...neue, schluessel: ['n'] })
assert.deepEqual(nachSchluessel['DD-16'], { x: e('gx'), tot16: e('g16') }, 'mit --schluessel n bleibt DD-16 (kein Treffer mit diesem Schlüssel) unberührt')
assert.deepEqual(Object.keys(nachSchluessel['DD-03']).sort(), ['a', 'n'], 'DD-03 trägt den Schlüssel n und räumt tot3 ab')
const nachBeiden = festzuschreiben(beideRegeln, bekanntTot, { ...neue, regeln: ['DD-03'], schluessel: ['x'] })
assert.deepEqual(nachBeiden, bekanntTot, '--regel DD-03 mit --schluessel x (Fund von DD-16): beides muss passen, keine Regel wird angefasst, nichts ändert sich')
assert.deepEqual(festzuschreiben(beideRegeln, bekanntTot, neue)['DD-16'], { x: e('gx') }, 'ohne Filter räumt die Aufnahme weiter alle weichen Regeln auf')

// Wächter für die Liste selbst: tote, abgelaufene und unvollständige Schlüssel.
const heute = '2026-12-03'
const fall = (ablauf, grund = 'gewollt') => ({ grund, geprueft: '2026-09-01', ablauf })
const regelnB = [
  { id: 'DD-02', name: 'a', folge: 'f', geprueft: 3, treffer: [tr('a'), tr('b'), tr('c'), tr('d'), tr('e'), tr('f'), tr('g')] },
  { id: 'DD-16', name: 'b', folge: 'f', geprueft: 3, treffer: [tr('x'), tr('y')] },
]
const liste = {
  'DD-02': {
    a: fall('2026-12-03'), // Ablauf heute: noch gültig
    b: fall('2026-12-02'), // gestern: abgelaufen
    c: { grund: '', geprueft: '2026-09-01', ablauf: '2027-01-01' }, // ohne Grund
    d: { grund: 'gewollt', geprueft: '2026-09-01' }, // ohne Ablauf
    e: { grund: 'gewollt', geprueft: '1.9.2026', ablauf: '2027-01-01' }, // Prüfdatum kein ISO
    f: { grund: 'gewollt', geprueft: '2026-09-01', ablauf: '2027-1-1' }, // Ablauf kein ISO
    g: fall('2027-01-01', '   '), // Grund nur Leerzeichen
    weg: fall('2027-01-01'), // schlägt nicht mehr an
    wegUndAlt: fall('2026-01-01'), // tot und abgelaufen: nur einmal, als tot
  },
  'DD-16': { x: fall('2027-01-01'), tot16: fall('2027-01-01') },
  'DD-01': { h: fall('2027-01-01') }, // keine weiche Regel: kann nie anschlagen
  'DD-17': { q: fall('2027-01-01') }, // weiche Regel, aber nicht gelaufen (--nur): nicht beurteilbar
}
assert.deepEqual(
  bekanntBefunde(regelnB, liste, heute),
  [
    { art: 'abgelaufen', id: 'DD-02', schluessel: 'b' },
    { art: 'unvollstaendig', id: 'DD-02', schluessel: 'c' },
    { art: 'unvollstaendig', id: 'DD-02', schluessel: 'd' },
    { art: 'unvollstaendig', id: 'DD-02', schluessel: 'e' },
    { art: 'unvollstaendig', id: 'DD-02', schluessel: 'f' },
    { art: 'unvollstaendig', id: 'DD-02', schluessel: 'g' },
    { art: 'tot', id: 'DD-02', schluessel: 'weg' },
    { art: 'tot', id: 'DD-02', schluessel: 'wegUndAlt' },
    { art: 'tot', id: 'DD-16', schluessel: 'tot16' },
    { art: 'tot', id: 'DD-01', schluessel: 'h' },
  ],
  'tot, abgelaufen (Ablauf gestern, nicht heute) und unvollständig je einmal; nicht gelaufene weiche Regel bleibt still',
)
assert.deepEqual(bekanntBefunde(regelnB, { 'DD-16': { x: fall('2027-01-01'), y: fall('2026-12-03') } }, heute), [], 'sauber: leer')

assert.deepEqual(
  wacheAusgabe([regelnB[1]], { 'DD-16': { x: fall('2027-01-01'), y: fall('2026-12-02'), gone: fall('2027-01-01') } }, heute),
  { neu: [], liste: [{ art: 'abgelaufen', id: 'DD-16', schluessel: 'y' }, { art: 'tot', id: 'DD-16', schluessel: 'gone' }] },
  'die Wache-Zeile trägt neue Funde (neu) und Listenmängel (liste) unter diesen Namen',
)

// Offene Liste der Bestandsprüfung (19.12.2026: 173 Discs ohne Kaufweg meldeten sich jede Woche als neu): ein Fund darin ist nicht neu, aber nur für seine Regel.
const mitOffen = [
  { id: 'DD-16', name: 'b', folge: 'f', geprueft: 4, treffer: [tr('bek'), tr('offen1'), tr('neu16')] },
  { id: 'DD-02', name: 'a', folge: 'f', geprueft: 1, treffer: [tr('offen1')] },
]
const offenListe = { 'DD-16': new Set(['offen1', 'nicht-mehr-da']) }
const bekanntOffen = { 'DD-16': { bek: e('gb') } }
assert.deepEqual(
  neueFunde(mitOffen, bekanntOffen, offenListe),
  [{ id: 'DD-16', schluessel: 'neu16', text: 'Text neu16' }, { id: 'DD-02', schluessel: 'offen1', text: 'Text offen1' }],
  'offen1 ist für DD-16 nicht neu, für DD-02 mit gleichem Schlüssel schon; neu16 bleibt neu',
)
assert.deepEqual(neueFunde(mitOffen, bekanntOffen).map((f) => `${f.id} ${f.schluessel}`), ['DD-16 offen1', 'DD-16 neu16', 'DD-02 offen1'], 'ohne offene Liste meldet sich alles Unbekannte wie bisher')
assert.deepEqual(wacheAusgabe([mitOffen[0]], bekanntOffen, heute, offenListe).neu, [{ id: 'DD-16', schluessel: 'neu16', text: 'Text neu16' }], 'die Wache-Zeile kennt die offene Liste')
assert.deepEqual(wacheAusgabe([mitOffen[0]], bekanntOffen, heute).neu.map((f) => f.schluessel), ['offen1', 'neu16'], 'ohne offene Liste bleiben beide neu')

const ordner = mkdtempSync(join(tmpdir(), 'dd-wache-'))
try {
  const offenPfad = join(ordner, 'offen.json')
  assert.deepEqual(ladeOffen(offenPfad), {}, 'fehlende offene Liste = nichts offen')
  writeFileSync(offenPfad, JSON.stringify({ 'slug-a': 'Grund a', 'slug-b': 'Grund b' }))
  assert.deepEqual(ladeOffen(offenPfad), { 'DD-16': new Set(['slug-a', 'slug-b']) }, 'die Schlüssel der offenen Liste gehören DD-16')
  const pfad = join(ordner, 'bekannt.json')
  assert.deepEqual(ladeBekannt(pfad), {}, 'fehlende Datei = leer')
  schreibeBekannt({ 'DD-02': { x: e('gx') } }, pfad)
  assert.ok(readFileSync(pfad, 'utf8').endsWith('}\n'), 'Datei endet mit Zeilenumbruch')
  assert.deepEqual(ladeBekannt(pfad), { 'DD-02': { x: e('gx') } }, 'Rundlauf')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('daten-detektiv-wache.test: ok')
