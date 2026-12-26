/**
 * Ein Durchgangs-Frame **ohne Titelkennung im Quelltext** schweigt nicht 90 s (06.12.2026, B0D3WCX3WH, B0DNGF3X4C, B0DFKJ2B99):
 * Ganzes Skript im Sandkasten, Uhr und Zeitgeber von Hand gedreht. Der Frame
 * - sendet sofort ein Lebenszeichen (`ak-prime-frame-leben`) mit Adresse und Seitentitel,
 * - meldet nach 20 s ohne Kennung das Ergebnis mit lesbarem Grund (Endadresse, Seitentitel, Hinweis, Regionsmeldung),
 * - und das Skript auf einer Seite mit Kennung sendet davon nichts (der Takt übernimmt).
 * Dazu die reinen Texte des Elternteils (`akPrimeFrameStumm`, `akPrimeFrameOhneKennung`).
 */
const { readFileSync } = require('node:fs')
const { amazonQuellen } = require('./test-lader.cjs')
const vm = require('node:vm')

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
    innerText: '',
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
  }
}

/** Lädt `amazon.js` als Frame (`ak-durchgang`) auf `pfad`, mit Seitentitel und sichtbarem Text. */
function ladeFrame({ pfad, titel, text }) {
  const w = { zeitgeber: [], warnungen: [], absturz: null, gepostet: [], uhr: 1_000_000 }
  const fenster = { addEventListener() {}, location: { pathname: pfad, search: '' }, name: 'ak-durchgang' }
  fenster.top = {}
  fenster.parent = { postMessage: (d) => w.gepostet.push(d) }
  const body = element()
  body.innerText = text
  const sandkasten = {
    globalThis: null,
    AK_OFFENE_AMAZON: {},
    AK_PRIME_SUCHE: {},
    URLSearchParams,
    URL,
    location: { pathname: pfad, search: '', origin: 'https://www.amazon.de', href: 'https://www.amazon.de' + pfad },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      documentElement: { innerHTML: '<html></html>', classList: element().classList, appendChild() {} },
      body,
      head: element(),
      title: titel,
      createElement: () => element(),
      createTextNode: (t) => ({ textContent: t }),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
    },
    chrome: { runtime: { id: 'test' }, storage: { local: { get: () => ({ amazonErledigt: {}, amazonSuche: {} }), set: () => Promise.resolve() } } },
    window: fenster,
    MutationObserver: class { observe() {} disconnect() {} takeRecords() { return [{}] } /* meldet immer „geändert" */ },
    requestAnimationFrame: () => 0,
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }),
    setInterval: () => 0,
    clearInterval() {},
    setTimeout: (fn, ms) => { w.zeitgeber.push({ fn, ms }); return 0 },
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
  const lauf = vm.runInNewContext(quelle, sandkasten, { filename: 'amazon.js' })
  lauf.catch((e) => { w.absturz = e })
  w.kontext = sandkasten
  return w
}

/** Lässt die Sekundenprüfung des Frames (`pruefen`) `sekunden` Mal laufen. */
function sekundenVergehen(w, sekunden) {
  for (let i = 0; i < sekunden; i++) {
    w.uhr += 1000
    for (const z of w.zeitgeber.splice(0).filter((x) => x.fn.name === 'pruefen')) z.fn()
  }
}

