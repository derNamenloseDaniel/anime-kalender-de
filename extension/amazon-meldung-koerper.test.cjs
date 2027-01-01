/**
 * Was der Prime-Meldeknopf an den Worker schickt, Feld für Feld, für einunddreißig Zustände.
 *
 * Der Klick-Handler in `amazon.js` baut den Meldungskörper (`plattform`, `notiz`, `titelId`, `rohfolgen` …)
 * mitten im `fetch`. Wer ihn umbaut, soll sehen, dass dieselben Körper herausgehen: Die Soll-Werte stehen in
 * `amazon-meldung-koerper.fixture.json`, aufgenommen am Stand vor dem Umbau (`--schreiben` nimmt sie neu auf).
 * Zusätzlich stehen einzelne Felder hier als Literal, damit die Fixture nicht das einzige Orakel ist.
 */
const { readFileSync, writeFileSync } = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const { amazonQuellen } = require('./test-lader.cjs')

const FIXTURE = path.join(__dirname, 'amazon-meldung-koerper.fixture.json')
const QUELLEN = [
  'titel-bindung.js',
  'melde-sperre.js',
  'prime-stand.js',
  'prime-stand-ziele.js',
  'prime-durchgang-suche.js',
  'prime-region.js',
  'prime-bekannt.js',
  'roh-folge.js',
  'prime-meldung-koerper.js',
  'prime-seitentitel.js',
  'prime-titel-abgleich.js',
  'prime-briefkasten.js', 'prime-seiten-lage.js',
  ...amazonQuellen(),
]
const ASIN = 'B0GTN94C9M'
const JETZT = 1_756_080_000_000

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Seitenquelltext einer Staffel: Titel, Kennung, je Folge Tonspur und Nummer. */
function quelltext(folgen, zusatz = '', asin = ASIN) {
  const teile = [
    `<link rel="canonical" href="https://www.amazon.de/gp/video/detail/${ASIN}"/>`,
    '<title>Amazon.de: Kill Blue ansehen | Prime Video</title>',
    `${zusatz}{"titleID":"${asin}","seasonNumber":1,"episodeCount":${folgen},`,
  ]
  for (let n = 1; n <= folgen; n++) teile.push(`"audioTracks":["Deutsch"],"episodeNumber":${n},"titleType":"episode",`)
  teile.push('"benefitId":"animedigitalde"}')
  return teile.join('')
}

function listeMit(eintrag, schluessel = ASIN) {
  return {
    [schluessel]: {
      titel: 'Kill Blue',
      url: `https://www.amazon.de/dp/${ASIN}`,
      ...eintrag,
    },
  }
}

const EINTRAG_EINS = { eintraege: [{ id: 990001, name: 'Kill Blue', folgen: 12, offen: true }] }
const EINTRAG_ZWEI = {
  eintraege: [
    { id: 990001, name: 'A', folgen: 12 },
    { id: 990002, name: 'B', folgen: 12 },
  ],
}

/** Funde einer Staffel: `sprachen(i)` liefert die Tonspuren der i-ten Folge (ab 0). */
function funde(anzahl, sprachen) {
  return Array.from({ length: anzahl }, (_, i) => ({
    nummer: i + 1,
    sprachen: sprachen(i),
    titel: `Folge ${i + 1}`,
    zugaenge: ['animedigitalde'],
  }))
}
const DE = ['Deutsch', '日本語']
const JA = ['日本語']

/** Ein Zustand: Name, Folgenzahl laut Seite, gelesene Folgen, Listeneintrag, dazu Abweichungen. */
const fall = (name, gesamt, gelesen, liste, extra = {}) => ({ name, gesamt, funde: gelesen, liste, ...extra })
const ALLE_DE = funde(12, () => DE)
/** Acht lesbare Folgen und vier, die Prime in der Region nicht mehr zeigt (ohne Tonspur, `verfuegbar: false`). */
const GESPERRT = funde(12, () => DE).map((f, i) => (i < 8 ? f : { ...f, sprachen: [], verfuegbar: false }))

