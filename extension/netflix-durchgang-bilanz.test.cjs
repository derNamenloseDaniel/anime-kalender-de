/**
 * Netflix-Durchgang: „gemessen“ heißt, der Worker hat eine Meldung angenommen; jeder besuchte Titel steht genau einmal da (27.12.2026).
 *
 * Anlass: Ein Lauf endete mit „4 besucht, 4 gemessen, 0 warten auf Übernahme“, beim Worker kam nur für einen Titel etwas an. Gezählt wurde
 * jeder Titel, dessen Staffeln der Lauf abgearbeitet hatte, auch ein weiter offener; sein Grund stand nirgends.
 *
 * 1. Die Zählung (`akNetflixBilanz`, `akNetflixEnde`) und ihre Anzeige im Endkasten.
 * 2. Das Urteil „Staffel gibt es bei Netflix nicht“ für einen zweiten Titel auf derselben Adresse (`ausserhalb`).
 * 3. Die Merkliste: Das Urteil gilt, bis sich die Staffelzahl ändert, und zählt nirgends mit.
 * 4. Ganze Läufe durch beide Welten (`test-netflix-zwei-welten.cjs`): gemessen, Staffel fehlt, Staffel nicht erkannt, Worker lehnt ab.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')
const { zweiWelten } = require('./test-netflix-zwei-welten.cjs')
const { speicherNeu, stand } = require('./test-zurueck-speicher.cjs')

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
process.on('unhandledRejection', (e) => {
  console.error('  ✗ unbehandelt:', e)
  process.exit(1)
})

const FEHLT = 'Staffel gibt es bei Netflix nicht'
const kontextNeu = () => {
  const k = { console: { log() {}, info() {} }, akProtokoll: (art, daten) => k.protokoll.push({ art, daten }), protokoll: [] }
  k.globalThis = k
  vm.createContext(k)
  for (const d of ['netflix-uebernahme.js', 'netflix-durchgang-steuerung.js', 'netflix-zurueckgestellt.js', 'netflix-selbststart.js', 'durchgang-ende.js']) {
    vm.runInContext(readFileSync(resolve(__dirname, d), 'utf8'), k, { filename: d })
  }
  return k
}
const summe = (z) => z.gemessen + z.nichtDa + Object.values(z.gruende).reduce((a, b) => a + b, 0)

/** Der Fall vom 27.12.2026: SpongeBob kam an, Lukas hat die Staffel nicht, bei Miraculous und Pettersson blieb die Staffel unerkannt. */
function zaehlung() {
  const k = kontextNeu()
  const gruende = new Map([
    ['70155547', 'fertig'],
    ['81691739', FEHLT],
    ['80164216', 'Staffel nicht erkannt, nicht gemeldet'],
    ['80227705', 'Staffel nicht erkannt, nicht gemeldet'],
  ])
  const vorfaelle = []
  const ende = k.akNetflixEnde('kein offener Auftrag mehr', gruende, new Set(['70155547']), [...gruende.keys()], {}, new Set(), (art, d) => vorfaelle.push([art, d]), new Map())
  pruefe('Fall 27.12.: vier besucht, einer gemessen', ende.zaehlung.besucht === 4 && ende.zaehlung.gemessen === 1, ende.zaehlung)
  pruefe('… besucht ist die Summe der Teile', summe(ende.zaehlung) === 4, ende.zaehlung)
  pruefe('… die drei anderen stehen je Grund', JSON.stringify(ende.zaehlung.gruende) === JSON.stringify({ [FEHLT]: 1, 'Staffel nicht erkannt': 2 }), ende.zaehlung.gruende)
  pruefe('… drei bleiben offen und stehen in der Liste', ende.uebersprungen.join() === '81691739,80164216,80227705', ende.uebersprungen)
  pruefe('… der Text nennt alles', ende.text === ` · besucht 4, gemessen 1, ${FEHLT} 1, Staffel nicht erkannt 2, wartet auf Übernahme 0`, ende.text)
  const text = JSON.parse(vorfaelle[0][1].text)
  pruefe('… der Vorfall nennt die Kennungen je Grund', vorfaelle.length === 1 && text.titel['Staffel nicht erkannt'].join() === '80164216,80227705' && text.gemessen === 1, text)
  pruefe('… das Protokoll ebenso', k.protokoll[0].daten.titel[FEHLT].join() === '81691739' && k.protokoll[0].daten.besucht === 4 && k.protokoll[0].daten.gemessen === 1, k.protokoll)
  const offen = { 1: { staffeln: [{ nr: 1, offen: true }] }, 2: { staffeln: [{ nr: 1, offen: true }] } }
  const warten = k.akNetflixEnde('x', new Map(), new Set(['1']), ['1'], offen, new Set(['1', '2']), null, new Map())
  pruefe('ein besuchter Titel zählt nicht zusätzlich als wartend', warten.zaehlung.wartend === 1, warten.zaehlung)

  const kasten = k.akDurchgangEndeText(k.akNetflixEndeDaten(ende, 0, (id) => ({ titel: `T${id}`, grund: gruende.get(id) })))
  pruefe(
    'Endkasten: Zahlen je Grund, Unerkanntes bleibt offen, die fehlende Staffel ist beantwortet',
    kasten ===
      `Durchgang fertig\n4 besucht · 1 gemessen · 1 ${FEHLT} · 2 Staffel nicht erkannt · 0 warten auf Übernahme\n` +
        'übersprungen, bleiben offen (2):\n• T80164216 – Staffel nicht erkannt, nicht gemeldet\n• T80227705 – Staffel nicht erkannt, nicht gemeldet\n' +
        `gemeldet (1):\n• T81691739 – ${FEHLT}`,
    kasten,
  )
  const stufe = (g) => {
    const e = k.akNetflixEnde('kein offener Auftrag mehr', new Map(g), new Set(), g.map(([id]) => id), {}, new Set(), null, new Map())
    return [k.akDurchgangEndeModell(k.akNetflixEndeDaten(e, 0, (id) => ({ titel: id, grund: new Map(g).get(id) }))).stufe, e.rot]
  }
  pruefe('Farbe: nur die fehlende Staffel: grün, nicht „NICHTS GEMESSEN“', stufe([['1', FEHLT]]).join() === 'gut,false', stufe([['1', FEHLT]]))
  pruefe('Farbe: nur schon Gemessenes: grün', stufe([['1', 'fertig']]).join() === 'gut,false' && stufe([['1', 'schon gemessen, steht noch auf der Prüfliste']]).join() === 'gut,false', stufe([['1', 'fertig']]))
  pruefe('Farbe: Staffel nicht erkannt und nichts gemessen: rot', stufe([['1', 'Staffel nicht erkannt, nicht gemeldet']]).join() === 'fehler,true', stufe([['1', 'Staffel nicht erkannt, nicht gemeldet']]))
  pruefe('Farbe: Ton nicht lesbar und nichts gemessen: rot', stufe([['1', 'Ton nicht lesbar']]).join() === 'fehler,true')
  const ohneGrund = k.akNetflixEnde('kein offener Auftrag mehr', new Map(), new Set(['1']), ['1', '2'], {}, new Set(), null, new Map())
  const kastenOhne = k.akDurchgangEndeModell(k.akNetflixEndeDaten(ohneGrund, 0, () => null))
  pruefe('Farbe: einer gemessen, einer ohne Ergebnis: gelb', kastenOhne.stufe === 'pruefen' && kastenOhne.zahlen.find((z) => z.wort === 'ohne Ergebnis')?.n === 1, kastenOhne)
  zaehlungGrenzen(k)
}

