/**
 * Kulisse (kein Test): eine Netflix-Seite mit **beiden** Welten der Erweiterung an einer falschen Uhr. `leser.js` läuft in der
 * Seitenwelt, `melder.js` in der Isolated World; sie teilen Adresse, `<html>`, `sessionStorage` und die Nachrichten, wie im
 * Browser. Der Player ist nachgestellt: `LADEZEIT_MS` nach dem Öffnen von `/watch/<Kennung>` nennt er die Tonspuren aus `ton`.
 * Damit laufen Handlauf und Durchgang im sichtbaren und im verdeckten Tab durch die echten Skripte, ohne Netz und Wartezeit.
 *
 * Nicht nachgestellt: Chromes Drosselung verdeckter Tabs und der echte Player.
 */
const vm = require('node:vm')
const { baueUmgebung } = require('./test-melder-sandkasten.cjs')
const { ladeSkripte, skripteBis } = require('./test-lader.cjs')

const LADEZEIT_MS = 400
/* Fester Beginn: 25.12.2026, 12:00 Berlin. */
const BEGINN = 1_798_196_400_000

/** Falsche Uhr: `vergehen(ms)` feuert fällige Zeitgeber der Reihe nach und lässt dazwischen die Promises laufen. */
function falscheUhr() {
  let jetzt = BEGINN
  let nummer = 0
  const uhren = new Map()
  const an = (f, ms, einmal) => (uhren.set(++nummer, { f, ms: Math.max(1, ms ?? 0), naechster: jetzt + Math.max(1, ms ?? 0), einmal }), nummer)
  const aus = (id) => void uhren.delete(id)
  const ruhe = async () => {
    for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r))
  }
  return {
    jetzt: () => jetzt,
    griffe: {
      setTimeout: (f, ms) => an(f, ms, true),
      setInterval: (f, ms) => an(f, ms, false),
      clearTimeout: aus,
      clearInterval: aus,
    },
    async vergehen(ms, bis = () => false) {
      const ende = jetzt + ms
      await ruhe()
      while (!bis()) {
        const faellig = [...uhren].filter(([, u]) => u.naechster <= ende).sort((a, b) => a[1].naechster - b[1].naechster || a[0] - b[0])[0]
        if (!faellig) {
          jetzt = ende
          return
        }
        const [id, u] = faellig
        jetzt = Math.max(jetzt, u.naechster)
        if (u.einmal) uhren.delete(id)
        else u.naechster += u.ms
        u.f()
        await ruhe()
      }
    },
  }
}

/** Hörer je Ereignisart; `rufe` ruft sie wie `dispatchEvent` der Reihe nach. */
function hoererListe() {
  const alle = []
  return {
    an: (art, f) => void alle.push([art, f]),
    rufe: (art, e) => alle.filter(([a]) => a === art).forEach(([, f]) => f(e)),
  }
}

/** Die Player-Schnittstelle, die `netflixSpuren()` in der Seitenwelt fragt. */
function player(ort, uhr, ton) {
  const offen = () => /^\/watch\/(\d+)/.exec(ort.pathname)?.[1]
  const videoPlayer = {
    getAllPlayerSessionIds: () => (offen() && uhr.jetzt() - ort.seit >= LADEZEIT_MS ? [`watch-${offen()}`] : []),
    getVideoPlayerBySessionId: (id) => ({
      getAudioTrackList: () => (ton[String(id).replace('watch-', '')] ?? []).map((bcp47) => ({ bcp47, displayName: bcp47 === 'de' ? 'Deutsch' : 'Japanisch' })),
    }),
  }
  return { appContext: { state: { playerApp: { getAPI: () => ({ videoPlayer }) } } } }
}

