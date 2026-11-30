/**
 * **Was `nachrichtEmpfangen` aus den Nachrichten des Lesers macht** (Umbau: Rechenschritte stehen in `netflix-nachricht.js`).
 *
 * Läuft die echte `nachrichtEmpfangen` samt `staffelnBereinigen` aus `melder.js` mit dem echten Modul; Seitenfunktionen
 * sind Attrappen mit Aufrufprotokoll, die Uhr steht fest. Erwartete Werte stehen als Zahl und Text im Test.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')

const quelle = readFileSync(resolve(__dirname, 'melder.js'), 'utf8')
const modul = readFileSync(resolve(__dirname, 'netflix-nachricht.js'), 'utf8')
const manifest = JSON.parse(readFileSync(resolve(__dirname, 'manifest.json'), 'utf8'))
const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

console.log('Netflix: Nachrichten des Lesers')

const schneide = (name) => {
  const i = quelle.search(new RegExp(`\\nfunction ${name}\\(`))
  if (i < 0) return ''
  return quelle.slice(i + 1, quelle.indexOf('\n}\n', i + 1) + 3)
}
const code = schneide('staffelnBereinigen') + '\n' + schneide('nachrichtEmpfangen')
pruefe('Funktionen in melder.js auffindbar', code.includes('function staffelnBereinigen(') && code.includes('function nachrichtEmpfangen('))

const JETZT = 1700000000000
const f = (nummer, videoId, staffel, seasonId) => ({ nummer, videoId, staffel, seasonId })
const BEKANNT = [f(1, 1, 1, 's1'), f(2, 2, 1, 's1'), f(3, 3, 1, 's1')]

/** Eine Nachricht durch die echte Funktion schicken; `start` setzt Durchlauf und Adresse. */
async function schicke(daten, { durchlauf = {}, adresse = null, reihe = null, quelleOk = true } = {}) {
  const protokoll = []
  const fenster = {}
  const kontext = {
    window: fenster,
    Date: { now: () => JETZT },
    titelDerAdresse: () => adresse,
    gemeinteReihe: () => reihe,
    angezeigteFolgenSetzen: () => protokoll.push('angezeigt'),
    durchlaufStandLaden: (r) => (protokoll.push('stand:' + r), Promise.resolve()),
    durchlaufKnopfZeigen: () => protokoll.push('knopf'),
    knopfZeigen: () => protokoll.push('spurKnopf'),
    fundSchicken: (x) => (protokoll.push('fund:' + x.url), Promise.resolve()),
    startDurchlauf: { laeuft: false, alleFolgen: BEKANNT.map((x) => ({ ...x })), folgen: [], ...durchlauf },
  }
  vm.createContext(kontext)
  vm.runInContext(
    `var leserVerlauf = [{ alt: 1 }]; var leserLaedtNach = 5; var letzteHerkunft = ['vorher']; var funde = [];
     var stand = { titel: 'vorher' }; var DURCHLAUF = startDurchlauf;`,
    kontext,
  )
  vm.runInContext(modul, kontext)
  vm.runInContext(code, kontext)
  kontext.__e = { source: quelleOk ? fenster : {}, data: daten }
  vm.runInContext('nachrichtEmpfangen(__e)', kontext)
  for (let i = 0; i < 5; i++) await Promise.resolve()
  const lies = (ausdruck) => JSON.parse(vm.runInContext(`JSON.stringify(${ausdruck})`, kontext) ?? 'null')
  return {
    protokoll,
    verlauf: lies('leserVerlauf'),
    nachladen: lies('leserLaedtNach'),
    herkunft: lies('letzteHerkunft'),
    funde: lies('funde'),
    stand: lies('stand'),
    durchlauf: lies('DURCHLAUF'),
  }
}

/* ak-leserverlauf, Herkunft und Lauf */
async function verlaufUndLauf() {
  let r = await schicke({ marke: 'ak-leserverlauf', verlauf: [{ a: 1 }, { b: 2 }], nachladen: '4' })
  pruefe('Verlauf aus der Nachricht, Nachladezahl als Zahl', JSON.stringify(r.verlauf) === '[{"a":1},{"b":2}]' && r.nachladen === 4, r)
  r = await schicke({ marke: 'ak-leserverlauf', verlauf: 'x', nachladen: 'abc' })
  pruefe('kein Array → der alte Verlauf bleibt, Unsinn → 0', JSON.stringify(r.verlauf) === '[{"alt":1}]' && r.nachladen === 0, r)
  r = await schicke({ marke: 'ak-leserverlauf', verlauf: [], nachladen: 3 }, { quelleOk: false })
  pruefe('fremde Quelle ändert nichts', r.nachladen === 5 && r.verlauf.length === 1, r)

  /* ak-folgenliste: Herkunft und Lauf */
  r = await schicke({ marke: 'ak-folgenliste', herkunft: ['netz', 'cache'], folgen: [] }, { adresse: '7' })
  pruefe('Herkunft gemerkt', JSON.stringify(r.herkunft) === '["netz","cache"]', r.herkunft)
  r = await schicke({ marke: 'ak-folgenliste', herkunft: [], folgen: [] }, { adresse: '7' })
  pruefe('leere Herkunft ändert nichts', JSON.stringify(r.herkunft) === '["vorher"]', r.herkunft)
  const neueListe = { marke: 'ak-folgenliste', folgen: [f(8, 80, 1, 'sZ'), f(9, 81, 1, 'sZ')] }
  r = await schicke(neueListe, { durchlauf: { laeuft: true }, adresse: '7' })
  pruefe(
    'während des Laufs: Liste aufgehoben, nichts ausgetauscht, nichts gezeichnet',
    r.durchlauf.listeNachLauf?.folgen?.length === 2 && r.durchlauf.alleFolgen.length === 3 && r.protokoll.length === 0,
    r,
  )
}

