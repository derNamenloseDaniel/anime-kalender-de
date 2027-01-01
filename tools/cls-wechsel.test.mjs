import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import { clsSumme, GRENZE } from './cls-wechsel.mjs'
import { aufDatei, AUFBAU_FRIST_MS, auswarten, DATEN_VERZOEGERUNG_MS, freiErreicht, folgetagMittag, folgetagUhr, FOLGETAG_ROUTEN, fussUrteil, HINWEIS_FRIST_MS, LADEFAELLE, platzSteht, uhrVorstellen, wartePlan } from './cls-erstladen.mjs'

// Summe der Verschiebungen, Eingaben ausgenommen (Werte wie vom Messlauf auf main: Fuß 0,2491)
assert.equal(clsSumme([]), 0)
assert.equal(clsSumme([{ value: 0.2491, hadRecentInput: false }]), 0.2491)
assert.equal(clsSumme([{ value: 0.1, hadRecentInput: false }, { value: 0.05, hadRecentInput: false }]), 0.15)
assert.equal(clsSumme([{ value: 0.3, hadRecentInput: true }, { value: 0.02, hadRecentInput: false }]), 0.02)
assert.equal(GRENZE, 0.1)
console.log('cls-wechsel: clsSumme in Ordnung (leer, Summe, Eingabe ausgenommen)')