const SZENARIEN = [
  fall('gemischt', 12, funde(12, (i) => (i < 4 ? DE : JA)), EINTRAG_EINS),
  fall('alle deutsch', 12, ALLE_DE, EINTRAG_EINS),
  fall('alle japanisch', 12, funde(12, () => JA), EINTRAG_EINS),
  fall('teilweise geladen', 12, funde(6, () => DE), EINTRAG_EINS),
  fall('Film', 0, funde(1, () => DE), EINTRAG_EINS),
  fall('Kennung am Eintrag', 12, ALLE_DE, { id: 990009, ...EINTRAG_ZWEI }),
  fall('zwei Werke an der Adresse', 12, ALLE_DE, EINTRAG_ZWEI),
  fall('Seite unbekannt', 12, ALLE_DE, { unbekannt: true, eintraege: [] }),
  fall('aus Suche', 12, ALLE_DE, { ausSuche: true, url: 'https://www.amazon.de/s?k=kill+blue', ...EINTRAG_EINS }),
  fall('nicht abrufbar', 12, [], EINTRAG_EINS, { tot: true }),
  fall('Region weg', 12, ALLE_DE, EINTRAG_EINS, { zusatz: 'In deiner Region nicht mehr auf Prime Video verfügbar ' }),
  fall('andere Seitenadresse', 12, ALLE_DE, EINTRAG_EINS, { pfad: '/gp/video/detail/B0ANDERE99' }),
  fall('Prime-Abo', 12, ALLE_DE, EINTRAG_EINS, { seite: { zugaenge: ['prime'], gti: 'amzn1.dv.gti.test-1' } }),
  fall('Kanal-Abo und Kauf', 12, ALLE_DE, EINTRAG_EINS, { seite: { zugaenge: ['crunchyrollde'], kaufbar: true } }),
  fall('nur Kauf', 12, ALLE_DE, EINTRAG_EINS, { seite: { kaufbar: true, leihbar: true } }),
  fall('zwei Ausgaben', 12, ALLE_DE, EINTRAG_EINS, { seite: { staffel: 1, band: 'Season 1, Volume 1', staffeln: [{ nummer: 1 }, { nummer: 1 }] } }),
  fall('Seite nennt andere Kennung', 12, ALLE_DE, EINTRAG_EINS, { htmlAsin: 'B0SEITE123' }),
  fall('Auftrag meint andere Seite', 12, ALLE_DE, EINTRAG_EINS, { pfad: '/gp/video/detail/B0ANDERE99', schluessel: 'B0ANDERE99' }),
  fall('vier Folgen gesperrt', 12, GESPERRT, EINTRAG_EINS),
  fall('gemischt andersherum', 12, funde(12, (i) => (i < 6 ? JA : DE)), EINTRAG_EINS),
  fall('nicht abrufbar aus Suche', 12, [], { ausSuche: true, url: 'https://www.amazon.de/s?k=kill+blue', ...EINTRAG_EINS }, { tot: true }),
  fall('Film aus Suche', 0, funde(1, () => DE), { ausSuche: true, url: 'https://www.amazon.de/s?k=kill+blue', ...EINTRAG_EINS }),
  fall('Region weg und gesperrt', 12, GESPERRT, EINTRAG_EINS, { zusatz: 'In deiner Region nicht mehr auf Prime Video verfügbar ' }),
  fall('Kanal-Abo ohne Kauf', 12, ALLE_DE, EINTRAG_EINS, { seite: { zugaenge: ['crunchyrollde'] } }),
  fall('teilweise geladen, drei Folgen', 12, funde(3, () => DE), EINTRAG_EINS),
  fall('Kennung am Eintrag, ein Werk', 12, ALLE_DE, { id: 990008, ...EINTRAG_EINS }),
  fall('drei Ausgaben', 12, ALLE_DE, EINTRAG_EINS, { seite: { staffel: 2, band: 'Season 2, Volume 1', staffeln: [{ nummer: 2 }, { nummer: 2 }, { nummer: 2 }] } }),
  fall('Adresse wechselt nach dem Laden', 12, ALLE_DE, EINTRAG_EINS, { pfadNachLaden: '/gp/video/detail/B0NACHGELD' }),
  fall('Adresse wechselt, Kanal-Abo', 12, ALLE_DE, EINTRAG_EINS, { pfadNachLaden: '/gp/video/detail/B0ZWEITE00', seite: { zugaenge: ['crunchyrollde'] } }),
  fall('Prime-Abo und Kauf', 12, ALLE_DE, EINTRAG_EINS, { seite: { zugaenge: ['prime'], kaufbar: true, gti: 'amzn1.dv.gti.test-2' } }),
  fall('nur Kauf ohne Leihe', 12, ALLE_DE, EINTRAG_EINS, { seite: { kaufbar: true } }),
]

