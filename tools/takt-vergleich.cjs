/**
 * Vergleich eines Takts (`taktSchritt`) in extension/amazon.js: alt gegen neu,
 * dieselben Eingaben, Zustand und Oberfläche nach jedem Takt byte-gleich.
 *
 *   node tools/takt-vergleich.cjs <amazon.js alt> <amazon.js neu> [--abdeckung]
 *
 * Beide Dateien laufen im selben Sandkasten-Aufbau (Attrappe mit Baum, Selektoren,
 * feste Uhr); die übrigen Skripte kommen in Manifest-Reihenfolge aus extension/.
 * `--abdeckung` zählt je Block des Takts, wie oft er lief (V8-Zähler der alten Datei).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const inspector = require('node:inspector')
const { join } = require('node:path')

const EXT = join(__dirname, '..', 'extension')
const MANIFEST = JSON.parse(readFileSync(join(EXT, 'manifest.json'), 'utf8'))
const AMAZON_SKRIPTE = MANIFEST.content_scripts.find((c) => c.js.includes('amazon.js')).js.filter((d) => d !== 'offene-amazon.js') // die echte Liste stünde sonst über der Testliste

/* ---------- Attrappe mit Baum ---------- */
function passtEinfach(el, teil) {
  const mAttr = [...teil.matchAll(/\[([\w-]+)(?:([*^$]?=)"([^"]*)")?\]/g)]
  const ohneAttr = teil.replace(/\[[^\]]*\]/g, '')
  const mTag = /^[a-z][a-z0-9]*/.exec(ohneAttr)?.[0]
  const klassen = [...ohneAttr.matchAll(/\.([\w-]+)/g)].map((m) => m[1])
  if (/:/.test(ohneAttr)) return false
  if (mTag && el.tag !== mTag) return false
  const vorhanden = (el.className || '').split(' ')
  if (!klassen.every((k) => vorhanden.includes(k))) return false
  return mAttr.every(([, name, op, wert]) => {
    const ist = name.startsWith('data-') ? el.dataset[name.slice(5)] : el.attrs[name]
    if (ist === undefined) return false
    if (!op) return true
    if (op === '=') return ist === wert
    if (op === '*=') return String(ist).includes(wert)
    if (op === '^=') return String(ist).startsWith(wert)
    return false
  })
}
function passtKette(el, kette) {
  const teile = kette.trim().split(/\s+/)
  if (!passtEinfach(el, teile[teile.length - 1])) return false
  let p = el.parentElement
  for (let i = teile.length - 2; i >= 0; i--) {
    while (p && !passtEinfach(p, teile[i])) p = p.parentElement
    if (!p) return false
    p = p.parentElement
  }
  return true
}
const passt = (el, wahl) => wahl.split(',').some((k) => passtKette(el, k))

/* Klassenliste, Attribute, Text: der Teil der Attrappe ohne Baumumbau. */
function inhaltTeil(el) {
  const klassen = () => el._klasse.split(' ')
  return {
    get className() {
      return el._klasse
    },
    set className(v) {
      el._klasse = v
    },
    classList: {
      toggle(name, an) {
        const soll = an === undefined ? !klassen().includes(name) : an
        const teile = klassen().filter((t) => t && t !== name)
        if (soll) teile.push(name)
        el._klasse = teile.join(' ')
        return soll
      },
      add: (n) => el.classList.toggle(n, true),
      remove: (n) => el.classList.toggle(n, false),
      contains: (n) => klassen().includes(n),
    },
    setAttribute(n, v) {
      el.attrs[n] = String(v)
    },
    getAttribute: (n) => el.attrs[n] ?? null,
    removeAttribute(n) {
      delete el.attrs[n]
    },
    hasAttribute: (n) => n in el.attrs,
    get textContent() {
      return el._text + el.children.map((k) => k.textContent).join('')
    },
    set textContent(v) {
      for (const k of el.children) k.parentElement = null
      el._text = String(v)
      el.children = []
    },
    set innerHTML(v) {
      el.textContent = v
    },
    get innerHTML() {
      return el.textContent
    },
    set title(v) {
      el.attrs.title = v
    },
    get title() {
      return el.attrs.title ?? ''
    },
  }
}

/* Einfügen, Entfernen, Umhängen. */
function baumTeil(el) {
  const einhaengen = (kind, pos) => {
    kind.remove?.()
    kind.parentElement = el
    el.children.splice(pos < 0 ? el.children.length : pos, 0, kind)
    return kind
  }
  return {
    appendChild: (kind) => einhaengen(kind, -1),
    insertBefore: (kind, vor) => einhaengen(kind, vor ? el.children.indexOf(vor) : -1),
    append(...k) {
      for (const x of k) el.appendChild(x)
    },
    prepend: (kind) => void el.insertBefore(kind, el.children[0]),
    replaceChildren(...neue) {
      for (const k of el.children) k.parentElement = null
      el.children = []
      for (const k of neue) el.appendChild(k)
    },
    remove() {
      const p = el.parentElement
      if (p) p.children.splice(p.children.indexOf(el), 1)
      el.parentElement = null
    },
    get firstChild() {
      return el.children[0] ?? null
    },
    get lastChild() {
      return el.children[el.children.length - 1] ?? null
    },
    contains(x) {
      for (let p = x; p; p = p.parentElement) if (p === el) return true
      return false
    },
  }
}

/* Suchen, Messen, Hörer. */
function suchTeil(el) {
  return {
    addEventListener(art, fn) {
      el.hoerer[art] = fn
    },
    removeEventListener() {},
    focus() {},
    blur() {},
    getBoundingClientRect: () => ({ left: 300, top: 120, right: 700, bottom: 400, width: 400, height: 280 }),
    closest(wahl) {
      for (let p = el; p; p = p.parentElement) if (passt(p, wahl)) return p
      return null
    },
    querySelectorAll(wahl) {
      const r = []
      const geh = (k) => {
        for (const c of k.children) {
          if (passt(c, wahl)) r.push(c)
          geh(c)
        }
      }
      geh(el)
      return r
    },
    querySelector: (wahl) => el.querySelectorAll(wahl)[0] ?? null,
  }
}

function machDom(alle) {
  return function element(tag) {
    const el = {
      tag,
      id: alle.length,
      dataset: {},
      attrs: {},
      style: {},
      children: [],
      parentElement: null,
      hoerer: {},
      offsetHeight: 0,
      _klasse: '',
      _text: '',
    }
    for (const teil of [inhaltTeil(el), baumTeil(el), suchTeil(el)]) Object.defineProperties(el, Object.getOwnPropertyDescriptors(teil))
    alle.push(el)
    return el
  }
}

function sichern(alle) {
  return alle.map((e) => ({
    i: e.id,
    t: e.tag,
    k: e._klasse,
    d: e.dataset,
    a: e.attrs,
    s: e.style,
    x: e._text,
    p: e.parentElement?.id ?? null,
    h: e.offsetHeight,
    /* Eigenschaften, die die Erweiterung direkt am Element setzt. */
    o: Object.fromEntries(['href', 'target', 'rel', 'disabled', 'value', 'type', 'placeholder', 'checked', 'tabIndex'].filter((n) => n in e).map((n) => [n, e[n]])),
  }))
}

/* ---------- Sandkasten ---------- */
/* Uhr und Zeitgeber: der Takt wird nicht der Uhr überlassen, der Treiber ruft ihn selbst. */
function zeitAttrappen(zeug, uhr) {
  return {
    /* Zählt je Aufruf weiter: ein Takt dauert so messbar, und `taktMax` wächst. */
    performance: { now: () => (uhr.messung = (uhr.messung ?? 0) + 5) },
    setInterval: (fn, ms = 500) => {
      zeug.aufrufe.push(`setInterval ${ms}`)
      if (ms < 500) {
        zeug.wachposten.push(fn)
        return zeug.takte.length + 1000
      }
      zeug.takte.push(() => {
        uhr.jetzt += 500
        return fn()
      })
      return zeug.takte.length
    },
    clearInterval: (nr) => {
      zeug.aufrufe.push(`clearInterval ${nr}`)
      if (typeof nr === 'number' && zeug.takte[nr - 1]) zeug.takte[nr - 1] = () => {}
    },
    Date: class extends Date {
      constructor(...a) {
        if (a.length) super(...a)
        else super(uhr.jetzt)
      }
      static now() {
        return uhr.jetzt
      }
    },
    setTimeout: () => 0,
    clearTimeout() {},
  }
}

/* Speicher, Briefkasten (Abruf) und Meldungen. */
function netzAttrappen(szenario, zeug, gate) {
  return {
    chrome: {
      runtime: { id: 'test-erweiterung', sendMessage() {}, onMessage: { addListener() {} } },
      storage: {
        local: { get: () => ({ amazonErledigt: szenario.gespeichert ?? {}, ...(szenario.weitere ?? {}) }), set: async (x) => void zeug.gesetzt.push(x) },
        sync: { get: async () => ({ token: 'test' }) },
        onChanged: { addListener() {} },
      },
    },
    fetch: async (adresse, wie) => {
      if (!wie?.body && szenario.briefkasten) await gate
      if (!wie?.body && szenario.briefkasten) return { ok: true, status: 200, json: async () => ({ adressen: szenario.briefkasten, gemeldet: szenario.briefkasten }) }
      if (!wie?.body) return { ok: false, status: 204, json: async () => ({ pruefungen: [] }) }
      zeug.gemeldet.push({ adresse: String(adresse), koerper: JSON.parse(wie.body) })
      return { ok: true, status: 200 }
    },
  }
}

/* Dokument mit Baum (html > body) und der Adresse des Szenarios. */
function dokumentAttrappe(szenario, alle) {
  const element = machDom(alle)
  const html = element('html')
  const body = element('body')
  html.appendChild(body)
  let quelltext = szenario.quelltextFuer?.(szenario.pfad.split('/').pop()) ?? '<html></html>'
  Object.defineProperty(html, 'innerHTML', { get: () => quelltext, set: (v) => void (quelltext = v) })
  const ort = {
    pathname: szenario.pfad,
    search: szenario.suche ?? '',
    get href() {
      return `https://www.amazon.de${ort.pathname}${ort.search}`
    },
  }
  const dokument = {
    body,
    title: szenario.titel ?? 'Testserie ansehen | Prime Video',
    createElement: (tag) => element(tag),
    createTextNode: (t) => Object.assign(element('#text'), { _text: t }),
    querySelector: (w) => html.querySelector(w),
    querySelectorAll: (w) => html.querySelectorAll(w),
    getElementById: (id) =>
      szenario.videoSeite !== false && id === 'dv-web-page-hydration-data' ? { textContent: '{}' } : null,
    documentElement: html,
    addEventListener() {},
    removeEventListener() {},
    hidden: false,
    readyState: 'complete',
  }
  return { dokument, ort, body, element }
}

function sandkastenBauen(szenario, zeug, uhr, alle, gate) {
  const { dokument, ort, body, element } = dokumentAttrappe(szenario, alle)
  const sk = {
    globalThis: null,
    URLSearchParams,
    sessionStorage: { getItem: () => null, setItem() {} },
    localStorage: { getItem: () => null, setItem() {} },
    AK_OFFENE_AMAZON: szenario.liste,
    location: ort,
    document: dokument,
    navigator: { userAgent: 'test' },
    akZaehler(k, z) {
      k?.classList?.toggle?.('ak-fertig', !z)
      return z
    },
    window: {
      addEventListener(art, fn) {
        if (art === 'message') zeug.hoerer = fn
      },
      removeEventListener() {},
      innerHeight: 900,
      innerWidth: 1400,
    },
    ...zeitAttrappen(zeug, uhr),
    ...netzAttrappen(szenario, zeug, gate),
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
  }
  sk.globalThis = sk
  return { sk, ort, body, element, dokument }
}

async function starte(amazonPfad, szenario) {
  const alle = []
  const zeug = { hoerer: null, takte: [], wachposten: [], gesetzt: [], gemeldet: [], aufrufe: [], nr: 0, gateAuf: null }
  const gate = szenario.briefkastenNach ? new Promise((ok) => (zeug.gateAuf = ok)) : null
  const uhr = { jetzt: 1_756_080_000_000 }
  const welt = sandkastenBauen(szenario, zeug, uhr, alle, gate)
  vm.createContext(welt.sk)
  for (const datei of AMAZON_SKRIPTE) {
    const pfad = datei === 'amazon.js' ? amazonPfad : join(EXT, datei)
    const lauf = vm.runInContext(readFileSync(pfad, 'utf8'), welt.sk, { filename: pfad })
    /* amazon.js ist eine async-Funktion: ihr Rest läuft erst nach den Microtasks. */
    for (let i = 0; i < 30; i++) await new Promise((ok) => setImmediate(ok))
    if (lauf instanceof Promise) lauf.catch((e) => zeug.aufrufe.push('IIFE-FEHLER ' + e?.message))
  }
  return { ...welt, zeug, alle, uhr, szenario }
}

/* ---------- Szenarien ---------- */
const LISTE = {
  B000TESTAA: {
    titel: 'Testserie',
    url: 'https://www.amazon.de/dp/B000TESTAA',
    eintraege: [{ id: 900001, name: 'Testserie', folgen: 12, offen: true, asId: 4711 }],
  },
  B000TESTBB: {
    titel: 'Testserie Staffel 2',
    url: 'https://www.amazon.de/dp/B000TESTBB',
    eintraege: [{ id: 900002, name: 'Testserie Staffel 2', folgen: 13, offen: true }],
  },
  B000TESTCC: {
    titel: 'Testreihe: mit zwei Einträgen',
    url: 'https://www.amazon.de/dp/B000TESTCC',
    eintraege: [
      { id: 900003, name: 'Testreihe', folgen: 24, offen: true },
      { id: 900004, name: 'Testreihe II', folgen: 24, offen: true },
    ],
  },
  B000TESTKK: { titel: '(Kernlos)', url: 'https://www.amazon.de/dp/B000TESTKK', eintraege: [{ id: 900007, name: 'Kernlos', folgen: 3, offen: true }] },
  B000TESTLL: { titel: '', url: 'https://www.amazon.de/dp/B000TESTLL', eintraege: [{ id: 900008, name: 'Ohne Titel', folgen: 3, offen: true }] },
  B000TESTEE: {
    titel: 'Testserie ohne Folgenzahl',
    url: 'https://www.amazon.de/dp/B000TESTEE',
    eintraege: [{ id: 900006, name: 'Testserie ohne Folgenzahl', folgen: null, offen: true }],
  },
}

function folgenNachricht(sz, gesamt, funde, adresse) {
  return {
    source: sz.sk.window,
    data: { marke: 'ak-amazon-folgen', fuerAdresse: adresse, gesamt, ersetzt: false, asin: null, funde },
  }
}
const funde = (n, s = ['Deutsch']) => Array.from({ length: n }, (_, i) => ({ nummer: i + 1, sprachen: s }))

/* Eine Meldung liegt vor (Abhak-Speicher plus gesicherte eigene Meldung), die Seite zeigt alle Folgen. */
const folgenSeite = (asin) =>
  `<link rel="canonical" href="https://www.amazon.de/gp/video/detail/${asin}"/>` +
  Array.from({ length: 12 }, (_, i) => `"audioTracks":["Deutsch"],"duration":1355,"episodeNumber":${i + 1},`).join('') +
  '"episodeCount":12,"benefitId":"Prime"'
const VERMERK = { staffeln: { B000TESTAA: '🇩🇪', B000TESTBB: '🇩🇪' }, folgen: { B000TESTAA: 12, B000TESTBB: 12 }, gesamt: 1, serie: 'Testserie', zeit: '2026-08-25T00:00:00.000Z' }
const GEMELDET = {
  gespeichert: { B000TESTAA: VERMERK, B000TESTBB: VERMERK },
  weitere: { akPrimeSeitenGemeldet: { B000TESTAA: 1_756_080_000_000 - 3600 * 1000, B000TESTBB: 1_756_080_000_000 - 3600 * 1000 } },
  quelltextFuer: (asin) => folgenSeite(asin),
}

/* Die Marke „gemeldet ✓" in der Inhaltszeile des Kastens, wie sie der Knopf-Zeichner setzt. */
function markeSetzen(sz) {
  const marke = sz.element('div')
  marke.className = 'ak-such-fertig'
  marke.textContent = 'gemeldet ✓'
  sz.dokument.querySelector('.ak-z-inhalt')?.appendChild(marke)
}

/* Jedes Szenario: Seite + Handlungen; `mitte`/`weiter`/`spaeter` bekommen die Sitzung. */
const SZENARIEN = [
  { name: 'titel in liste', pfad: '/dp/B000TESTAA', takte: 6 },
  { name: 'titel mit asId-los', pfad: '/dp/B000TESTBB', takte: 6 },
  { name: 'titel mit kern', pfad: '/dp/B000TESTCC', takte: 6 },
  { name: 'titel ohne folgenzahl', pfad: '/dp/B000TESTEE', takte: 6 },
  { name: 'titel nicht in liste, videoseite', pfad: '/dp/B000FREMDX', takte: 6 },
  { name: 'titel nicht in liste, fremde seite', pfad: '/dp/B000FREMDX', videoSeite: false, takte: 6 },
  { name: 'gp/video ohne liste', pfad: '/gp/video/detail/B000FREMDX', liste: {}, takte: 6 },
  { name: 'startseite leere liste', pfad: '/gp/video/storefront', liste: {}, takte: 4 },
  { name: 'startseite liste', pfad: '/gp/video/storefront', takte: 4 },
  { name: 'suchseite', pfad: '/s', suche: '?k=Testserie', takte: 6 },
  { name: 'suchseite ohne seite', pfad: '/s', suche: '?k=Testserie', videoSeite: false, takte: 6 },
  { name: 'gespeichert', pfad: '/dp/B000TESTAA', gespeichert: { B000TESTAA: Date.now() }, takte: 6 },
  { name: 'player', pfad: '/dp/B000TESTAA', takte: 4, vorher: (sz) => void 0, mitte: (sz) => {
    const p = sz.element('div')
    p.className = 'webPlayerSDKContainer'
    p.offsetHeight = 500
    sz.body.appendChild(p)
  } },
  { name: 'folgen komplett (Sparmodus)', pfad: '/dp/B000TESTAA', takte: 3, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 12, funde(12), sz.ort.pathname))
  }, nach: 5 },
  { name: 'folgen teilweise, dann Wechsel auf andere Staffel', pfad: '/dp/B000TESTAA', takte: 3, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 12, funde(5), sz.ort.pathname))
  }, nach: 3, wechsel: '/dp/B000TESTBB', nachWechsel: 5 },
  { name: 'folgen komplett, dann Wechsel', pfad: '/dp/B000TESTAA', takte: 3, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 12, funde(12), sz.ort.pathname))
  }, nach: 4, wechsel: '/dp/B000TESTCC', nachWechsel: 6 },
  { name: 'suche, dann Titel', pfad: '/s', suche: '?k=Testserie', takte: 4, wechsel: '/dp/B000TESTAA', nachWechsel: 5 },
  { name: 'suche, andere suche', pfad: '/s', suche: '?k=Testserie', takte: 4, wechselSuche: '?k=Andere', nachWechsel: 5 },
  { name: 'titel, dann suche', pfad: '/dp/B000TESTAA', takte: 4, wechsel: '/s', wechselSuche: '?k=Neu', nachWechsel: 5 },
  { name: 'titel, dann fremder titel', pfad: '/dp/B000TESTAA', takte: 4, wechsel: '/dp/B000FREMDX', nachWechsel: 5 },
  { name: 'seite verlassen (kein Videoseite)', pfad: '/dp/B000TESTAA', takte: 4, wechsel: '/gp/cart', videoWeg: true, nachWechsel: 4 },
  { name: 'player dann weg', pfad: '/dp/B000TESTAA', takte: 3, mitte: (sz) => {
    const p = sz.element('div')
    p.className = 'webPlayerSDKContainer'
    p.offsetHeight = 500
    sz.body.appendChild(p)
    sz.player = p
  }, nach: 3, spaeter: (sz) => sz.player.remove(), nachSpaeter: 4 },
  { name: 'kern leer', pfad: '/dp/B000TESTKK', takte: 5 },
  { name: 'ohne titel', pfad: '/dp/B000TESTLL', takte: 5 },
  { name: 'ohne titel 2', pfad: '/dp/B000TESTLL', takte: 5 },
  { name: 'zählstand wirft (A)', pfad: '/dp/B000TESTAA', takte: 4, mitte: (sz) => {
    sz.sk.akPrimeFolgenStand = () => {
      throw new Error('kein Zählstand')
    }
  } },
  { name: 'zählstand wirft (B)', pfad: '/dp/B000TESTBB', takte: 4, mitte: (sz) => {
    sz.sk.akPrimeFolgenStand = () => {
      throw new Error('kein Zählstand')
    }
  } },
  { name: 'kasten-neu wirft (Titel)', pfad: '/dp/B000TESTAA', takte: 4, mitte: (sz) => {
    sz.sk.akPrimeKastenNeu = () => {
      throw new Error('kein Neubau')
    }
  }, wechsel: '/dp/B000TESTBB', nachWechsel: 4 },
  { name: 'kasten-neu wirft (Suche)', pfad: '/s', suche: '?k=Testserie', takte: 4, mitte: (sz) => {
    sz.sk.akPrimeKastenNeu = () => {
      throw new Error('kein Neubau')
    }
  }, wechselSuche: '?k=Zwei', nachWechsel: 4 },
  { name: 'folgen wachsen (A)', pfad: '/dp/B000TESTAA', takte: 3, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 12, funde(12), sz.ort.pathname))
  }, nach: 4, spaeter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 14, funde(12), sz.ort.pathname))
  }, nachSpaeter: 4 },
  { name: 'folgen wachsen (B)', pfad: '/dp/B000TESTBB', takte: 3, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 12, funde(12), sz.ort.pathname))
  }, nach: 4, spaeter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 14, funde(12), sz.ort.pathname))
  }, nachSpaeter: 4 },
  { name: 'gemeldet, Folgen komplett (A)', pfad: '/dp/B000TESTAA', takte: 3, ...GEMELDET, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 12, funde(12), sz.ort.pathname))
  }, nach: 8 },
  { name: 'gemeldet, Folgen komplett (B)', pfad: '/dp/B000TESTBB', takte: 3, ...GEMELDET, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 12, funde(12), sz.ort.pathname))
  }, nach: 8 },
  { name: 'gemeldet, Folgen komplett, Briefkasten spät (A)', pfad: '/dp/B000TESTAA', takte: 3, briefkasten: [], briefkastenNach: 6, ...GEMELDET, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 12, funde(12), sz.ort.pathname))
  }, nach: 8 },
  { name: 'Knopf wird versteckt (A)', pfad: '/dp/B000TESTAA', takte: 4, mitte: (sz) => {
    sz.sk.akPrimeKnopfVersteckt = () => true
  } },
  { name: 'Knopf wird versteckt (B)', pfad: '/dp/B000TESTBB', takte: 4, mitte: (sz) => {
    sz.sk.akPrimeKnopfVersteckt = () => true
  } },
  { name: 'Versteckt-Auskunft wirft', pfad: '/dp/B000TESTAA', takte: 4, mitte: (sz) => {
    sz.sk.akPrimeKnopfVersteckt = () => {
      throw new Error('keine Auskunft')
    }
  } },
  { name: 'Marke steht (A)', pfad: '/dp/B000TESTAA', takte: 4, ...GEMELDET, mitte: (sz) => markeSetzen(sz) },
  { name: 'Marke steht (B)', pfad: '/dp/B000TESTBB', takte: 4, ...GEMELDET, mitte: (sz) => markeSetzen(sz) },
  { name: 'kern leer 2', pfad: '/dp/B000TESTKK', takte: 5 },
  { name: 'folgen komplett, dann Wechsel 2', pfad: '/dp/B000TESTBB', takte: 3, weiter: (sz) => {
    sz.zeug.hoerer?.(folgenNachricht(sz, 13, funde(13), sz.ort.pathname))
  }, nach: 4, wechsel: '/dp/B000TESTAA', nachWechsel: 6 },
  { name: 'gemeldet, Briefkasten spät leer (A)', pfad: '/dp/B000TESTAA', takte: 10, briefkasten: [], briefkastenNach: 3, ...GEMELDET },
  { name: 'gemeldet, Briefkasten spät leer (B)', pfad: '/dp/B000TESTBB', takte: 10, briefkasten: [], briefkastenNach: 3, ...GEMELDET },
  { name: 'gemeldet, Briefkasten spät kennt sie (A)', pfad: '/dp/B000TESTAA', takte: 10, briefkasten: ['B000TESTAA'], briefkastenNach: 3, ...GEMELDET },
  { name: 'gemeldet, Briefkasten spät kennt sie (B)', pfad: '/dp/B000TESTBB', takte: 10, briefkasten: ['B000TESTBB'], briefkastenNach: 3, ...GEMELDET },
  { name: 'Briefkasten spät, Startseite', pfad: '/gp/video/storefront', takte: 10, briefkasten: [], briefkastenNach: 3 },
  { name: 'Briefkasten spät, Startseite 2', pfad: '/gp/video/storefront', takte: 10, briefkasten: ['B000TESTAA'], briefkastenNach: 3 },
  { name: 'gemeldet, Briefkasten stumm (A)', pfad: '/dp/B000TESTAA', takte: 12, ...GEMELDET },
  { name: 'gemeldet, Briefkasten stumm (B)', pfad: '/dp/B000TESTBB', takte: 12, ...GEMELDET },
  { name: 'gemeldet, Briefkasten leer (A)', pfad: '/dp/B000TESTAA', takte: 12, briefkasten: [], ...GEMELDET },
  { name: 'gemeldet, Briefkasten leer (B)', pfad: '/dp/B000TESTBB', takte: 12, briefkasten: [], ...GEMELDET },
  { name: 'gemeldet, Briefkasten kennt sie (A)', pfad: '/dp/B000TESTAA', takte: 12, briefkasten: ['B000TESTAA'], ...GEMELDET },
  { name: 'gemeldet, Briefkasten kennt sie (B)', pfad: '/dp/B000TESTBB', takte: 12, briefkasten: ['B000TESTBB'], ...GEMELDET },
  { name: 'Briefkasten da, nichts gemeldet (A)', pfad: '/dp/B000TESTAA', takte: 10, briefkasten: [] },
  { name: 'Briefkasten da, nichts gemeldet (B)', pfad: '/dp/B000TESTCC', takte: 10, briefkasten: [] },
  { name: 'Briefkasten da, Startseite', pfad: '/gp/video/storefront', takte: 10, briefkasten: [] },
  { name: 'Briefkasten da, Startseite 2', pfad: '/gp/video/storefront', takte: 10, briefkasten: ['B000TESTAA'] },
]

