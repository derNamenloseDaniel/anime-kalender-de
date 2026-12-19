import assert from 'node:assert/strict'
import { clsSumme, GRENZE } from './cls-wechsel.mjs'
import { AUFBAU_FRIST_MS, auswarten, DATEN_VERZOEGERUNG_MS, fussUrteil, HINWEIS_FRIST_MS, LADEFAELLE, wartePlan } from './cls-erstladen.mjs'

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
assert.deepEqual(dbDateien, ['#/datenbank?sort=titel|datenbank-kacheln\\.json', '#/datenbank?sort=titel|datenbank-kacheln\\.json', '#/datenbank|titles\\.json', '#/datenbank|datenbank-kopf\\.json'], 'Kachel-Datei lädt und hängt (nicht in der Vorgabe), Vollbestand und Kopfdatei hängen (in der Vorgabe)')
// Ohne Verzögerung gewinnt das Laden gegen das erste Zeichnen, und die Messung sieht den Sprung nicht (Prüfer 4042, N3)
assert.ok(DATEN_VERZOEGERUNG_MS >= 200, `Datenverzögerung ${DATEN_VERZOEGERUNG_MS} ms ist zu klein`)
// Warten auf Ereignisse statt feste Zeit ab dem Laden-Ereignis (N-756: bei ausgelastetem Rechner stand die Seite nach 1,5 s noch nicht, „News lädt“ fiel mit Hinweis 0 durch)
const fall = (name) => LADEFAELLE.find((f) => f.name === name)
assert.deepEqual(wartePlan(fall('News lädt')), { aufbau: true, hinweisBis: 1, festMs: 0 }, 'Hinweis erwartet: warten bis er da ist, keine feste Zeit')
assert.deepEqual(wartePlan(fall('Datenbank lädt')), { aufbau: true, hinweisBis: null, festMs: 1500 }, 'ladend ohne Hinweis: feste Zeit ab dem Aufbau')
assert.deepEqual(wartePlan(fall('News hängt')), { aufbau: true, hinweisBis: null, festMs: 9500 }, 'frei: die Frist von 8 s läuft ab dem Aufbau')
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
assert.deepEqual(await aufrufe(fall('Saison hängt')), [['selektor', 'footer', 'attached', AUFBAU_FRIST_MS], ['zeit', 9500]])
// Läuft ein Wartepunkt in die Frist, fällt der Lauf nicht aus; das Urteil über den Zustand folgt danach und fällt dann durch
const abgelaufen = { waitForSelector: async () => Promise.reject(new Error('Frist')), waitForFunction: async () => Promise.reject(new Error('Frist')), waitForTimeout: async () => undefined }
await auswarten(abgelaufen, fall('News lädt'))
console.log('cls-erstladen: fussUrteil, Ladefälle, Wartepunkte und Mindest-Verzögerung in Ordnung')