// Ladezustände (cls-erstladen), je Bedingung ein roter Fall. frei: kein Platzhalter, kein Hinweis, Fuß sichtbar
assert.equal(fussUrteil({ platz: 0, fuss: 'visible', hinweis: 0 }, 'frei'), true)
assert.equal(fussUrteil({ platz: 1, fuss: 'visible', hinweis: 0 }, 'frei'), false)
assert.equal(fussUrteil({ platz: 0, fuss: 'hidden', hinweis: 0 }, 'frei'), false)
assert.equal(fussUrteil({ platz: 0, fuss: 'fehlt', hinweis: 0 }, 'frei'), false)
assert.equal(fussUrteil({ platz: 0, fuss: 'visible', hinweis: 1 }, 'frei'), false)
// ladend: Platzhalter steht, Fuß verborgen, Hinweis wie verlangt (undefined = egal)
assert.equal(fussUrteil({ platz: 1, fuss: 'hidden', hinweis: 1 }, 'ladend', 1), true)
assert.equal(fussUrteil({ platz: 0, fuss: 'hidden', hinweis: 1 }, 'ladend', 1), false)
assert.equal(fussUrteil({ platz: 1, fuss: 'visible', hinweis: 1 }, 'ladend', 1), false)
assert.equal(fussUrteil({ platz: 1, fuss: 'hidden', hinweis: 0 }, 'ladend', 1), false)
assert.equal(fussUrteil({ platz: 1, fuss: 'hidden', hinweis: 1 }, 'ladend', 0), false)
assert.equal(fussUrteil({ platz: 1, fuss: 'hidden', hinweis: 0 }, 'ladend'), true)
assert.deepEqual(LADEFAELLE.map((f) => `${f.erwartet}:${f.verhalten}`), [
  'ladend:haengen', 'ladend:haengen', 'ladend:haengen', 'ladend:verzoegern', 'ladend:verzoegern',
  'frei:abweisen', 'frei:abweisen', 'frei:haengen', 'frei:haengen', 'frei:haengen', 'frei:haengen', 'frei:haengen', 'frei:haengen',
])
// Die Datenbank startet in der Vorgabe aus der Kopfdatei (N-591), sonst (hier mit ?sort=titel) aus der Kachel-Datei (PR 7166): jeder Fall hält seine eigene Datei an
const dbDateien = LADEFAELLE.filter((f) => f.route.startsWith('#/datenbank') && f.verhalten === 'haengen').map((f) => `${f.route}|${f.datei.source}`)
assert.deepEqual(dbDateien, ['#/datenbank?sort=titel|datenbank-kacheln\\.json', '#/datenbank?sort=titel|datenbank-kacheln\\.json', '#/datenbank|titles(-rest)?\\.json', '#/datenbank|datenbank-kopf\\.json'], 'Kachel-Datei lädt und hängt (nicht in der Vorgabe), Vollbestand und Kopfdatei hängen (in der Vorgabe)')
// Ohne Verzögerung gewinnt das Laden gegen das erste Zeichnen, und die Messung sieht den Sprung nicht (Prüfer 4042, N3)
assert.ok(DATEN_VERZOEGERUNG_MS >= 200, `Datenverzögerung ${DATEN_VERZOEGERUNG_MS} ms ist zu klein`)
// Warten auf Ereignisse statt feste Zeit ab dem Laden-Ereignis (N-756: bei ausgelastetem Rechner stand die Seite nach 1,5 s noch nicht, „News lädt“ fiel mit Hinweis 0 durch)
const fall = (name) => LADEFAELLE.find((f) => f.name === name)
assert.deepEqual(wartePlan(fall('News lädt')), { aufbau: true, platzErst: false, hinweisBis: 1, freiBis: null, festMs: 0 }, 'Hinweis erwartet: warten bis er da ist, keine feste Zeit')
assert.deepEqual(wartePlan(fall('Datenbank lädt')), { aufbau: true, platzErst: false, hinweisBis: null, freiBis: null, festMs: 1500 }, 'ladend ohne Hinweis: feste Zeit ab dem Aufbau (Verneinung)')
assert.deepEqual(wartePlan(fall('News hängt')), { aufbau: true, platzErst: true, hinweisBis: null, freiBis: 9500, festMs: 0 }, 'frei: Ereignis „Platzhalter weg, Fuß sichtbar“, Frist nicht kürzer als die alte feste Zeit')
assert.deepEqual(wartePlan(fall('Datenbank-Kopf hängt')), { aufbau: true, platzErst: false, hinweisBis: null, freiBis: null, festMs: 9500 }, 'frei ohne Platzhalter: kein Ereignis, feste Zeit')
// Jeder frei-Fall mit Platzhalter wartet aufs Ereignis, nie kürzer als die alte feste Zeit (6500 bzw. 9500 ms)
assert.deepEqual(LADEFAELLE.filter((f) => f.erwartet === 'frei' && !f.ohnePlatz).map((f) => [wartePlan(f).freiBis, f.warteMs]).every(([bis, alt]) => bis === alt && bis >= 6500), true)
assert.deepEqual(LADEFAELLE.filter((f) => f.erwartet === 'frei' && !f.ohnePlatz).map((f) => f.name), ['News abgewiesen', 'Saison abgewiesen', 'Datenbank hängt', 'Datenbank-Vollbestand hängt', 'News hängt', 'Saison hängt'])
// Bedingungen im Browser gegen eine Dokument-Attrappe: erreicht und verfehlt je Teil
function mitDokument({ platz = 0, hinweise = [], fuss = 'visible' }) {
  const status = hinweise.map((textContent) => ({ textContent }))
  globalThis.document = {
    querySelectorAll: (sel) => (sel === '[data-ladeplatz]' ? Array.from({ length: platz }, () => ({})) : status),
    querySelector: (sel) => (sel === 'footer' && fuss !== 'fehlt' ? { visibility: fuss } : null),
  }
  globalThis.getComputedStyle = (k) => ({ visibility: k.visibility })
  try {
    return [platzSteht(), freiErreicht()]
  } finally {
    delete globalThis.document
    delete globalThis.getComputedStyle
  }
}
assert.deepEqual(mitDokument({ platz: 1, fuss: 'hidden', hinweise: ['Lädt …'] }), [true, false], 'Platzhalter steht: Platz da, frei verfehlt')
assert.deepEqual(mitDokument({ platz: 1 }), [true, false], 'nur der Platzhalter steht (Fuß sichtbar, kein Hinweis): frei verfehlt')
assert.deepEqual(mitDokument({}), [false, true], 'Platzhalter weg, Fuß sichtbar: frei erreicht')
assert.deepEqual(mitDokument({ fuss: 'hidden' }), [false, false], 'Fuß noch verborgen: frei verfehlt')
assert.deepEqual(mitDokument({ fuss: 'fehlt' }), [false, false], 'Fuß fehlt: frei verfehlt')
assert.deepEqual(mitDokument({ hinweise: ['Lädt …'] }), [false, false], 'Hinweis noch da: frei verfehlt')
assert.deepEqual(mitDokument({ hinweise: ['Fertig'] }), [false, true], 'anderer Hinweis zählt nicht')
assert.ok(LADEFAELLE.filter((f) => f.erwartet === 'ladend' && f.hinweis >= 1).every((f) => wartePlan(f).hinweisBis === f.hinweis))
assert.ok(HINWEIS_FRIST_MS < 8000 && HINWEIS_FRIST_MS > 300 && AUFBAU_FRIST_MS >= 10000, 'Hinweisfrist liegt vor der Aufgabefrist des Platzhalters (8 s)')
async function aufrufe(f) {
  const log = []
  const seite = {
    waitForSelector: async (sel, opt) => log.push(['selektor', sel, opt.state, opt.timeout]),
    // Bedingung gegen eine Attrappe des Dokuments laufen lassen: zwei „Lädt …“ und ein anderer Hinweis in main
    waitForFunction: async (fn, arg, opt) => {
      globalThis.document = { querySelectorAll: () => [{ textContent: 'Lädt …' }, { textContent: 'Lädt …' }, { textContent: 'Fertig' }] }
      log.push(['funktion', arg, opt.timeout, fn(2), fn(1)])
      delete globalThis.document
    },
    waitForTimeout: async (ms) => log.push(['zeit', ms]),
  }
  await auswarten(seite, f)
  return log
}
assert.deepEqual(await aufrufe(fall('News lädt')), [['selektor', 'footer', 'attached', AUFBAU_FRIST_MS], ['funktion', 1, HINWEIS_FRIST_MS, true, false]])
assert.deepEqual(await aufrufe(fall('Datenbank lädt')), [['selektor', 'footer', 'attached', AUFBAU_FRIST_MS], ['zeit', 1500]])
assert.deepEqual(await aufrufe(fall('Datenbank-Kopf hängt')), [['selektor', 'footer', 'attached', AUFBAU_FRIST_MS], ['zeit', 9500]])
// frei: Platzhalter einmal gesehen, dann Endzustand mit der alten festen Zeit als Frist, keine feste Wartezeit
async function freiAufrufe(f) {
  const log = []
  const seite = {
    waitForSelector: async () => log.push('selektor'),
    waitForFunction: async (fn, arg, opt) => log.push([fn.name, arg, opt.timeout]),
    waitForTimeout: async (ms) => log.push(['zeit', ms]),
  }
  await auswarten(seite, f)
  return log
}
assert.deepEqual(await freiAufrufe(fall('Saison hängt')), ['selektor', ['platzSteht', null, AUFBAU_FRIST_MS], ['freiErreicht', null, 9500]])
assert.deepEqual(await freiAufrufe(fall('News abgewiesen')), ['selektor', ['platzSteht', null, AUFBAU_FRIST_MS], ['freiErreicht', null, 6500]])
// Läuft ein Wartepunkt in die Frist, fällt der Lauf nicht aus, wird aber gemeldet (nie still übergangen); das Urteil über den Zustand folgt danach und fällt dann durch
const abgelaufen = { waitForSelector: async () => Promise.reject(new Error('Frist')), waitForFunction: async () => Promise.reject(new Error('Frist')), waitForTimeout: async () => undefined }
const gemeldet = []
const echtesLog = console.log
console.log = (z) => gemeldet.push(z)
try {
  await auswarten(abgelaufen, fall('News lädt'))
  await auswarten(abgelaufen, fall('News hängt'))
} finally {
  console.log = echtesLog
}
assert.deepEqual(gemeldet.length, 5, 'News lädt: Aufbau und Hinweis; News hängt: Aufbau, Platzhalter und Endzustand')
assert.ok(gemeldet.every((z) => z.includes('Wartepunkt verfehlt (News ')) && gemeldet[4].includes('News hängt'))
console.log('cls-erstladen: fussUrteil, Ladefälle, Wartepunkte und Mindest-Verzögerung in Ordnung')