function classList(el) {
  const hat = (name) => el.className.split(' ').includes(name)
  return {
    toggle(name, an) {
      const teile = el.className.split(' ').filter((t) => t && t !== name)
      if (an === undefined ? !hat(name) : an) teile.push(name)
      el.className = teile.join(' ')
    },
    add: (name) => el.classList.toggle(name, true),
    remove: (name) => el.classList.toggle(name, false),
    contains: hat,
  }
}

function element(tag) {
  const el = {
    tag,
    className: '',
    dataset: {},
    disabled: false,
    title: '',
    placeholder: '',
    style: {},
    _text: '',
    children: [],
    hoerer: {},
    appendChild(kind) {
      el.children.push(kind)
      return kind
    },
    remove() {},
    addEventListener(art, fn) {
      el.hoerer[art] = fn
    },
    focus() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    get textContent() {
      return el._text + el.children.map((k) => k.textContent).join(' ')
    },
    set textContent(v) {
      el._text = v
      el.children = []
    },
  }
  el.classList = classList(el)
  return el
}

function dokument(html, angehaengt, serienTitel = 'Kill Blue') {
  const body = element('body')
  body.appendChild = (kind) => {
    angehaengt.push(kind)
    return kind
  }
  return {
    documentElement: { innerHTML: html, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } },
    body,
    title: `Amazon.de: ${serienTitel} ansehen | Prime Video`,
    createElement: (tag) => element(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    head: element('head'),
  }
}

/** Die Umgebung der Seite; `gemeldet` sammelt jeden POST samt Körper. */
function sandkasten(szenario, angehaengt, gemeldet, takte) {
  const sk = {
    globalThis: null,
    URLSearchParams,
    sessionStorage: szenario.speicher ? speicherAus(szenario.speicher) : { getItem: () => null, setItem() {} },
    AK_OFFENE_AMAZON: listeMit(szenario.liste, szenario.schluessel),
    location: { pathname: szenario.pfad ?? `/gp/video/detail/${ASIN}`, search: szenario.search ?? '' },
    document: dokument(quelltext(szenario.gesamt || 1, szenario.zusatz, szenario.htmlAsin).replace('Kill Blue', szenario.serienTitel ?? 'Kill Blue'), angehaengt, szenario.serienTitel),
    chrome: {
      runtime: { id: 'test-erweiterung' },
      storage: {
        local: { get: (k, cb) => (szenario.erledigt ? Promise.resolve({ amazonErledigt: szenario.erledigt }) : cb({})), set: (v, cb) => cb && cb() },
        sync: { get: () => Promise.resolve({ token: 'test-token' }) },
      },
    },
    akZaehler: (k, z) => z,
    window: {
      addEventListener(art, fn) {
        if (art === 'message') sk.__nachrichtenHoerer = fn
      },
    },
    fetch: (url, opts) => {
      if ((opts?.method ?? 'GET') === 'POST') gemeldet.push(JSON.parse(opts?.body ?? '{}'))
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) })
    },
    setInterval: (fn) => takte.push(fn),
    setTimeout: () => 0,
    clearInterval() {},
    console: { log() {}, warn() {}, error() {} },
    performance: { now: () => JETZT },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    Date: new Proxy(Date, { apply: () => new Date(JETZT), get: (z, p) => (p === 'now' ? () => JETZT : z[p]) }),
  }
  for (const n of [Set, Map, Number, String, Object, Array, Boolean, RegExp, Promise, Error]) sk[n.name] = n
  sk.JSON = JSON
  sk.Math = Math
  sk.encodeURIComponent = encodeURIComponent
  sk.decodeURIComponent = decodeURIComponent
  sk.globalThis = sk
  sk.window.document = sk.document
  return sk
}

const speicherAus = (karte) => ({ getItem: (k) => karte.get(k) ?? null, setItem: (k, v) => karte.set(k, String(v)), removeItem: (k) => karte.delete(k) })

const warteEinmal = () => new Promise((fertig) => setImmediate(fertig))