function zaehlungGrenzen(k) {
  const bilanz = (o) => k.akNetflixBilanz({ besucht: [], gesendet: new Set(), nichtDa: new Map(), gruende: new Map(), ...o })
  const b = bilanz({ besucht: ['1', '2', '3', '4', '5'], gesendet: new Set(['1']), nichtDa: new Map([['1', 'x'], ['2', 'x']]), gruende: new Map([['2', 'fertig'], ['3', 'fertig'], ['4', 'Netflix zeigt ihn nicht (E103)']]) })
  pruefe('jeder Titel zählt einmal: gemessen vor „nicht bei Netflix“ vor dem Grund', b.gemessen.join() === '1' && b.nichtDa.join() === '2' && b.alle.size === 5, [b.gemessen, b.nichtDa])
  pruefe('ohne vermerkten Grund steht der Titel als „ohne Ergebnis“ da', JSON.stringify([...b.gruende]) === JSON.stringify([['schon gemessen', ['3']], ['Netflix zeigt ihn nicht', ['4']], ['ohne Ergebnis', ['5']]]), [...b.gruende])
  pruefe('ein übersprungener oder gemeldeter Titel, der nicht als besucht vermerkt ist, geht nicht verloren', bilanz({ gesendet: new Set(['7']), nichtDa: new Map([['8', 'x']]), gruende: new Map([['9', 'y']]) }).alle.size === 3)
  const e = bilanz({ gruende: new Map([['1', 'Erinnern-Knopf ohne Datum'], ['2', 'Erinnern-Knopf mit Datum (19.11.)'], ['3', 'Erinnern statt Folgenliste']]) })
  pruefe('Erinnern-Knopf mit und ohne Datum ist ein Grund', e.gruende.get('Erinnern-Knopf')?.join() === '1,2' && e.gruende.get('Erinnern statt Folgenliste')?.join() === '3', [...e.gruende])

  /* Der Worker kürzt den Vorfall-Text auf 500 Zeichen: ein zerschnittenes JSON wäre verloren. */
  const viele = new Map(Array.from({ length: 100 }, (_, i) => [String(80000000 + i), 'Ton nicht lesbar']))
  let text = ''
  k.akNetflixEnde('x', viele, new Set(), [...viele.keys()], {}, new Set(), (_, d) => (text = d.text), new Map())
  const gelesen = JSON.parse(text)
  pruefe('100 Titel ohne Messung: Vorfall-Text bleibt lesbar und unter 500 Zeichen, die Zahl stimmt', text.length <= 500 && text.length > 480 && gelesen.gruende['Ton nicht lesbar'] === 100 && gelesen.titel['Ton nicht lesbar'].length > 20, [text.length, gelesen.titel?.['Ton nicht lesbar']?.length])
}

