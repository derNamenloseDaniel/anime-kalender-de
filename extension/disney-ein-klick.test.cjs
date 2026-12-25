/**
 * Disney+: Ein Klick prüft und meldet in einem Zug (Daniel, 26.12.2026: „beim öffnen einer titel seite soll nichts passieren. erst
 * durch melde-button klick soll was passieren“). Vorher prüfte die Seite beim Öffnen von selbst, und der Klick schickte nur das
 * Ergebnis, mit fast demselben Fortschritt: Es sah aus, als sammle sie zweimal.
 *
 * Geschnitten aus `disney.js`: die echte `vielleichtPruefen`. Je Folge wird gezählt, wie oft Disney+ gefragt wird.
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const quelle = readFileSync(__dirname + '/disney.js', 'utf8')
const von = quelle.indexOf('  async function vielleichtPruefen() {')
const funktion = quelle.slice(von, quelle.indexOf('\n  }\n', von) + 5)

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
    melden: async () => void log.gemeldet++,
  })
  await vm.runInContext(`${funktion}\nvielleichtPruefen()`, ctx)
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
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('\nEin Klick genügt, gefragt wird einmal.')
})()
