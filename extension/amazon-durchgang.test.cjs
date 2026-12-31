/**
 * Der Prime-Durchgang (25.09.2026) im Sandkasten: derselbe Code wie in `amazon.js`, die Umgebung
 * nachgebaut — Meldeknopf, Frames, Prüfliste, Tab-Speicher, Uhr.
 *
 * Zwei Teile, wie im Code: die **Steuerung** auf der sichtbaren Seite (öffnet Frames, führt den
 * Plan) und der **Automat** im Frame (wartet auf den Knopf, klickt, meldet das Ergebnis zurück).
 *
 * Gespielt wird Naruto, wie Daniel es vorgelegt hat: Die Prüfliste führt Staffel 9
 * (B07VP6VPVR), die Seite nennt neun Staffeln mit eigener ASIN (gemessen am 25.09.2026).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const { amazonQuelltext } = require('./test-lader.cjs')

const quelle = amazonQuelltext()
const von = quelle.indexOf('  // --- Durchgang über die Prüfliste')
const bis = quelle.indexOf('  function primeTakt()')
/*
  **Der Zustand des Durchgangs steht seit dem 28.09.2026 oben im Modul**, nicht mehr im Block:
  Der `message`-Hörer liest `IM_FRAME` und `primeFrames`, und ein `message`-Ereignis konnte
  eintreffen, bevor die `const`-Zeile erreicht war (`ReferenceError: Cannot access
  'primeFrames' before initialization`, Prime-Startseite). Für den Sandkasten wird der Block
  deshalb vorne angestellt — sonst prüft er einen Zustand, den es so nicht gibt.
*/
const zustandsBlock = (() => {
  const a = quelle.indexOf('  const PRIME_LAUF = ')
  const b = quelle.indexOf('  const primeFrames = new Map()')
  return a < 0 || b < 0 ? '' : quelle.slice(a, b + '  const primeFrames = new Map()'.length)
})()
/* Die Hilfen aus `prime-titelseite.js` laden laut Manifest vor `amazon.js` — hier vor dem Block. */
const hilfen = ['durchgang-ende.js', 'prime-titelseite.js', 'prime-durchgang-suche.js', 'prime-titel-abgleich.js', 'prime-staffel-treffer.js']
  .map((d) => readFileSync(__dirname + '/' + d, 'utf8'))
  .join(String.fromCharCode(10)) + '\nvar staffelImTitel = globalThis.akPrimeTitelAbgleich.staffelImTitel\n'
const gtiSprungAttrappe = 'var gtiSprungMerken = () => {}\n' // in amazon.js weit oben; die Gti-Prüfung unten ersetzt sie
const block = hilfen + '\n' + gtiSprungAttrappe + zustandsBlock + '\n' + quelle.slice(von, bis)
/** Der Endbericht als Text, wie ihn der gemeinsame Endkasten zeigt (`durchgang-ende.js`). */
const endeText = (kx, ende) => kx.akDurchgangEndeText(kx.akPrimeEndeDaten(ende))

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('Prime-Durchgang im Sandkasten\n')
pruefe('Block in amazon.js gefunden', von > 0 && bis > von)
pruefe('Zustandsblock in amazon.js gefunden', zustandsBlock.length > 0)
/*
  **Die Klasse, die den 28.09.2026 ausgelöst hat:** Ein `const` weiter unten, das ein Hörer
  schon vorher liest. Die Zusicherung hält die Reihenfolge fest — sie ist der Grund, warum der
  Zustand nicht zurück in den Block wandern darf.
*/
{
  const zeilen = quelle.split('\n')
  const zeileZustand = zeilen.findIndex((z) => z.includes('const primeFrames = new Map()')) + 1
  const zeileHoerer = zeilen.findIndex((z) => z.includes("window.addEventListener('message'")) + 1
  const zeileFrameHinweis = zeilen.findIndex((z) => z.includes('ak-prime-frame')) + 1
  pruefe(
    'der Zustand steht vor dem message-Hörer (sonst „Cannot access … before initialization")',
    zeileZustand > 0 && zeileHoerer > 0 && zeileZustand < zeileHoerer && zeileZustand < zeileFrameHinweis,
    `${zeileZustand} vor ${zeileHoerer}/${zeileFrameHinweis}`,
  )
}

const NARUTO = ['B0CWDYLZ1S', 'B0F3SHHVC2', 'B0DX7JQY9R', 'B0FBJWV6MJ', 'B0DX1XQ1W1', 'B0F5J96BX2', 'B0F9Z35RH6', 'B0FBKHYWCF', 'B07VP6VPVR']
const STAFFELN = NARUTO.map((kennung, i) => ({ kennung, nummer: i + 1 }))

function neuerSpeicher() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  }
}

/** Das Dokument des Sandkastens: Frames sind Elemente mit Fenster, `remove()` merkt sich das Entfernen. */
function dokumentAttrappe(w) {
  const frame = () => ({ style: {}, setAttribute() {}, contentWindow: {}, entfernt: false, remove() { this.entfernt = true } })
  return { createElement: frame, body: { appendChild: (el) => w.frames.push(el) } }
}

/** Die Vorgaben des Sandkastens: Uhr, Speicher, Seite und Listen, die `amazon.js` aus dem Block erwartet. */
function kontextVorgaben(w, fenster, speicher, suchen) {
  return {
    Date: class extends Date {
      static now() {
        return w.uhr
      }
    },
    JSON,
    String,
    Boolean,
    Number,
    Object,
    /* Uhr des Sandkastens: `w.vergehen(ms)` lässt fällige Timer laufen. */
    setTimeout: (fn, ms) => {
      w.timer.set(++w.timerNr, { fn, faellig: w.uhr + ms })
      return w.timerNr
    },
    clearTimeout: (nr) => w.timer.delete(nr),
    window: fenster,
    sessionStorage: speicher,
    liste: {
      B07VP6VPVR: { titel: 'Naruto', url: 'https://www.amazon.de/gp/video/detail/B07VP6VPVR' },
      B07FB4D9KM: { titel: 'Yu-Gi-Oh!', url: 'https://www.amazon.de/gp/video/detail/B07FB4D9KM' },
      SUCHE: { titel: 'Anonymous Noise', url: 'https://www.amazon.de/s?k=Anonymous+Noise&i=instant-video' },
    },
    fertig: () => false,
    standZiele: null,
    speicherLesen: async () => ({}),
    speicherSchreiben: async () => {},
    listenId: 'B07VP6VPVR',
    kennungAus: (url) => /\/detail\/([A-Z0-9]+)/.exec(url)?.[1] ?? null,
    gesehen: { seite: { staffeln: STAFFELN } },
    knopf: { textContent: '', style: { display: '' }, disabled: false, isConnected: true, click: () => w.geklickt++ },
    sendetGerade: false,
    meldeSperre: { gesperrt: () => w.gesperrt === true },
    letzteMeldung: null,
    verbindungLebt: () => true,
    asin: () => 'B07VP6VPVR',
    location: { origin: 'https://www.amazon.de', reload: () => w.neugeladen++ },
    document: dokumentAttrappe(w),
    notiere: () => {},
    suchliste: suchen,
    suchauftragMerken: (a) => w.gemerkt.push(a),
    suchOffen: () => Object.keys(suchen),
    dialog: null,
    dialogUmschalten: () => {},
    uebersichtZeichnen: () => w.gezeichnet++,
    frischGemeldet: new Set(),
    briefkastenHolen: () => {
      w.briefkasten++
      return Promise.resolve()
    },
    letzteSignatur: null,
  }
}

/** Eine Sandkasten-Welt. `imFrame` wählt, welche Seite gespielt wird. */
function welt({ imFrame = false, speicher = neuerSpeicher(), suchen = {}, auswahl = {} } = {}) {
  const w = { uhr: 1_000_000, geklickt: 0, neugeladen: 0, frames: [], gepostet: [], briefkasten: 0, gezeichnet: 0, gemerkt: [], hoerer: {}, timer: new Map(), timerNr: 0 }
  const fenster = {}
  fenster.top = imFrame ? {} : fenster
  fenster.parent = { postMessage: (d) => w.gepostet.push(d) }
  fenster.addEventListener = (art, fn) => (w.hoerer[art] ??= []).push(fn)
  const kontext = kontextVorgaben(w, fenster, speicher, suchen)
  vm.createContext(kontext)
  kontext.selbstGemeldeteSeiten = new Set()
  kontext.auswahlKopf = (u) => suchen[u] ?? null
  kontext.erwartungZu = (u) => auswahl[u] ?? null
  w.gespeichert = []
  kontext.auswahlSpeichern = (a, kennungen) => {
    w.gespeichert.push({ suchUrl: a.suchUrl, titel: a.titel, kennungen })
    auswahl[a.suchUrl] = kennungen
    return Promise.resolve(true)
  }
  kontext.auswahlZeilen = () => kontext.akPrimeAuswahlZeilen(auswahl, kontext.auswahlKopf, (k) => kontext.selbstGemeldeteSeiten.has(k))
  kontext.kartenOffen = () => kontext.auswahlZeilen().filter((z) => !z.gemeldet).length
  vm.runInContext(readFileSync(__dirname + '/prime-region.js', 'utf8'), kontext)
  vm.runInContext(readFileSync(__dirname + '/prime-stand.js', 'utf8'), kontext)
  vm.runInContext(block, kontext)
  w.kontext = kontext
  w.lauf = () => vm.runInContext('primeLaufLesen()', kontext)
  w.ende = () => vm.runInContext('primeLaufEndeLesen()', kontext)
  w.offen = () => w.frames.filter((f) => !f.entfernt)
  w.vergehen = (ms) => {
    w.uhr += ms
    for (const [nr, t] of [...w.timer]) if (t.faellig <= w.uhr) { w.timer.delete(nr); t.fn() }
  }
  /** Ein Frame meldet sein Ergebnis — so, wie `frameFertig()` es schickt. */
  w.ergebnis = (el, daten) => {
    kontext.__el = el
    kontext.__daten = { ok: true, grund: 'gemeldet', gesendet: true, staffeln: [], ...daten }
    vm.runInContext('primeFrameErgebnis(__el, __daten)', kontext)
  }
  w.takt = (ms = 500) => {
    w.uhr += ms
    vm.runInContext(imFrame ? 'frameSchritt()' : 'primeKoordinieren()', kontext)
  }
  /** Knopf zeigt `text` für `ms`, der Frame-Takt läuft alle 500 ms. */
  w.zeige = (text, ms, sichtbar = true) => {
    kontext.knopf.textContent = text
    kontext.knopf.style.display = sichtbar ? '' : 'none'
    for (let t = 0; t <= ms; t += 500) w.takt(t ? 500 : 0)
  }
  return w
}

const kennung = (el) => /detail\/([A-Z0-9]+)/.exec(el.src)?.[1]

