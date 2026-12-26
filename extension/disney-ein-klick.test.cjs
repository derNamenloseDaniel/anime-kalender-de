/**
 * Disney+: Ein Klick prüft und meldet in einem Zug (Daniel, 26.12.2026: „beim öffnen einer titel seite soll nichts passieren. erst
 * durch melde-button klick soll was passieren“). Vorher prüfte die Seite beim Öffnen von selbst, und der Klick schickte nur das
 * Ergebnis, mit fast demselben Fortschritt: Es sah aus, als sammle sie zweimal.
 *
 * Geschnitten aus `disney.js`: die echte `vielleichtPruefen`. Je Folge wird gezählt, wie oft Disney+ gefragt wird. Der zweite Teil fährt dazu
 * die echten `meldeEinmal`, `melden` und `meldungAbschluss` und klickt, bevor der Token gelesen ist: je Folge genau eine Meldung (D1-Zeilen).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const quelle = readFileSync(__dirname + '/disney.js', 'utf8')
const von = quelle.indexOf('  async function vielleichtPruefen() {')
const funktion = quelle.slice(von, quelle.indexOf('\n  }\n', von) + 5)

/** Die Funktion `kopf` samt Rumpf, wörtlich aus `disney.js`. */
function schnitt(kopf) {
  const ab = quelle.indexOf(kopf)
  if (ab < 0) throw new Error(`nicht gefunden: ${kopf}`)
  return quelle.slice(ab, quelle.indexOf('\n  }\n', ab) + 5)
}
const netz = readFileSync(__dirname + '/disney-netz.js', 'utf8')
const MELDEN = [
  netz.slice(netz.indexOf('globalThis.akEinmalJe = ')),
  /^ {2}const meldeEinmal = .*$/m.exec(quelle)[0],
  ...['  async function melden() {', '  async function meldungAbschluss('].map(schnitt),
].join('\n')

const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Eine Seite mit drei Folgen; `antwort` ist, was Disney+ je Folge sagt. */
async function lauf({ durchgang = false, gemeldet = [], antwort = { sprachen: ['de', 'ja'] } } = {}) {
  const log = { gefragt: [], gemeldet: 0, signale: [], text: null }
  const ctx = vm.createContext({
    console: { log() {}, table() {} },
    Date,
    location: { href: 'https://www.disneyplus.com/browse/entity-1' },
    AK_DISNEY_DURCHGANG: { laeuft: () => durchgang },
    AK_DISNEY_WEG: {},
    akDisneyFehlendeStaffeln: () => [],
    WORKER: '',
    gelaufen: false,
    eintrag: { titel: 'Probe', url: 'https://www.disneyplus.com/browse/entity-1', staffeln: [{ nr: 1, offen: true }] },
    folgen: [1, 2, 3].map((nummer) => ({ staffel: 1, nummer, playbackId: `p${nummer}` })),
    anbieterStaffeln: [],
    ergebnisse: [],
    gemeldeteNummern: new Set(),
    gemeldeteHolen: async () => new Set(gemeldet),
    folgenSchluessel: (s, n) => `${s}e${n}`,
    nachStaffeln: (l) => `1e${l.map((f) => f.nummer).join(',')}`,
    zeigeUebersicht() {},
    zeigePruefung: (text) => (log.text = text),
    signal: (art, d) => log.signale.push([art, d.zuMelden]),
    inBahnen: (liste, tue) => Promise.all(liste.map(tue)),
    frage: async (id) => (log.gefragt.push(id), antwort),
    meldeEinmal: async () => void log.gemeldet++,
  })
  await vm.runInContext(`${funktion}\nvielleichtPruefen()`, ctx)
  return log
}

