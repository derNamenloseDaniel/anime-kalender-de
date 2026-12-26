/**
 * Disney+: Die offene Staffel wird beantwortet, gemeldete Titel kommen nicht zurück (04.12.2026).
 *
 * Daniel: „Welcome to Demon School! Iruma-kun“ und „My Hero Academia“ standen nach dem Durchgang wieder in der Liste.
 * Offen war eine Staffel, die Disney+ nicht führt (Iruma-kun Staffel 2: 24 Folgen; MHA Staffel 3: 25); der Durchgang
 * meldete stattdessen die vorhandene Staffel 1 erneut, und `istErledigt` zählte jede Meldung zur Adresse.
 *
 * Geprüft wird der echte Code: `disney-offene-staffel.js` und `disney-weg.js` laufen unverändert, `vielleichtPruefen`
 * und `istErledigt` werden aus `disney.js` geschnitten.
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const lies = (n) => readFileSync(`${__dirname}/${n}`, 'utf8')
const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const IRUMA = 'https://www.disneyplus.com/browse/entity-b042544d-cd7d-40c6-9be4-db79666a1b51'
const MHA = 'https://www.disneyplus.com/browse/entity-6c1cfdcd-a3b1-428a-8fe9-aa917d5b6371'
/* Die Listeneinträge wie in `offene-disney.js` (Stand 04.12.2026). */
const iruma = { titel: 'Welcome to Demon School! Iruma-kun', url: IRUMA, staffeln: [{ nr: 1, id: 101, folgen: 23, film: false, offen: false }, { nr: 2, id: 102, folgen: 24, film: false, offen: true }] }
const mha = {
  titel: 'My Hero Academia',
  url: MHA,
  staffeln: [
    { nr: 1, id: 201, folgen: 13, film: false, offen: false },
    { nr: 2, id: 202, folgen: 25, film: false, offen: false },
    { nr: 3, id: 203, folgen: 25, film: false, offen: true },
  ],
}

/** Ein Sandkasten mit echtem `disney-weg.js` und `disney-offene-staffel.js`, Speicher im Arbeitsspeicher, `fetch` mit Protokoll. */
function kasten({ fetchOk = true } = {}) {
  const speicher = new Map()
  const gesendet = []
  const k = vm.createContext({
    Date,
    JSON,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Math,
    Promise,
    localStorage: { getItem: (s) => speicher.get(s) ?? null, setItem: (s, v) => speicher.set(s, v) },
    fetch: async (_u, o) => (gesendet.push(JSON.parse(o.body)), { ok: fetchOk }),
  })
  k.globalThis = k
  k.akKontext = { lesen: async () => ({ token: 't' }), meldungKopf: () => ({}) }
  k.akVermerkGilt = () => true
  vm.runInContext(lies('disney-staffeln.js'), k)
  vm.runInContext(lies('disney-weg.js'), k)
  vm.runInContext(lies('disney-offene-staffel.js'), k)
  return { k, gesendet }
}

console.log('Disney+: offene Staffel beantworten\n')
const { k, gesendet } = kasten()
const seite = (...gesamt) => gesamt.map((g, i) => ({ name: `Staffel ${i + 1}`, gesamt: g }))

/* --- Welche offene Staffel fehlt? --- */
const nrn = (e, s) => k.akDisneyFehlendeStaffeln(e, s).map((st) => st.nr)
pruefe('Iruma-kun: Seite „1 Staffel, 23 Folgen“ → Staffel 2 fehlt', nrn(iruma, seite(23)).join() === '2', nrn(iruma, seite(23)))
pruefe('MHA: Seite mit 25 Folgen in Staffel 1 → Staffel 3 fehlt', nrn(mha, seite(25)).join() === '3', nrn(mha, seite(25)))
pruefe('Gegenfall: Disney+ führt Staffel 2 → nichts fehlt', nrn(iruma, seite(23, 24)).length === 0)
pruefe('Disney+ schlägt Staffel 2 der Staffel 1 zu (47 Folgen) → nicht behaupten', nrn(iruma, seite(47)).length === 0, nrn(iruma, seite(47)))
pruefe('Seite ohne Staffelliste → nicht behaupten', nrn(iruma, []).length === 0)
pruefe('Staffel ohne Folgenzahl auf der Seite → nicht behaupten', nrn(iruma, [{ name: 'Staffel 1', gesamt: undefined }]).length === 0)
pruefe('Extras zählen nicht als Staffel („Extras“ neben Staffel 1)', nrn(iruma, [...seite(23), { name: 'Extras', gesamt: 4 }]).join() === '2')
pruefe('Staffeln unklar (TMDB-Schnitt) → nicht behaupten', nrn({ ...iruma, staffelUnscharf: true }, seite(23)).length === 0)
const yozakura = { titel: 'Yozakura', url: 'u', staffeln: [{ nr: 1, id: 1, folgen: 12, film: false, offen: true }] }
pruefe('Yozakura (unsere Nummer 1 = Disney+ Staffel 2) → nicht behaupten', nrn(yozakura, seite(27, 12)).length === 0)
pruefe('Film → nicht behaupten', nrn({ ...iruma, staffeln: [{ nr: 1, id: 1, folgen: 1, film: true, offen: true }] }, seite(1)).length === 0)