/* ---- Steuerung ---- */
{
  const w = welt()
  const k = w.kontext
  /* Hier geht es um die Staffeln eines Titels; Yu-Gi-Oh! kommt erst auf die Liste, wenn Naruto fast durch ist (nebeneinander: eigener Block unten). */
  const yugioh = k.liste.B07FB4D9KM
  delete k.liste.B07FB4D9KM
  pruefe('Start auf Naruto S9: der Lauf beginnt mit diesem Titel', vm.runInContext('primeLaufStarten()', k) === true && w.lauf().titel === 'B07VP6VPVR')
  pruefe('bis die Staffelliste da ist: genau ein Frame, die Staffel der Liste', w.offen().length === 1 && kennung(w.offen()[0]) === 'B07VP6VPVR', w.offen().map(kennung))
  pruefe('der Frame trägt unseren Namen und spielt nichts ab', w.offen()[0].name === 'ak-durchgang' && /autoplay 'none'/.test(w.offen()[0].allow))

  /* Die Antwort kommt als `message` an, wie `frameFertig()` sie schickt — nur vom eigenen Frame und eigenen Ursprung. */
  const hoerer = vm.runInContext('primeHoerer', k)
  const antwort = (origin, source) => ({ data: { marke: 'ak-prime-frame', ok: true, grund: 'gemeldet', gesendet: true, hier: 'B07VP6VPVR', staffeln: STAFFELN }, origin, source })
  hoerer(antwort('https://fremd.example', w.offen()[0].contentWindow))
  pruefe('Hörer: eine Antwort von fremdem Ursprung zählt nicht', w.lauf().seiten === 0 && w.offen().length === 1)
  hoerer(antwort('https://www.amazon.de', {}))
  pruefe('Hörer: eine Antwort eines fremden Fensters zählt nicht', w.lauf().seiten === 0 && w.offen().length === 1)
  hoerer(antwort('https://www.amazon.de', w.offen()[0].contentWindow))
  pruefe('Hörer: die Antwort des eigenen Frames zählt als Seite', w.lauf().seiten === 1)
  pruefe('mit der Staffelliste: drei Frames gleichzeitig, Staffel 1–3', w.offen().map(kennung).join() === NARUTO.slice(0, 3).join(), w.offen().map(kennung))
  pruefe('der Plan hält die übrigen fünf', w.lauf().plan.length === 5, w.lauf().plan)

  w.ergebnis(w.offen()[1], { ok: false, grund: 'Knopf blieb bei: Staffel wechselt — einen Moment' })
  pruefe('ein Fehlschlag wird mit Staffelnummer übersprungen', w.lauf().uebersprungen.join() === `Naruto · Staffel 2 – Knopf blieb bei: Staffel wechselt — einen Moment → https://www.amazon.de/gp/video/detail/${NARUTO[1]}`, w.lauf().uebersprungen)
  pruefe('… und sofort rückt die nächste Staffel nach', w.offen().length === 3 && w.offen().map(kennung).includes(NARUTO[3]))

  /* Ein Frame, der nie antwortet: nach 90 s entfernt. */
  const stumm = w.offen()[0]
  w.takt(91_000)
  pruefe('stumme Frames fliegen nach 90 s raus (hier alle drei, sie starteten zugleich)', stumm.entfernt && w.lauf().uebersprungen.length === 4, w.lauf().uebersprungen)

  while (w.offen().length + w.lauf().plan.length > 1) w.ergebnis(w.offen()[0], {})
  k.liste.B07FB4D9KM = yugioh
  w.ergebnis(w.offen()[0], {})
  pruefe('nach der letzten Naruto-Staffel: nächster Titel mit Titelseite, ein Frame', w.lauf().titel === 'B07FB4D9KM' && w.offen().length === 1 && kennung(w.offen()[0]) === 'B07FB4D9KM')
  pruefe('Naruto gilt im Lauf als fertig', w.lauf().fertig.includes('B07VP6VPVR'))
  pruefe('der Knopf kennt den Fortschritt: 1 Titel mit Titelseite beim Start, 5 Seiten gemeldet (26.09.2026)', w.lauf().titelGesamt === 1 && w.lauf().seiten === 5, w.lauf())
  pruefe('… und wird nach jeder Seite neu gezeichnet', w.gezeichnet >= 9, w.gezeichnet)
  pruefe('eine Frame-Meldung gilt auf der sichtbaren Seite sofort als gemeldet — der Worker-Stand hinkt eine Minute nach (26.09.2026)', k.frischGemeldet.has('https://www.amazon.de/gp/video/detail/B07VP6VPVR'), [...k.frischGemeldet])

  w.ergebnis(w.offen()[0], { hier: 'B07FB4D9KM', staffeln: [] })
  pruefe('Titel ohne Staffelliste: eine Seite, dann Ende', w.lauf() === null)
  const ende = w.ende()
  pruefe('ohne Suchaufträge endet der Lauf mit „nichts mehr offen"', ende?.grund === 'nichts mehr offen', ende)
  pruefe('das Ende nennt die übersprungenen Staffeln; die Zahl der Suchen wird erst beim Anzeigen gerechnet, nicht beim Beenden gemerkt (Daniel, 20.11.2026: „1 Suche offen“ sprang beim Navigieren auf 0)', ende?.uebersprungen?.length === 4 && !('suchen' in ende), ende)
  pruefe('… und die Anzeige rechnet sie aus dem Stand von jetzt', readFileSync(__dirname + '/prime-listen-zeilen.js', 'utf8').includes('akPrimeEndeDaten({ ...ende, suchen: suchOffen().length })'))
  pruefe('am Ende holt die Seite den Briefkasten neu — sonst „nur auf diesem Rechner“ (26.09.2026)', w.briefkasten === 1, w.briefkasten)
  pruefe('Nachabruf: vor Ablauf von 5 s kein zweiter Abruf', (w.vergehen(4_999), w.briefkasten === 1), w.briefkasten)
  w.vergehen(5_001)
  pruefe('Nachabruf: nach höchstens 10 s genau ein zweiter Abruf (späte Meldungen, Higurashi 19.11.2026)', w.briefkasten === 2, w.briefkasten)
  w.vergehen(60_000)
  pruefe('Nachabruf: danach kein Polling', w.briefkasten === 2 && w.timer.size === 0, [w.briefkasten, w.timer.size])
  vm.runInContext('primeBriefkastenNachholen()', k)
  w.hoerer.pagehide.forEach((fn) => fn())
  w.vergehen(60_000)
  pruefe('Nachabruf: beim Verlassen der Seite wird der Timer geräumt, kein Abruf', w.briefkasten === 2, w.briefkasten)
  pruefe('insgesamt geöffnet: 9 Naruto-Seiten + 1 Yu-Gi-Oh!, keine doppelt', w.frames.length === 10 && new Set(w.frames.map(kennung)).size === 10, w.frames.map(kennung))
}

{
  /* Die sichtbare Seite wird neu geladen: ihre Frames sind weg, der Lauf nicht. */
  const speicher = neuerSpeicher()
  const a = welt({ speicher })
  vm.runInContext('primeLaufStarten()', a.kontext)
  a.ergebnis(a.offen()[0], { hier: 'B07VP6VPVR', staffeln: STAFFELN })
  const b = welt({ speicher })
  b.takt()
  pruefe('nach dem Neuladen: drei Seiten öffnen neu', b.offen().length === 3 && b.offen().every((f) => NARUTO.includes(kennung(f))), b.offen().map(kennung))
  const alle = [...b.offen().map(kennung), ...b.lauf().plan, ...b.lauf().neben.flatMap((t) => t.plan)]
  pruefe('… und keine Seite geht verloren: acht Naruto-Staffeln und Yu-Gi-Oh!', alle.length === 9 && new Set(alle).size === 9 && alle.includes('B07FB4D9KM'), b.lauf())
}

{
  const w = welt()
  vm.runInContext('primeLaufStarten()', w.kontext)
  w.ergebnis(w.offen()[0], { ok: false, grund: 'kein Token' })
  pruefe('ohne Token endet der Lauf sofort und schließt alle Frames', w.lauf() === null && w.ende()?.grund === 'kein Token in den Optionen' && !w.offen().length, w.ende())
}

{
  const w = welt()
  w.kontext.listenId = 'irgendwas'
  vm.runInContext('primeLaufStarten()', w.kontext)
  pruefe('Start außerhalb eines Listentitels: erster Titel mit Titelseite, nicht die Suche', kennung(w.offen()[0]) === 'B07VP6VPVR', w.offen().map(kennung))
}