async function fahre(amazonPfad, sz) {
  const s = await starte(amazonPfad, { liste: LISTE, ...sz })
  const log = []
  const takt = async (n, marke) => {
    for (let i = 0; i < n; i++) {
      for (const t of s.zeug.takte) {
        let aus
        try {
          t()
          aus = 'ok'
        } catch (e) {
          aus = 'WIRFT ' + String(e && e.message)
        }
        if (++s.zeug.nr === sz.briefkastenNach) s.zeug.gateAuf()
        await new Promise((ok) => setImmediate(ok))
        log.push({ marke, i, aus, baum: sichern(s.alle), gesetzt: s.zeug.gesetzt.length, gemeldet: s.zeug.gemeldet, aufrufe: [...s.zeug.aufrufe] })
      }
    }
  }
  await takt(sz.takte, 'start')
  if (sz.mitte) sz.mitte(s)
  if (sz.vorher) sz.vorher(s)
  await takt(sz.nachMitte ?? (sz.mitte ? 3 : 0), 'mitte')
  if (sz.weiter) sz.weiter(s)
  await takt(sz.nach ?? 0, 'nach')
  if (sz.spaeter) {
    sz.spaeter(s)
    await takt(sz.nachSpaeter, 'spaeter')
  }
  if (sz.wechsel || sz.wechselSuche) {
    if (sz.videoWeg) s.szenario.videoSeite = false
    if (sz.wechsel) s.ort.pathname = sz.wechsel
    if (sz.wechselSuche) s.ort.search = sz.wechselSuche
    else if (sz.wechsel) s.ort.search = ''
    for (const w of s.zeug.wachposten) w()
    await takt(sz.nachWechsel, 'wechsel')
  }
  return log
}