/** Speist die gelesenen Folgen ein, so wie `amazon-leser.js` sie als Nachricht schickt. */
function folgenEinspeisen(sk, szenario) {
  sk.__nachrichtenHoerer?.({
    source: sk.window,
    data: {
      marke: 'ak-amazon-folgen',
      schnappschuss: true,
      fuerAdresse: sk.location.pathname,
      gesamt: szenario.gesamt,
      ersetzt: true,
      asin: szenario.gelesenAsin ?? ASIN,
      funde: szenario.funde,
      seite: szenario.seite,
    },
  })
}

/** Lädt die Seite, speist die Folgen ein, klickt und gibt die gesendeten Körper zurück. */
async function lauf(szenario) {
  const angehaengt = []
  const gemeldet = []
  const takte = []
  const sk = sandkasten(szenario, angehaengt, gemeldet, takte)
  vm.runInNewContext(QUELLEN.map((n) => readFileSync(path.join(__dirname, n), 'utf8')).join(''), sk, { filename: 'amazon.js' })
  const takten = () => {
    for (let i = 0; i < 14; i++) for (const t of takte) t()
  }
  takten()
  if (szenario.erledigt) for (let i = 0; i < 5; i++) await warteEinmal()
  folgenEinspeisen(sk, szenario)
  takten()
  if (szenario.pfadNachLaden) sk.location.pathname = szenario.pfadNachLaden
  if (szenario.wechsel) {
    Object.assign(sk.location, { pathname: szenario.wechsel.pfad, search: '' })
    takten()
    folgenEinspeisen(sk, { ...szenario, gelesenAsin: szenario.wechsel.pfad.split('/').pop(), seite: szenario.wechsel.seite })
    takten()
  }
  const knopf = angehaengt.find((e) => (e.className || '').includes('ak-amazon-knopf'))
  if (szenario.tot) knopf.dataset.tot = 'true'
  knopf?.hoerer?.click?.()
  for (let i = 0; i < 5; i++) await warteEinmal()
  return { hatKnopf: Boolean(knopf), koerper: gemeldet }
}

async function sammle() {
  const ergebnis = {}
  for (const s of SZENARIEN) ergebnis[s.name] = await lauf(s)
  return ergebnis
}

/*
  Aufträge unter einer gti-Adresse (The Detective Is Already Dead, 24.12.2026): Die Weiterleitung landet auf der
  Seite einer Staffel, der Durchgang besucht danach die übrigen (Staffelwechsel im Dokument oder eigener Frame).
*/
const GTI = 'amzn1.dv.gti.631f1feb-57c1-4149-acb4-5cd5e5444f9b'
const [LANDUNG, FREMD] = ['B0HKK838BT', 'B0CNDC469M']
const gtiEintrag = (name) => ({ titel: name, url: `https://watch.amazon.de/detail?gti=${GTI}`, eintraege: [{ id: 152677, name }] })
const sprungSpeicher = () => new Map([['ak-prime-gti-sprung', JSON.stringify({ kennung: GTI, zeit: JETZT })]])
const SERIE = 'The Detective Is Already Dead'
const MIT_NUMMER = 'The Detective Is Already Dead: Staffel 2 (The Detective Is Already Dead Season 2)'

async function kennungAuf({ name, pfad, staffel, speicher = sprungSpeicher(), search = '', wechsel, erledigt }) {
  const eintrag = gtiEintrag(name)
  const szenario = { ...fall('gti', 12, ALLE_DE, eintrag), schluessel: GTI, pfad: `/gp/video/detail/${pfad}`, search, speicher, serienTitel: SERIE, gelesenAsin: pfad, seite: { staffel }, wechsel, erledigt }
  return (await lauf(szenario)).koerper[0]?.titelId
}