/* ak-folgenliste: Seite, Bereinigung, Ablegen */
async function listeAblegen() {
  let r = await schicke({ marke: 'ak-folgenliste', fuerReihe: '8', folgen: [f(1, 1, 2, 'sA')] }, { adresse: '7' })
  pruefe('Liste einer anderen Reihe → leer, listeFuer = Seite', r.durchlauf.alleFolgen.length === 0 && r.durchlauf.listeFuer === '7', r.durchlauf)
  r = await schicke({ marke: 'ak-folgenliste', fuerReihe: 7, folgen: [f(4, 40, 2, 'sA'), f(5, 41, 2, 'sA')] }, { adresse: '7' })
  pruefe('Liste der eigenen Reihe (Zahl gegen Text) wird übernommen', r.durchlauf.alleFolgen.length === 2 && r.durchlauf.listeFuer === '7', r.durchlauf)
  pruefe('durchlaufende Nummern → Staffel entfällt', r.durchlauf.alleFolgen.every((x) => x.staffel === null), r.durchlauf.alleFolgen)
  r = await schicke({ marke: 'ak-folgenliste', folgen: [f(1, 10, 1, 'sB'), f(1, 11, 2, 'sC'), f(2, 12, 2, 'sC')] }, { adresse: '7' })
  pruefe('Nummern je Staffel neu → Staffeln bleiben', r.durchlauf.alleFolgen.map((x) => x.staffel).join() === '1,2,2', r.durchlauf.alleFolgen)
  pruefe('neue Staffel → zuletztGeladen; gleiche Länge (3 gegen 3) → kein Zeitstempel', r.durchlauf.zuletztGeladen === 'sB' && r.durchlauf.listeGeaendertAm === undefined, r.durchlauf)
  r = await schicke({ marke: 'ak-folgenliste', folgen: [f(1, 10, 1, 'sB'), f(1, 11, 2, 'sC'), f(2, 12, 2, 'sC'), f(3, 13, 2, 'sC')] }, { adresse: '7' })
  pruefe('Länge geändert (3 → 4) → Zeitstempel der festen Uhr', r.durchlauf.listeGeaendertAm === JETZT, r.durchlauf)
  r = await schicke({ marke: 'ak-folgenliste', folgen: BEKANNT.map((x) => ({ ...x })) }, { durchlauf: { listeGeaendertAm: 42, zuletztGeladen: 'alt' }, adresse: '7' })
  pruefe('gleiche Folgen → weder neue Staffel noch Zeitstempel', r.durchlauf.zuletztGeladen === 'alt' && r.durchlauf.listeGeaendertAm === 42, r.durchlauf)
  r = await schicke({ marke: 'ak-folgenliste', folgen: [f(8, 80, 1, undefined), f(9, 81, 1, 'sQ')] }, { adresse: '7' })
  pruefe('Staffel ohne Kennung → zuletztGeladen null', r.durchlauf.zuletztGeladen === null, r.durchlauf)
  r = await schicke({ marke: 'ak-folgenliste', fuerReihe: '8', folgen: [f(1, 1, 2, 'sA'), f(2, 2, 2, 'sA')] })
  pruefe('ohne Adresse und Reihe (hier leer) gilt jede Liste', r.durchlauf.alleFolgen.length === 2 && r.durchlauf.listeFuer === '', r.durchlauf)
  r = await schicke({ marke: 'ak-folgenliste', fuerReihe: '7', folgen: [f(4, 40, 2, 'sA'), f(5, 41, 2, 'sA')] }, { adresse: '7', quelleOk: false })
  pruefe('Liste aus fremder Quelle ändert nichts', r.durchlauf.alleFolgen.length === 3 && r.protokoll.length === 0 && r.herkunft[0] === 'vorher', r)
  r = await schicke({ marke: 'ak-folgenliste', folgen: 'kaputt' }, { adresse: '7' })
  pruefe('keine Liste → leer', r.durchlauf.alleFolgen.length === 0, r.durchlauf)
}