const aus = (nr, o = {}) => ({ nr, offen: true, ausserhalb: true, folgen: 77, ...o })
const netflix = (nr, o = {}) => ({ nr, offen: false, folgen: 26, ...o })

function urteil() {
  const k = kontextNeu()
  const fehlt = (staffeln, gelesen) => k.akNetflixStaffelFehlt({ staffeln }, gelesen)
  pruefe('Lukas: Netflix zeigt Staffel 1, offen ist nur der zweite Titel als Staffel 2: fehlt', fehlt([netflix(1), aus(2)], [1]) === true)
  pruefe('Sword Art Online: Menü mit Staffel 1 und 2, offen 3 und 4: fehlt', fehlt([netflix(1), netflix(2), aus(3), aus(4)], [1, 2]) === true)
  pruefe('… führt das Menü inzwischen Staffel 3, wird sie gemessen: kein Urteil', fehlt([netflix(1), netflix(2), aus(3), aus(4)], [1, 2, 3]) === false)
  pruefe('… führt es nur die 4, ebenso', fehlt([netflix(1), netflix(2), aus(3), aus(4)], [1, 2, 4]) === false)
  pruefe('ist auch eine Netflix-Staffel offen, gibt es kein Urteil', fehlt([netflix(1, { offen: true }), aus(2)], [1]) === false)
  pruefe('… auch nicht, wenn die Seite gerade diese Netflix-Staffel auslässt', fehlt([netflix(1), netflix(2, { offen: true })], [1, 3]) === false)
  pruefe('ohne offene Staffel kein Urteil', fehlt([netflix(1), aus(2, { offen: false })], [1]) === false && k.akNetflixStaffelFehlt(undefined, [1]) === false)
  pruefe('Staffelliste nicht gelesen: kein Urteil', fehlt([netflix(1), aus(2)], null) === false)
  pruefe('weniger Staffeln gelesen, als Netflix laut Prüfliste hat: nicht fertig geladen, kein Urteil', fehlt([netflix(1), netflix(2), aus(3)], [1]) === false)
  pruefe('benannte Staffel ohne Nummer: kann jede bis zur Länge des Menüs sein', fehlt([netflix(1), aus(2)], [1, null]) === false && fehlt([netflix(1), netflix(2), aus(3)], [1, null]) === true)
  const gelesen = (menue, gruppen) => k.akNetflixGeleseneStaffeln(menue.map((nr) => ({ nr })), new Map(gruppen.map((g) => [g, []])))
  pruefe('gelesen: Menü mit mehreren Einträgen gilt, mit ihren Nummern', JSON.stringify(gelesen([1, null, 3], ['a'])) === '[1,null,3]', gelesen([1, null, 3], ['a']))
  pruefe('gelesen: ohne Menü die eine geladene Staffel', JSON.stringify(gelesen([], ['a'])) === '[1]' && JSON.stringify(gelesen([2], ['a'])) === '[2]')
  pruefe('gelesen: ein einzelner Eintrag ohne Nummer ist die eine Staffel', JSON.stringify(gelesen([null], ['a'])) === '[1]', gelesen([null], ['a']))
  pruefe('gelesen: ohne Menü keine oder zwei geladene Staffeln: unbekannt', gelesen([], []) === null && gelesen([], ['a', 'b']) === null)
}

