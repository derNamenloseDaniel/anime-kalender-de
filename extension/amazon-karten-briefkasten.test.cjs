/**
 * Gewählte Karten bleiben erledigt (Daniel 06.12.2026; Prüfer-Befund zu PR 6156), durch das ganze `amazon.js` im Sandkasten.
 *
 * Die Zählantwort des Workers (`gemeldeteKarten`) läuft durch die echte `briefkastenHolen()` in `briefkastenKarten` und von dort
 * in die Prüfliste. Fehlt die Zuweisung `briefkastenKarten = lesung.karten`, stehen die am Vortag gemeldeten Karten nach dem
 * nächsten Prüfstand wieder offen; die Leser-Tests (`amazon-auswahl-liste`) bleiben dann grün, dieser nicht.
 * Rahmen wie `amazon-auswahl-frisch.test.cjs`. Aufruf: `node --require ./extension/test-kontext.cjs extension/amazon-karten-briefkasten.test.cjs`
 */
const { lies, element, sandkasten, durchlaufen, laufen } = require('./test-kulisse-amazon.cjs')
const { amazonQuellen } = require('./test-lader.cjs')

const FIXTURE = lies('prime-fassungen.fixture.json')
const SUCHE = 'https://www.amazon.de/s?k=Fischen+Impossible&i=instant-video'
const SELBST = '/gp/video/detail/B01MSMV5MA'
const JETZT = 1_800_000_000_000
const QUELLEN = ['box.js', 'titel-bindung.js', 'melde-sperre.js', 'prime-stand.js', 'prime-stand-ziele.js', 'prime-durchgang-suche.js', 'prime-region.js', 'prime-seitentitel.js', 'prime-fassungen.js', 'prime-listen-zeilen.js', 'prime-briefkasten.js', 'prime-seiten-lage.js', 'prime-titel-abgleich.js', 'prime-titelseite.js', ...amazonQuellen()].map(lies)

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Alle Nachkommen eines Elements, in Baumreihenfolge. */
const nachkommen = (e) => (e?.kinder ?? []).flatMap((k) => [k, ...nachkommen(k)])
const mitKlasse = (wurzeln, klasse) => wurzeln.flatMap((w) => [w, ...nachkommen(w)]).filter((e) => String(e.className ?? '').split(/\s+/).includes(klasse))
const texte = (wurzeln) => wurzeln.flatMap((w) => [w, ...nachkommen(w)]).map((e) => e.textContent).filter(Boolean)

/** Wie Chrome: nur die verlangten Schlüssel (sonst überlebt ein falscher Schlüssel im Code). */
function chromeLokalSpeicher(lokal) {
  return {
    get: (verlangt) => {
      const alle = { amazonErledigt: {}, amazonSuche: {}, ...lokal }
      const namen = typeof verlangt === 'string' ? [verlangt] : Array.isArray(verlangt) ? verlangt : Object.keys(verlangt ?? alle)
      return Promise.resolve(Object.fromEntries(namen.filter((n) => n in alle).map((n) => [n, alle[n]])))
    },
    set: (werte) => {
      Object.assign(lokal, werte)
      return Promise.resolve()
    },
  }
}

/** Antwortet auf POSTs mit leerem Erfolg (und merkt sie in `posts`), auf alles andere mit der alten Briefkasten-Antwort. */
function fetchAttrappe(alt, posts) {
  return (u, opt) => {
    if (opt?.method === 'POST') {
      posts.push(JSON.parse(opt.body))
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
    }
    const antwort = String(u).includes('prime-suche.json') || String(u).includes('stand=1') ? {} : { imBriefkasten: {}, adressen: [], gemeldet: [], gemeldeteSuchen: [], ...alt }
    return Promise.resolve({ ok: true, json: () => Promise.resolve(antwort) })
  }
}

/** `Date` mit fester, von Hand vorstellbarer Zeit. */
function festeUhr(uhr) {
  return class extends Date {
    constructor(...a) {
      if (a.length) super(...a)
      else super(uhr.jetzt)
    }
    static now() {
      return uhr.jetzt
    }
  }
}

/**
 * Lädt `amazon.js` auf der Titelseite eines Suchauftrags. `lokal` ist der Speicher der Erweiterung (wird von der Seite
 * beschrieben und kann in einen zweiten Aufruf gereicht werden), `alt` die Antwort des Briefkastens (veränderlich).
 */
