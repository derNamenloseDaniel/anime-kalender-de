/**
 * Test für tools/ansicht-trefferprobe.mjs (Trefferprobe der Hauptansichten, `pruefeTrefferprobe`): der Ablauf läuft gegen eine Seiten-Attrappe ohne
 * Browser. Die Attrappe merkt Route, Farbschema und ob das Filterfenster geöffnet wurde und beantwortet die Messung im Browser (`seite.evaluate`) aus
 * einer Tabelle; geprüft wird, was das Werkzeug daraus macht: Zustandsliste, Thema-Schleife, Schlüssel, Befund-Texte, Leerlauf-Meldung, Ausnahmen.
 */
import assert from 'node:assert/strict'
import { pruefeTrefferprobe } from './ansicht-trefferprobe.mjs'
import { AUSNAHMEN } from './trefferprobe-ausnahmen.mjs'

/** Seiten-Attrappe; `messung({ route, thema, filter, wurzel })` liefert `{ geprueft, befunde }`. */
function baueSeite(messung) {
  const protokoll = []
  let route = ''
  let thema = ''
  let filter = false
  const seite = {
    setViewportSize: async (g) => protokoll.push(`viewport ${g.width}x${g.height}`),
    emulateMedia: async (o) => {
      thema = o.colorScheme
      protokoll.push(`medien ${o.colorScheme}`)
    },
    goto: async (url, opt) => {
      if (url === 'about:blank') return void protokoll.push('goto about:blank')
      route = url.replace('http://ak.test/#/', '')
      filter = false
      protokoll.push(`goto ${route} ${opt?.waitUntil}`)
    },
    locator: (wahl) => ({
      first: () => ({
        waitFor: async (o) => protokoll.push(`warte auf ${wahl} ${JSON.stringify(o)}`),
        click: async () => {
          assert.equal(wahl, 'button[aria-controls="ak-filter"]')
          filter = true
          protokoll.push('klick Filter')
        },
      }),
      waitFor: async (o) => protokoll.push(`warte auf ${wahl} ${JSON.stringify(o)}`),
    }),
    waitForTimeout: async (ms) => protokoll.push(`warte ${ms}`),
    evaluate: async (fn, arg) => {
      assert.equal(typeof fn, 'function')
      assert.equal(arg.ausnahmen, AUSNAHMEN, 'die benannten Ausnahmen gehen mit in die Messung')
      protokoll.push(`messung ${route} ${thema}${filter ? ' filter' : ''} wurzel=${arg.wurzel}`)
      return messung({ route, thema, filter, wurzel: arg.wurzel })
    },
  }
  return { seite, protokoll }
}

// Heil: 7 Zustände × 2 Themen, überall 5 Bedienelemente.
const heil = baueSeite(() => ({ geprueft: 5, befunde: [] }))
const r = await pruefeTrefferprobe(heil.seite)
assert.deepEqual(r.abweichungen, [])
const NAMEN = ['Woche', 'Datenbank-Liste', 'Monat', 'News', 'Quellen', 'Woche, Filterfenster offen', 'Datenbank, Filterfenster offen']
assert.deepEqual(Object.keys(r.geprueft), ['hell', 'dunkel'].flatMap((t) => NAMEN.map((n) => `${n} ${t}`)), 'Schlüssel „<Zustand> <Thema>“, erst hell, dann dunkel')
assert.ok(Object.values(r.geprueft).every((n) => n === 5))
assert.equal(heil.protokoll[0], 'viewport 360x800', 'Handy-Breite, einmal')
assert.equal(heil.protokoll.filter((z) => z.startsWith('viewport')).length, 1)
assert.deepEqual(
  heil.protokoll.filter((z) => z.startsWith('medien')),
  ['medien light', 'medien dark'],
  'hell = light, dunkel = dark',
)
const wege = heil.protokoll.filter((z) => z.startsWith('goto') && z !== 'goto about:blank')
assert.equal(wege.length, 14)
assert.deepEqual(wege.slice(0, 7).map((z) => z.split(' ')[1]), ['woche', 'datenbank', 'monat', 'news', 'quellen', 'woche', 'datenbank'], 'Routen der sieben Zustände')
assert.ok(wege.every((z) => z.endsWith(' networkidle')))
assert.equal(heil.protokoll.filter((z) => z === 'klick Filter').length, 4, 'Filter nur in den zwei Filter-Zuständen je Thema geöffnet')
const messungen = heil.protokoll.filter((z) => z.startsWith('messung'))
assert.deepEqual(messungen.slice(0, 7), [
  'messung woche light wurzel=undefined',
  'messung datenbank light wurzel=undefined',
  'messung monat light wurzel=undefined',
  'messung news light wurzel=undefined',
  'messung quellen light wurzel=undefined',
  'messung woche light filter wurzel=#ak-filter',
  'messung datenbank light filter wurzel=#ak-filter',
])
assert.deepEqual(
  heil.protokoll.slice(2, 19),
  [
    'goto about:blank',
    'goto woche networkidle',
    'warte auf header {"state":"visible","timeout":20000}',
    'warte 2500',
    'messung woche light wurzel=undefined',
    'goto about:blank',
    'goto datenbank networkidle',
    'warte auf header {"state":"visible","timeout":20000}',
    'warte 2500',
    'messung datenbank light wurzel=undefined',
    'goto about:blank',
    'goto monat networkidle',
    'warte auf header {"state":"visible","timeout":20000}',
    'warte 2500',
    'messung monat light wurzel=undefined',
    'goto about:blank',
    'goto news networkidle',
  ],
  'Ablauf je Zustand: leere Seite, Route, Kopf abwarten, 2,5 s Ruhe, Messung',
)
const filterAblauf = heil.protokoll.indexOf('messung woche light filter wurzel=#ak-filter')
assert.deepEqual(
  heil.protokoll.slice(filterAblauf - 4, filterAblauf + 1),
  ['warte 2500', 'klick Filter', 'warte auf #ak-filter {"state":"visible"}', 'warte 1000', 'messung woche light filter wurzel=#ak-filter'],
  'Filter-Zustand: nach der Ruhe öffnen, auf das Fenster warten, 1 s Ruhe, messen',
)

// Befunde und Leerlauf tragen Zustand und Thema; verschiedene Zahlen je Zustand landen unter dem richtigen Schlüssel.
const faelle = baueSeite(({ route, thema, filter }) => {
  if (route === 'news' && thema === 'dark') return { geprueft: 0, befunde: [] }
  if (route === 'monat' && thema === 'light') return { geprueft: 3, befunde: ['Knopf „Mehr“ 30 px hoch', 'Link „x“ verdeckt'] }
  return { geprueft: route.length + (filter ? 100 : 0), befunde: [] }
})
const f = await pruefeTrefferprobe(faelle.seite)
assert.deepEqual(f.abweichungen, [
  'Monat hell: Knopf „Mehr“ 30 px hoch',
  'Monat hell: Link „x“ verdeckt',
  'News dunkel: kein Bedienelement gefunden (Probe läuft ins Leere)',
])
assert.equal(f.geprueft['Woche hell'], 5)
assert.equal(f.geprueft['Datenbank-Liste dunkel'], 9)
assert.equal(f.geprueft['Woche, Filterfenster offen hell'], 105)
assert.equal(f.geprueft['News dunkel'], 0)
assert.equal(f.geprueft['Monat hell'], 3)
console.log('ansicht-trefferprobe.test: ok')