function abdeckungMessen(amazonPfad) {
  const sitzung = new inspector.Session()
  sitzung.connect()
  const post = (m, p) => new Promise((ok, no) => sitzung.post(m, p, (e, r) => (e ? no(e) : ok(r))))
  return { sitzung, post, amazonPfad }
}

async function haupt() {
  const [alt, neu] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
  const mitAbdeckung = process.argv.includes('--abdeckung')
  if (!alt || !neu) throw new Error('Aufruf: takt-vergleich.cjs <alt> <neu> [--abdeckung]')
  const messung = mitAbdeckung ? abdeckungMessen(alt) : null
  if (messung) {
    await messung.post('Profiler.enable')
    await messung.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true })
  }
  let schlecht = 0
  let wirft = 0
  let takteGesamt = 0
  const ergebnisse = {}
  for (const nr of ['alt1', 'alt2', 'neu']) {
    ergebnisse[nr] = []
    for (const sz of SZENARIEN) ergebnisse[nr].push(await fahre(nr === 'neu' ? neu : alt, sz))
  }
  SZENARIEN.forEach((sz, i) => {
    if (process.env.TAKT_AUFRUFE) {
      const l = ergebnisse.alt1[i]
      console.log(sz.name, JSON.stringify(l[l.length - 1]?.aufrufe), l.filter((e) => e.aus !== 'ok').length)
    }
    if (process.env.TAKT_BAUM) {
      const l = ergebnisse.alt1[i]
      const b = l[l.length - 1]?.baum ?? []
      console.log(sz.name, '→', b.filter((e) => e.p !== null || e.t === 'body').map((e) => `${e.t}.${e.k}[${e.s.display ?? ''}]${e.o.href ? '→' + e.o.href : ''}${e.x ? '«' + e.x.slice(0, 40) + '»' : ''}`).join(' | '))
    }
    const a =JSON.stringify(ergebnisse.alt1[i])
    const b = JSON.stringify(ergebnisse.alt2[i])
    const c = JSON.stringify(ergebnisse.neu[i])
    takteGesamt += ergebnisse.alt1[i].length
    wirft += ergebnisse.alt1[i].filter((e) => e.aus !== 'ok').length
    if (a !== b) {
      schlecht++
      console.log(`ALT≠ALT  ${sz.name}`)
    }
    if (a !== c) {
      schlecht++
      const x = ergebnisse.alt1[i]
      const y = ergebnisse.neu[i]
      const k = x.findIndex((e, j) => JSON.stringify(e) !== JSON.stringify(y[j]))
      console.log(`ALT≠NEU  ${sz.name}  (Takt ${k})`)
      if (k >= 0 && y[k]) {
        const bx = x[k].baum
        const by = y[k].baum
        const n = bx.findIndex((e, j) => JSON.stringify(e) !== JSON.stringify(by[j]))
        console.log('   alt', JSON.stringify(bx[n] ?? x[k].aus), '\n   neu', JSON.stringify(by[n] ?? y[k].aus))
      }
    }
  })
  console.log(`${SZENARIEN.length} Szenarien, ${takteGesamt} Takte, davon werfend: ${wirft}, Abweichungen: ${schlecht}`)
  if (messung) await abdeckung(alt, messung)
  process.exit(schlecht ? 1 : 0)
}