/* ---- Mehrere Titel nebeneinander (30.12.2026) ---- */
{
  const film = (n) => ({ titel: `Film ${n}`, url: `https://www.amazon.de/gp/video/detail/B0FILM000${n}` })
  const adressen = (w) => w.offen().map(kennung).sort().join()
  const start = (liste, extra = {}) => {
    const w = welt(extra)
    w.kontext.liste = liste
    w.kontext.listenId = 'irgendwas'
    vm.runInContext('primeLaufStarten()', w.kontext)
    return w
  }
  const filme = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`B0FILM000${n}`, film(n)]))
  const w = start(filme)
  pruefe('fünf Filme: sofort drei Seiten offen, je Titel eine', w.offen().length === 3 && new Set(w.offen().map(kennung)).size === 3, w.offen().map(kennung))
  const zweiter = w.offen()[1]
  w.ergebnis(zweiter, { hier: kennung(zweiter) })
  pruefe('der mittlere wird fertig: der vierte rückt nach, die anderen laufen weiter', w.offen().length === 3 && w.lauf().fertig.join() === kennung(zweiter), [w.lauf().fertig, w.offen().map(kennung)])
  pruefe('… und gemeldet ist genau dieser Titel', [...w.kontext.frischGemeldet].join() === filme[kennung(zweiter)].url, [...w.kontext.frischGemeldet])
  const gescheitert = w.offen()[2]
  w.ergebnis(gescheitert, { ok: false, grund: 'Knopf blieb bei: x' })
  pruefe('ein Fehlschlag steht unter dem Namen seines Titels', w.lauf().uebersprungen[0]?.startsWith(`${filme[kennung(gescheitert)].titel} – `), w.lauf().uebersprungen)
  let hoechstens = 0
  while (w.lauf()) {
    hoechstens = Math.max(hoechstens, w.offen().length)
    w.ergebnis(w.offen()[0], { hier: kennung(w.offen()[0]) })
  }
  pruefe('nie mehr als drei Seiten, am Ende war jeder Film genau einmal offen', hoechstens === 3 && w.frames.length === 5 && new Set(w.frames.map(kennung)).size === 5 && w.ende().erledigt === 5, [hoechstens, w.frames.map(kennung)])

  /* Serie neben Filmen: Bis die Staffelliste da ist, hat sie eine Seite; danach bekommt sie frei werdende Plätze. */
  const serie = start({ B07VP6VPVR: { titel: 'Naruto', url: 'https://www.amazon.de/gp/video/detail/B07VP6VPVR' }, B0FILM0001: film(1), B0FILM0002: film(2), B0FILM0003: film(3) })
  const seite = (x, k) => x.offen().find((f) => kennung(f) === k)
  const naruto = seite(serie, 'B07VP6VPVR')
  if (naruto) serie.ergebnis(naruto, { hier: 'B07VP6VPVR', staffeln: STAFFELN })
  else while (!seite(serie, 'B07VP6VPVR')) serie.ergebnis(serie.offen()[0], { hier: kennung(serie.offen()[0]) })
  while (serie.lauf()) {
    const f = serie.offen()[0]
    serie.ergebnis(f, { hier: kennung(f), staffeln: kennung(f) === 'B07VP6VPVR' ? STAFFELN : [] })
  }
  pruefe('Serie und Filme gemischt: 9 Staffeln und 3 Filme, jede Seite einmal', serie.frames.length === 12 && new Set(serie.frames.map(kennung)).size === 12, serie.frames.map(kennung))
  pruefe('… alle vier Titel fertig', serie.ende().erledigt === 4 && serie.ende().seiten === 12, serie.ende())

  /* Zwei Einträge derselben Serie laufen nicht gleichzeitig: beide führten dieselben Staffeln und meldeten doppelt. */
  const gleich = start({ B0GLEICH01: { titel: 'Naruto', url: 'https://www.amazon.de/gp/video/detail/B0GLEICH01' }, B0GLEICH02: { titel: 'Naruto', url: 'https://www.amazon.de/gp/video/detail/B0GLEICH02' } })
  pruefe('zwei Einträge gleichen Namens: erst einer', gleich.offen().length === 1, gleich.offen().map(kennung))
  gleich.ergebnis(gleich.offen()[0], { hier: kennung(gleich.offen()[0]) })
  pruefe('… dann der andere', gleich.offen().length === 1 && gleich.lauf().fertig.length === 1, gleich.offen().map(kennung))

  /* Ein Eintrag ohne Namen: Ist seine erste Seite fertig und noch eine Staffel offen, beginnt er nicht von vorn. */
  const namenlos = start({ B0OHNE0001: { url: 'https://www.amazon.de/gp/video/detail/B0OHNE0001' } })
  namenlos.ergebnis(namenlos.offen()[0], { hier: 'B0OHNE0001', staffeln: [{ kennung: 'B0OHNE0002', nummer: 2 }] })
  pruefe('ein laufender Titel ohne Namen beginnt nicht noch einmal', adressen(namenlos) === 'B0OHNE0002', namenlos.offen().map(kennung))

  /* Führen zwei Titel dieselbe Seite, geht sie nie doppelt auf. */
  const plan = start({ B0PLAN0001: { titel: 'Teil A', url: 'https://www.amazon.de/gp/video/detail/B0PLAN0001' } })
  plan.kontext.liste.B0PLAN0005 = { titel: 'Teil B', url: 'https://www.amazon.de/gp/video/detail/B0PLAN0005' }
  plan.ergebnis(plan.offen()[0], { hier: 'B0PLAN0001', staffeln: [2, 3, 4, 5].map((n) => ({ kennung: `B0PLAN000${n}`, nummer: n })) })
  pruefe('die Startseite des zweiten Titels ist eine Staffel des ersten: solange alle Plätze belegt sind, wartet er', adressen(plan) === 'B0PLAN0002,B0PLAN0003,B0PLAN0004' && plan.lauf().neben.length === 0, plan.lauf())
  plan.ergebnis(plan.offen()[0], {})
  pruefe('… auch solange sie offen ist', adressen(plan) === 'B0PLAN0003,B0PLAN0004,B0PLAN0005' && plan.lauf().neben.length === 0, plan.lauf())
  plan.ergebnis(plan.offen()[0], {})
  pruefe('… und bei freiem Platz bleibt sie einmalig offen', adressen(plan) === 'B0PLAN0004,B0PLAN0005', plan.offen().map(kennung))

  /* Der Auftrag einer gti-Adresse hat im Tab-Speicher einen Platz: nie zwei zugleich, andere Titel laufen daneben. */
  const gti = (n) => `amzn1.dv.gti.a42a7992-811d-4616-8b19-e160276b57a${n}`
  const mitGti = start({ [gti(1)]: { titel: 'Antiks', url: `https://watch.amazon.de/detail?gti=${gti(1)}` }, [gti(2)]: { titel: 'Bluey', url: `https://watch.amazon.de/detail?gti=${gti(2)}` }, B0FILM0001: film(1) })
  const gtiOffen = () => mitGti.offen().filter((f) => f.src.includes('gti='))
  pruefe('zwei gti-Titel und ein Film: eine gti-Seite und der Film', mitGti.offen().length === 2 && gtiOffen().length === 1, mitGti.offen().map((f) => f.src))
  mitGti.ergebnis(gtiOffen()[0], { hier: 'B0ZIEL0001' })
  pruefe('… die zweite gti-Seite folgt, sobald die erste fertig ist', gtiOffen().length === 1 && mitGti.lauf().fertig.length === 1 && mitGti.offen().length === 2, mitGti.offen().map((f) => f.src))

  /* Ein Lauf aus der Zeit vor dem Umbau (kein `neben`) läuft nach dem Neuladen der Erweiterung weiter. */
  const speicher = neuerSpeicher()
  const alt = start({ B0FILM0001: film(1) }, { speicher })
  const roh = alt.lauf()
  delete roh.neben
  speicher.setItem('ak-prime-lauf', JSON.stringify(roh))
  const danach = welt({ speicher })
  danach.kontext.liste = { B0FILM0001: film(1), B0FILM0002: film(2) }
  danach.takt()
  pruefe('ein Lauf ohne das Feld für weitere Titel läuft weiter', adressen(danach) === 'B0FILM0001,B0FILM0002', danach.offen().map(kennung))
}

/* ---- Titel unter JustWatchs gti (11.10.2026) ---- */
{
  const GTI = 'amzn1.dv.gti.a42a7992-811d-4616-8b19-e160276b57ad'
  const ZWEITE = 'B0AAAAAAA2'
  const w = welt()
  const k = w.kontext
  k.liste = {
    [GTI]: { titel: 'Antiks', url: `https://watch.amazon.de/detail?gti=${GTI}` },
    SUCHE: { titel: 'Anonymous Noise', url: 'https://www.amazon.de/s?k=Anonymous+Noise&i=instant-video' },
  }
  k.listenId = 'irgendwas'
  const gemerkt = []
  k.gtiSprungMerken = (g) => gemerkt.push(g)
  pruefe('gti-Titel zählen als Titel mit Titelseite, die Suche nicht', vm.runInContext('primeLaufStarten()', k) === true && w.lauf().titelGesamt === 1, w.lauf())
  pruefe('der erste Frame geht über watch.amazon.de/detail?gti=…', w.offen().length === 1 && w.offen()[0].src === `https://watch.amazon.de/detail?gti=${GTI}`, w.offen().map((f) => f.src))
  pruefe('… und merkt sich den Auftrag wie der Klick in der Prüfliste', gemerkt.join() === GTI, gemerkt)
  w.ergebnis(w.offen()[0], { hier: 'B0REDIRECT1', staffeln: [{ kennung: 'B0REDIRECT1', nummer: 1 }, { kennung: ZWEITE, nummer: 2 }] })
  pruefe('weitere Staffeln laufen über ihre ASIN, die Zielseite des ersten Frames nicht doppelt', w.offen().length === 1 && w.offen()[0].src === `https://www.amazon.de/gp/video/detail/${ZWEITE}`, w.offen().map((f) => f.src))
  pruefe('der Auftrag wird nur für den ersten Frame gemerkt', gemerkt.length === 1, gemerkt)
  w.ergebnis(w.offen()[0], {})
  pruefe('danach endet der Lauf: die Suche wird nie geöffnet', w.lauf() === null && w.ende()?.grund === 'nichts mehr offen' && w.frames.length === 2, w.frames.map((f) => f.src))
}

{
  /* Jeder Eintrag der echten Prüfliste hat eine Titelseite oder ist eine Suche — eine dritte Form fiele sonst lautlos heraus. */
  const roh = readFileSync(__dirname + '/offene-amazon.js', 'utf8')
  const huelle = {}
  vm.runInNewContext(roh, huelle)
  const eintraege = Object.values(huelle.AK_OFFENE_AMAZON ?? {})
  const ohne = eintraege.filter((e) => !/\/(?:detail|dp)(?:\/|\?gti=)/.test(e.url) && !/\/s\?k=/.test(e.url))
  pruefe('Prüfliste: jeder Eintrag hat eine Titelseite oder eine Suchadresse', eintraege.length > 0 && ohne.length === 0, ohne.slice(0, 3))
}

/* ---- Verdrahtung ---- */
{
  const manifest = JSON.parse(readFileSync(__dirname + '/manifest.json', 'utf8'))
  const hilfen = manifest.content_scripts.find((c) => c.js.includes('amazon.js')).js
  pruefe('Manifest: prime-titelseite.js lädt vor amazon.js', hilfen.indexOf('prime-titelseite.js') > 0 && hilfen.indexOf('prime-titelseite.js') < hilfen.indexOf('amazon.js'), hilfen)
  const amazon = manifest.content_scripts.filter((c) => c.js.includes('amazon.js') || c.js.includes('amazon-leser.js'))
  pruefe('Manifest: Leser und Melder laufen auch in Frames', amazon.length === 2 && amazon.every((c) => c.all_frames === true))
  const waechter = "window.top && window !== window.top && window.name !== 'ak-durchgang') return"
  pruefe('… aber nur in unseren (Name), nicht in Amazons Werbe-Frames', quelle.includes(waechter) && readFileSync(__dirname + '/amazon-leser.js', 'utf8').includes(waechter))
  /*
    **Hörer und Takt stehen vor dem Warten auf eine Titel-Kennung** (11.10.2026). Die Startseite hat nie eine:
    Das Skript wartete dort fünf Minuten und stieg dann aus, `primeTakt` und der Hörer wurden nie angemeldet,
    und "alle durchgehen" stand ewig auf "Titel 1/116 · 0 Seiten gemeldet". Der Hauptlistener bleibt der
    eine für den Leser (die Sandkästen führen einen Hörer je Art, der letzte gilt) und übergeht die Antwort.
  */
  const zeilen = quelle.split('\n')
  const zeileWarten = zeilen.findIndex((z) => z.includes('id = await new Promise')) + 1
  const zeileHoerer = zeilen.findIndex((z) => z.includes("window.addEventListener('message', primeHoerer)")) + 1
  const zeileTakt = zeilen.findIndex((z) => z.trim().startsWith('if (!IM_FRAME) globalThis.akSichtbareKette(primeTakt, 500,')) + 1
  pruefe('der Durchgangs-Hörer steht vor dem Warten auf die Kennung', zeileHoerer > 0 && zeileHoerer < zeileWarten, `${zeileHoerer} vor ${zeileWarten}`)
  /* Auf der Seite vor dem Warten; im Frame erst hinten, nach der Initialisierung — den Lauf prüft amazon-durchgang-takt.test.cjs. */
  pruefe('der Takt startet auf der Seite vor dem Warten, im Frame erst am Ende des Skripts', zeileTakt > 0 && zeileTakt < zeileWarten && /\n {2}if \(IM_FRAME\) globalThis\.akSichtbareKette\(primeTakt, 500,[^\n]*\n\}\)\(\)/.test(quelle), `${zeileTakt} vor ${zeileWarten}`)
  pruefe('der Hauptlistener übergeht Antwort und Lebenszeichen des Frames', /if \(\/\^ak-prime-frame\/\.test\(String\(e\?\.data\?\.marke \?\? ''\)\)\) return/.test(quelle))
  pruefe('der Bericht nennt „noch nicht angelegt“ statt eines Fehlers, solange die Seite wartet', /before initialization\/\.test\(e\?\.message\)/.test(quelle))
}

