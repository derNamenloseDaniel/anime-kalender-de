/**
 * „Keine Folgen für diese Staffel“ ist meldbar, sobald belegt ist, dass die Seite geladen und leer ist (Kandagawa Jet Girls
 * `B0B8RZ77M4`, 30.12.2026: Seite mit Titel und Staffel, ohne Liste, Reiter und Folgenzahl; der Knopf blieb gesperrt).
 * Gefahren werden die echten Funktionen aus `prime-region.js`, `amazon-knopf-ungeladen.js`, `amazon-knopf-zeichnen.js` und der
 * Frame-Takt aus `amazon.js`. Klick und Inhalt der Meldung: `amazon-melden-spa-wechsel.test.cjs`.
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

const SEITE = 'B0B8RZ77M4'
const LEER = '✕ keine Folgen für diese Staffel — melden'
const GESPERRT = 'Diese Staffel führt bei Amazon keine Folgen'
const LAGE = { hatFolgenReiter: false, folgenLautSeite: null, fehlerseite: false, stoerung: false, regionWeg: false, nichtAbrufbar: false, hatLaufzeit: false }
/** Der Stand aus dem Bericht vom 30.12.2026. */
const stand = (seite = {}, rest = {}) => ({
  fuerAdresse: `/gp/video/detail/${SEITE}|`,
  gesamt: null,
  jeFolge: new Map(),
  gesperrt: new Map(),
  rohFolgen: [],
  abschnitte: { gesamt: 0, offen: 0, log: [], unlesbar: 0 },
  seite: seite && { kennung: SEITE, titel: 'Kandagawa Jet Girls: Season 1', staffel: 1, sorte: 'season', folgenGesamt: null, staffeln: [{ kennung: SEITE, nummer: 1 }], ...seite },
  ...rest,
})

const region = vm.createContext({})
region.globalThis = region
vm.runInContext(lies('prime-region.js'), region)
const belegt = (gesehen, lage = {}, eintrag = {}, hier = SEITE) => region.akPrimeLeerBelegt({ gesehen, seitenLage: () => ({ ...LAGE, ...lage }), asin: () => hier, eintrag })

console.log('Beleg „geladen und leer“')
pruefe('Kandagawa Jet Girls: belegt', belegt(stand()) === true)
pruefe('weitere Staffel mit eigener Kennung: belegt', belegt(stand({ staffel: 2, folgenGesamt: 12, staffeln: [{ kennung: 'B0ANDERE01' }, { kennung: SEITE }] })) === true)
pruefe('Kopf nennt eine andere Kennung, die Antwort galt aber dieser Adresse: belegt', belegt(stand({ kennung: 'B0KOPF0001' })) === true)
const nein = {
  'Seite noch nicht gelesen': [stand(null)],
  'Kopf ohne Titel': [stand({ titel: null })],
  'Kopf ohne Staffelnummer': [stand({ staffel: null })],
  'Stand gehört zur vorigen Seite': [stand({ kennung: 'B0VORIGE01' }, { fuerAdresse: '/gp/video/detail/B0VORIGE01|' })],
  Film: [stand({ sorte: 'movie' })],
  'einzelne Folge': [stand({ sorte: 'episode' })],
  'Folge gelesen': [stand({}, { jeFolge: new Map([[1, ['Deutsch']]]) })],
  'gesperrte Folge gelesen': [stand({}, { gesperrt: new Map([[1, {}]]) })],
  'nur Folgen ohne Nummer': [stand({}, { rohFolgen: [{ kennung: 'x' }] })],
  'Antwort nennt eine Folgenzahl': [stand({}, { gesamt: 12 })],
  'Abschnitte vorhanden': [stand({}, { abschnitte: { gesamt: 2, offen: 2 } })],
  'einzige Staffel, Kopf nennt 12 Folgen': [stand({ folgenGesamt: 12 })],
  'zwei Staffeln unter dieser Kennung': [stand({ staffeln: [{ kennung: SEITE, nummer: 1 }, { kennung: SEITE, nummer: 2 }] })],
  Suchtreffer: [stand(), {}, { ausSuche: true }],
  'Seite ohne Kennung': [stand({ kennung: null }), {}, {}, null],
}
for (const [name, a] of Object.entries(nein)) pruefe(`nicht belegt: ${name}`, belegt(...a) === false)
for (const [feld, wert] of Object.entries({ hatFolgenReiter: true, folgenLautSeite: 12, fehlerseite: true, stoerung: true, regionWeg: true, nichtAbrufbar: true, hatLaufzeit: true })) {
  pruefe(`nicht belegt: ${feld}`, belegt(stand(), { [feld]: wert }) === false)
}