function lade({ lokal = {}, alt = {}, uhr = { jetzt: JETZT }, suche = { [SUCHE]: { titel: 'Fischen Impossible', id: 1, folgen: 1 } }, auftrag = { titel: 'Fischen Impossible', id: 1, suchUrl: SUCHE, zeit: JETZT, folgen: 1 } } = {}) {
  const angehaengt = []
  const posts = []
  const speicher = auftrag ? { 'ak-prime-suchauftrag': JSON.stringify(auftrag) } : {}
  const fenster = { addEventListener() {}, location: { pathname: SELBST, search: '' } }
  const k = sandkasten({ speicher, chromeLokal: chromeLokalSpeicher(lokal), fetch: fetchAttrappe(alt, posts) })
  k.chrome.storage.sync = { get: () => Promise.resolve({ token: 'T' }), set: () => Promise.resolve() }
  k.Date = festeUhr(uhr)
  const neu = () => {
    const e = element()
    e.classList.add = (c) => {
      e.className += ` ${c}`
    }
    e.querySelectorAll = (wahl) => (String(wahl).includes('input:checked') ? nachkommen(e).filter((x) => x.type === 'checkbox' && x.checked) : [])
    return e
  }
  const dokument = {
    documentElement: { innerHTML: '<html></html>', classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild(e) { angehaengt.push(e); return e } },
    body: { ...neu(), appendChild(e) { angehaengt.push(e); return e } },
    title: 'Amazon.de',
    createElement: neu,
    createTextNode: (t) => ({ textContent: t }),
    getElementById: (id) => (id === 'dv-web-page-hydration-data' ? { textContent: FIXTURE } : null),
    querySelector: (sel) => (sel === '.ak-amazon-suchhinweis' ? angehaengt.find((e) => String(e.className).includes('ak-amazon-suchhinweis')) ?? null : null),
    querySelectorAll: () => [],
    addEventListener() {},
    head: element(),
  }
  Object.assign(k, {
    AK_PRIME_SUCHE: suche,
    location: { pathname: SELBST, search: '', href: 'https://www.amazon.de' + SELBST },
    document: dokument,
    window: fenster,
  })
  fenster.document = dokument
  /* Die Menge der eigenen Meldungen gehört `amazon.js`; sie wird beim Start durchgereicht und hier abgegriffen. */
  const bis = QUELLEN.findIndex((q) => q.includes('globalThis.akPrimeSeitenStarten = '))
  laufen(QUELLEN.slice(0, bis + 1), k)
  let selbst = null
  const echt = k.akPrimeSeitenStarten
  k.akPrimeSeitenStarten = (...a) => {
    selbst = a[0]
    return echt(...a)
  }
  const { absturz } = laufen(QUELLEN.slice(bis + 1), k)
  const bericht = () => fenster.AK.bericht()
  const lage = () => bericht().erwartungsLage
  const knopf = () => mitKlasse(angehaengt, 'ak-amazon-uebersicht')[0]
  const oeffnen = () => knopf().hoerer.click()
  const dialogTexte = () => texte(mitKlasse(angehaengt, 'ak-dialog'))
  return { k, absturz, angehaengt, bericht, lage, lokal, posts, uhr, knopf, oeffnen, dialogTexte, selbstGemeldet: (kennung) => selbst.add(kennung) }
}

const warte = async (w) => {
  await durchlaufen()
  w.k.takt()
  await durchlaufen()
}

const KARTEN = ['B01MSMV5MA', 'B01HRLV328']
const ERWARTUNG = { erwartungen: { [SUCHE]: KARTEN }, gemeldeteSeiten: [] }

async function haupt() {
  console.log('Gewählte Karten aus dem Briefkasten: Meldung > Übernahme > neuer Prüfstand, durch briefkastenHolen in amazon.js\n')

  /* Kontrolle: der Zustand, den Daniel am 06.12. sah. Die Karten stehen in den Erwartungen, gemeldeteSeiten kennt sie nicht mehr. */
  const alt = lade({ alt: ERWARTUNG })
  pruefe('Lauf ohne Absturz', !alt.absturz, alt.absturz?.message)
  await warte(alt)
  pruefe('Kontrolle (Worker ohne gemeldeteKarten): beide Karten offen', /2 gewählte Treffer offen/.test(alt.knopf().textContent), alt.knopf().textContent)

  /* Der Worker führt die Karten in gemeldeteKarten: gemeldet, übernommen, neuer Prüfstand, trotzdem erledigt. */
  const neu = lade({ alt: { ...ERWARTUNG, gemeldeteKarten: KARTEN } })
  await warte(neu)
  pruefe('mit gemeldeteKarten: der Knopf nennt keine offene Karte', neu.knopf() && !/gewählte Treffer offen/.test(neu.knopf().textContent), neu.knopf()?.textContent)
  neu.oeffnen()
  await warte(neu)
  const t = neu.dialogTexte()
  pruefe('die Prüfliste führt beide Karten als erledigt', t.some((x) => /^Gewählte Treffer: (2 erledigt, keine offen|0 offen, 2 erledigt)$/.test(x)), t.slice(0, 8))
  pruefe('der Listenkopf sagt nicht „gewählte Treffer zu prüfen“', !t.some((x) => /gewählte Treffer zu prüfen/.test(x)), t.slice(0, 6))

  /* Nur eine der beiden Karten gemeldet: die andere bleibt offen. */
  const halb = lade({ alt: { ...ERWARTUNG, gemeldeteKarten: [KARTEN[0]] } })
  await warte(halb)
  pruefe('eine von zwei Karten in gemeldeteKarten: eine bleibt offen', /1 gewählte Treffer offen/.test(halb.knopf().textContent), halb.knopf().textContent)

  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) rot.`)
    process.exit(1)
  }
  console.log('\nGewählte Karten bleiben aus dem Briefkasten erledigt: alle Zusicherungen erfüllt.')
}

haupt().catch((e) => {
  console.error(e)
  process.exit(1)
})