/* Die Messung muss vor dem ersten Lauf stehen: V8 übernimmt gleichen Quelltext sonst ohne Blockzähler aus seinem Zwischenspeicher. */
async function abdeckung(altPfad, messung) {
  const { sitzung, post } = messung
  const { result } = await post('Profiler.takePreciseCoverage')
  const quelle = readFileSync(altPfad, 'utf8')
  const start = quelle.indexOf('function taktSchritt()')
  const ende = quelle.indexOf('\n  let taktGeber', start)
  const zeileVon = (off) => quelle.slice(0, off).split('\n').length
  /* Jeder Lauf ist ein eigenes Skript: je Zeichen die Zähler aller Läufe addieren. */
  const zaehler = new Array(ende - start).fill(0)
  for (const s of result.filter((x) => x.url.endsWith(altPfad))) {
    const fn = s.functions.find((f) => f.functionName === 'taktSchritt')
    if (!fn) continue
    const lauf = new Array(ende - start).fill(0)
    for (const r of fn.ranges) {
      for (let o = Math.max(r.startOffset, start); o < Math.min(r.endOffset, ende); o++) lauf[o - start] = r.count
    }
    lauf.forEach((c, i) => (zaehler[i] += c))
  }
  /* Beide Läufe mit dem alten Stand (alt1, alt2) sind gleich; gezählt wird einer. */
  const laeufe = altPfad === process.argv[3] ? 3 : 2
  zaehler.forEach((c, i) => (zaehler[i] = Math.round(c / laeufe)))
  /* Kommentar und Leerraum zählen nicht als Code. */
  const istCode = quelle.slice(start, ende).split('').map((z) => /\S/.test(z))
  const text = quelle.slice(start, ende)
  const kommentar = new Array(text.length).fill(false)
  for (const m of text.matchAll(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g)) for (let i = m.index; i < m.index + m[0].length; i++) kommentar[i] = true
  if (process.env.DBG) console.log('Zeichen mit Zähler 0:', zaehler.filter((c, k) => c === 0 && istCode[k] && !kommentar[k]).length, 'von', text.length)
  if (process.env.DBG === '2') {
    let off = 0
    for (const z of text.split('\n')) {
      console.log(String(zaehler[off]).padStart(5), z.slice(0, 110))
      off += z.length + 1
    }
  }
  let wenig = 0
  let i = 0
  while (i < text.length) {
    if (!(istCode[i] && !kommentar[i] && zaehler[i] < 2)) {
      i++
      continue
    }
    const von = i
    while (i < text.length && (zaehler[i] < 2 || !istCode[i] || kommentar[i])) i++
    wenig++
    console.log(`  unter 2×: Zeile ${zeileVon(start + von)}–${zeileVon(start + i)} (${zaehler[von]}×)`)
  }
  console.log(`Abdeckung: Läufe unter 2×: ${wenig} (Zähler ${Math.min(...zaehler)}…${Math.max(...zaehler)})`)
  sitzung.disconnect()
}

haupt().catch((e) => {
  console.error(e)
  process.exit(2)
})