async function gtiAuftraege() {
  const landen = (name, staffel, extra) => kennungAuf({ name, pfad: LANDUNG, staffel, search: '?ref_=atv_dl_rdr', ...extra })
  const zu = (pfad, staffel) => ({ pfad: `/gp/video/detail/${pfad}`, seite: { staffel } })
  const pruefeKennung = async (name, soll, ist) => {
    const gefunden = await ist
    pruefe(`gti-Auftrag, ${name}`, gefunden === soll, gefunden)
  }
  await pruefeKennung('richtige Staffel behält die Kennung', 152677, landen(MIT_NUMMER, 2))
  await pruefeKennung('nach Wechsel auf Staffel 1 keine Kennung', null, landen(MIT_NUMMER, 2, { wechsel: zu(FREMD, 1) }))
  await pruefeKennung('Landung auf der falschen Staffel: keine Kennung', null, landen(MIT_NUMMER, 1))

  const speicher = sprungSpeicher()
  await landen(MIT_NUMMER, 2, { speicher })
  const serie = { serie: SERIE }
  const frame = (pfad, staffel, name = MIT_NUMMER) => kennungAuf({ name, pfad, staffel, speicher, erledigt: { [GTI]: serie } })
  await pruefeKennung('eigener Frame der Staffel 1: keine Kennung', null, frame(FREMD, 1))
  await pruefeKennung('eigener Frame der Staffel 2: Kennung', 152677, frame('B0ZWEITE00', 2))
  await pruefeKennung('„2nd Season“ zählt als Staffel 2', 152677, frame('B0ZWEITE00', 2, `${SERIE} 2nd Season`))

  const ohne = sprungSpeicher()
  await pruefeKennung('Name ohne Nummer: Landeseite behält die Kennung', 152677, landen(SERIE, 1, { speicher: ohne }))
  await pruefeKennung('Name ohne Nummer: andere Seite ohne Kennung', null, frame(FREMD, 2, SERIE))
  ohne.set(`ak-prime-gti-landung:${GTI}`, LANDUNG)
  await pruefeKennung('Name ohne Nummer: gemerkte Landeseite ohne ref behält sie', 152677, kennungAuf({ name: SERIE, pfad: LANDUNG, staffel: 1, speicher: ohne, erledigt: { [GTI]: serie } }))
  await pruefeKennung('Name ohne Nummer, nie gelandet: keine Kennung', null, kennungAuf({ name: SERIE, pfad: LANDUNG, staffel: 1, speicher: new Map(), erledigt: { [GTI]: serie } }))
  const alt = new Map([['ak-prime-gti-sprung', JSON.stringify({ kennung: GTI, zeit: JETZT - 130000 })]])
  await pruefeKennung('Name ohne Nummer: abgelaufener Sprung merkt nichts', null, landen(SERIE, 1, { speicher: alt, erledigt: { [GTI]: serie } }))
}

/** Vom Fixture unabhängige Eckwerte: je Zustand, was ankommen muss. */
function eckwerte(ist) {
  const k = (name) => ist[name].koerper
  const notiz = (name) => k(name)[0]?.notiz ?? ''
  pruefe('gemischt: eine Meldung je Folge, Folge 1 deutsch, Folge 5 nicht', k('gemischt').length === 12 && k('gemischt')[0].ton_de === 'ja' && k('gemischt')[4].ton_de === 'nein', k('gemischt').length)
  pruefe('gemischt: Rohfolgen tragen zwölf Einträge', k('gemischt')[0].rohfolgen.length === 12, k('gemischt')[0].rohfolgen.length)
  pruefe('alle deutsch: eine Meldung über zwölf Folgen', k('alle deutsch').length === 1 && k('alle deutsch')[0].folgen === 12, k('alle deutsch').map((m) => m.folgen))
  pruefe('alle deutsch: Notiz nennt die Seite und zwölf geprüfte Folgen', /^Amazon-Seite B0GTN94C9M: alle 12 Folgen geprüft/.test(notiz('alle deutsch')), notiz('alle deutsch'))
  pruefe('alle japanisch: ton_de nein', k('alle japanisch')[0]?.ton_de === 'nein', k('alle japanisch')[0]?.ton_de)
  pruefe('Kennung am Eintrag gewinnt', k('Kennung am Eintrag')[0]?.titelId === 990009, k('Kennung am Eintrag')[0]?.titelId)
  pruefe('zwei Werke an der Adresse: keine Kennung', k('zwei Werke an der Adresse')[0]?.titelId === null, k('zwei Werke an der Adresse')[0]?.titelId)
  pruefe('ein Werk an der Adresse: dessen Kennung', k('alle deutsch')[0]?.titelId === 990001, k('alle deutsch')[0]?.titelId)
  pruefe('nicht abrufbar: vorhanden nein', k('nicht abrufbar')[0]?.vorhanden === 'nein', k('nicht abrufbar')[0]?.vorhanden)
  pruefe('Region weg steht in der Notiz', notiz('Region weg').includes(', regionsperre=laut Seite nicht mehr im Abo'), notiz('Region weg'))
  pruefe('teilweise geladen: Notiz nennt „von 12“', notiz('teilweise geladen').includes('von 12 Folgen geladen'), notiz('teilweise geladen'))
  pruefe('Film: Notiz sagt „Film geprüft“', notiz('Film').includes(': Film geprüft'), notiz('Film'))
  pruefe('Seite unbekannt: Notiz sagt unbekannt=1', notiz('Seite unbekannt').includes('unbekannt=1'), notiz('Seite unbekannt'))
  pruefe('Prime-Abo: zugang=abo und gti in der Notiz', notiz('Prime-Abo').includes('zugang=abo, gti=amzn1.dv.gti.test-1'), notiz('Prime-Abo'))
  pruefe('Kanal-Abo: Kanal-Warnung und ueberKanal', notiz('Kanal-Abo und Kauf').includes('ACHTUNG: Kanal-Titel') && k('Kanal-Abo und Kauf')[0].ueberKanal === true, notiz('Kanal-Abo und Kauf'))
  pruefe('Adresse wechselt: Notiz nennt die neue Seitenadresse', notiz('Adresse wechselt nach dem Laden').endsWith(', Seitenadresse: B0NACHGELD'), notiz('Adresse wechselt nach dem Laden'))
  pruefe('zwei Ausgaben: Notiz nennt ausgaben=2', notiz('zwei Ausgaben').includes('ausgaben=2'), notiz('zwei Ausgaben'))
  pruefe('Auftrag meint andere Seite: keine Kennung', k('Auftrag meint andere Seite')[0]?.titelId === null, k('Auftrag meint andere Seite')[0]?.titelId)
  pruefe('vier gesperrt: Notiz nennt 4 in der Region gesperrt', notiz('vier Folgen gesperrt').includes('alle 8 Folgen geprüft, 4 in der Region gesperrt'), notiz('vier Folgen gesperrt'))
}

