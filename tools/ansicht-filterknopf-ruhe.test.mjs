/**
 * Test zu tools/ansicht-filterknopf-ruhe.mjs: Wann gilt das Dock als ruhig? Die Browser-Funktion läuft hier mit nachgebautem Dokument und eigener Uhr;
 * dazu das Warten selbst (Frist abgelaufen: es geht weiter, anderer Fehler: er steigt auf).
 * Aufruf: node tools/ansicht-filterknopf-ruhe.test.mjs
 */
import assert from 'node:assert/strict'
import { pruefeFall } from './ansicht-filterknopf.mjs'
import { knopfRuht, warteAufKnopf } from './ansicht-filterknopf-ruhe.mjs'

const SEL = 'button[data-filter-knopf]'
let jetzt = 0
/** Der Stand der Seite: Zustand und Lage des Knopfs, Breite des Docks, laufende Animationen, Fokus. */
let s
const box = (width) => () => ({ x: s.x, y: 800, width, height: 44 })
const dock = { getBoundingClientRect: () => ({ x: 0, y: 700, width: s.dock, height: 200 }) }
const knopf = { getAttribute: () => s.offen, getBoundingClientRect: box(90), closest: () => dock }
Object.defineProperty(globalThis, 'performance', { value: { now: () => jetzt }, configurable: true })
globalThis.window = {}
globalThis.document = {
  querySelector: () => (s.fehlt ? null : knopf),
  getAnimations: () => s.animationen,
  get activeElement() {
    return s.fokus ? knopf : null
  },
}
const animation = (playState, endTime) => ({ playState, effect: { getComputedTiming: () => ({ endTime }) } })
const start = (aenderung = {}) => {
  s = { offen: 'true', x: 1200, dock: 104, animationen: [], fokus: false, ...aenderung }
  window.__knopfRuhe = undefined
  jetzt = 1000
}
const frage = (ms) => {
  jetzt += ms
  return knopfRuht({ sel: SEL, offen: true, ruheMs: 150 })
}

start()
assert.deepEqual([frage(0), frage(149), frage(1)], [false, false, true], 'ruhig erst nach 150 ms ohne Änderung')
for (const [name, aendere] of [
  ['Knopf wandert', () => { s.x = 1190 }],
  ['Dock wird breiter', () => { s.dock = 700 }],
  ['Fokus kommt zum Knopf', () => { s.fokus = true }],
]) {
  start()
  frage(0)
  jetzt += 100
  aendere()
  assert.deepEqual([frage(49), frage(149), frage(1)], [false, false, true], `${name}: die Zeit beginnt neu`)
}
start({ offen: 'false' })
assert.deepEqual([frage(0), frage(500)], [false, false], 'falscher Zustand ist nie ruhig')
s.offen = 'true'
assert.deepEqual([frage(0), frage(150)], [false, true])
start({ animationen: [animation('finished', 200), animation('running', 200)] })
assert.deepEqual([frage(0), frage(500)], [false, false], 'laufende Animation')
s.animationen = [animation('running', Infinity), animation('finished', 200)]
assert.deepEqual([frage(149), frage(1)], [false, true], 'endlose Animationen (Ladezeichen) zählen nicht')
start({ fehlt: true })
assert.deepEqual([frage(0), frage(500)], [false, false], 'ohne Knopf nie ruhig, nach der Frist misst die Prüfung und meldet ihn')

// Warten: Werte und Frist gehen an den Browser, eine abgelaufene Frist ist kein Abbruch.
const aufrufe = []
const seite = (fehler) => ({ waitForFunction: async (...a) => { aufrufe.push(a); if (fehler) throw fehler } })
await warteAufKnopf(seite(), SEL, false, 300)
assert.deepEqual(aufrufe[0], [knopfRuht, { sel: SEL, offen: false, ruheMs: 150 }, { timeout: 300 }])
await warteAufKnopf(seite(Object.assign(new Error('zu spät'), { name: 'TimeoutError' })), SEL, true, 800)
await assert.rejects(warteAufKnopf(seite(new Error('Seite geschlossen')), SEL, true, 800), /Seite geschlossen/)

// Aufrufstellen: ein Fall mit nachgebauter Seite, die jeden Schritt mitschreibt. „warte auf/zu“ ist das Warten auf den Zustand, „Pause“ eine feste.
const schritte = []
const knopfOrt = {
  first: () => knopfOrt,
  waitFor: async () => {},
  click: async () => { schritte.push('Klick') },
  focus: async () => { schritte.push('Fokus') },
  fill: async () => { schritte.push('Text') },
  getAttribute: async () => 'x',
  evaluate: async () => true,
  inputValue: async () => '',
  count: async () => 1,
}
const spielSeite = {
  route: async () => {},
  goto: async () => { schritte.length = 0 },
  close: async () => {},
  evaluate: async () => null,
  locator: () => knopfOrt,
  getByPlaceholder: () => ({ ...knopfOrt, click: async () => { schritte.push('Klick ins Eingabefeld') } }),
  keyboard: { press: async (taste) => { schritte.push(taste) } },
  waitForTimeout: async (ms) => { schritte.push(`Pause ${ms}`) },
  waitForFunction: async (fn, { sel, offen }, { timeout }) => {
    assert.deepEqual([fn, sel], [knopfRuht, SEL])
    schritte.push(`warte ${offen ? 'auf' : 'zu'} ${timeout}`)
  },
}
await pruefeFall({ newPage: async () => spielSeite }, () => {}, 1366, 'hell', 'http://ak.test/')
assert.deepEqual(schritte, [
  'warte zu 1500', // Ausgangsstand: Dock zu und ruhig, spätestens nach der früheren Pause
  'Klick', 'warte auf 800',
  'Klick', 'warte zu 800',
  'Klick', 'warte auf 500',
  'Escape', 'Pause 300', // Fokus außerhalb: das Feld muss offen bleiben
  'Fokus', 'Escape', 'warte zu 500',
  'Klick', 'warte auf 500',
  'Klick ins Eingabefeld', 'Escape', 'warte zu 300',
  'Klick', 'warte auf 500',
  'Klick', 'Klick ins Eingabefeld', 'Text',
  'Escape', 'Pause 300', // der erste Escape leert nur die Sprecher-Eingabe
  'Escape', 'warte zu 300',
])
console.log('ansicht-filterknopf-ruhe.test: ok')