console.log('Der Knopf')
/** Zeichnet den Knopf einer Seite ohne gelesene Folge, `ms` nach dem letzten Fortschritt. */
function knopfBei({ gesehen = stand(), lage = {}, ms = 9000, wartet = true, ...schalter } = {}) {
  const knopf = { textContent: '', title: '', disabled: null, dataset: {}, style: {} }
  const k = vm.createContext({
    Date: class extends Date {
      static now() {
        return 1_000_000
      }
    },
    AK_ZEICHNEN_WELT: {
      knopf,
      gesehen,
      eintrag: { titel: 'Kandagawa Jet Girls' },
      asin: () => SEITE,
      seitenLage: () => ({ ...LAGE, ...lage }),
      letzterFortschritt: 1_000_000 - ms,
      notiere: () => {},
      istFilmSeite: () => false,
      quelltextVeraltet: () => false,
      filmAusSeite: () => null,
      erledigt: {},
      listenId: SEITE,
      gemeldeteStaffel: null,
      seiteOffen: () => true,
      staffelSchluessel: () => '1',
      vorfallMelden: async () => {},
    },
  })
  k.globalThis = k
  vm.runInContext(lies('prime-region.js'), k)
  vm.runInContext(lies('amazon-knopf-ungeladen.js'), k)
  k.AK_ZEICHNEN_WELT.zeichnenUngeladen({ stoerung: false, fehlerseite: false, regionWeg: false, nichtAbrufbar: false, wartet, ladeFristReif: ms > 8000, ...schalter })
  return knopf
}
const bietet = (k) => k.textContent === LEER && k.disabled === false && k.dataset.tot === 'true'
const sperrt = (k, text) => k.textContent === text && k.disabled === true && k.dataset.tot === 'false'
pruefe('geladen und leer: nach 8 s meldbar', bietet(knopfBei()), knopfBei())
pruefe('… auch ohne laufende Frist', bietet(knopfBei({ wartet: false })))
pruefe('… vorher nicht, auch nicht als „nicht abrufbar“', sperrt(knopfBei({ ms: 7000 }), 'Tonspuren noch nicht geladen') && sperrt(knopfBei({ ms: 7000, wartet: false }), 'Tonspuren noch nicht geladen'), knopfBei({ ms: 7000, wartet: false }))
pruefe('ohne Beleg: gesperrt, kein „weg“', sperrt(knopfBei({ gesehen: stand(null) }), GESPERRT) && sperrt(knopfBei({ gesehen: stand(null), wartet: false }), GESPERRT), knopfBei({ gesehen: stand(null), wartet: false }))
pruefe('Seite nennt eine Folgenzahl: gesperrt, kein „weg“', sperrt(knopfBei({ lage: { folgenLautSeite: 12 }, wartet: false }), 'Tonspuren nicht gefunden — Seite neu laden'), knopfBei({ lage: { folgenLautSeite: 12 }, wartet: false }))
/* Peace Maker Kurogane, 19.09.2026: Auf Amazons 404 überschrieb „führt keine Folgen" nach 8 s den Melde-Knopf. */
pruefe('Fehlerseite bleibt „nicht abrufbar — melden“', knopfBei({ fehlerseite: true, wartet: false }).textContent === '✕ nicht abrufbar — melden')
pruefe('Regionssperre bleibt „in dieser Region …“', /^✕ in dieser Region/.test(knopfBei({ regionWeg: true }).textContent))
pruefe('„derzeit nicht verfügbar“ bleibt', knopfBei({ nichtAbrufbar: true }).textContent === '✕ derzeit nicht verfügbar — melden')

