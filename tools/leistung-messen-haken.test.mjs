/**
 * Test für tools/leistung-messen-haken.mjs ohne Browser. Attrappe eines `PerformanceObserver`, der Einträge wie unter Last erst liegen lässt:
 * sie kommen nur über `takeRecords()` oder ein ausdrückliches `zustellen()`. Zeit ist gesetzt, nichts hängt an der echten Uhr.
 */
import assert from 'node:assert/strict'
import { messhaken, ruhig } from './leistung-messen-haken.mjs'

const beobachter = {}
globalThis.PerformanceObserver = class {
  constructor(ruf) {
    this.ruf = ruf
    this.puffer = []
  }
  observe(o) {
    this.optionen = o
    beobachter[o.type] = this
  }
  takeRecords() {
    return this.puffer.splice(0)
  }
  zustellen() {
    const eintraege = this.takeRecords()
    this.ruf({ getEntries: () => eintraege })
  }
}
let jetzt = 0
const echt = Object.getOwnPropertyDescriptor(globalThis, 'performance')
Object.defineProperty(globalThis, 'performance', {
  configurable: true,
  value: { now: () => jetzt, getEntriesByType: (art) => (art === 'navigation' ? [{ domContentLoadedEventEnd: 40.7 }] : []) },
})
globalThis.window = {}

try {
  const neu = () => {
    messhaken()
    return { m: window.__leistung, tasks: beobachter.longtask, lcp: beobachter['largest-contentful-paint'] }
  }

  // Beide Beobachter samt früherer Einträge (buffered).
  const { m, tasks, lcp } = neu()
  assert.deepEqual(tasks.optionen, { type: 'longtask', buffered: true })
  assert.deepEqual(lcp.optionen, { type: 'largest-contentful-paint', buffered: true })

  // Nicht zugestellte Einträge: vor dem Abholen leer, danach alle da; das Ende ist das späteste, nicht das zuletzt gelieferte.
  tasks.puffer.push({ startTime: 2000, duration: 900.4 }, { startTime: 500, duration: 55.6 })
  lcp.puffer.push({ startTime: 80.4 }, { startTime: 120.6 })
  assert.deepEqual([m.lange, m.lcp, m.ende], [[], 0, 0])
  m.abholen()
  assert.deepEqual([m.lange, m.lcp, m.ende], [[900, 56], 121, 2900.4])
  // Zweites Abholen zählt nichts doppelt.
  m.abholen()
  assert.deepEqual(m.lange, [900, 56])
  // Der übliche Weg (Zustellung an den Rückruf) zählt genauso.
  tasks.puffer.push({ startTime: 3000, duration: 70 })
  tasks.zustellen()
  lcp.puffer.push({ startTime: 300 })
  lcp.zustellen()
  assert.deepEqual([m.lange, m.lcp, m.ende], [[900, 56, 70], 300, 3070])

  // ruhig: ohne Tasks zählt die Zeit seit `ab`; genau 1500 ms reicht nicht.
  const leer = neu()
  leer.lcp.puffer.push({ startTime: 90 })
  jetzt = 2500
  assert.equal(ruhig([1000, 1500, 15_000]), false)
  jetzt = 2501
  assert.deepEqual(ruhig([1000, 1500, 15_000]), { stand: 'ruhe', lcp: 90, lange: [], nav: 40 })

  // Ein noch nicht zugestellter Task, der nach `ab` endet, verlängert das Warten und steht im Ergebnis.
  const lang = neu()
  lang.tasks.puffer.push({ startTime: 1200, duration: 1800 }, { startTime: 1100, duration: 60 })
  jetzt = 4000
  assert.equal(ruhig([1000, 1500, 15_000]), false)
  jetzt = 4501
  assert.deepEqual(ruhig([1000, 1500, 15_000]), { stand: 'ruhe', lcp: 0, lange: [1800, 60], nav: 40 })

  // Seite kommt nicht zur Ruhe: bis zur Frist warten, danach mit dem bisherigen Stand auslesen.
  const unruhig = neu()
  unruhig.tasks.puffer.push({ startTime: 15_800, duration: 100 })
  jetzt = 16_000
  assert.equal(ruhig([1000, 1500, 15_000]), false)
  jetzt = 16_001
  assert.deepEqual(ruhig([1000, 1500, 15_000]), { stand: 'frist', lcp: 0, lange: [100], nav: 40 })
} finally {
  Object.defineProperty(globalThis, 'performance', echt)
  delete globalThis.PerformanceObserver
  delete globalThis.window
}
console.log('leistung-messen-haken.test: ok')