/* Adresse gegen Reihe */
async function adresseGegenReihe() {
  let r = await schicke({ marke: 'ak-folgenliste', folgen: [f(1, 1, 1, 's')] }, { adresse: null, reihe: '9' })
  pruefe('ohne Adresse zählt die gemeinte Reihe', r.durchlauf.listeFuer === '9', r.durchlauf)
  r = await schicke({ marke: 'ak-folgenliste', folgen: [f(1, 1, 1, 's')] }, { adresse: 7, reihe: '9' })
  pruefe('die Adresse schlägt die gemeinte Reihe', r.durchlauf.listeFuer === '7', r.durchlauf)
  r = await schicke({ marke: 'ak-folgenliste', folgen: [f(1, 1, 1, 's')] })
  pruefe('weder noch → leerer Text', r.durchlauf.listeFuer === '', r.durchlauf)
  pruefe(
    'danach: Folgen setzen, Stand laden, Knopf zeigen (Reihenfolge)',
    r.protokoll.join() === 'angezeigt,stand:null,knopf,knopf',
    r.protokoll,
  )
}

/* ak-spuren */
async function spurenStand() {
  const spuren = { marke: 'ak-spuren', spuren: ['de'], reihe: '7', folge: 5, folge_nr: 3, staffel: 2, staffeln: [1, 2], serientitel: 'T', titel: 'X', folgeRoh: 'r', reiheRoh: 'q' }
  let r = await schicke(spuren)
  pruefe('Spuren → Stand (folge_nr schlägt folgeNr)', r.stand.folgeNr === 3 && r.stand.staffel === 2 && r.stand.titel === 'X' && r.stand.reiheRoh === 'q' && r.stand.serientitel === 'T' && r.stand.folgeRoh === 'r' && r.stand.reihe === '7' && r.stand.folge === 5 && r.stand.staffeln.length === 2, r.stand)
  pruefe('… und der Knopf wird gezeichnet', r.protokoll.join() === 'spurKnopf', r.protokoll)
  r = await schicke({ marke: 'ak-spuren', spuren: [], folgeNr: 4 })
  pruefe('folgeNr als Rückfall, fehlende Felder null', r.stand.folgeNr === 4 && r.stand.staffel === null && r.stand.serientitel === null && r.stand.folgeRoh === null, r.stand)
  r = await schicke({ marke: 'ak-spuren', spuren: [], folge_nr: 0, folgeNr: 9 })
  pruefe('folge_nr 0 gilt (kein Rückfall auf folgeNr)', r.stand.folgeNr === 0, r.stand)
  r = await schicke({ marke: 'ak-spuren' })
  pruefe('ohne beides → null', r.stand.folgeNr === null, r.stand)
  r = await schicke(spuren, { quelleOk: false })
  pruefe('Spuren aus fremder Quelle werden nicht übernommen', r.stand.titel === 'vorher' && r.protokoll.length === 0, r)
}

/* Netzfund, Rest und Verdrahtung */
async function netzfundUndRest() {
  let r = await schicke({ marke: 'ak-netzfund', url: 'u1' })
  pruefe('Netzfund gesammelt und geschickt', r.funde.length === 1 && r.protokoll.join() === 'fund:u1', r)
  r = await schicke({ marke: 'ak-netzfund', url: 'u2' }, { quelleOk: false })
  pruefe('Netzfund aus fremder Quelle ignoriert', r.funde.length === 0 && r.protokoll.length === 0, r)
  r = await schicke({ marke: 'etwas-anderes' })
  pruefe('unbekannte Marke ändert nichts', r.stand.titel === 'vorher' && r.funde.length === 0 && r.protokoll.length === 0, r)
  r = await schicke(undefined)
  pruefe('Nachricht ohne Daten wirft nicht', r.protokoll.length === 0, r)

  /* Verdrahtung: Modul steht im Manifest vor melder.js */
  const js = manifest.content_scripts.map((c) => c.js).find((l) => l.includes('melder.js'))
  pruefe(
    'Manifest lädt netflix-nachricht.js vor melder.js',
    js.includes('netflix-nachricht.js') && js.indexOf('netflix-nachricht.js') < js.indexOf('melder.js'),
  )
}

async function haupt() {
  await verlaufUndLauf()
  await listeAblegen()
  await adresseGegenReihe()
  await spurenStand()
  await netzfundUndRest()
  if (fehler.length) {
    console.log(`\n${fehler.length} Zusicherung(en) verletzt.`)
    process.exit(1)
  }
  console.log('\nNetflix-Nachrichten: alle Zusicherungen erfüllt.')
}
haupt()