const TAG = 24 * 3600 * 1000
const T0 = Date.UTC(2026, 11, 27, 22, 0)
const ruhe = async () => {
  for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r))
}

async function merkliste() {
  const k = kontextNeu()
  const speicher = speicherNeu()
  const uhr = { t: T0 }
  const posts = []
  const seite = async (titel, istFertig = () => false) => {
    const karte = k.akNetflixZurueckNeu(titel, istFertig, {
      speicher,
      jetzt: () => uhr.t,
      datum: () => null,
      sitzung: null,
      worker: 'https://worker.test/pruefung',
      token: async () => 't',
      holen: async (_, init) => (posts.push(JSON.parse(init.body).eintraege), { ok: true }),
      warten: () => {},
      beiAenderung: () => {},
    })
    await karte.geladen()
    await ruhe()
    return karte
  }
  const lukas = (o = {}) => ({ staffeln: [netflix(1), aus(2, o)] })
  const liste = () => ({ 1: lukas(), 2: { staffeln: [netflix(1, { offen: true })] }, 3: { staffeln: [netflix(1, { offen: true })] } })
  let karte = await seite(liste())
  karte.set('1', FEHLT)
  karte.set('2', 'Ton nicht lesbar')
  await karte.geladen()
  await ruhe()
  pruefe('Urteil: weder offen noch zurückgestellt, der Durchgang wählt den Titel nicht mehr', karte.nichtOffen('1') && !karte.zurueckgestellt('1') && karte.staffelFehlt('1') && karte.has('1') && karte.zurueckInfo('1') === null)
  pruefe('… ein gewöhnlich zurückgestellter Titel bleibt zurückgestellt', karte.zurueckgestellt('2') && !karte.staffelFehlt('2') && karte.nichtOffen('2') && karte.zurueckInfo('2')?.grund === 'Ton nicht lesbar')
  pruefe('… ein offener bleibt offen', !karte.nichtOffen('3') && !karte.staffelFehlt('3'))
  pruefe('… gezählt wird nur der eine Zurückgestellte', karte.zurueckZahl() === 1 && karte.zurueckOffen(false).join() === '2', [karte.zurueckZahl(), karte.zurueckOffen(false)])
  pruefe('… der Worker bekommt das Urteil über die vorhandene Meldung der Zurückstellungen', posts.at(-1)?.['1']?.grund === FEHLT && posts.at(-1)['1'].bis === T0 + 30 * TAG, posts)

  /* Nach einem Tag und nach 31 Tagen, je mit neuer Seite: immer noch beantwortet, ohne neuen Besuch, eine Meldung im Monat. */
  uhr.t = T0 + 2 * TAG
  karte = await seite(liste())
  pruefe('zwei Tage später: das Urteil gilt weiter, die Zurückstellung ist abgelaufen', karte.staffelFehlt('1') && !karte.nichtOffen('2'))
  const vorher = posts.length
  uhr.t = T0 + 30 * TAG
  karte = await seite(liste())
  pruefe('nach 30 Tagen verlängert es sich um 30 Tage', karte.staffelFehlt('1') && stand(speicher)['1']?.bis === T0 + 60 * TAG, stand(speicher))
  pruefe('… mit genau einer Meldung', posts.length === vorher + 1 && posts.at(-1)['1'].bis === T0 + 60 * TAG, posts.length - vorher)
  uhr.t = T0 + 31 * TAG
  karte = await seite(liste())
  pruefe('… am Tag danach mit keiner weiteren', posts.length === vorher + 1, posts.length - vorher)

  /* Was das Urteil aufhebt: eine Staffel mehr bei Netflix, eine andere offene Nummer, eine neue Wiedervorlage. */
  for (const [name, titel] of [
    ['Netflix führt eine Staffel mehr', { staffeln: [netflix(1), netflix(2), aus(3)] }],
    ['die offene Staffel trägt eine andere Nummer', { staffeln: [netflix(1), aus(3)] }],
    ['eine Wiedervorlage kommt dazu', lukas({ seit: '2027-01-20' })],
    ['Netflix’ eigene Staffel ist wieder offen', { staffeln: [netflix(1, { offen: true }), aus(2)] }],
  ]) {
    const kopie = { ...speicher.daten }
    karte = await seite({ 1: titel })
    pruefe(`${name}: der Titel ist wieder offen`, !karte.nichtOffen('1') && !karte.staffelFehlt('1') && !karte.has('1'))
    await karte.geladen()
    pruefe('… und das Urteil ist gelöscht', stand(speicher)['1'] === undefined, stand(speicher))
    Object.assign(speicher.daten, kopie)
  }
  const lebend = liste()
  karte = await seite(lebend)
  lebend[1].staffeln.splice(1, 0, netflix(2))
  pruefe('ändert sich die Liste auf der offenen Seite, gilt das Urteil sofort nicht mehr', !karte.has('1') && !karte.nichtOffen('1'))
  await karte.geladen()
  const vermerke = k.protokoll.filter((p) => p.art === 'merkliste' && p.daten.kennung === '1').map((p) => p.daten.aenderung)
  pruefe('das Protokoll nennt Setzen, Verlängern und Aufheben', ['gesetzt', 'verlängert', 'staffelzahl'].every((v) => vermerke.includes(v)), vermerke)
  Object.assign(speicher.daten, { 'netflixZurueck:1': { grund: FEHLT, bis: T0 + 60 * TAG, am: T0, merkmal: '1|2@' } })
  karte = await seite({})
  pruefe('fehlt der Titel in der Prüfliste, bleibt das Urteil stehen und zählt nicht', !karte.staffelFehlt('1') && stand(speicher)['1'] !== undefined)
  karte = await seite(liste(), (id) => id === '1')
  await karte.geladen()
  pruefe('führt der Worker den Titel nicht mehr, fliegt der Eintrag raus', stand(speicher)['1'] === undefined, stand(speicher))
}