/* ---- Automat im Frame ---- */
{
  const w = welt({ imFrame: true })
  const k = w.kontext
  w.zeige('Folgen werden geladen …', 500)
  w.zeige('Staffel wechselt — einen Moment', 500)
  pruefe('Frame: wechselnde Ladezustände, kein Klick', w.geklickt === 0)
  w.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 0)
  pruefe('Frame: „melden" gerade erschienen, noch kein Klick', w.geklickt === 0)
  w.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 1500)
  pruefe('Frame: „melden" steht still, genau ein Klick', w.geklickt === 1)
  k.sendetGerade = true
  w.zeige('sende …', 1000)
  pruefe('Frame: solange gesendet wird, keine Antwort', !w.gepostet.length)
  k.letzteMeldung = { pfad: '/x', ok: true, am: w.uhr }
  k.sendetGerade = false
  w.zeige('trage ein …', 0, false)
  const d = w.gepostet[0]
  pruefe('Frame: der Handler sagt gemeldet, die Antwort geht an die Seite', d?.marke === 'ak-prime-frame' && d.ok === true && d.grund === 'gemeldet', d)
  pruefe('Frame: die Antwort trägt die Staffelliste', d?.staffeln?.length === 9 && d.staffeln[0].kennung === NARUTO[0], d?.staffeln)
  pruefe('Frame: gelungen, also kein Tagebuch in der Antwort', d.tagebuch === undefined, d.tagebuch)
  pruefe('Frame: nach dem Klick und der Meldung trägt die Antwort gesendet: true (04.12.2026)', d.gesendet === true, d)

  /* Ein Klick, dessen Meldung scheitert, ist nicht gesendet. */
  const scheitert = welt({ imFrame: true })
  scheitert.zeige('🇩🇪 Deutsch · 12 Folgen · melden', 1500)
  scheitert.kontext.letzteMeldung = { pfad: '/x', ok: false, am: scheitert.uhr }
  scheitert.zeige('Nicht erreichbar', 0, false)
  pruefe('Frame: gescheiterte Meldung → ok: false, gesendet: false', scheitert.gepostet[0]?.ok === false && scheitert.gepostet[0].gesendet === false, scheitert.gepostet[0])

  /* Eine Seite ohne Angebot („gemeldet ✓“) ist ok, aber nichts wurde gesendet: die Seite darf daraus keine Marke machen. */
  const stumm = welt({ imFrame: true })
  stumm.zeige('gemeldet ✓', 5000)
  pruefe('Frame: „gemeldet ✓“ ohne Angebot endet ok, aber gesendet: false', stumm.gepostet[0]?.ok === true && stumm.gepostet[0].gesendet === false, stumm.gepostet[0])
  pruefe('Frame: kein Klick auf eine gesperrte Seite', stumm.geklickt === 0)

  /* Die Meldesperre hält einen eben gesendeten Befund: Das Angebot bleibt ungeklickt, die Meldung ging aber ab. */
  const gesperrt = welt({ imFrame: true })
  gesperrt.gesperrt = true
  gesperrt.zeige('🇩🇪 Deutsch · 12 Folgen · erneut melden', 1500)
  pruefe('Frame: Meldesperre → ok und gesendet: true, kein zweiter Klick', gesperrt.geklickt === 0 && gesperrt.gepostet[0]?.ok === true && gesperrt.gepostet[0].gesendet === true, gesperrt.gepostet[0])

  /* Die Seite: dieselbe Antwort ohne `gesendet` zählt nicht, setzt keine Marke und steht mit Grund in der Handliste, solange der Worker die Adresse führt. */
  const eltern = welt()
  eltern.kontext.standZiele = new Set(['https://www.amazon.de/gp/video/detail/B07VP6VPVR'])
  vm.runInContext('primeLaufStarten()', eltern.kontext)
  eltern.ergebnis(eltern.offen()[0], { gesendet: false, grund: 'gemeldet ✓', staffeln: [] })
  pruefe('Seite: Antwort ohne Senden zählt nicht als gemeldete Seite', (eltern.lauf()?.seiten ?? 0) === 0, eltern.lauf()?.seiten)
  pruefe('Seite: … und setzt keine Marke frischGemeldet', eltern.kontext.frischGemeldet.size === 0, [...eltern.kontext.frischGemeldet])
  pruefe('Seite: … und der Titel steht mit Grund in der Handliste, solange der Worker ihn führt', /nichts gesendet/.test((eltern.lauf()?.uebersprungen ?? eltern.ende()?.uebersprungen ?? []).join()), eltern.lauf()?.uebersprungen ?? eltern.ende())

  /* Dropdown-Einträge reisen mit Link und Auswahl-Flag, sonst unterscheidet der Lauf Staffeln einer ASIN nicht. */
  const dd = welt({ imFrame: true })
  dd.kontext.gesehen = { seite: { staffeln: [{ kennung: 'B0B6HHFR44', nummer: 5, name: 'Besonders', gewaehlt: true, link: '/gp/video/detail/B0B6HHFR44?ref_=atv_dp_season_select_s5' }] } }
  dd.zeige('x melden', 1500)
  dd.kontext.letzteMeldung = { pfad: '/x', ok: true, am: dd.uhr }
  dd.zeige('trage ein …', 0, false)
  const st = dd.gepostet[0]?.staffeln?.[0]
  pruefe('Frame: die Staffelliste trägt Name, Link und Auswahl', st?.link?.endsWith('_s5') && st.gewaehlt === true && st.name === 'Besonders', dd.gepostet[0])

  const zehn = Array.from({ length: 10 }, (_, i) => `Text ${i}`).reduce((tb, t, i) => dd.kontext.akPrimeTagebuch(tb, t, i), [])
  pruefe('Tagebuch: höchstens die letzten acht Texte', zehn.length === 8 && zehn[0].text === 'Text 2' && zehn[7].text === 'Text 9', zehn.map((x) => x.text))

  /* Scheitert der Frame, nennt er seine letzten Knopftexte mit Zeit. */
  const tb = welt({ imFrame: true })
  tb.zeige('Folgen werden geladen …', 500)
  tb.zeige('Staffel wechselt — einen Moment', 500)
  tb.takt(61_000)
  const fehl = tb.gepostet[0]
  pruefe('Frame: Zeitüberschreitung → Antwort ohne Erfolg', fehl?.ok === false && /Knopf blieb bei/.test(fehl.grund), fehl)
  pruefe('… mit Tagebuch der Knopftexte, in der Reihenfolge und mit Zeit seit Seitenstart', fehl?.tagebuch?.map((x) => x.text).join('|') === 'Folgen werden geladen …|Staffel wechselt — einen Moment' && fehl.tagebuch[1].ms > fehl.tagebuch[0].ms, fehl?.tagebuch)

  w.zeige('trage ein …', 3000, false)
  pruefe('Frame: nur eine Antwort je Seite', w.gepostet.length === 1)
}

{
  const w = welt({ imFrame: true })
  w.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 1500)
  w.zeige('trage ein …', 16_000, false)
  pruefe('Frame: Klick, den der Handler gar nicht beantwortet (echtes Ausbleiben) — nach 15 s als nicht gemeldet', w.gepostet[0]?.ok === false && /keine Rückmeldung/.test(w.gepostet[0].grund), w.gepostet[0])
}

{
  const w = welt({ imFrame: true })
  w.kontext.letzteMeldung = { pfad: '/x', ok: false, am: w.uhr - 5000, abgewiesen: 'alt, vor dem Klick' }
  w.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 1500)
  w.zeige('trage ein …', 16_000, false)
  pruefe('Frame: eine Abweisung von vor dem Klick zählt nicht', /keine Rückmeldung/.test(w.gepostet[0]?.grund ?? ''), w.gepostet[0])
}

/* Bewusster Ausstieg des Klicks: der Grund geht sofort zurück, nicht erst nach 15 s als „keine Rückmeldung“. */
/* Die zweite `zeige`-Zeile ist der Takt, der den Ausstieg liest; ihr Text darf die Sperre „nur der sichtbare Knopf
   spricht“ nicht auslösen. Beide Texte, die der Knopf heute anzeigt, laufen durch: der erste steht in amazon.js, der zweite
   kommt aus akPrimeLeseStand (prime-region.js, mit „für“). */
const regionQuelle = readFileSync(__dirname + '/prime-region.js', 'utf8')
for (const [text, teil, ort] of [
  ['75 von 99 Folgen gelesen — 24 fehlen noch', '} fehlen noch`', quelle],
  ['75 von 99 Folgen gelesen — für „kein Deutsch" fehlen 24', 'Folgen gelesen — für „kein Deutsch" fehlen ${Math.max(0, sollFolgen - geladen - gesperrt)}`', regionQuelle],
]) {
  pruefe(`Frame: der Knopftext steht so im Quelltext (${teil})`, ort.includes(teil))
  const w = welt({ imFrame: true })
  w.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 1500)
  w.kontext.letzteMeldung = { pfad: '/x', ok: false, am: w.uhr, abgewiesen: 'Staffel nicht vollständig gelesen' }
  pruefe(`Frame: vor dem Takt keine Antwort (${text})`, !w.gepostet.length)
  w.zeige(text, 500)
  const d = w.gepostet[0]
  pruefe(`Frame: abgewiesener Klick → sofort „nicht gesendet: <Grund>" (${text})`, d?.ok === false && d.grund === 'nicht gesendet: Staffel nicht vollständig gelesen', d)
  pruefe('Frame: … und ohne 15 s Wartezeit', w.uhr - 1_000_000 < 5000 && !/keine Rückmeldung/.test(d?.grund ?? ''), w.uhr)
}

/* Gesperrte Lage bei sichtbarem „melden“ (mitSperre würde den Klick schlucken): sofort „schon gemeldet“, kein Klick, kein 15-s-Warten. */
{
  const w = welt({ imFrame: true })
  w.gesperrt = true
  w.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 1500)
  const d = w.gepostet[0]
  pruefe('Frame: gesperrte Lage → kein Klick', w.geklickt === 0, w.geklickt)
  pruefe('Frame: gesperrte Lage → sofort ok „schon gemeldet“', d?.ok === true && d.grund === 'schon gemeldet', d)
  pruefe('Frame: gesperrte Lage → ohne 15 s Wartezeit', w.uhr - 1_000_000 < 5000, w.uhr)
}

{
  const w = welt({ imFrame: true })
  w.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 1500)
  w.kontext.letzteMeldung = { pfad: '/x', ok: true, am: w.uhr, abgewiesen: 'schon gemeldet' }
  w.zeige('✓ Staffel 9 gemeldet', 500)
  const d = w.gepostet[0]
  pruefe('Frame: Ausstieg „schon gemeldet" → ok, nicht als Fehler', d?.ok === true && d.grund === 'schon gemeldet', d)
}

{
  const w = welt({ imFrame: true })
  w.zeige('✓ Staffel 1 gemeldet · weiter mit Staffel 2', 5000)
  pruefe('Frame: schon gemeldete Staffel — kein Klick, als erledigt zurück', w.geklickt === 0 && w.gepostet[0]?.ok === true, w.gepostet[0])
}

{
  const w = welt({ imFrame: true })
  w.zeige('Staffel wechselt — einen Moment', 61_000)
  pruefe('Frame: hängt der Knopf eine Minute, geht „nicht gemeldet" zurück', w.gepostet[0]?.ok === false && /Knopf blieb bei/.test(w.gepostet[0].grund), w.gepostet[0])
}

/* Fushigi Yûgi Staffel 1 (31.10.2026): die Marke kam erst in der letzten Sekunde vor der Frist — das ist gemeldet, nicht gescheitert. */
{
  const w = welt({ imFrame: true })
  w.zeige('Staffel wechselt — einen Moment', 59_500)
  pruefe('Frame: vor der Frist noch keine Antwort', !w.gepostet.length, w.gepostet)
  w.zeige('gemeldet ✓', 1500)
  pruefe('Frame: Marke „gemeldet ✓" erst an der Frist → eigener Ausgang: kein Fehler, aber nichts gesendet, Grund nennt den Briefkasten', w.gepostet[0]?.ok === true && w.gepostet[0].gesendet === false && /kein neuer Versand — wartet auf Briefkasten/.test(w.gepostet[0].grund), w.gepostet[0])
  pruefe('Frist mit „gemeldet“: Ausgang „ohne-versand“, nicht „frist“', w.kontext.akPrimeFristErgebnis('gemeldet ✓').ausgang === 'ohne-versand' && w.kontext.akPrimeFristErgebnis('Staffel wechselt').ausgang === 'frist')
}