// Folgetag (25.12.2026): dieselbe Messung mit der Browser-Uhr am Tag nach dem Bau
assert.deepEqual(FOLGETAG_ROUTEN.map((r) => r.route), ['#/woche', '#/datenbank', '#/saison'], 'die Ansichten mit eigener Kopfdatei')
await aufDatei(Promise.resolve(), 'kommt', 1000)
await assert.rejects(aufDatei(new Promise(() => {}), '#/datenbank: kacheln', 5), /#\/datenbank: kacheln nach 5 ms nicht abgerufen, die Messung wäre blind/, 'kommt die Datei nie, bricht die Messung ab')
await assert.rejects(aufDatei(new Promise(() => {}), () => '#/news: news.json', 5), /#\/news: news\.json nach 5 ms/, 'der Text darf erst beim Ablauf entstehen')
assert.equal(new Date(folgetagMittag('2026-12-24')).toISOString(), '2026-12-25T12:00:00.000Z')
assert.equal(new Date(folgetagMittag('2026-12-31')).toISOString(), '2027-01-01T12:00:00.000Z')
assert.equal(folgetagMittag(undefined), null)
assert.equal(folgetagMittag('gestern'), null)
{
  const dist = mkdtempSync(path.join(tmpdir(), 'cls-folgetag-'))
  mkdirSync(path.join(dist, 'data'))
  const mit = (inhalt) => writeFileSync(path.join(dist, 'data', 'datenbank-kopf.json'), JSON.stringify(inhalt))
  mit({ stand: '2026-12-24' })
  assert.equal(folgetagUhr(dist), Date.UTC(2026, 11, 25, 12), 'Uhr aus dem Stand der ausgelieferten Kopfdatei')
  mit({ titles: [] })
  assert.throws(() => folgetagUhr(dist), /ohne lesbaren Stand/, 'ohne Stand keine stille Messung mit der heutigen Uhr')
  rmSync(dist, { recursive: true })
}
{
  // Die Uhr der Seite: vorgestellt, läuft weiter, Angaben mit Argumenten bleiben. Statt der echten Uhr zählt eine Attrappe je Lesen 1 ms weiter.
  const seite = vm.createContext({ gelesen: 0 })
  vm.runInContext(`Date.now = () => 1000 + gelesen++; globalThis.window = globalThis; (${uhrVorstellen.toString()})(86400000)`, seite)
  const [jetzt, neu, fest] = vm.runInContext('[Date.now(), new Date().getTime(), new Date(2026, 0, 5).getDate()]', seite)
  assert.deepEqual([jetzt, neu], [86_401_000, 86_401_001], 'einen Tag voraus, now() und new Date() laufen gemeinsam weiter')
  assert.equal(fest, 5)
}
{
  const quelle = readFileSync(new URL('./cls-erstladen.mjs', import.meta.url), 'utf8')
  assert.match(quelle, /erstladenMessen\(\{ dist, profil, routen: FOLGETAG_ROUTEN, uhr: folgetagUhr\(dist\) \}\)/, 'der Lauf misst den Folgetag mit')
  assert.match(quelle, /if \(uhr !== null\) await seite\.addInitScript\(uhrVorstellen, uhr - Date\.now\(\)\)/, 'die Uhr geht in jede Seite')
  assert.match(quelle, /await aufDatei\(zaehler\.alle, .*\n\s+await ruheAbwarten\(seite\)/, 'die Ruhezeit beginnt nach den Dateien')
}
console.log('cls-erstladen: Folgetag (Uhr, Stand, Verdrahtung) in Ordnung')
