/**
 * Prime-Durchgang: Sendet ein Frame nichts, nennt der Bericht den Zweig statt nur „kein Knopf“, dazu die Kennung des
 * lokalen Hakens und die Seite, auf der die Umleitung landete. „Schon gemeldet“ gilt nur mit Beleg: Der Briefkasten
 * führt genau diese Seite und der Knopf ist deshalb weg.
 *
 * Gefahren werden die echten Funktionen aus `amazon.js`, `amazon-knopf-zeichnen.js`, `prime-region.js` und
 * `prime-titelseite.js`. Titel und Kennungen sind erfunden.
 */
const vm = require('node:vm')
const { lies } = require('./test-kulisse-amazon.cjs')
const { amazonQuelltext } = require('./test-lader.cjs')

const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const amazon = amazonQuelltext()
const zeichnen = lies('amazon-knopf-zeichnen.js')
const GTI = 'amzn1.dv.gti.00000000-0000-0000-0000-000000900001'
const SEITE = 'B000900001'
const URL_LISTE = `https://watch.amazon.de/detail?gti=${GTI}`

const schneide = (quelle, von, bis) => {
  const a = quelle.indexOf(von)
  const b = quelle.indexOf(bis, a)
  if (a < 0 || b < 0) throw new Error(`nicht gefunden: ${von}`)
  return quelle.slice(a, b)
}

function welt(extra = {}) {
  const w = { uhr: 1_000_000, gepostet: [], gespeichert: {} }
  const k = vm.createContext({
    Date: class extends Date {
      static now() { return w.uhr }
    },
    Set,
    Object,
    String,
    Boolean,
    Number,
    Math,
    JSON,
    knopf: { textContent: '', style: { display: '' }, dataset: {}, disabled: false, isConnected: true },
    location: { origin: 'https://www.amazon.de', pathname: `/gp/video/detail/${SEITE}` },
    sessionStorage: { setItem: (s, v) => (w.gespeichert[s] = v), removeItem: (s) => delete w.gespeichert[s], getItem: () => null },
    ...extra,
  })
  k.globalThis = k
  k.window = { parent: { postMessage: (d) => w.gepostet.push(d) } }
  for (const datei of ['prime-region.js', 'prime-titelseite.js', 'prime-durchgang-suche.js']) vm.runInContext(lies(datei), k)
  return { w, k }
}

/** Ein Frame, dessen Knopf der Zweig `weg` versteckt hat (`text`: stattdessen sichtbar mit diesem Text; `lose`: er hängt nicht im Kasten). */
function frame({ weg, text, seiteOffen, lose = false }) {
  const { w, k } = welt({
    asin: () => SEITE,
    sendetGerade: false,
    meldeSperre: { gesperrt: () => false },
    letzteMeldung: null,
    verbindungLebt: () => true,
    gesehen: { seite: { staffeln: [] } },
    seiteOffen: () => seiteOffen,
    listenId: GTI,
    erledigt: { [GTI]: { staffeln: { 1: '🇩🇪' } } },
    PRIME_RUHE_MS: 1000,
    PRIME_SEITE_HOECHSTENS_MS: 60_000,
  })
  vm.runInContext(schneide(amazon, '  const frameZustand = ', '  function primeTakt()'), k)
  k.knopf.textContent = text ?? '✓ melden'
  if (weg) k.akPrimeKnopfAus(k.knopf, weg)
  k.knopf.isConnected = !lose
  for (let t = 0; t < 12 && !w.gepostet.length; t++) {
    vm.runInContext('frameSchritt()', k)
    w.uhr += 500
  }
  return w.gepostet[0]
}