async function haupt() {
  console.log('Prime-Frame ohne Titelkennung: Lebenszeichen und lesbarer Grund\n')

  const w = ladeFrame({ pfad: '/ap/weiterleitung', titel: 'Amazon.de: Weiterleitung', text: 'Dieser Titel ist in deiner Region leider nicht verfügbar.' })
  await new Promise((r) => setImmediate(r))
  pruefe('Frame: das Skript läuft ohne Absturz', !w.absturz, w.absturz?.message)
  const leben = w.gepostet.find((d) => d.marke === 'ak-prime-frame-leben')
  pruefe('Frame: sofort ein Lebenszeichen mit Adresse und Seitentitel', leben?.href === 'https://www.amazon.de/ap/weiterleitung' && leben?.titel === 'Amazon.de: Weiterleitung', w.gepostet)
  pruefe('Frame: noch kein Ergebnis zu Beginn', !w.gepostet.some((d) => d.marke === 'ak-prime-frame'), w.gepostet)

  sekundenVergehen(w, 19)
  pruefe('Frame: nach 19 s ohne Kennung noch kein Ergebnis', !w.gepostet.some((d) => d.marke === 'ak-prime-frame'), w.gepostet)
  sekundenVergehen(w, 2)
  const ergebnis = w.gepostet.filter((d) => d.marke === 'ak-prime-frame')
  pruefe('Frame: nach 21 s genau ein Ergebnis, nicht ok', ergebnis.length === 1 && ergebnis[0].ok === false && ergebnis[0].gesendet === false, ergebnis)
  const grund = ergebnis[0]?.grund ?? ''
  pruefe('Grund: „keine Titelkennung im Quelltext“', /keine Titelkennung im Quelltext/.test(grund), grund)
  pruefe('Grund: Endadresse', grund.includes('https://www.amazon.de/ap/weiterleitung'), grund)
  pruefe('Grund: Seitentitel', grund.includes('Amazon.de: Weiterleitung'), grund)
  pruefe('Grund: Regionsmeldung der Seite', /in deiner Region leider nicht verfügbar/.test(grund), grund)
  pruefe('Grund: nicht mehr der alte Text', !/^Frame antwortet nicht/.test(grund), grund)

  sekundenVergehen(w, 10)
  pruefe('Frame: nur ein Ergebnis, keine Wiederholung', w.gepostet.filter((d) => d.marke === 'ak-prime-frame').length === 1)

  /* Seite mit Kennung: nichts von alledem — der Takt übernimmt. */
  const mit = ladeFrame({ pfad: '/gp/video/detail/B07VP6VPVR', titel: 'Prime Video: Naruto', text: '' })
  await new Promise((r) => setImmediate(r))
  sekundenVergehen(mit, 25)
  pruefe('Frame mit Kennung: kein Lebenszeichen, kein Grund aus dem Frühpfad', !mit.gepostet.some((d) => /^ak-prime-frame/.test(d.marke) && (d.marke === 'ak-prime-frame-leben' || /Titelkennung/.test(d.grund ?? ''))), mit.gepostet)

  /* Reine Texte. */
  const k = w.kontext
  const ohneHinweis = k.akPrimeFrameOhneKennung({ href: 'https://www.amazon.de/x', titel: '', text: 'Hallo' })
  pruefe('Grund ohne Titel und ohne Regionsmeldung: „(leer)“, kein „Seite sagt“', /Seitentitel „\(leer\)“/.test(ohneHinweis) && !/Seite sagt/.test(ohneHinweis), ohneHinweis)
  const stumm = k.akPrimeFrameStumm(null, 'https://www.amazon.de/gp/video/detail/B0DNGF3X4C')
  pruefe('Stumm ohne Lebenszeichen: alter Anfang, Frame-Adresse und Hinweis', /^Frame antwortet nicht/.test(stumm) && stumm.includes('B0DNGF3X4C') && /nie/.test(stumm), stumm)
  pruefe('Stumm ohne lesbare Adresse: sagt es', /nicht lesbar/.test(k.akPrimeFrameStumm(null, '')), k.akPrimeFrameStumm(null, ''))
  const stummLeben = k.akPrimeFrameStumm({ href: 'https://www.amazon.de/y', titel: 'Titel Y' }, '')
  pruefe('Stumm mit Lebenszeichen: Adresse und Seitentitel des Lebenszeichens', stummLeben.includes('https://www.amazon.de/y') && stummLeben.includes('Titel Y'), stummLeben)

  console.log('')
  if (fehler.length) {
    console.error(`${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('Alle Zusicherungen zum Frame-Grund halten.')
}

haupt()