/** Die Antworten des Workers: Meldungen landen in `posts`, Abzüge in `abzuege` (`alt`: kennt sie nicht), der Stand nennt die Aufträge `ziele`. */
const workerFetch = ({ posts, ziele, abzuege, worker }) => async (url, opt) => {
  if (opt?.method !== 'POST') return { ok: true, status: 200, json: async () => ({ anbieter: [{ plattform: 'netflix', ziele }] }), text: async () => '' }
  const rumpf = JSON.parse(opt.body)
  if (rumpf.abzug) {
    abzuege.push(rumpf)
    return { ok: worker.art === 'neu', status: worker.art === 'neu' ? 200 : 400, json: async () => (worker.art === 'neu' ? { ok: true, abzug: rumpf.abzug.reihe } : { error: 'unbekannt' }) }
  }
  const teile = rumpf.stapel ?? [rumpf]
  if (String(url).endsWith('/pruefung')) posts.push(...teile)
  return { ok: true, status: 200, json: async () => ({ ergebnisse: teile.map(() => ({ ok: true })) }) }
}

/**
 * Die Staffelauswahl: Ein Klick auf einen Eintrag ändert sofort die Beschriftung und `verzug` ms später die Folgentitel auf der
 * Seite (`sichtbar`: Menütext → Titel; ohne Angabe bleibt die Seite leer). `starr`: Die Beschriftung bleibt stehen. `gewaehlt`
 * sammelt die Klicks. `feld`: Was das Auswahlfeld nach der Wahl eines Eintrags zeigt (ohne Angabe sein Text ohne Folgenzahl).
 * `rahmen`: Text, der unabhängig von der Auswahl auf der Seite steht (der Serientitel).
 */
function auswahlBauen(dokument, uhr, { kopf, eintraege, sichtbar = {}, verzug = 0, starr = false, gewaehlt = [], feld, rahmen = [] }) {
  const ohneZahl = (text) => text.replace(/\s*\(\d+ Folgen\)$/, '')
  const titel = (text) => [...rahmen, ...(sichtbar[eintraege.find((e) => ohneZahl(e) === ohneZahl(text))] ?? [])].join('\n')
  const knopf = { textContent: kopf, getAttribute: () => 'false', click() {} }
  dokument.body.innerText = titel(kopf)
  const klick = (text) => {
    gewaehlt.push(text)
    if (!starr) knopf.textContent = (feld ?? ohneZahl)(text)
    uhr.griffe.setTimeout(() => (dokument.body.innerText = titel(text)), verzug)
  }
  const original = dokument.querySelector.bind(dokument)
  dokument.querySelector = (sel) => (/dropdown-toggle/.test(sel) ? knopf : original(sel))
  dokument.querySelectorAll = (sel) => (/dropdown-menu/.test(sel) ? eintraege.map((textContent) => ({ textContent, click: () => klick(textContent) })) : [])
}

/** `<html>`, wie beide Welten es sehen: `dataset` und Klassen sind dasselbe Objekt. */
function seiteBauen(dokument, hoerer) {
  dokument.hidden = false
  dokument.addEventListener = hoerer.an
}

/** Die Seitenwelt mit `leser.js`; `senden` stellt ihre Nachrichten beiden Welten zu. */
function seitenweltBauen({ dokument, ort, uhr, ton, sessionStorage, hoerer, senden }) {
  class Antwort {}
  Antwort.prototype.json = async () => ({})
  Antwort.prototype.text = async () => ''
  class Anfrage {
    get responseText() {
      return ''
    }
  }
  const welt = {
    document: dokument,
    location: ort,
    sessionStorage,
    console,
    URLSearchParams,
    Response: Antwort,
    XMLHttpRequest: Anfrage,
    fetch: async () => new Antwort(),
    ...uhr.griffe,
    addEventListener: hoerer.an,
    removeEventListener() {},
    postMessage: senden,
    netflix: player(ort, uhr, ton),
  }
  welt.window = welt.globalThis = welt
  const kontext = vm.createContext(welt)
  ladeSkripte(kontext, skripteBis('leser.js'))
  return kontext
}

/** `Date` der Seite: ohne Argument die falsche Uhr. */
const falschesDatum = (uhr) =>
  class extends Date {
    constructor(...a) {
      super(...(a.length ? a : [uhr.jetzt()]))
    }
    static now() {
      return uhr.jetzt()
    }
  }

class Seitenereignis {
  constructor(type) {
    this.type = type
  }
}