console.log('Frame: was er ohne Versand mitschickt')
const belegt = frame({ weg: 'staffel-gemeldet', seiteOffen: false })
pruefe('Zweig, Haken-Kennung, Haken und Zielseite stehen in der Antwort', JSON.stringify(belegt?.ohne) === JSON.stringify({ weg: 'staffel-gemeldet', schonGemeldet: true, seiteGemeldet: true, text: '✓ melden', listenId: GTI, haken: ['1'], ziel: `/gp/video/detail/${SEITE}` }), belegt?.ohne)
for (const weg of ['alles-gemeldet', 'seite-gemeldet']) {
  pruefe(`${weg}: mit Beleg schon gemeldet`, frame({ weg, seiteOffen: false })?.ohne?.schonGemeldet === true)
}
{
  /* Die echte Sperre versteckt den Knopf eines eben gemeldeten Films (5 Filme, 29.12.2026: weg null, Text „gemeldet ✓“). */
  const gesperrt = (vorher, seiteOffen) => {
    const { k } = welt({ Map, Promise, chrome: undefined })
    vm.runInContext(lies('melde-sperre.js'), k)
    k.AK_MELDE_SPEICHER = { laden: async () => {}, sichern: async () => {} }
    Object.assign(k.knopf, { setAttribute: () => {}, removeAttribute: () => {} })
    const sperre = k.AK_MELDE_SPERRE.fuer(k.knopf, { befund: () => 'film', angekommen: () => true, zeichneRoh: () => vorher && k.akPrimeKnopfAus(k.knopf, vorher), standVergessen: () => {}, lesen: null, schreiben: null })
    void sperre.vermerken()
    sperre.zeichnen()
    sperre.zeichnen()
    return k.akPrimeOhneKnopf(k.knopf, () => ({ seiteGemeldet: !seiteOffen, listenId: GTI, haken: [], ziel: '/x' }))
  }
  const film = gesperrt(null, false)
  pruefe('von der Melde-Sperre versteckt, mit Beleg: schon gemeldet', film?.schonGemeldet === true && film.weg === 'melde-sperre', film)
  pruefe('Gegenprobe: ohne Beleg bleibt er offen', gesperrt(null, true)?.schonGemeldet === false)
  const falsch = gesperrt('falsche-staffel', false)
  pruefe('Gegenprobe: ein anderer Zweig behält seinen Namen', falsch?.schonGemeldet === false && falsch.weg === 'falsche-staffel', falsch)
}
pruefe('Gegenprobe: führt der Briefkasten die Seite nicht, ist nichts belegt', frame({ weg: 'staffel-gemeldet', seiteOffen: true })?.ohne?.schonGemeldet === false)
for (const weg of ['falsche-staffel', 'unbekannt', 'kein-prime', 'suchseite']) {
  pruefe(`Gegenprobe: ${weg} ist nie „schon gemeldet“`, frame({ weg, seiteOffen: false })?.ohne?.schonGemeldet === false)
}
const sichtbar = frame({ text: '✓ Staffel 1 gemeldet', seiteOffen: false })
pruefe('sichtbarer Knopf „gemeldet“ mit Beleg zählt ebenso, ohne Versteck-Zweig', sichtbar?.ohne?.schonGemeldet === true && sichtbar.ohne.weg === null, sichtbar?.ohne)

const lose = frame({ seiteOffen: false, lose: true })
pruefe('Knopf nicht im Kasten, Briefkasten führt die Seite: schon gemeldet (11 Filme, 28.12.2026)', lose?.ohne?.schonGemeldet === true && lose.ohne.weg === 'nicht-im-kasten', lose?.ohne)
const loseOffen = frame({ seiteOffen: true, lose: true })
pruefe('Gegenprobe: ohne Beleg bleibt es offen, der Bericht nennt den fehlenden Knopf', loseOffen?.ohne?.schonGemeldet === false && loseOffen.ohne.seiteGemeldet === false && loseOffen.ohne.weg === 'nicht-im-kasten', loseOffen?.ohne)
const loseFalsch = frame({ weg: 'falsche-staffel', seiteOffen: false, lose: true })
pruefe('Gegenprobe: versteckt und lose, der Zweig entscheidet', loseFalsch?.ohne?.schonGemeldet === false && loseFalsch.ohne.weg === 'falsche-staffel', loseFalsch?.ohne)

console.log('Handliste: Wortlaut je Ursache')
pruefe('Knopf fehlt ohne Beleg: die Ursache steht da', /nichts gesendet \(der Melde-Knopf fehlt auf der Seite\)/.test(handliste(loseOffen?.ohne).zeile), handliste(loseOffen?.ohne).zeile)
function handliste(ohne) {
  const { k } = welt()
  const lauf = { titel: GTI, uebersprungen: [] }
  k.akPrimeFrameVerbuchen(lauf, GTI, { ok: true, gesendet: false, grund: 'kein Knopf', ohne }, URL_LISTE, new Set([URL_LISTE]), new Set(), 'Beispielfilm', () => {})
  return { k, lauf, zeile: lauf.uebersprungen[0] ?? '' }
}
const ruhig = handliste(belegt?.ohne)
pruefe('mit Beleg: „schon gemeldet, wird noch zugeordnet“ mit Link', ruhig.zeile === `Beispielfilm – schon gemeldet, wird noch zugeordnet → ${URL_LISTE}`, ruhig.zeile)
pruefe('der Bericht behält Zweig, Haken und Zielseite je Seite', JSON.stringify(ruhig.lauf.ohne) === JSON.stringify([{ kennung: GTI, ...belegt?.ohne }]), ruhig.lauf.ohne)
pruefe('falsche Staffel: die Ursache steht statt „kein Knopf“', /nichts gesendet \(andere Staffel geöffnet\)/.test(handliste({ weg: 'falsche-staffel', schonGemeldet: false }).zeile))
pruefe('unbekannte Seite: ebenso', /nichts gesendet \(Seite nicht erkannt\)/.test(handliste({ weg: 'unbekannt', schonGemeldet: false }).zeile))
pruefe('kein Prime-Angebot: ebenso', /\(kein Prime-Video-Angebot auf der Seite\)/.test(handliste({ weg: 'kein-prime', schonGemeldet: false }).zeile))
pruefe('Gegenprobe: ohne Angabe bleibt der Grund des Frames', /nichts gesendet \(kein Knopf\)/.test(handliste(undefined).zeile))