/* --- Das staffelgenaue Nein --- */
async function main() {
  const weg = k.AK_DISNEY_WEG
  const fehlend = k.akDisneyFehlendeStaffeln(iruma, seite(23))
  const antwort = await k.akDisneyFehlendeBeantworten(iruma, fehlend, { worker: 'https://w/pruefung', anbieterStaffeln: seite(23), weg })
  pruefe('Nein gesendet: genau eine Meldung', gesendet.length === 1, gesendet.length)
  const m = gesendet[0] ?? {}
  pruefe('… für Staffel 2, vorhanden nein, gemessen, mit der Kennung der Staffel 2', m.staffel === 2 && m.vorhanden === 'nein' && m.art === 'gemessen' && m.titelId === 102, m)
  pruefe('… ohne Folgennummer (keine Folgenmeldung zu Staffel 1)', m.folge_nr === undefined && m.rohfolgen === undefined, m)
  pruefe('Kasten: „Staffel 2 nicht auf Disney+ · gemeldet“', antwort.ok && antwort.text === 'Staffel 2 nicht auf Disney+ · gemeldet', antwort)
  await k.akDisneyFehlendeBeantworten(iruma, fehlend, { worker: 'https://w/pruefung', anbieterStaffeln: seite(23), weg })
  pruefe('zweiter Durchgang sendet nichts erneut', gesendet.length === 1, gesendet.length)

  const fehl = kasten({ fetchOk: false })
  const nichtAngekommen = await fehl.k.akDisneyFehlendeBeantworten(iruma, fehl.k.akDisneyFehlendeStaffeln(iruma, seite(23)), { worker: 'w', anbieterStaffeln: seite(23), weg: fehl.k.AK_DISNEY_WEG })
  pruefe('Antwort 5xx: nicht vermerkt, Kasten sagt „Meldung kam nicht an“', !nichtAngekommen.ok && /kam nicht an/.test(nichtAngekommen.text), nichtAngekommen)

  /* --- Zählt eine Meldung? --- */
  const nein = (e) => (nr) => weg.gilt(k.akDisneyStaffelNeinSchluessel(e.url, nr), null)
  const keinNein = () => false
  const antwortet = (e, o) => k.akDisneyAntwortet(e, { nein: keinNein, ...o })
  pruefe('Iruma-kun: nur Staffel 1 gemeldet → nicht erledigt (Daniels Fall)', antwortet(iruma, { signal: true, gemeldet: new Set([1]) }) === false)
  pruefe('MHA: nur Staffel 1 gemeldet → nicht erledigt', antwortet(mha, { signal: true, gemeldet: new Set([1]) }) === false)
  pruefe('MHA: Staffel 1 und 2 gemeldet, Staffel 3 offen → nicht erledigt', antwortet(mha, { signal: true, gemeldet: new Set([1, 2]) }) === false)
  pruefe('Gegenfall: Meldung zur offenen Staffel → erledigt', antwortet(iruma, { signal: true, gemeldet: new Set([2]) }) === true)
  pruefe('Staffelgenaues Nein → erledigt, ohne dass noch eine Meldung zählt (Merkfrist abgelaufen)', antwortet(iruma, { signal: false, gemeldet: undefined, nein: nein(iruma) }) === true)
  pruefe('Nein zählt auch neben der alten Meldung zu Staffel 1', antwortet(iruma, { signal: true, gemeldet: new Set([1]), nein: nein(iruma) }) === true)
  pruefe('Nein nur für Staffel 2, Staffel 3 offen und unbeantwortet → nicht erledigt', antwortet({ ...mha, staffeln: mha.staffeln.map((s) => ({ ...s, offen: s.nr >= 2 })) }, { signal: true, gemeldet: new Set([1]), nein: (nr) => nr === 2 }) === false)
  pruefe('Ohne Meldung und ohne Nein → nicht erledigt', antwortet(iruma, { signal: false, gemeldet: undefined }) === false)
  pruefe('Meldung ohne bekannte Staffeln (Worker-Feld) → erledigt wie bisher', antwortet(iruma, { signal: true, gemeldet: undefined }) === true)
  pruefe('Yozakura: Meldung „Staffel 2“, offen unsere Nummer 1 → erledigt wie bisher', antwortet(yozakura, { signal: true, gemeldet: new Set([2]) }) === true)

  /* --- Der Durchgang auf der Titelseite: die echte `vielleichtPruefen` --- */
  const quelle = lies('disney.js')
  const von = quelle.indexOf('  async function vielleichtPruefen() {')
  const bis = quelle.indexOf('\n  }\n', von) + 5
  const lauf = async (e, staffelnSeite, gemeldetNummern) => {
    const kasten2 = kasten()
    const protokoll = { gefragt: [], zeilen: [], signale: [] }
    const ktx = vm.createContext({
      globalThis: kasten2.k,
      Date,
      Set,
      Math,
      console: { log() {}, table() {}, warn() {} },
      WORKER: 'https://w/pruefung',
      gelaufen: false,
      eintrag: e,
      folgen: [...Array(e === iruma ? 23 : 25)].map((_, i) => ({ staffel: 1, nummer: i + 1, playbackId: `p${i}` })),
      anbieterStaffeln: staffelnSeite,
      gemeldeteNummern: new Set(),
      gemeldeteHolen: async () => gemeldetNummern,
      folgenSchluessel: (s, n) => `${s ?? 1}e${n}`,
      nachStaffeln: (l) => `${l.length} Folgen`,
      frage: async (id) => (protokoll.gefragt.push(id), { sprachen: ['de'] }),
      inBahnen: async (liste, f) => Promise.all(liste.map(f)),
      zeigePruefung: (text, o) => protokoll.zeilen.push({ text, klasse: o?.klasse }),
      signal: (art, d) => protokoll.signale.push({ art, ...d }),
      ergebnisse: [],
      meldeEinmal: () => {},
    })
    vm.runInContext(`const zeigeUebersicht = () => {}\n${quelle.slice(von, bis)}\nthis.start = vielleichtPruefen`, ktx)
    await ktx.start()
    return { ...protokoll, gesendet: kasten2.gesendet }
  }
  const alle23 = new Set([...Array(23)].map((_, i) => `1e${i + 1}`))
  const a = await lauf(iruma, seite(23), alle23)
  pruefe('Durchgang Iruma-kun: kein Folgenabruf, keine Folgenmeldung zu Staffel 1', a.gefragt.length === 0 && a.gesendet.every((g) => g.vorhanden === 'nein'), { gefragt: a.gefragt.length, gesendet: a.gesendet.length })
  pruefe('… genau ein Nein zu Staffel 2', a.gesendet.length === 1 && a.gesendet[0].staffel === 2, a.gesendet)
  pruefe('… Kasten sagt, was passiert ist, Signal „nichts zu melden“ ohne Fehler', /Staffel 2 nicht auf Disney\+ · gemeldet/.test(a.zeilen.at(-1)?.text ?? '') && a.signale.at(-1)?.zuMelden === 0 && !a.signale.at(-1)?.fehler, a)
  const b = await lauf(iruma, seite(23, 24), alle23)
  pruefe('Gegenfall: Staffel 2 vorhanden → kein Nein, die Folgen der Seite werden geprüft wie bisher', b.gesendet.length === 0 && b.gefragt.length === 0 && b.signale.at(-1)?.zuMelden === 0, b)
  const c = await lauf(iruma, seite(23, 24), new Set())
  pruefe('Gegenfall: Staffel 2 vorhanden, nichts gemeldet → Folgen werden abgefragt und zum Melden angeboten', c.gefragt.length === 23 && c.signale.at(-1)?.zuMelden === 23 && c.gesendet.length === 0, { gefragt: c.gefragt.length, signale: c.signale })

  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('\nDie offene Staffel wird beantwortet, auch wenn Disney+ sie nicht führt.')
}

main()