/* B0B6S589JZ (06.12.2026): Frist mit „gemeldet“ ohne eigenen Versand zählt keine Seite und kommt, führt der Worker die Seite weiter offen, mit Grund in die Handliste. */
{
  const w = welt()
  const k = w.kontext
  vm.runInContext('primeLaufStarten()', k)
  k.standZiele = new Set(['https://www.amazon.de/gp/video/detail/B07VP6VPVR'])
  const [ok, grund] = k.akPrimeFrist('gemeldet ✓', null)
  w.ergebnis(w.offen()[0], { ok, grund, gesendet: false })
  pruefe('Frist „gemeldet“ ohne Versand: keine Seite gezählt', w.lauf().seiten === 0, w.lauf().seiten)
  pruefe('… und die Handliste nennt Titel, Grund „kein neuer Versand“ und Link', /^Naruto – nichts gesendet \(Knopf zeigt gemeldet, kein neuer Versand — wartet auf Briefkasten.*→ https:\/\/www\.amazon\.de\/gp\/video\/detail\/B07VP6VPVR$/.test(w.lauf().uebersprungen[0] ?? ''), w.lauf().uebersprungen)
}

/* Frame stumm (06.12.2026): nach 90 s nennt die Handliste Frame-Adresse (und Lebenszeichen) statt nur „Frame antwortet nicht“, mit Titel und Link; der Titel bleibt, auch wenn er aus der Prüfliste fällt. */
{
  const w = welt()
  const k = w.kontext
  const spaeter = k.liste.B07FB4D9KM // erst nach dem Start auf der Liste, sonst hinge er mit und der Lauf wäre zu Ende
  delete k.liste.B07FB4D9KM
  vm.runInContext('primeLaufStarten()', k)
  k.liste.B07FB4D9KM = spaeter
  const el = w.offen()[0]
  el.contentWindow.location = { href: 'https://www.amazon.de/gp/video/detail/B07VP6VPVR?ref_=atv_dl_rdr' }
  delete k.liste.B07VP6VPVR
  w.takt(91_000)
  const eintrag = w.lauf()?.uebersprungen?.[0] ?? ''
  pruefe('Frame stumm: der Eintrag nennt den Titel statt „?“', /^Naruto – /.test(eintrag) && !/^\?/.test(eintrag), eintrag)
  pruefe('Frame stumm: Grund mit Frame-Adresse, nicht nur „Frame antwortet nicht“', /Frame antwortet nicht .*Frame-Adresse https:\/\/www\.amazon\.de\/gp\/video\/detail\/B07VP6VPVR\?ref_=atv_dl_rdr/.test(eintrag), eintrag)
  pruefe('Frame stumm: der Link der Seite steht dahinter', /→ https:\/\/www\.amazon\.de\/gp\/video\/detail\/B07VP6VPVR$/.test(eintrag), eintrag)
  pruefe('Abschlussliste: kein „?“ als Titel', !/^• \?/m.test(endeText(k, { grund: 'nichts mehr offen', uebersprungen: w.lauf().uebersprungen, suchen: 0 })))
}

/* Lebenszeichen des Frames: der Grund nach 90 s nennt dessen Adresse und Seitentitel. */
{
  const w = welt()
  const k = w.kontext
  const spaeter = k.liste.B07FB4D9KM // erst nach dem Start auf der Liste, sonst hinge er mit und der Lauf wäre zu Ende
  delete k.liste.B07FB4D9KM
  vm.runInContext('primeLaufStarten()', k)
  k.liste.B07FB4D9KM = spaeter
  const el = w.offen()[0]
  vm.runInContext('primeHoerer', k)({ data: { marke: 'ak-prime-frame-leben', href: 'https://www.amazon.de/ap/weiter', titel: 'Amazon-Weiterleitung' }, origin: 'https://www.amazon.de', source: el.contentWindow })
  pruefe('Lebenszeichen: der Frame lebt weiter im Lauf (nicht abgeschlossen)', w.offen().length === 1 && w.lauf().seiten === 0)
  w.takt(91_000)
  pruefe('Frame mit Lebenszeichen, ohne Ergebnis: Grund nennt Adresse und Seitentitel des Lebenszeichens', /Skript lebte.*https:\/\/www\.amazon\.de\/ap\/weiter.*Amazon-Weiterleitung/.test(w.lauf()?.uebersprungen?.[0] ?? ''), w.lauf()?.uebersprungen)
}

/* Frist genau am Rand: nach 60 000 ms noch nicht, erst der nächste Takt (60 500 ms) beendet. */
{
  const w = welt({ imFrame: true })
  w.zeige('Staffel wechselt — einen Moment', 60_000)
  pruefe('Frame: genau 60 000 ms → noch keine Antwort', !w.gepostet.length, w.gepostet)
  w.zeige('Staffel wechselt — einen Moment', 500)
  pruefe('Frame: 500 ms später → Frist erreicht, nicht gemeldet', w.gepostet[0]?.ok === false && /Knopf blieb bei/.test(w.gepostet[0].grund), w.gepostet[0])
}

/* „nicht gemeldet“ enthält das Wort „gemeldet“, ist aber kein Erfolg. */
{
  const w = welt({ imFrame: true })
  const e = (text) => vm.runInContext(`globalThis.akPrimeFristErgebnis(${JSON.stringify(text)})`, w.kontext)
  pruefe('Frist: „nicht gemeldet“ → nicht ok', e('nicht gemeldet').ok === false && /Knopf blieb bei: nicht gemeldet/.test(e('nicht gemeldet').grund), e('nicht gemeldet'))
  pruefe('Frist: „gemeldet ✓“ → ok', e('gemeldet ✓').ok === true)
  pruefe('Frist: „✓ Staffel 1 gemeldet“ → ok', e('✓ Staffel 1 gemeldet').ok === true)
}

/* Dragon Quest: The Adventure of Dai (31.10.2026): 75 von 100 gelesen — der Grund nennt die fehlenden Folgen, die Spur die Abschnitte. */
{
  const w = welt({ imFrame: true })
  const nummern = new Set([...Array(72).keys()].map((i) => i + 1).concat([98, 99, 100]))
  const log = [
    { token: 'a', status: 200, roh: 24, gelesen: 24, von: 49, bis: 72 },
    { token: 'd', status: 200, roh: 25, gelesen: 0, kollisionen: 25, von: 73, bis: 97 },
  ]
  w.kontext.gesehen = { seite: { staffeln: [] }, gesamt: 100, nummern, abschnitte: { gesamt: 5, offen: 0, log } }
  w.zeige('75 Folgen gelesen — mehr zeigt die Seite nicht', 61_000)
  const d = w.gepostet[0]
  pruefe('Frame: Frist mit Lücke → nicht ok, Grund nennt Folge 73–97', d?.ok === false && /von 100 fehlen Folge 73–97/.test(d.grund), d)
  pruefe('Frame: … und die Abschnitte stehen in der Meldung', d?.abschnitte?.[1] === '73–97: 0/25, HTTP 200, 25 Kollision', d?.abschnitte)
}

/* Die Steuerung nimmt Grund und Abschnitte in Spur und Endanzeige. */
{
  const w = welt()
  vm.runInContext('primeLaufStarten()', w.kontext)
  w.ergebnis(w.offen()[0], { ok: false, grund: 'Knopf blieb bei: 75 Folgen gelesen (von 100 fehlen Folge 73–97)', abschnitte: ['73–97: 0/25, HTTP 200'], staffeln: [] })
  pruefe('Steuerung: der Eintrag nennt den Grund', /^Naruto – Knopf blieb bei: 75 Folgen gelesen \(von 100 fehlen Folge 73–97\) → https:\/\/www\.amazon\.de\/gp\/video\/detail\/B07VP6VPVR$/.test(w.lauf().uebersprungen[0]), w.lauf().uebersprungen)
  pruefe('Steuerung: die Spur trägt die Abschnitte', w.lauf().spur.some((s) => s.was === 'seite' && s.abschnitte?.[0] === '73–97: 0/25, HTTP 200'), w.lauf().spur)
  pruefe('Endanzeige: Titel und Grund stehen in der Liste, als „selbst prüfen“ benannt', /\n• Naruto – Knopf blieb bei: 75 Folgen/.test(endeText(w.kontext, { grund: 'nichts mehr offen', uebersprungen: w.lauf().uebersprungen, suchen: 0 })))
}

/*
  Durchgang-Ende vom 15.11.2026 (Diagnose v4.32.124), mit selbst gebauten Daten:
  (1) Suchauftrag-Film: Der Knopf endet auf „melden als „Titel"“ — der Frame muss klicken.
  (2) Dieselbe Seite als Titel und als Staffel scheitert zweimal — die Endanzeige nennt sie einmal.
  (3) Scheitert eine Staffel eines Titels, gilt er trotz einer gelungenen anderen nicht als frisch gemeldet.
*/
{
  const w = welt({ imFrame: true })
  w.zeige('🇩🇪 Deutsch · Film · 💰 Kauf/Leihe · melden als „Film Eins mit langem Nam…"', 1500)
  pruefe('Frame: Knopf „… melden als „Titel"" (Suchauftrag) wird geklickt', w.geklickt === 1, w.geklickt)
  const o = welt({ imFrame: true })
  o.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 1500)
  pruefe('Frame: der einfache Knopf „… melden" wird weiter geklickt', o.geklickt === 1, o.geklickt)
  const n = welt({ imFrame: true })
  n.zeige('✓ nicht melden möglich', 1500)
  const g = welt({ imFrame: true })
  g.zeige('melden als „x" und mehr', 1500)
  pruefe('Frame: „melden" mitten im Text ist kein Angebot', n.geklickt === 0 && g.geklickt === 0, [n.geklickt, g.geklickt])
  /* Handliste je Eintragskennung (nicht je Text): zwei Seiten mit gleichem Grund bleiben zwei Zeilen. */
  const handliste = () => {
    const l = welt()
    vm.runInContext('primeLaufStarten()', l.kontext)
    const gescheitert = { ok: false, grund: 'Knopf blieb bei: Diese Staffel führt bei Amazon keine Folgen' }
    l.ergebnis(l.offen()[0], { ...gescheitert, staffeln: STAFFELN })
    l.ergebnis(l.offen()[0], gescheitert)
    l.ergebnis(l.offen()[0], gescheitert)
    return l.lauf().uebersprungen
  }
  const zeilen = handliste()
  pruefe('Handliste: Titelseite und zwei Staffeln mit gleichem Grund, drei Kennungen → drei Zeilen', zeilen.length === 3 && new Set(zeilen).size === 3, zeilen)
  const lauf = { uebersprungen: [] }
  const dazu = welt().kontext.akPrimeUebersprungenDazu
  dazu(lauf, 'B0AAAAAAAA', 'T – g')
  dazu(lauf, 'B0AAAAAAAA', 'T – g')
  pruefe('Handliste: derselbe Eintrag zweimal gescheitert (Neuversuch) → eine Zeile', lauf.uebersprungen.length === 1, lauf)
  dazu(lauf, 'B0AAAAAAAA?ref_=atv_dp_season_select_s2', 'T · Staffel 2 – g')
  pruefe('Handliste: gleiche ASIN mit anderer Query und gleichem Grund → zweite Zeile', lauf.uebersprungen.length === 2, lauf)
  dazu(lauf, 'B0BBBBBBBB', 'T – g')
  pruefe('Handliste: andere Kennung, gleicher Text → eigene Zeile', lauf.uebersprungen.length === 3, lauf)

  /* Der Frame des Titels selbst (Kennung = Titel) meldet zuerst, danach eine Staffel unter anderer Kennung. */
  const frisch = ({ eigeneOk, staffelOk }) => {
    const l = welt()
    vm.runInContext('primeLaufStarten()', l.kontext)
    const antwort = (ok) => (ok ? {} : { ok: false, grund: 'Knopf blieb bei: x' })
    l.ergebnis(l.offen()[0], { ...antwort(eigeneOk), staffeln: STAFFELN })
    l.ergebnis(l.offen()[0], antwort(staffelOk))
    return [...l.kontext.frischGemeldet]
  }
  const url = 'https://www.amazon.de/gp/video/detail/B07VP6VPVR'
  pruefe('Titelseite gescheitert, andere Staffel gelungen: der Titel gilt nicht als frisch gemeldet (Tsubasa)', !frisch({ eigeneOk: false, staffelOk: true }).includes(url), frisch({ eigeneOk: false, staffelOk: true }))
  pruefe('Titelseite gelungen, Staffel gescheitert: der Titel gilt als frisch gemeldet', frisch({ eigeneOk: true, staffelOk: false }).includes(url), frisch({ eigeneOk: true, staffelOk: false }))
  pruefe('Titelseite und Staffel gelungen: frisch gemeldet', frisch({ eigeneOk: true, staffelOk: true }).includes(url))

  const ohneAdresse = new Set()
  welt().kontext.akPrimeTitelErgebnis({ titel: 'X' }, 'X', true, undefined, ohneAdresse)
  pruefe('Titel ohne Adresse in der Liste: keine Marke „undefined“', ohneAdresse.size === 0, [...ohneAdresse])

  /* Soll (bewusst): Eine Marke der sichtbaren Seite („gemeldet ✓“) bleibt, auch wenn der Titel-Frame danach scheitert. */
  const m = welt()
  vm.runInContext('primeLaufStarten()', m.kontext)
  m.kontext.frischGemeldet.add(url)
  m.ergebnis(m.offen()[0], { ok: false, grund: 'Knopf blieb bei: x', staffeln: STAFFELN })
  pruefe('Marke der sichtbaren Seite bleibt nach gescheitertem Titel-Frame (Meldung war wahr)', m.kontext.frischGemeldet.has(url), [...m.kontext.frischGemeldet])
}