console.log('Ende des Laufs: die Angaben stehen im gespeicherten Ende (und damit im Bericht)')
{
  const { w, k } = welt({
    primeSpur: () => {},
    primeFrames: new Map(),
    PRIME_LAUF: 'lauf',
    PRIME_LAUF_ENDE: 'ende',
    liste: {},
    fertig: () => true,
    letzteSignatur: null,
    uebersichtZeichnen: () => {},
    dialog: {},
    primeBriefkastenFrisch: () => {},
    primeBriefkastenNachholen: () => {},
  })
  vm.runInContext(schneide(amazon, '  function primeLaufBeenden(', '  function primeBriefkastenFrisch()'), k)
  k.__lauf = ruhig.lauf
  ruhig.lauf.fertig = []
  vm.runInContext("primeLaufBeenden(__lauf, 'von Hand')", k)
  const ende = JSON.parse(w.gespeichert.ende ?? '{}')
  pruefe('das Ende trägt `ohne`', ende.ohne?.[0]?.weg === 'staffel-gemeldet', ende.ohne)
}

console.log('Frame: eine Staffel ohne Folgen wartet nicht bis zur Frist')
{
  const leer = (text, ticks) => {
    const { w, k } = welt({ asin: () => SEITE, sendetGerade: false, meldeSperre: { gesperrt: () => false }, letzteMeldung: null, verbindungLebt: () => true, gesehen: {}, PRIME_RUHE_MS: 1000, PRIME_SEITE_HOECHSTENS_MS: 60_000 })
    vm.runInContext(schneide(amazon, '  const frameZustand = ', '  function primeTakt()'), k)
    Object.assign(k.knopf, { textContent: text, disabled: true })
    for (let t = 0; t <= ticks; t++) {
      vm.runInContext('frameSchritt()', k)
      if (t < ticks) w.uhr += 500
    }
    return w.gepostet[0]
  }
  const text = 'Diese Staffel führt bei Amazon keine Folgen'
  pruefe('nach 4,5 s Stillstand noch nichts', leer(text, 9) === undefined)
  const a = leer(text, 10)
  pruefe('nach 5 s: Antwort mit demselben Grund wie an der Frist', a?.ok === false && a.grund === `Knopf blieb bei: ${text}`, a)
  pruefe('Gegenprobe: ein anderer Text wartet weiter', leer('Folgen werden geladen …', 30) === undefined)
}

console.log('Zeichnen: die Versteck-Zweige benennen sich')
{
  const lage = (name, bis, aufruf, extra) => {
    const { k } = welt({ staffelText: String, gemeldetMarke: () => {}, weiterText: null, weiterTextPfad: null, durchFuerPfad: null, staffelnDerSerie: () => ({ 1: 'x' }), staffelZahl: () => 2, titelKern: String, seitenTitel: () => 'x', erledigt: {}, listenId: GTI, gesehen: {}, ...extra })
    vm.runInContext(schneide(zeichnen, `  const ${name} = `, bis).replace(`const ${name} =`, `var ${name} =`), k)
    vm.runInContext(aufruf, k)
    return k.knopf.dataset.weg
  }
  const staffel = (gesamt) => lage('staffelGemeldetZeigen', '  /** Alles durch', "staffelGemeldetZeigen({ deutsch: true, jetzigeStaffel: '1' })", { gesamtDerSerie: () => gesamt })
  pruefe('Staffel gemeldet, weitere offen', staffel(2) === 'staffel-gemeldet')
  pruefe('Staffel gemeldet, keine weitere offen', staffel(1) === 'staffel-gemeldet')
  pruefe('alles gemeldet', lage('alleDurchZeigen', '  /** Wahr, wenn für diese Seite alles', 'alleDurchZeigen({ deutsch: true })') === 'alles-gemeldet')
}

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt.')
