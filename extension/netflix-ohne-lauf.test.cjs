/**
 * Netflix-Durchgang: Bleibt ein Titel offen, ohne dass je ein Staffellauf startete, hält der Ausgang im
 * Diagnosebericht fest, was die Seite zeigte. Gefahren wird die echte `akNetflixTitelBilanz`; Titel erfunden.
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const REIHE = '900005'
const lies = (n) => readFileSync(`${__dirname}/${n}`, 'utf8')

async function bilanz({ laeufe, fertig = false, menueWirft = false }) {
  const speicher = new Map()
  const k = vm.createContext({
    sessionStorage: { getItem: (s) => speicher.get(s) ?? null, setItem: (s, w) => speicher.set(s, String(w)), removeItem: (s) => speicher.delete(s) },
  })
  k.globalThis = k
  for (const d of ['netflix-durchgang-steuerung.js', 'netflix-abzug.js', 'netflix-selbststart.js']) vm.runInContext(lies(d), k, { filename: d })
  k.akNetflixStaffelUnklar = () => null
  k.AK_NETFLIX_STAFFEL_FEHLT = 'x'
  if (laeufe) k.akNetflixAusgangMerken(REIHE, { laeufe })
  const folgen = [{ videoId: 1, seasonId: 's1' }, { videoId: 2, seasonId: 's1' }, { videoId: 3, seasonId: 's2' }]
  let geoeffnet = 0
  await k.akNetflixTitelBilanz(REIHE, {
    DURCHLAUF: { alleFolgen: folgen, gemeldet: new Set([1]) },
    standHolen: async () => {},
    fertig: () => fertig,
    offeneTitel: { [REIHE]: { staffeln: [{ nr: 1, offen: false }, { nr: 3, offen: true, ausserhalb: !menueWirft }] } },
    selbstVersuche: new Map(),
    gesendet: new Set(),
    spur: () => {},
    netflixStaffelnImMenue: async () => {
      geoeffnet++
      return [{ nr: 1 }, { nr: 2 }, { nr: 3 }]
    },
    gemerktesMenue: () => {
      if (menueWirft) throw new Error('Menü weg')
      return [{ nr: 1 }, { nr: 2 }, { nr: 3 }]
    },
    folgenJeStaffel: (f) => f.reduce((m, x) => m.set(x.seasonId, [...(m.get(x.seasonId) ?? []), x]), new Map()),
    gruppeOffen: () => false,
  })
  return { ...k.akNetflixAusgaenge()[REIHE], geoeffnet }
}

async function pruefen() {
  const a = await bilanz({})
  pruefe(
    'ohne Lauf: Menü, offene Staffel und je Gruppe das Urteil stehen im Ausgang',
    JSON.stringify(a.ohneLauf) === JSON.stringify({ menue: [1, 2, 3], offen: ['3 ausserhalb'], gruppen: [{ folgen: 2, offen: false, gemeldet: 1 }, { folgen: 1, offen: false, gemeldet: 0 }] }),
    a.ohneLauf,
  )
  pruefe('das Menü wird für den Bericht nicht geöffnet (einmal für das Urteil „Staffel fehlt“)', a.geoeffnet === 1, a.geoeffnet)
  pruefe('Gegenprobe: nach einem Lauf nichts dazu', (await bilanz({ laeufe: 1 })).ohneLauf === undefined)
  pruefe('Gegenprobe: erledigter Titel nichts dazu', (await bilanz({ fertig: true })).ohneLauf === undefined)
  const kaputt = await bilanz({ menueWirft: true }).catch((e) => ({ geworfen: String(e) }))
  pruefe('ein Fehler beim Lesen steht im Ausgang statt den Durchgang zu brechen', kaputt.ohneLauf?.fehler === 'Menü weg', kaputt)
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
    process.exit(1)
  }
  console.log('\nAlle Zusicherungen erfüllt.')
}
void pruefen()