{
  const speicher = neuerSpeicher()
  const a = welt({ imFrame: true, speicher })
  a.zeige('↻ Seite neu laden', 1000)
  pruefe('Frame: „↻" lädt einmal neu', a.neugeladen === 1 && !a.gepostet.length)
  const b = welt({ imFrame: true, speicher })
  b.zeige('↻ Seite neu laden', 1500)
  pruefe('Frame: … beim zweiten Mal nicht, sondern „nicht gemeldet"', b.neugeladen === 0 && b.gepostet[0]?.ok === false, b.gepostet[0])
}

{
  const w = welt({ imFrame: true })
  w.zeige('Kein Token — Rechtsklick aufs Symbol, dann Optionen', 1500)
  pruefe('Frame: ohne Token kommt „kein Token" zurück', w.gepostet[0]?.grund === 'kein Token', w.gepostet[0])
}

{
  /*
    **Ein Fehler in einem Takt beendet die Kette nicht** (29.09.2026). Daniel sah den Durchgang auf
    „Titel 1/3 · 0 Seiten gemeldet" stehen — Ursache war die Reihenfolge in `primeTakt`: Warf
    `frameSchritt()`/`primeKoordinieren()` einmal, wurde `setTimeout` nie erreicht, es gab keinen
    nächsten Takt, und nichts sagte warum. Der Sandkasten kann das nicht auslösen (sein Ausschnitt
    endet vor `primeTakt`), deshalb wird der Quelltext geprüft.
  */
  pruefe(
    'der Takt wird auch nach einem Fehler neu gestellt',
    /finally \{\s*if \(Boolean\(dok\?\.hidden\) && !auchVerdeckt\(\)\) schlaeft = true\s*else setTimeout\(kettenSchritt, ms\)/.test(readFileSync(__dirname + '/sichtbarer-takt.js', 'utf8')) &&
      (quelle.match(/akSichtbareKette\(primeTakt, 500,/g) ?? []).length === 2,
  )
  pruefe('der Fehler wird sichtbar statt lautlos weiterzulaufen', /Takt wirft/.test(quelle))
}

/* ---- Tageslimit im Frame (13.10.2026): „Fehler 429" auf der letzten Seite ist kein Überspringen ---- */
{
  /** `tageslimit.js` in einem eigenen Sandkasten; `limitSekunden`: die Pause, die dieser Tab schon kennt. */
  const limitFuer = (limitSekunden) => {
    const k = { Date, Intl, setTimeout, console, Promise, Number, Math, JSON, String, fetch: async () => ({ status: 200 }) }
    k.globalThis = k
    vm.runInNewContext(readFileSync(__dirname + '/kontext.js', 'utf8'), k)
    vm.runInNewContext(readFileSync(__dirname + '/tageslimit.js', 'utf8'), k)
    if (limitSekunden) k.AK_TAGESLIMIT.merken(limitSekunden)
    return k.AK_TAGESLIMIT
  }
  const frame = welt({ imFrame: true })
  frame.kontext.AK_TAGESLIMIT = limitFuer(3600)
  frame.zeige('🇩🇪 Deutsch · 12 Folgen · Staffel 9 · melden', 1500)
  frame.kontext.letzteMeldung = { pfad: '/x', ok: false, am: frame.uhr }
  frame.zeige('Fehler 429', 500)
  const antwort = frame.gepostet[0]
  pruefe('Frame am Limit: die Antwort trägt die Pause, die er sah', antwort?.ok === false && antwort.limit?.sekunden > 3590, antwort)

  const seite = welt()
  seite.kontext.AK_TAGESLIMIT = limitFuer(0)
  vm.runInContext('primeLaufStarten()', seite.kontext)
  const hoerer = vm.runInContext('primeHoerer', seite.kontext)
  pruefe('Seite kennt das Limit noch nicht (Speicher nicht angekommen)', !seite.kontext.AK_TAGESLIMIT.aktiv())
  hoerer({ data: antwort, origin: 'https://www.amazon.de', source: seite.offen()[0].contentWindow })
  pruefe('Antwort „Fehler 429": die Staffel wird nicht übersprungen', seite.lauf().uebersprungen.length === 0, seite.lauf().uebersprungen)
  pruefe('… sondern geht zurück an den Anfang des Plans und wird nach dem Limit nachgeholt', seite.lauf().plan[0] === 'B07VP6VPVR', seite.lauf().plan)
  pruefe('… die Seite pausiert und öffnet keinen Frame mehr', seite.kontext.AK_TAGESLIMIT.aktiv() && seite.offen().length === 0, seite.offen().length)
  const spurSeite = seite.lauf().spur.find((s) => s.was === 'seite')
  pruefe('… und die Spur nennt das Tageslimit statt „Fehler 429"', /^Tageslimit erreicht/.test(spurSeite?.grund ?? ''), spurSeite)

  const ohne = welt()
  ohne.kontext.AK_TAGESLIMIT = limitFuer(0)
  vm.runInContext('primeLaufStarten()', ohne.kontext)
  vm.runInContext('primeHoerer', ohne.kontext)({ data: { ...antwort, limit: null }, origin: 'https://www.amazon.de', source: ohne.offen()[0].contentWindow })
  pruefe('Gegenprobe: ein Fehler ohne Limit bleibt „übersprungen" (wie bisher)', ohne.lauf().uebersprungen.length === 1 && !ohne.kontext.AK_TAGESLIMIT.aktiv(), ohne.lauf().uebersprungen)
}

/*
  **Alle Staffeln unter einer ASIN (Miraculous, Daniel 31.10.2026):** 24 Staffeln plus „Tagebuch Besonders"
  und „Besonders" stehen im Dropdown unter B0B6HHFR44; jeder Eintrag unterscheidet sich nur im
  `?ref_=…_sN` seines `seasonLink` (Aufbau nach `zexal-hydration.fixture.json`; die echte Seite wurde von
  hier aus nicht abgerufen). Der Plan verwarf bisher jede zweite Staffel derselben ASIN.
*/
{
  const MIRACULOUS = 'B0B6HHFR44'
  const namen = [...Array.from({ length: 24 }, (_, i) => `Staffel ${i + 1}`), 'Tagebuch Besonders', 'Besonders']
  const dropdown = namen.map((name, i) => ({
    kennung: MIRACULOUS,
    nummer: i + 1,
    gewaehlt: i === 0,
    link: `/gp/video/detail/${MIRACULOUS}?ref_=atv_dp_season_select_s${i + 1}`,
  }))
  const w = welt()
  w.kontext.liste = { [MIRACULOUS]: { titel: 'Miraculous', url: `https://www.amazon.de/gp/video/detail/${MIRACULOUS}` } }
  w.kontext.listenId = MIRACULOUS
  vm.runInContext('primeLaufStarten()', w.kontext)
  w.ergebnis(w.offen()[0], { hier: MIRACULOUS, staffeln: dropdown })
  const plan = w.lauf().plan.length + w.offen().length
  pruefe('Miraculous: die 25 weiteren Einträge des Dropdowns stehen im Plan, die offene Seite nicht doppelt', plan === 25, plan)
  while (w.offen().length) w.ergebnis(w.offen()[0], {})
  const adressen = w.frames.map((f) => f.src)
  pruefe('Miraculous: 26 Frames, alle verschieden (die erste Seite plain, jede weitere mit ihrem sN)', adressen.length === 26 && new Set(adressen).size === 26, adressen.length)
  pruefe('Miraculous: „Besonders" ist der letzte Eintrag', adressen.at(-1) === `https://www.amazon.de/gp/video/detail/${MIRACULOUS}?ref_=atv_dp_season_select_s26`, adressen.at(-1))
  pruefe('Miraculous: der Lauf endet ohne übersprungene Seite', w.ende() !== null && w.ende().uebersprungen.length === 0, w.ende())

  /* Naruto-Form (jede Staffel eine eigene ASIN, Links mit Query) bleibt bei der blanken Kennung. */
  const n = welt()
  vm.runInContext('primeLaufStarten()', n.kontext)
  const mitLinks = STAFFELN.map((s) => ({ ...s, gewaehlt: s.kennung === 'B07VP6VPVR', link: `/gp/video/detail/${s.kennung}?ref_=atv_dp_season_select_s${s.nummer}` }))
  n.ergebnis(n.offen()[0], { hier: 'B07VP6VPVR', staffeln: mitLinks })
  /* Ohne Link unterscheidet nichts die Einträge einer ASIN: die offene Seite wird nicht noch einmal geöffnet. */
  const ohneLink = welt()
  ohneLink.kontext.liste = { [MIRACULOUS]: { titel: 'Miraculous', url: `https://www.amazon.de/gp/video/detail/${MIRACULOUS}` } }
  ohneLink.kontext.listenId = MIRACULOUS
  vm.runInContext('primeLaufStarten()', ohneLink.kontext)
  ohneLink.ergebnis(ohneLink.offen()[0], { hier: MIRACULOUS, staffeln: dropdown.map((e) => ({ ...e, link: null, gewaehlt: false })) })
  pruefe('Dropdown ohne Links: keine zweite Öffnung derselben Seite', ohneLink.offen().length === 0 && ohneLink.frames.length === 1, ohneLink.frames.map((f) => f.src))
  const tb = ohneLink.kontext.akPrimeTagebuch([{ ms: 1, text: 'a' }], 'a', 2)
  pruefe('Tagebuch: derselbe Text zweimal in Folge steht einmal', tb.length === 1 && ohneLink.kontext.akPrimeTagebuch(tb, 'b', 3).length === 2)
  pruefe('eigene ASIN je Staffel: der Plan nennt blanke Kennungen, keine Query', n.offen().length === 3 && n.offen().every((f) => !f.src.includes('?')), n.offen().map((f) => f.src))
}

/*
  **Suchaufträge im Durchgang (20.11.2026):** der Lauf öffnet nie eine Suchseite. Er besucht die Karten, die Daniel
  auf der Suchseite gewählt hat (beim Worker gespeichert), wie Titel, einen Frame zugleich; der Auftrag steht vorher
  im Tab-Speicher. Suchen ohne Auswahl bleiben Handarbeit.
*/
{
  const NUSS1 = 'https://www.amazon.de/s?k=Operation%20Nussknacker&i=instant-video'
  const FISCH = 'https://www.amazon.de/s?k=Fischen%20Impossible&i=instant-video'
  const OHNE = 'https://www.amazon.de/s?k=Ohne%20Auswahl&i=instant-video'
  const suchen = {
    [NUSS1]: { titel: 'Operation: Nussknacker - Auf die Nüsse, fertig, los!', suchbegriff: 'Operation Nussknacker', folgen: 1 },
    [FISCH]: { titel: 'Fischen Impossible', suchbegriff: 'Fischen Impossible', folgen: 1 },
    [OHNE]: { titel: 'Ohne Auswahl', suchbegriff: 'Ohne Auswahl', folgen: 1 },
  }
  const auswahl = { [NUSS1]: ['B087Y8ZNF8', 'B0AAAAAAA1'], [FISCH]: ['B0GXHFZ68B'] }
  const w = welt({ suchen, auswahl })
  w.kontext.liste = {}
  w.kontext.listenId = 'irgendwas'
  pruefe('nur gewählte Karten offen: der Lauf startet trotzdem', vm.runInContext('primeLaufStarten()', w.kontext) === true && w.offen().length === 1)
  pruefe('der erste Frame ist die Titelseite der ersten Karte, keine Suchseite', w.offen()[0].src === 'https://www.amazon.de/gp/video/detail/B087Y8ZNF8', w.offen().map((f) => f.src))
  const gemerkt = w.gemerkt.at(-1)
  pruefe('… der Auftrag liegt vorher im Tab-Speicher, mit Suchadresse und Zielseite', gemerkt?.suchUrl === NUSS1 && gemerkt?.zielAsin === 'B087Y8ZNF8' && gemerkt?.titel === suchen[NUSS1].titel, gemerkt)
  w.ergebnis(w.offen()[0], { hier: 'B087Y8ZNF8', staffeln: [] })
  pruefe('Erfolg einer Karte: sie gilt sofort als gemeldet, ohne auf den Briefkasten zu warten', w.kontext.selbstGemeldeteSeiten.has('B087Y8ZNF8'))
  pruefe('danach die zweite Karte derselben Auswahl', w.offen().length === 1 && w.offen()[0].src.endsWith('B0AAAAAAA1') && w.gemerkt.at(-1).suchUrl === NUSS1, w.offen().map((f) => f.src))
  w.ergebnis(w.offen()[0], { hier: 'B0AAAAAAA1', staffeln: [] })
  pruefe('dann die Karte der anderen Suche, mit deren Auftrag', w.offen()[0]?.src.endsWith('B0GXHFZ68B') && w.gemerkt.at(-1).suchUrl === FISCH, w.offen().map((f) => f.src))
  w.ergebnis(w.offen()[0], { hier: 'B0GXHFZ68B', staffeln: [] })
  pruefe('danach endet der Lauf: kein Frame auf eine Suchseite, auch nicht auf die ohne Auswahl', w.lauf() === null && w.frames.length === 3 && w.frames.every((x) => !/\/s\?/.test(x.src)), w.frames.map((x) => x.src))
  pruefe('… und die ohne Auswahl bleibt als offene Suche stehen', w.ende()?.grund === 'nichts mehr offen' && w.ende()?.uebersprungen.length === 0, w.ende())

  /* Eine schon gemeldete Karte wird nicht noch einmal besucht. */
  const sw = welt({ suchen, auswahl })
  sw.kontext.liste = {}
  sw.kontext.listenId = 'x'
  sw.kontext.selbstGemeldeteSeiten.add('B087Y8ZNF8')
  vm.runInContext('primeLaufStarten()', sw.kontext)
  pruefe('schon gemeldete Karte: der erste Frame ist die nächste offene', sw.offen()[0].src.endsWith('B0AAAAAAA1'), sw.offen().map((f) => f.src))
  sw.ergebnis(sw.offen()[0], { ok: false, grund: 'Knopf blieb bei: x', hier: 'B0AAAAAAA1', staffeln: [], tagebuch: [{ ms: 100, text: 'Sprache wird gelesen' }] })
  pruefe('Fehlschlag einer Karte: sie gilt nicht als gemeldet', !sw.kontext.selbstGemeldeteSeiten.has('B0AAAAAAA1'))

  /* Sind alle gewählten Karten schon gemeldet, gibt es nichts zu tun. */
  const fertig = welt({ suchen, auswahl })
  fertig.kontext.liste = {}
  fertig.kontext.listenId = 'x'
  for (const k of ['B087Y8ZNF8', 'B0AAAAAAA1', 'B0GXHFZ68B']) fertig.kontext.selbstGemeldeteSeiten.add(k)
  pruefe('alle gewählten Karten gemeldet: der Lauf startet nicht', vm.runInContext('primeLaufStarten()', fertig.kontext) === false && fertig.frames.length === 0)

  /* Ohne jede Auswahl gibt es nichts zu tun, auch wenn Suchen offen sind. */
  const leer = welt({ suchen })
  leer.kontext.liste = {}
  leer.kontext.listenId = 'x'
  pruefe('Suchen ohne Auswahl: der Lauf startet nicht', vm.runInContext('primeLaufStarten()', leer.kontext) === false && leer.frames.length === 0)
}

{
  const FISCH = 'https://www.amazon.de/s?k=Fischen%20Impossible&i=instant-video'
  const staffeln = [1, 2, 3].map((n) => ({ kennung: 'B0GXHFZ68B', nummer: n, gewaehlt: n === 1, link: `/gp/video/detail/B0GXHFZ68B?ref_=atv_dp_season_select_s${n}` }))
  const s = welt({ suchen: { [FISCH]: { titel: 'Fischen Impossible', suchbegriff: 'Fischen Impossible', folgen: 1 } }, auswahl: { [FISCH]: ['B0GXHFZ68B'] } })
  s.kontext.liste = {}
  s.kontext.listenId = 'x'
  vm.runInContext('primeLaufStarten()', s.kontext)
  s.ergebnis(s.offen()[0], { hier: 'B0GXHFZ68B', staffeln })
  pruefe('gewählte Karte: auch ihre Staffeln laufen einzeln, nie drei zugleich', s.offen().length === 1 && s.lauf().plan.length === 1, s.offen().map((f) => f.src))
  pruefe('… jede mit dem Auftrag im Tab-Speicher und ihrer Query in der Adresse', s.offen()[0].src.endsWith('_s2') && s.gemerkt.at(-1).zielAsin === 'B0GXHFZ68B', s.gemerkt.at(-1))
}

/*
  **Reihenkarte für Staffel 2 (Daniel, 13.12.2026, „The Detective Is Already Dead"):** Gewählt ist B0BXVV5ZWT (S1, die
  einzige Karte der Suche), Staffel 2 hat im Staffelwähler die eigene ASIN B0HKK8388T. Der Lauf bindet die Wahl an
  B0HKK8388T, besucht nur sie, und nach der Meldung ist nichts mehr offen — ohne Handgriff.
*/
{
  const DET = 'https://www.amazon.de/s?k=Detective%20Is%20Already%20Dead%202&i=instant-video'
  const [S1, S2] = ['B0BXVV5ZWT', 'B0HKK8388T']
  const wahl = [
    { kennung: S1, nummer: 1, gewaehlt: true, link: `/gp/video/detail/${S1}?ref_=atv_dp_season_select_s1` },
    { kennung: S2, nummer: 2, gewaehlt: false, link: `/gp/video/detail/${S2}?ref_=atv_dp_season_select_s2` },
  ]
  const d = welt({ suchen: { [DET]: { titel: 'The Detective Is Already Dead: Staffel 2', suchbegriff: 'Detective Is Already Dead 2', folgen: 13 } }, auswahl: { [DET]: [S1] } })
  d.kontext.liste = {}
  d.kontext.listenId = 'x'
  vm.runInContext('primeLaufStarten()', d.kontext)
  pruefe('Detective: der Lauf beginnt auf der gewählten Reihenkarte (S1)', d.offen()[0]?.src.endsWith(S1), d.offen().map((f) => f.src))
  /* Auf S1 verbirgt `staffelZeilen()` den Knopf: der Frame meldet „kein Knopf". */
  d.ergebnis(d.offen()[0], { ok: true, grund: 'kein Knopf', gesendet: false, hier: S1, staffeln: wahl })
  pruefe('Detective: die Wahl ist an Staffel 2 gebunden (B0HKK8388T)', JSON.stringify(d.gespeichert.at(-1)?.kennungen) === JSON.stringify([S2]) && d.gespeichert.at(-1)?.suchUrl === DET, d.gespeichert)
  pruefe('Detective: als Nächstes Staffel 2, mit Zielseite B0HKK8388T im Auftrag', d.offen().length === 1 && d.offen()[0].src.endsWith(S2) && d.gemerkt.at(-1)?.zielAsin === S2, d.offen().map((f) => f.src))
  d.ergebnis(d.offen()[0], { hier: S2, staffeln: wahl.map((s) => ({ ...s, gewaehlt: s.nummer === 2 })) })
  pruefe('Detective: nach der Meldung von S2 ist kein Eintrag mehr offen, der Lauf endet', d.kontext.kartenOffen() === 0 && d.lauf() === null && d.frames.length === 2, { offen: d.kontext.kartenOffen(), frames: d.frames.map((f) => f.src) })
}

/* Hanasaku Iroha und Arpeggio DC (25.12.2026): `…/dp/<ASIN>` aus Anime2You-Artikeln blieb liegen, „Durchgang fertig“, zwei Titel weiter offen. */
{
  const w = welt()
  const k = w.kontext
  k.kennungAus = (url) => /\/(?:dp|detail)\/([A-Z0-9]+)/.exec(url)?.[1] ?? null
  const gemeldet = new Set(['ERLEDIGT'])
  k.fertig = (a) => gemeldet.has(a)
  k.listenId = 'B0C9QB3TQ8'
  k.liste = {
    B0FWYJSVV5: { titel: 'Arpeggio DC', url: 'https://www.amazon.de/dp/B0FWYJSVV5' },
    DISC: { titel: 'Ohne Seite', url: 'https://www.amazon.de/stores/page/1' },
    ERLEDIGT: { titel: 'Schon gemeldet', url: 'https://www.amazon.de/stores/page/2' },
    B0C9QB3TQ8: { titel: 'Hanasaku Iroha', url: 'https://www.amazon.de/dp/B0C9QB3TQ8' },
    SUCHE: { titel: 'Anonymous Noise', url: 'https://www.amazon.de/s?k=Anonymous+Noise&i=instant-video' },
  }
  pruefe('/dp/: der Lauf startet auch von so einer Seite aus', vm.runInContext('primeLaufStarten()', k) === true && w.lauf().titelGesamt === 2, w.lauf())
  const besucht = []
  while (w.lauf() && besucht.length < 9) {
    besucht.push(w.offen()[0].src)
    gemeldet.add(kennung(w.offen()[0]))
    w.ergebnis(w.offen()[0], { hier: 'x', staffeln: [] })
  }
  pruefe('/dp/: beide Titel werden als Detailseite besucht', besucht.join() === 'https://www.amazon.de/gp/video/detail/B0C9QB3TQ8,https://www.amazon.de/gp/video/detail/B0FWYJSVV5', besucht)
  pruefe('offener Titel ohne Titelseite steht im Endbericht, die Suche und der gemeldete nicht', w.ende().uebersprungen.join() === 'Ohne Seite – nicht besucht, die Adresse führt auf keine Titelseite → https://www.amazon.de/stores/page/1', w.ende().uebersprungen)
  const u = k.akPrimeListenAdresse
  pruefe('Listenlink: /dp/ öffnet die Übersicht statt des Players', u('https://www.amazon.de/dp/B0FWYJSVV5') === 'https://www.amazon.de/gp/video/detail/B0FWYJSVV5?autoplay=0', u('https://www.amazon.de/dp/B0FWYJSVV5'))
  pruefe('Listenlink: Detailseite bekommt autoplay=0, gti und Suche bleiben', [u('https://www.amazon.de/gp/video/detail/B0FWYJSVV5'), u('https://watch.amazon.de/detail?gti=amzn1.dv.gti.1'), u('https://www.amazon.de/s?k=x')].join() === 'https://www.amazon.de/gp/video/detail/B0FWYJSVV5?autoplay=0,https://watch.amazon.de/detail?gti=amzn1.dv.gti.1,https://www.amazon.de/s?k=x')
}

/* Ein von Hand beendeter Lauf nennt keine unbesuchten Titel: Der Rest ist dann ohnehin offen. */
{
  const w = welt()
  w.kontext.liste = { ...w.kontext.liste, DISC: { titel: 'Ohne Seite', url: 'https://www.amazon.de/stores/page/1' } }
  vm.runInContext("primeLaufStarten(); primeLaufBeenden(primeLaufLesen(), 'von Hand')", w.kontext)
  pruefe('von Hand beendet: keine Zeile über unbesuchte Titel', w.ende().uebersprungen.length === 0, w.ende().uebersprungen)
}

/* A4/A5 (Prüfer): Name der fehlgeschlagenen Suche, gti ohne Query. */
{
  const w = welt()

  const gemerkt = []
  const GTI = 'amzn1.dv.gti.0a1b2c3d-4e5f-6789-abcd-ef0123456789'
  const adresse = w.kontext.akPrimeEintragAdresse(`${GTI}?ref_=atv_dp_season_select_s2`, (g) => gemerkt.push(g))
  pruefe('gti mit Query: Adresse und Merker ohne Query', adresse === `https://watch.amazon.de/detail?gti=${GTI}` && gemerkt.join() === GTI, [adresse, gemerkt])
  pruefe('ASIN mit Query behält die Query', w.kontext.akPrimeEintragAdresse('B0B6HHFR44?ref_=atv_dp_season_select_s5', () => {}) === 'https://www.amazon.de/gp/video/detail/B0B6HHFR44?ref_=atv_dp_season_select_s5')
}

/*
  **Fester Zähler und Ergebnisbericht (Daniel, 18.11.2026):** der Nenner wuchs mit den Treffern der Suchen. Seit 20.11.2026 zählt er
  Titel und gewählte Karten: 2 Titel, dazu 3 Karten; der Nenner steht beim Start bei 5 und wandert nie, am Ende steht ein Bericht mit Zahlen.
*/
{
  const FISCH = 'https://www.amazon.de/s?k=Fischen%20Impossible&i=instant-video'
  const w = welt({ suchen: { [FISCH]: { titel: 'Fischen Impossible', suchbegriff: 'Fischen Impossible', folgen: 1 } }, auswahl: { [FISCH]: ['B0AAAAAAA1', 'B0AAAAAAA2', 'B0AAAAAAA3'] } })
  w.kontext.listenId = 'irgendwas'
  const stand = []
  const merke = () => stand.push(w.lauf() ? w.kontext.akPrimeFortschritt(w.lauf()) : null)
  vm.runInContext('primeLaufStarten()', w.kontext)
  merke()
  w.ergebnis(w.offen()[0], { hier: 'B07VP6VPVR', staffeln: [] })
  merke()
  w.ergebnis(w.offen()[0], { hier: 'B07FB4D9KM', staffeln: [] })
  merke()
  while (w.lauf()) {
    w.ergebnis(w.offen()[0], { hier: 'x', staffeln: [] })
    merke()
  }
  const lebend = stand.filter(Boolean)
  pruefe('Zähler: der Nenner steht beim Start fest (2 Titel + 3 Karten) und wandert nie', lebend.length >= 4 && lebend.every((z) => z.gesamt === 5), lebend)
  pruefe('Zähler: nr wächst nie über den Nenner und fällt nie', lebend.every((z, i) => z.nr <= z.gesamt && (i === 0 || z.nr >= lebend[i - 1].nr)), lebend)
  pruefe('Zähler: jede gewählte Karte ist ein Schritt, am Ende 5 von 5', lebend.at(-1).nr === 5 && w.ende().erledigt === 5, [lebend.at(-1), w.ende()])
  const text = endeText(w.kontext, w.ende())
  pruefe('Bericht: Kopf, dann Titel- und Seitenzahl', /^Durchgang fertig\n5 Titel · \d+ Seiten gemeldet(\n[\s\S]*)?$/.test(text), text)
}

{
  const text = endeText(welt().kontext, { grund: 'nichts mehr offen', erledigt: 5, seiten: 12, uebersprungen: ['Naruto – Knopf blieb bei: x', 'Bleach – y'], suchen: 2 })
  pruefe(
    'Bericht: Kopf, Zahlen (Suchaufträge als Zahl), je Titel eine Zeile unter „selbst prüfen“',
    text === 'Durchgang fertig\n5 Titel · 12 Seiten gemeldet · 2 Suchaufträge von Hand\nselbst prüfen (2):\n• Naruto – Knopf blieb bei: x\n• Bleach – y',
    text,
  )
  pruefe('Bericht: ein Abbruch nennt den Grund im Kopf', /^Durchgang abgebrochen · von Hand\n1 Titel/.test(endeText(welt().kontext, { grund: 'von Hand', erledigt: 1, uebersprungen: [], suchen: 0 })))
  const eintrag = welt().kontext.akPrimeHandEintrag('Bleach · Staffel 2 – Seitentitel „Prime Video – x“ → https://www.amazon.de/gp/video/detail/B1')
  pruefe('Handliste: Titel, Grund und Adresse getrennt (Titel wird ein Link)', eintrag.titel === 'Bleach · Staffel 2' && eintrag.grund === 'Seitentitel „Prime Video – x“' && eintrag.url === 'https://www.amazon.de/gp/video/detail/B1', eintrag)
  const ohne = welt().kontext.akPrimeHandEintrag('ohne Titel')
  pruefe('Handliste: Zeile ohne Grund und Adresse bleibt Titel', ohne.titel === 'ohne Titel' && ohne.url === null && ohne.grund === null, ohne)
}

/*
  Naruto Shippuden (27.12.2026): Staffel 1, 6, 10 und 12 bis 15 abrufbar, die anderen in der Region gesperrt. Seit dem Beleg je
  Staffelseite sendet der Klick auch die gesperrten; hier weist er sie ab (Seite ohne Kennung). Jede abgewiesene steht mit wahrem Grund und dem Link ihrer eigenen Staffelseite (samt Query) unter „zurückgestellt“, nicht unter
  „selbst prüfen“. Staffel 23 und 24 teilen sich eine ASIN.
*/
{
  const offen = [1, 6, 10, 12, 13, 14, 15]
  const asin = (n) => (n === 1 ? 'B07VP6VPVR' : `B0STAFFEL${String(Math.min(n, 23)).padStart(2, '0')}`)
  const staffeln = Array.from({ length: 24 }, (_, i) => ({ kennung: asin(i + 1), nummer: i + 1, gewaehlt: i === 0, link: `/gp/video/detail/${asin(i + 1)}?ref_=atv_dp_season_select_s${i + 1}` }))
  const w = welt()
  vm.runInContext('primeLaufStarten()', w.kontext)
  const nr = (el) => Number(/_s(\d+)$/.exec(el.src)?.[1] ?? (el.src.endsWith('B07VP6VPVR') ? 1 : el.src.slice(-2)))
  const besucht = []
  /* Der Wortlaut kommt aus den echten Helfern: Ein umformulierter Grund darf die Gruppierung nicht still verfehlen. */
  const k = w.kontext
  const abgewiesen = k.akPrimeAbweisungAntwort({ ok: false, abgewiesen: k.akPrimeLeerGrund('✕ in dieser Region nicht mehr verfügbar — melden') })
  /* Yu-Gi-Oh! läuft nebenher und antwortet nicht: So bleibt der Lauf nach der letzten Staffel lesbar. */
  const naruto = () => w.offen().find((f) => !f.src.includes('B07FB4D9KM'))
  while (naruto()) {
    const el = naruto()
    const n = nr(el)
    besucht.push(n)
    const antwort = offen.includes(n) ? {} : { ...abgewiesen, gesendet: false }
    w.ergebnis(el, { hier: asin(n), staffeln, ...antwort })
  }
  pruefe('Shippuden: jede der 24 Staffeln genau einmal besucht', besucht.length === 24 && new Set(besucht).size === 24, besucht)
  pruefe('Shippuden: nur die 7 abrufbaren zählen als gemeldete Seiten', w.lauf().seiten === 7, w.lauf().seiten)
  const daten = w.kontext.akPrimeEndeDaten({ grund: 'nichts mehr offen', uebersprungen: [...w.lauf().uebersprungen, 'Bleach – Knopf blieb bei: x', 'Zeile ohne Grund'] })
  const gruppe = (art) => daten.gruppen.find((g) => g.art === art)?.eintraege ?? []
  pruefe('Shippuden: „selbst prüfen“ enthält keine gesperrte Staffel, eine Zeile ohne Grund bleibt dort', gruppe('pruefen').map((e) => e.titel).join() === 'Bleach,Zeile ohne Grund', gruppe('pruefen'))
  pruefe('Shippuden: die 17 gesperrten stehen unter „zurückgestellt“ (nichts zu tun)', gruppe('zurueck').length === 17, gruppe('zurueck').length)
  const s2 = gruppe('zurueck').find((e) => e.titel === 'Naruto · Staffel 2')
  pruefe('Shippuden: Link führt auf die Staffelseite, nicht auf die Titelseite', s2?.url === 'https://www.amazon.de/gp/video/detail/B0STAFFEL02', s2)
  const s24 = gruppe('zurueck').find((e) => e.titel === 'Naruto · Staffel 24')
  pruefe('Shippuden: geteilte ASIN behält die Query der Staffel', s24?.url === 'https://www.amazon.de/gp/video/detail/B0STAFFEL23?ref_=atv_dp_season_select_s24', s24)
}

console.log('')
if (fehler.length) {
  console.error(`${fehler.length} Zusicherung(en) gerissen.`)
  process.exit(1)
}
console.log('Alle Zusicherungen zum Prime-Durchgang halten.')