const REIHE = '81691739'
const folgen = (laengen) => laengen.flatMap((n, s) => Array.from({ length: n }, (_, i) => ({ nummer: i + 1, videoId: 900000 + (s + 1) * 1000 + i, seasonId: String(700 - s), titel: `Kapitel ${i + 1} aus Teil ${s + 1}` })))
const ALLE = 'Alle Folgen anzeigen'

/** Ein Durchgang mit genau diesem Titel auf seiner Seite, bis er endet. `gemeldet`: Folgen, die der Briefkasten schon führt; `lehntAb`: der Worker bestätigt nichts; `netzWeg`: er ist nicht erreichbar. */
async function durchgang({ staffeln, laengen = [26], menue = null, ton = ['de', 'en'], gemeldet = false, lehntAb = false, netzWeg = false, abzug = 'neu' }) {
  const alle = folgen(laengen)
  const w = await zweiWelten({ reihe: REIHE, titel: { titel: 'Lukas', laut: 'anbieter', staffeln }, ton: ton ? Object.fromEntries(alle.map((f) => [f.videoId, ton])) : {}, menue })
  w.worker.art = abzug
  const url = `https://www.netflix.com/title/${REIHE}`
  const WARTET = '81000009' // liegt schon im Briefkasten, wird nicht geöffnet
  const vorfaelle = []
  const zurueck = []
  const geoeffnet = []
  const paare = gemeldet ? alle.map((f) => ({ nummer: f.nummer, staffel: 1, staffelBekannt: true, folge: String(f.videoId), am: '2026-10-15T10:00:00Z' })) : []
  w.umgebung.scrollTo = () => {}
  const echt = w.umgebung.fetch
  w.umgebung.fetch = async (adresse, opt) => {
    const a = String(adresse)
    if (opt?.method === 'POST' && a.endsWith('/vorfall')) vorfaelle.push(JSON.parse(opt.body))
    if (opt?.method === 'POST' && a.includes('zurueck=1')) zurueck.push(JSON.parse(opt.body).eintraege)
    if (opt?.method === 'POST' && netzWeg && a.endsWith('/pruefung')) throw new Error('offline')
    if (opt?.method === 'POST' && lehntAb && a.endsWith('/pruefung')) return { ok: true, status: 200, json: async () => ({ ergebnisse: [] }) }
    if (opt?.method !== 'POST' && a.includes('gemeldet=')) return { ok: true, status: 200, json: async () => ({ paare: a.endsWith(WARTET) ? [{ nummer: 1, staffel: 1, am: '2026-12-27T10:00:00Z' }] : paare, nummern: [] }) }
    return echt(adresse, opt)
  }
  const schieben = w.umgebung.history.pushState
  w.umgebung.history.pushState = (z, t, pfad) => {
    if (/^\/watch\//.test(pfad)) geoeffnet.push(pfad)
    return schieben(z, t, pfad)
  }
  w.ziele.push({ url, titel: 'Lukas', staffeln: staffeln.filter((st) => st.offen).map((st) => st.nr) })
  w.run(`DURCHLAUF.alleFolgen = ${JSON.stringify(alle)}; DURCHLAUF.folgen = DURCHLAUF.alleFolgen; DURCHLAUF.listeFuer = '${REIHE}'`)
  w.ziele.push({ url: `https://www.netflix.com/title/${WARTET}`, titel: 'Wartet', staffeln: [1] })
  w.run('void standHolen()')
  await w.vergehen(500)
  w.run('laufStarten()')
  await w.vergehen(900_000, () => w.run('durchgangEnde !== null'))
  await w.vergehen(2000)
  const zahlen = vorfaelle.filter((v) => v.art === 'durchgang-zaehlung').map((v) => JSON.parse(v.text))
  return { w, ende: w.run('durchgangEnde'), zahlen, zurueck, geoeffnet, versuche: w.run(`selbstVersuche.get('${REIHE}')`), bericht: w.run('nfBericht().durchgang') }
}

async function ganzeLaeufe() {
  const lukas = [{ nr: 1, folgen: 26, erste: 1, film: false, offen: false, zustand: 'belegt' }, { nr: 2, name: 'Lucas, die Spinne', folgen: 77, erste: 1, film: false, id: -153492, offen: true, zustand: 'melden', ausserhalb: true }]
  const a = await durchgang({ staffeln: lukas, gemeldet: true })
  pruefe('Lukas: ein Anlauf, der Player bleibt zu', a.versuche === 1 && a.geoeffnet.length === 0, [a.versuche, a.geoeffnet])
  pruefe('… Ende: besucht 1, gemessen 0, Grund „Staffel gibt es bei Netflix nicht“, nicht rot', a.ende?.zaehlung.besucht === 1 && a.ende.zaehlung.gemessen === 0 && a.ende.zaehlung.gruende[FEHLT] === 1 && !a.ende.rot, a.ende)
  pruefe('… der Titel steht in keiner Zahl mehr', a.w.run('offeneTitelZahl()') === 0 && a.w.run('selbstUebersprungen.zurueckZahl()') === 0 && !a.w.run('dialogEintraege().map(([id]) => id)').includes(REIHE), a.w.run('dialogEintraege().map(([id]) => id)'))
  pruefe('… das Urteil geht mit den Zurückstellungen an den Worker, nicht als Meldung über den Titel', a.zurueck.at(-1)?.[REIHE]?.grund === FEHLT && a.w.posts.length === 0, [a.zurueck, a.w.posts])
  pruefe('… ein neuer Durchgang hat hier keinen Auftrag', a.w.run('laufStarten()') === false)
  /* Von Hand im Player gemeldet, während ein Durchgang läuft: zählt; „keine Folge abrufbar“ ist keine Messung. */
  a.w.run("meldungVermerken({ spuren: null, ohneFolge: true, deutsch: false, reihe: '81000001' }); meldungVermerken({ spuren: [], ohneFolge: false, deutsch: true, reihe: 81000002 })")
  pruefe('Handmeldung mit Tonspur gilt als gesendet, „keine Folge abrufbar“ nicht', a.w.run('[...gesendeteTitel].join()') === '81000002', a.w.run('[...gesendeteTitel].join()'))

  const frisch = [{ ...lukas[0], offen: true, zustand: 'melden' }]
  const b = await durchgang({ staffeln: frisch })
  pruefe('angenommene Meldung: gemessen 1, beim Worker liegen alle 26 Folgen', b.ende?.zaehlung.gemessen === 1 && Object.keys(b.ende.zaehlung.gruende).length === 0 && b.w.posts.length === 26, [b.ende?.zaehlung, b.w.posts.length])
  pruefe('… die gesendeten Titel überstehen das Neuladen unter eigenem Schlüssel', b.w.merker.get('ak-netflix-gesendet') === `["${REIHE}"]` && b.w.run("[...akNetflixGesendetSet()].join()") === REIHE, [...b.w.merker.keys()])
  pruefe('… regulär beendet, der Titel gilt als fertig, ein anderer wartet im Briefkasten', b.ende?.grund === 'kein offener Auftrag mehr' && b.w.run(`fertigeTitel.has('${REIHE}')`) && b.ende.zaehlung.wartend === 1, [b.ende, b.w.run('[...fertigeTitel]')])
  const film = await durchgang({ staffeln: [{ ...frisch[0], folgen: 1 }], laengen: [1] })
  pruefe('… auch eine einzelne Folge zählt als gemessen, sobald der Worker sie annimmt', film.ende?.zaehlung.gemessen === 1 && film.ende.zaehlung.besucht === 1 && film.w.posts.length === 1, [film.ende, film.w.posts.length])
  pruefe('… der Vorfall sagt dasselbe', b.zahlen.length === 1 && b.zahlen[0].gemessen === 1 && b.zahlen[0].besucht === 1, b.zahlen)

  const c = await durchgang({ staffeln: frisch, lehntAb: true })
  pruefe('der Worker nimmt nichts an: gemessen 0 und rot', c.ende?.zaehlung.gemessen === 0 && c.ende.zaehlung.besucht === 1 && summe(c.ende.zaehlung) === 1 && c.ende.rot, c.ende)
  const g = await durchgang({ staffeln: [{ ...frisch[0], folgen: 1 }], laengen: [1], netzWeg: true })
  pruefe('Worker nicht erreichbar (eine Folge): „Meldung nicht angenommen“, nicht gemessen', g.ende?.zaehlung.gemessen === 0 && g.ende.zaehlung.gruende['Meldung nicht angenommen'] === 1 && g.ende.rot, g.ende)

  const d = await durchgang({ staffeln: frisch, ton: null })
  pruefe('keine Tonspur: „Ton nicht lesbar“ nach zwei Anläufen, rot', d.ende?.zaehlung.gruende['Ton nicht lesbar'] === 1 && d.versuche === 2 && d.ende.rot, [d.ende, d.versuche])
  pruefe('… ein weiter offener Titel gilt nicht als fertig', !d.w.run(`fertigeTitel.has('${REIHE}')`))
  pruefe('… der Diagnosebericht belegt es je Titel: 2 Läufe, 4 Folgen ohne Ton, nichts gesendet', JSON.stringify(d.bericht.ausgaenge?.[REIHE]) === JSON.stringify({ laeufe: 2, nichtGestartet: 0, gelesen: 0, ohneTon: 4, fremd: 0, abgelehnt: 0, gesendet: false, grund: 'Ton nicht lesbar' }), d.bericht.ausgaenge)
  d.w.run('akNetflixZaehlerSetze(1, 5)')
  const nachSprung = d.w.run('Object.keys(akNetflixAusgaenge()).length')
  d.w.run('akNetflixZaehlerSetze(0, 5)')
  pruefe('… bleibt beim Sprung stehen und ist beim nächsten Start leer', nachSprung === 1 && d.w.run('Object.keys(akNetflixAusgaenge()).length') === 0, nachSprung)

  /* Ein möglicher Weg von Miraculous (nicht belegt): mehrere Netflix-Staffeln, wir führen eine, keine Nummer zu erkennen. */
  const eintraege = ['Die Anfänge (26 Folgen)', 'Die Rückkehr (26 Folgen)', ALLE]
  const e = await durchgang({ staffeln: frisch, laengen: [26, 26], menue: { kopf: ALLE, eintraege }, abzug: 'alt' })
  pruefe('Staffel nicht erkannt, Abzug abgelehnt: nichts gesendet, nicht gemessen, mit Grund offen', e.w.posts.length === 0 && e.ende?.zaehlung.gemessen === 0 && e.ende.zaehlung.gruende['Staffel nicht erkannt'] === 1 && e.ende.uebersprungen.join() === REIHE, [e.ende, e.w.posts.length])
  pruefe('… der Bericht nennt den Grund', e.bericht.ausgaenge?.[REIHE]?.gesendet === false && e.bericht.ausgaenge[REIHE].grund === 'Staffel nicht erkannt, nicht gemeldet', e.bericht.ausgaenge)
  const angenommen = await durchgang({ staffeln: frisch, laengen: [26, 26], menue: { kopf: ALLE, eintraege } })
  pruefe('Staffel nicht erkannt, Abzug angenommen: gemessen, keine Einzelmeldung, kein Grund offen', angenommen.w.posts.length === 0 && angenommen.w.abzuege.length > 0 && angenommen.ende?.zaehlung.gemessen === 1 && !angenommen.ende.zaehlung.gruende['Staffel nicht erkannt'] && !angenommen.ende.rot, [angenommen.ende, angenommen.w.posts.length])

  const f = await durchgang({ staffeln: frisch, gemeldet: true })
  pruefe('alle Folgen schon gemeldet, die Prüfliste führt den Titel noch: „schon gemessen“, nicht gemessen', f.geoeffnet.length === 0 && f.ende?.zaehlung.gemessen === 0 && f.ende.zaehlung.gruende['schon gemessen'] === 1 && !f.ende.rot, f.ende)

  /* Netflix' eigene Staffel 2 ist offen, die Seite zeigt nur die längst gemeldete Staffel 1: kein Urteil, aber ein Grund. */
  const h = await durchgang({ staffeln: [lukas[0], { nr: 2, folgen: 26, erste: 1, film: false, offen: true, zustand: 'melden' }], gemeldet: true })
  pruefe('alles auf der Seite ist gemeldet, eine Netflix-Staffel fehlt noch: „schon gemessen“, bleibt offen', h.versuche === 2 && h.geoeffnet.length === 0 && h.ende?.zaehlung.gruende['schon gemessen'] === 1 && h.ende.uebersprungen.join() === REIHE && h.w.run('selbstUebersprungen.zurueckZahl()') === 1, [h.versuche, h.ende])
}

async function alles() {
  console.log('Netflix-Durchgang: gemessen heißt gesendet\n')
  zaehlung()
  urteil()
  await merkliste()
  await ganzeLaeufe()
  console.log('')
  if (fehler.length) {
    console.error(`${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('Alle Zusicherungen zur Bilanz des Durchgangs halten.')
}

void alles()