/** Prüfen und Melden mit den echten Funktionen; `stoere(klick, seite)` läuft, während der Token noch gelesen wird. `scheitert`: so viele Sendungen schlagen fehl. */
async function echterLauf({ stoere = () => {}, scheitert = 0 } = {}) {
  const log = { gesendet: [], klick: null, signale: [], gelesen: 0 }
  let tokenDa
  const token = new Promise((ja) => (tokenDa = ja))
  const gemeldeteNummern = new Set()
  const seite = { href: 'https://www.disneyplus.com/browse/entity-1' }
  const ctx = vm.createContext({
    console: { log() {}, table() {}, warn() {} },
    Date,
    location: seite,
    kennung: (url) => url.split('entity-')[1],
    AK_DISNEY_DURCHGANG: { laeuft: () => false },
    AK_DISNEY_WEG: {},
    AK_DISNEY_STAFFELN: { staffelnDerMeldung: () => [] },
    AK_DISNEY_NETZ: { sende: async (_, { body }) => (log.gesendet.push(body), scheitert-- > 0 ? { ok: false, fehler: 'HTTP 500' } : { ok: true }) },
    akDisneyFehlendeStaffeln: () => [],
    akDisneyStaffelnMerken() {},
    akKontext: { lesen: () => (log.gelesen++, token), keinTokenText: () => 'kein Token' },
    titelBindung: { karte: () => seite.href, gueltig: (k) => k === seite.href },
    WORKER: '',
    gelaufen: false,
    eintrag: { titel: 'Probe', url: 'https://www.disneyplus.com/browse/entity-1', staffeln: [{ nr: 1, offen: true }] },
    folgen: [1, 2, 3].map((nummer) => ({ staffel: 1, nummer, playbackId: `p${nummer}` })),
    anbieterStaffeln: [],
    ergebnisse: [],
    gemeldeteNummern,
    wartetAufUebernahme: new Set(),
    gemeldeteHolen: async () => new Set(),
    briefkastenHolen: async () => {},
    vorfallMelden() {},
    uhrzeit: () => '',
    naechsteUebernahme: () => 0,
    folgenSchluessel: (s, n) => `${s}e${n}`,
    nachStaffeln: (l) => `1e${l.map((f) => f.nummer).join(',')}`,
    zeigeUebersicht() {},
    zeigePruefung: (text, o = {}) => (log.klick = o.klick ?? null),
    signal: (art) => log.signale.push(art),
    inBahnen: (liste, tue) => Promise.all(liste.map(tue)),
    frage: async () => ({ sprachen: ['de', 'ja'] }),
    meldungKoerper: (r) => `e${r.nummer}`,
  })
  const fertig = vm.runInContext(`${funktion}\n${MELDEN}\nvielleichtPruefen()`, ctx)
  for (let i = 0; i < 50 && !log.gelesen; i++) await null
  const danach = stoere(log.klick, seite, ctx)
  tokenDa({ token: 't' })
  await fertig
  await danach
  return log
}

void (async () => {
  console.log('Disney+: ein Klick prüft und meldet\n')
  let l = await lauf()
  pruefe('nach dem Prüfen wird ohne zweiten Klick gemeldet, einmal', l.gemeldet === 1, l)
  pruefe('Disney+ wird je Folge genau einmal gefragt', l.gefragt.join() === 'p1,p2,p3', l.gefragt)
  l = await lauf({ durchgang: true })
  pruefe('im Durchgang meldet nur der Durchgang (Signal), die Seite nicht zusätzlich', l.gemeldet === 0 && l.signale.join() === 'geprueft,3', l)
  l = await lauf({ gemeldet: ['1e1', '1e2', '1e3'] })
  pruefe('alles schon gemeldet: keine Frage, keine Meldung', l.gemeldet === 0 && !l.gefragt.length && /gemeldet$/.test(l.text), l)
  l = await lauf({ antwort: { fehler: 'HTTP 403' } })
  pruefe('keine Antwort von Disney+: nichts gemeldet, der Grund steht da', l.gemeldet === 0 && /HTTP 403/.test(l.text), l)
  console.log('\nKlick in das Zeitfenster vor „melde n/m“')
  let e = await echterLauf()
  pruefe('ohne Klick: je Folge eine Meldung, danach nicht mehr klickbar', e.gesendet.join() === 'e1,e2,e3' && e.klick === null, e)
  e = await echterLauf({ stoere: (klick) => Promise.all([klick(), klick()]) })
  pruefe('zwei Klicks, bevor der Token da ist: weiter je Folge genau eine Meldung', e.gesendet.join() === 'e1,e2,e3' && e.gelesen === 1, e)
  e = await echterLauf({ scheitert: 3 })
  pruefe('alles gescheitert: der Knopf sendet erneut', e.gesendet.length === 3 && typeof e.klick === 'function', e)
  await e.klick()
  pruefe('der Klick danach sendet genau die drei noch einmal', e.gesendet.length === 6 && e.klick === null, e)
  e = await echterLauf({ stoere: (_, seite, ctx) => ((seite.href = 'https://www.disneyplus.com/browse/entity-2'), vm.runInContext('meldeEinmal()', ctx)) })
  pruefe('anderer Titel: sein Melden wartet nicht auf das des vorigen', e.gelesen === 2 && e.gesendet.join() === 'e1,e2,e3', e)
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('\nEin Klick genügt, gefragt wird einmal.')
})()