const amazon = amazonQuelltext()
const schneide = (quelle, von, bis) => {
  const a = quelle.indexOf(von)
  const b = quelle.indexOf(bis, a)
  if (a < 0 || b < 0) throw new Error(`nicht gefunden: ${von}`)
  return quelle.slice(a, b)
}
{
  /* Gelesene Folgen auf einer Seite ohne Folgenliste stammen aus einer anderen Staffel: Bis 31.12.2026 ging daraus ein „weg“ für den ganzen Verweis. */
  const knopf = { textContent: '', title: '', disabled: null, dataset: {} }
  const k = vm.createContext({ knopf, Date: { now: () => 1_000_000 }, String, letzterFortschritt: 991_000 })
  vm.runInContext(schneide(lies('amazon-knopf-zeichnen.js'), '  const sperrenVorMelden = ', '    if (!nichtAbrufbar && !istFilm').replace('const sperrenVorMelden =', 'var sperrenVorMelden =') + '}', k)
  const endet = vm.runInContext("sperrenVorMelden({ deutsch: true, istFilm: false, fehlerseite: false, regionWeg: false, lageJetzt: { hatFolgenReiter: false, folgenLautSeite: null } })", k)
  pruefe('Folgen einer anderen Staffel: neu laden statt melden', endet === true && knopf.textContent.startsWith('↻') && knopf.dataset.tot === 'false' && knopf.dataset.neuLaden === 'true', knopf)
}
{
  /* Kommt die Antwort der Seite erst nach der Frist, muss der Knopf neu gezeichnet werden. */
  const aufruf = /const stand = globalThis\.akPrimeZeichenStand\(([^\n]*)\)\n/.exec(lies('amazon-knopf-zeichnen.js'))?.[1]
  const zeichen = (gesehen) => vm.runInNewContext(`[${aufruf}].join('|')`, { deutsch: false, geladen: 0, gesehen, wartet: false, zahlenStehen: true, freigabeReif: true, ladeFristReif: true, standGeladen: true })
  pruefe('verspätete Antwort ändert die Zeichenkette', zeichen(stand(null)) !== zeichen(stand()))
}

console.log('Der Durchgang')
/** Frame-Takt alle 500 ms mit diesem Knopftext; Ergebnis: nach wie vielen ms geklickt wurde. */
function klickNach(text) {
  const w = { uhr: 1_000_000, klick: null }
  const k = vm.createContext({
    Date: class extends Date {
      static now() {
        return w.uhr
      }
    },
    knopf: { textContent: text, style: { display: '' }, dataset: {}, disabled: false, isConnected: true, click: () => (w.klick ??= w.uhr - 1_000_000) },
    location: { origin: 'https://www.amazon.de', pathname: `/gp/video/detail/${SEITE}` },
    sessionStorage: { setItem: () => {}, getItem: () => null },
    window: { parent: { postMessage: () => {} } },
    asin: () => SEITE,
    sendetGerade: false,
    meldeSperre: { gesperrt: () => false },
    letzteMeldung: null,
    verbindungLebt: () => true,
    gesehen: {},
    PRIME_RUHE_MS: 1000,
    PRIME_SEITE_HOECHSTENS_MS: 60_000,
  })
  k.globalThis = k
  for (const datei of ['prime-region.js', 'prime-titelseite.js', 'prime-durchgang-suche.js']) vm.runInContext(lies(datei), k)
  vm.runInContext(schneide(amazon, '  const frameZustand = ', '  function primeTakt()'), k)
  for (let t = 0; t <= 20 && w.klick === null; t++) {
    vm.runInContext('frameSchritt()', k)
    w.uhr += 500
  }
  return w.klick
}
pruefe('„keine Folgen“ klickt er erst nach 5 s Ruhe', klickNach(LEER) === 5000, klickNach(LEER))
pruefe('Kontrolle: jede andere Meldung nach 1 s', klickNach('🇩🇪 Deutsch · 12 Folgen · melden') === 1000, klickNach('🇩🇪 Deutsch · 12 Folgen · melden'))

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt.')
