/**
 * Disney+: Titel, die nur der Stand des Workers kennt, werden auf ihrer Seite erkannt und geprüft (25.12.2026).
 *
 * Daniel am 25.12.2026: „alle durchgehen“ endete auf „Twisted-Wonderland: Episode of Savanaclaw“ nach zehn Sekunden mit
 * „von Hand übernommen“, der Bericht zeigte `eintrag: null`. Zwei Ursachen: Der Titel lag unter seiner Adresse in der Liste,
 * gesucht wird die Kennung; und gesucht wurde nur beim Seitenaufbau, der Stand kommt später.
 *
 * Geprüft werden die echten Funktionen aus `disney.js` (aus dem Quelltext geschnitten) mit der echten `disney-stand-ziele.js`.
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const lies = (datei) => readFileSync(`${__dirname}/${datei}`, 'utf8').replace(/\r\n/g, '\n')
const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const quelle = lies('disney.js')
function schneide(name) {
  const treffer = new RegExp(`\\n  (?:async )?function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}`).exec(quelle)
  if (!treffer) throw new Error(`${name}() nicht in disney.js`)
  return treffer[0]
}
const PAKET = 'https://www.disneyplus.com/browse/entity-aaaaaaaa-0000-4000-8000-000000000001'
const NEU = 'https://www.disneyplus.com/de-de/browse/entity-f81ee1cb-3794-4631-a8ff-adcf2c10e1f5'
const FREMD = 'https://www.disneyplus.com/de-de/browse/entity-bbbbbbbb-0000-4000-8000-000000000002'

/** Eine frisch geladene Seite unter `href`; der Stand kommt erst mit `standDa()`. */
function seite(href, ziele = [{ url: PAKET, titel: 'Paket' }, { url: NEU, titel: 'Savanaclaw', seit: '2026-12-20' }]) {
  const geklaert = []
  const k = vm.createContext({
    JSON,
    Date,
    URL,
    location: { href },
    sessionStorage: { getItem: () => null, setItem() {} },
    ZIEL_SCHLUESSEL: 'ak-disney-ziel',
    akGemeldetSeit: async () => {},
    akPruefstand: async () => ({ anbieter: [{ plattform: 'disneyplus', ziele }] }),
    AK_DISNEY_FREMD: { eintrag: () => null, standIstDa() {} },
    AK_DISNEY_BEANTWORTET: { entfernen() {}, klaere: (d) => geklaert.push(d.url) },
    gemeldeteHolen: async () => new Set(),
    vielleichtFehlerseite: () => false,
    dialogSchliessen() {},
    zeigeUebersicht() {},
    zeigePruefung() {},
    signal() {},
    MARKE_STEUER: 'x',
    window: { postMessage() {} },
  })
  k.globalThis = k
  vm.runInContext(lies('disney-stand-ziele.js'), k)
  vm.runInContext(
    `let seite, eintrag = null, gelaufen, angefordert, folgen = [], anbieterStaffeln = [], erwartet = 0, ergebnisse, gemeldeteNummern = new Set(), beantwortet, pruefKnopf = null
    const liste = { 'aaaaaaaa-0000-4000-8000-000000000001': { titel: 'Paket', url: '${PAKET}', staffeln: [{ nr: 1, id: 7, offen: true }] } }
    ${['kennung', 'zielFuer', 'pruefeAdresse', 'eintragNachtragen', 'eintragKlaeren'].map(schneide).join('\n')}
    globalThis.lies = () => ({ eintrag, folgen, liste })
    globalThis.folgenDa = (f) => (folgen = f)
    globalThis.standDa = () => globalThis.akDisneyStandEinarbeiten(liste, kennung).then(eintragNachtragen)`,
    k,
  )
  vm.runInContext('pruefeAdresse()', k)
  return { k, geklaert }
}

async function lauf() {
  const neu = seite(NEU)
  pruefe('vor dem Stand kennt die Seite den Titel nicht', !neu.k.lies().eintrag && neu.geklaert.length === 0)
  neu.k.folgenDa([{ staffel: 1, nummer: 1 }])
  await neu.k.standDa()
  const danach = neu.k.lies()
  pruefe('nach dem Stand ist es der Eintrag dieser Seite, mit der Adresse des Workers', danach.eintrag?.titel === 'Savanaclaw' && danach.eintrag.url === NEU, danach.eintrag)
  pruefe('die Prüfung beginnt genau einmal', neu.geklaert.join() === NEU, neu.geklaert)
  pruefe('schon gelesene Folgen bleiben', danach.folgen.length === 1, danach.folgen)
  pruefe('der Schlüssel ist die Kennung', Object.keys(danach.liste).includes('f81ee1cb-3794-4631-a8ff-adcf2c10e1f5'), Object.keys(danach.liste))
  await neu.k.standDa()
  pruefe('ein zweiter Abruf startet nichts erneut und verdoppelt nichts', neu.geklaert.length === 1 && Object.keys(neu.k.lies().liste).length === 2, neu.geklaert)

  const paket = seite(PAKET)
  await paket.k.standDa()
  pruefe('ein Titel aus dem Paket wird einmal geprüft, nicht zweimal', paket.geklaert.join() === PAKET, paket.geklaert)
  pruefe('und behält die Kennung seiner Staffel', paket.k.lies().liste['aaaaaaaa-0000-4000-8000-000000000001'].staffeln[0].id === 7)

  const fremd = seite(FREMD)
  await fremd.k.standDa()
  pruefe('eine Seite, die niemand sucht, bleibt still', fremd.k.lies().eintrag === null && fremd.geklaert.length === 0)

  const start = seite('https://www.disneyplus.com/de-de/home')
  await start.k.standDa()
  pruefe('die Startseite bleibt still', start.k.lies().eintrag === null && start.geklaert.length === 0)

  const ohne = seite(NEU, [{ url: 'https://www.disneyplus.com/de-de/seltsam', titel: 'Ohne Kennung' }])
  await ohne.k.standDa()
  pruefe('eine Adresse ohne Kennung zählt weiter mit, unter ihrer Adresse', ohne.k.lies().liste['https://www.disneyplus.com/de-de/seltsam']?.titel === 'Ohne Kennung')
}

lauf().then(() => {
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
    process.exit(1)
  }
  console.log('\nAlle Zusicherungen halten.')
})
