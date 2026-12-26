/**
 * Leerlauf-Bremse des Prime-Takts im Verhalten (Prüfer PR 7027, 16.12.2026): ganzes Skript im Sandkasten, Uhr von Hand gedreht.
 *
 * - Ohne Fortschritt geht der Takt nach 30 s von 500 ms auf 4 s, auch wenn die Seite nicht fertig gelesen ist.
 * - Ein Adresswechsel holt den 500-ms-Takt zurück, und er bleibt es: Der nächste Takt darf nicht sofort wieder bremsen,
 *   nur weil `letzterFortschritt` alt ist (Befund 3 des Prüfers).
 * - Nach weiteren 30 s ohne Fortschritt bremst er wieder.
 * Anlass: `?autoplay=0` ließ jede Antwort verwerfen, der Takt rechnete endlos ~400 ms je 500 ms (Clip Devils' Crest, PR 7023).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const { amazonQuellen } = require('./test-lader.cjs')

const quelle = ['kontext.js', 'box.js', 'titel-bindung.js', 'melde-sperre.js', 'prime-stand.js', 'prime-titelseite.js', 'prime-stand-ziele.js', 'prime-region.js', 'prime-seitentitel.js', 'prime-durchgang-suche.js', 'prime-treffer-kopf.js', 'prime-titel-abgleich.js', 'prime-briefkasten.js', 'prime-seiten-lage.js', ...amazonQuellen()].map((n) => readFileSync(__dirname + '/' + n, 'utf8')).join('\n')

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

function element() {
  return {
    className: '',
    isConnected: true,
    style: { cssText: '' },
    dataset: {},
    textContent: '',
    title: '',
    type: '',
    disabled: false,
    kinder: [],
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    replaceChildren(...neu) { this.kinder = neu },
    appendChild(k) { this.kinder.push(k); return k },
    append(...neu) { this.kinder.push(...neu) },
    insertBefore(k) { this.kinder.push(k); return k },
    remove() {},
    addEventListener() {},
    setAttribute() {},
    getAttribute: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    focus() {},
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }),
    closest: () => null,
    contains: () => false,
  }
}

/** Lädt `amazon.js` auf einer Titelseite (kein Frame) und zeichnet jeden `setInterval` mit seiner Dauer auf. */
function lade(pfad, search = '') {
  const w = { intervalle: [], warnungen: [], absturz: null, uhr: 1_000_000 }
  const ort = { pathname: pfad, search, origin: 'https://www.amazon.de', href: 'https://www.amazon.de' + pfad + search }
  const fenster = { addEventListener() {}, location: ort, name: '' }
  fenster.top = fenster
  fenster.parent = { postMessage() {} }
  const sandkasten = {
    AK_OFFENE_AMAZON: {},
    AK_PRIME_SUCHE: {},
    URLSearchParams,
    URL,
    location: ort,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      documentElement: { innerHTML: '<html></html>', classList: element().classList, appendChild() {} },
      body: element(),
      head: element(),
      title: 'Amazon.de',
      createElement: () => element(),
      createTextNode: (text) => ({ textContent: text }),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
    },
    chrome: { runtime: { id: 'test' }, storage: { local: { get: () => ({ amazonErledigt: {}, amazonSuche: {} }), set: () => Promise.resolve() } } },
    window: fenster,
    MutationObserver: class { observe() {} disconnect() {} takeRecords() { return [{}] } /* meldet immer „geändert" */ },
    requestAnimationFrame: () => 0,
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }),
    setInterval: (fn, ms) => { w.intervalle.push({ fn, ms }); return w.intervalle.length },
    clearInterval() {},
    setTimeout: () => 0,
    console: { log() {}, warn: (...a) => w.warnungen.push(a.join(' ')), error() {} },
    performance: { now: () => w.uhr },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
  }
  sandkasten.Date = class extends Date {
    static now() {
      return w.uhr
    }
  }
  for (const name of ['JSON', 'Math', 'Set', 'Map', 'Number', 'String', 'Object', 'Array', 'Boolean', 'RegExp', 'Promise', 'Error']) sandkasten[name] = globalThis[name]
  sandkasten.encodeURIComponent = encodeURIComponent
  sandkasten.decodeURIComponent = decodeURIComponent
  sandkasten.globalThis = sandkasten
  fenster.document = sandkasten.document
  vm.runInNewContext(quelle, sandkasten, { filename: 'amazon.js' }).catch((e) => { w.absturz = e })
  return { w, ort }
}

/** Dauer des zuletzt gesetzten Takts (`taktSchritt`). */
const taktDauer = (w) => w.intervalle.filter((i) => i.fn.name === 'taktSchritt').at(-1)?.ms
const takt = (w) => w.intervalle.filter((i) => i.fn.name === 'taktSchritt').at(-1).fn()

async function haupt() {
  console.log('Leerlauf-Bremse des Prime-Takts (Verhalten)\n')
  const { w, ort } = lade('/gp/video/detail/B0HKLZZ54Y', '?autoplay=0')
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r))
  pruefe('Skript läuft ohne Absturz', !w.absturz, w.absturz?.message)
  pruefe('Takt startet mit 500 ms', taktDauer(w) === 500, taktDauer(w))

  w.uhr += 10_000
  takt(w)
  pruefe('10 s ohne Fortschritt: weiter 500 ms', taktDauer(w) === 500, taktDauer(w))

  w.uhr += 21_000
  takt(w)
  pruefe('31 s ohne Fortschritt: Takt bremst auf 4 s, obwohl nichts gelesen ist', taktDauer(w) === 4000, taktDauer(w))

  /* Der Adresstakt läuft über `akSichtbarerTakt` (17.12.2026): angemeldet ist dessen Schlag mit 150 ms, er ruft `adresseNeuPruefen`. */
  const adresse = w.intervalle.find((i) => i.ms === 150)
  pruefe('Adressprüfung ist angemeldet', Boolean(adresse))
  w.uhr += 1_000
  /* Wie bei Amazon: `?autoplay=0` wird weggeräumt, derselbe Titel, dieselbe Staffel (kein Titelwechsel, Prüfer-Befund 3). */
  ort.href = 'https://www.amazon.de/gp/video/detail/B0HKLZZ54Y'
  ort.search = ''
  adresse.fn()
  pruefe('Adresswechsel: Takt zurück auf 500 ms', taktDauer(w) === 500, taktDauer(w))
  w.uhr += 500
  takt(w)
  pruefe('Takt nach dem Adresswechsel bleibt 500 ms (alter Fortschritt bremst nicht sofort wieder)', taktDauer(w) === 500, taktDauer(w))

  w.uhr += 31_000
  takt(w)
  pruefe('31 s nach dem Adresswechsel ohne Fortschritt: wieder 4 s', taktDauer(w) === 4000, taktDauer(w))
  pruefe('kein Takt hat geworfen', !w.warnungen.some((x) => /Takt wirft/.test(x)), w.warnungen)

  console.log('')
  if (fehler.length) {
    console.error(`${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('Alle Zusicherungen zur Leerlauf-Bremse halten.')
}

haupt()