/* Die Laufausgaben der Erweiterung gehören nicht in die Testausgabe; Fehler bleiben sichtbar. */
const nichts = () => {}
const STILL = { ...console, ...Object.fromEntries(['log', 'info', 'warn', 'table', 'groupCollapsed', 'groupEnd'].map((n) => [n, nichts])) }

/**
 * Baut die Seite. `reihe`: Kennung der Titelseite, `titel`: ihr Eintrag der Prüfliste, `ton`: `{ Kennung: ['de', 'ja'] }`,
 * `menue`: Staffelauswahl (`auswahlBauen`), `umleitung`: `{ '/watch/1': '/watch/2' }` (Netflix öffnet eine andere Folge). Zurück kommt der Griff: `run` (Ausdruck in der Isolated World), `vergehen`, `verdecken`, `posts`
 * (jede Meldung an den Worker), `gesendet` (Zeitpunkte der `ak-spuren`-Nachrichten), `leserStumm` (Nachrichten verschlucken).
 */
async function zweiWelten({ reihe, titel, ton, menue = null, umleitung = {} }) {
  const uhr = falscheUhr()
  const { umgebung } = baueUmgebung(`/title/${reihe}`)
  const ort = umgebung.location
  ort.seit = uhr.jetzt()
  const merker = new Map()
  const sessionStorage = { getItem: (s) => merker.get(s) ?? null, setItem: (s, w) => merker.set(s, String(w)), removeItem: (s) => merker.delete(s) }
  const [seitenHoerer, dokumentHoerer, leserHoerer] = [hoererListe(), hoererListe(), hoererListe()]
  seiteBauen(umgebung.document, dokumentHoerer)
  if (menue) auswahlBauen(umgebung.document, uhr, menue)
  const griff = { posts: [], ziele: [], abzuege: [], worker: { art: 'neu' }, gesendet: [], leserStumm: false, merker, ort, dokument: umgebung.document }
  let leser = null
  const senden = (data) => {
    const vomLeser = data?.marke === 'ak-spuren'
    if (vomLeser) griff.gesendet.push(uhr.jetzt())
    if (vomLeser && griff.leserStumm) return
    uhr.griffe.setTimeout(() => {
      /* `window` im Kontext, nicht das Sandkasten-Objekt: nur damit stimmt `e.source === window` der Skripte. */
      seitenHoerer.rufe('message', { source: vm.runInContext('window', kontext), data })
      leserHoerer.rufe('message', { source: vm.runInContext('window', leser), data })
    }, 0)
  }
  Object.assign(umgebung, {
    sessionStorage,
    Date: falschesDatum(uhr),
    console: STILL,
    ...uhr.griffe,
    addEventListener: seitenHoerer.an,
    postMessage: senden,
    fetch: workerFetch(griff),
    PopStateEvent: Seitenereignis,
  })
  umgebung.dispatchEvent = (e) => {
    seitenHoerer.rufe(e.type, e)
    leserHoerer.rufe(e.type, e)
    return true
  }
  umgebung.history = {
    pushState(_zustand, _titel, pfad) {
      ort.pathname = umleitung[pfad] ?? pfad
      ort.seit = uhr.jetzt()
    },
  }
  const kontext = vm.createContext(umgebung)
  leser = seitenweltBauen({ dokument: umgebung.document, ort, uhr, ton, sessionStorage, hoerer: leserHoerer, senden })
  const skripte = skripteBis('melder.js')
  ladeSkripte(kontext, skripte.filter((d) => d !== 'melder.js'))
  umgebung.AK_OFFENE_TITEL = { [reihe]: titel }
  ladeSkripte(kontext, skripteBis('netflix-protokoll.js').slice(skripte.indexOf('melder.js')))
  await uhr.vergehen(1500)
  return Object.assign(griff, {
    run: (code) => vm.runInContext(code, kontext),
    vergehen: uhr.vergehen,
    jetzt: uhr.jetzt,
    umgebung,
    verdecken(verdeckt) {
      umgebung.document.hidden = verdeckt
      dokumentHoerer.rufe('visibilitychange', {})
    },
  })
}

module.exports = { zweiWelten, LADEZEIT_MS }