/** `freewithads` (kostenlos mit Werbung) ist kein Kanal; ein Kanal-Abo daneben bleibt einer. */
async function werbefrei() {
  const faelle = [
    ['nur freewithads', ['freewithads'], false],
    ['FreeWithAds in Großschreibung', ['FreeWithAds'], false],
    ['freewithads neben Kanal-Abo', ['freewithads', 'crunchyrollde'], true],
    ['nur Kanal-Abo', ['animedigitalde'], true],
    ['Kennung, die freewithads nur enthält', ['freewithadsde'], true],
    ['Kennung, die auf freewithads endet', ['xfreewithads'], true],
  ]
  for (const [name, zugaenge, kanal] of faelle) {
    const { koerper } = await lauf(fall(name, 12, ALLE_DE, EINTRAG_EINS, { seite: { zugaenge } }))
    const m = koerper[0]
    pruefe(`${name}: ueberKanal ${kanal}, Warnung passend`, m?.ueberKanal === kanal && m.notiz.includes('ACHTUNG: Kanal-Titel') === kanal, m && [m.ueberKanal, m.notiz])
    pruefe(`${name}: abos gehen unverändert mit`, JSON.stringify(m?.abos) === JSON.stringify(zugaenge), m?.abos)
  }
}

async function haupt() {
  const ist = await sammle()
  if (process.argv.includes('--schreiben')) {
    const zeilen = Object.entries(ist).map(([name, wert]) => ` ${JSON.stringify(name)}: ${JSON.stringify(wert)}`)
    writeFileSync(FIXTURE, `{\n${zeilen.join(',\n')}\n}\n`)
    console.log(`Fixture geschrieben: ${Object.keys(ist).length} Zustände`)
    return
  }
  const soll = JSON.parse(readFileSync(FIXTURE, 'utf8'))
  for (const s of SZENARIEN) {
    pruefe(`${s.name}: Körper wie vor dem Umbau`, JSON.stringify(ist[s.name]) === JSON.stringify(soll[s.name]), ist[s.name])
  }
  const leer = SZENARIEN.filter((s) => !ist[s.name].koerper.length).map((s) => s.name)
  pruefe('jeder Zustand schickt mindestens einen Körper', leer.length === 0, leer)
  eckwerte(ist)
  await gtiAuftraege()
  await werbefrei()
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) rot.`)
    process.exit(1)
  }
  console.log('\nMeldungskörper: alle Zusicherungen erfüllt.')
}

haupt()
