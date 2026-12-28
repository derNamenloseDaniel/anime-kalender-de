/**
 * Netflix: Ein Film, den nur der Stand des Workers kennt, geht den Filmweg (28.12.2026).
 *
 * Anlass: Drachenzähmen leicht gemacht (`/title/70109893`) „wartet auf die Folgenliste, 7 s“, Knopf „Keine Folgenliste — nichts zu
 * prüfen“. Die echte `melder.js` läuft im Sandkasten (alle Skripte in Manifest-Reihenfolge) mit nachgestelltem Titelfenster und
 * eigener Uhr. Fenstertexte stammen aus dem Bericht vom 18.11.2026; Kennungen ab 990000000 sind erfunden. Kein Abruf bei Netflix.
 */
const assert = require('node:assert/strict')
const vm = require('node:vm')
const { ladeSkripte, skripteBis } = require('./test-lader.cjs')
const { baueUmgebung } = require('./test-melder-sandkasten.cjs')

const FILM = 'Abspielen\n2024\n24 Min.\nHD\n12Gewalt\n\nInspiriert von Nami erlebt ein junges Mädchen ein Abenteuer'
const LANGER_FILM = 'Abspielen\n2010\n1 Std. 38 Min.\nHD\n\nEin junger Wikinger'
const SERIE = 'Abspielen\n2024\n2 Staffeln\nHD\n\nEine Reihe\nFolgen\n1. Anfang\n24 Min.'
const ERINNERN = 'Erinnern\n\nWegen des bevorstehenden Schulfestes'
const VORSCHLAEGE = '\nÄhnliche Titel\n2019\n90 Min.\nErinnern'
const STARTSEITE = 'Startseite\nNeu und beliebt\nErinnern\nWeitere Infos'
const ID = '990000001'

const tick = async (n = 12) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r))
}

/** Gibt der Umgebung eine Uhr, die nur der Test stellt. */
function stelleUhr(umgebung) {
  const uhr = { jetzt: Date.UTC(2026, 11, 28, 12) }
  umgebung.Date = class extends Date {
    constructor(...a) {
      if (a.length) super(...a)
      else super(uhr.jetzt)
    }
    static now() {
      return uhr.jetzt
    }
  }
  return uhr
}

/** Titelfenster `fenster` (Texte) über der Startseite; `folge`: ein Folgenelement steht auf der Seite. */
function stelleFenster(umgebung, sicht) {
  const doc = umgebung.document
  const suchen = doc.querySelector.bind(doc)
  const dialoge = () => sicht.fenster.map((innerText) => ({ innerText }))
  Object.defineProperty(doc.body, 'innerText', { get: () => [STARTSEITE, ...sicht.fenster].join('\n') })
  doc.title = 'Titel – Netflix'
  doc.querySelectorAll = (sel) => (sel === '[role="dialog"]' ? dialoge() : [])
  doc.querySelector = (sel) => {
    if (sel === '[role="dialog"]') return dialoge()[0] ?? null
    if (sel.includes('role="dialog"')) return null
    return sel === '[data-uia*="episode"]' ? (sicht.folge ? {} : null) : suchen(sel)
  }
}

/** Die Titelseite von `ID` mit dem Eintrag des Stands (`ziel`, ohne ihn unbekannt); `takt(ms)` ist ein Takt des Durchgangs. */
async function seite({ ziel, liste, fenster = [], folge = false, geladen = false }) {
  const { umgebung } = baueUmgebung(`/title/${ID}`, '', {})
  const uhr = stelleUhr(umgebung)
  const sicht = { fenster, folge }
  stelleFenster(umgebung, sicht)
  const speicher = new Map(geladen ? [['ak-netflix-vollgeladen', ID]] : [])
  const erg = { geladen: 0, weiter: 0, tot: [] }
  Object.assign(umgebung, {
    AbortController,
    history: { pushState() {}, replaceState() {} },
    PopStateEvent: class {},
    setTimeout: () => 0,
    sessionStorage: { getItem: (k) => speicher.get(k) ?? null, setItem: (k, w) => speicher.set(k, String(w)), removeItem: (k) => speicher.delete(k) },
    fetch: async () => ({ ok: true, status: 200, json: async () => ({ paare: [], nummern: [] }), text: async () => '' }),
  })
  umgebung.location.assign = () => erg.geladen++
  const kontext = vm.createContext(umgebung)
  const skripte = skripteBis('melder.js')
  ladeSkripte(kontext, skripte.slice(0, -1))
  umgebung.AK_OFFENE_TITEL = liste ? { [ID]: liste } : {}
  ladeSkripte(kontext, [...skripte.slice(-1), 'netflix-bericht.js'])
  await tick()
  const im = (code) => vm.runInContext(code, kontext)
  if (ziel) im('akNetflixStandEinarbeiten')(im('offeneTitel'), [{ url: `https://www.netflix.com/title/${ID}`, titel: 'Drachenzähmen leicht gemacht', ...ziel }])
  umgebung.weiterProbe = () => erg.weiter++
  umgebung.totProbe = async (id, titel, grund) => (erg.tot.push([id, grund]), { ok: true, text: '' })
  im('selbstAn = true; selbstWeiter = weiterProbe; totMelden = totProbe; selbstSammeln = async () => false')
  const takt = async (ms) => {
    uhr.jetzt += ms
    await im('selbstStartenSchritt()')
    await tick(3)
  }
  const leiste = () => (im('durchlaufKnopfZeigen()'), im('DURCHLAUF.knopf?.textContent'))
  return { im, takt, leiste, erg, sicht, wartet: () => im('selbstWartet'), text: () => im('akNetflixWartetText(selbstWartet, Date.now())'), grund: () => im(`selbstUebersprungen.get('${ID}')`) }
}

const listenFilm = (kommtAm = null) => ({ titel: 'Film', kommtAm, staffeln: [{ nr: 1, id: 1, folgen: 1, film: true, offen: true, zustand: 'melden' }] })
const listenSerie = () => ({ titel: 'Serie', kommtAm: null, staffeln: [{ nr: 1, id: 1, folgen: 12, film: false, offen: true, zustand: 'melden' }] })

/** Aufgabe 1: Der Stand nennt den Film; fehlt die Angabe, entscheidet nur ein sicheres Fenster. */
async function filmweg() {
  let s = await seite({ ziel: { film: true }, fenster: ['Abspielen\nInhalt ohne Jahr'] })
  await s.takt(0)
  assert.equal(s.text(), 'wartet auf den Titel, 0 s (Notausgang nach 20 s)', 'Film laut Stand: nie „Folgenliste“')
  await s.takt(1000)
  assert.equal(s.wartet().filmFrei, true, 'Film laut Stand: nach 1 s frei für den Player')
  assert.equal(s.erg.weiter, 0)

  for (const [name, fenster] of [['Minuten', FILM], ['Stunden und Minuten', LANGER_FILM], ['nur der Kopf', 'Abspielen\n2024\n24 Min.'], ['Handlung ohne Text', '2024\n24 Min.\n\nInhalt']]) {
    s = await seite({ ziel: {}, fenster: [fenster] })
    assert.equal(s.im(`offeneTitel['${ID}'].staffeln[0].film`), null, 'älterer Stand: keine Angabe, nichts geraten')
    assert.equal(s.im('folgenFuerFilmErgaenzen(); DURCHLAUF.folgen.length'), 1, 'schon das Zeichnen des Knopfs legt die Filmliste an, nicht erst der Durchgang')
    await s.takt(0)
    await s.takt(1000)
    assert.equal(s.wartet().filmFrei, true, `älterer Stand, Fenster zeigt Jahr und Laufzeit (${name}): Filmweg`)
  }

  s = await seite({ ziel: {}, fenster: [SERIE] })
  await s.takt(0)
  await s.takt(1000)
  assert.equal(s.wartet().filmFrei, undefined, 'älterer Stand, Fenster zeigt Staffeln: kein Filmweg')
  assert.equal(s.text(), 'wartet auf den Titel, 1 s (Notausgang nach 20 s)', 'Art offen: keine Behauptung über eine Folgenliste')
  await s.takt(20000)
  assert.equal(s.grund(), 'Film oder Serie unklar in 20 s', 'Art offen: der Grund sagt es')
  assert.equal(s.im("DURCHGANG_SPUR.findLast((e) => e.was === 'keine Folgenliste')?.art"), 'offen', 'und die Spur ebenso')

  s = await seite({ ziel: {}, fenster: [FILM], folge: true })
  await s.takt(0)
  await s.takt(1000)
  assert.equal(s.wartet().filmFrei, undefined, 'eine Folge auf der Seite: kein Film')

  for (const [name, fenster] of [['eines Vorschlags', `Fortsetzen\nInhalt${VORSCHLAEGE}`], ['unter der Beschreibung', 'Abspielen\n2024\n2 Staffeln\n\nEine Reihe\n2019\n24 Min.']]) {
    s = await seite({ ziel: {}, fenster: [fenster] })
    await s.takt(0)
    await s.takt(1000)
    assert.equal(s.wartet().filmFrei, undefined, `Jahr und Laufzeit ${name} machen den Titel nicht zum Film`)
  }

  s = await seite({ ziel: { film: false }, fenster: [SERIE] })
  await s.takt(0)
  await s.takt(1000)
  assert.equal(s.text(), 'wartet auf die Folgenliste, 1 s (Notausgang nach 20 s)', 'Serie laut Stand: wie bisher')
  await s.takt(20000)
  assert.equal(s.grund(), 'keine Folgenliste in 20 s')
}

/** Aufgabe 3: „Erinnern“ zählt im Titelfenster, und dort nur als eigene Handlung. */
async function erinnern() {
  for (const [name, fenster] of [['Startseite dahinter', FILM], ['Vorschläge darunter', FILM + VORSCHLAEGE], ['Vorschläge, andere Handlung', `Fortsetzen\nInhalt${VORSCHLAEGE}`], ['nur Vorschläge geladen', VORSCHLAEGE.trim()], ['Beschreibung', 'Abspielen\n\nErinnern sie sich?\nErinnern']]) {
    const s = await seite({ liste: listenFilm(), fenster: [fenster], geladen: true })
    assert.equal(s.im('keineFolgeVorhanden()'), false, `${name}: kein „Erinnern“ dieses Titels`)
    await s.takt(0)
    await s.takt(4000)
    assert.equal(s.wartet().filmFrei, true, `${name}: abrufbarer Film geht in den Player`)
    assert.deepEqual([s.erg.geladen, s.erg.weiter, s.erg.tot], [0, 0, []], `${name}: weder neu geladen noch als Abgang gemeldet`)
  }

  let s = await seite({ liste: listenFilm(), fenster: [ERINNERN + VORSCHLAEGE] })
  assert.equal(s.im('keineFolgeVorhanden()'), true, '„Erinnern“ als eigene Handlung')
  await s.takt(0)
  assert.equal(s.text(), 'wartet auf den Titel, 0 s (Notausgang nach 20 s)', 'Film mit „Erinnern“: nie „Folgenliste“')
  await s.takt(400)
  assert.equal(s.erg.geladen, 1, 'nur „Erinnern“ im Fenster: Bestätigung durch volles Laden wie bisher')
  s = await seite({ liste: listenFilm(), fenster: [ERINNERN], geladen: true })
  await s.takt(0)
  await s.takt(400)
  assert.deepEqual(s.erg.tot, [[ID, 'Erinnern ohne Datum, bei uns abrufbar: Abgang']], 'nach dem Laden: Abgang wie bisher')

  for (const fenster of [[], ['  \n ']]) {
    s = await seite({ liste: listenFilm(), fenster })
    assert.equal(s.im('keineFolgeVorhanden()'), true, 'ohne Fensterinhalt entscheidet der Seitentext wie bisher')
  }
  s = await seite({ liste: listenFilm(), fenster: ['Cookies verwalten', ERINNERN] })
  assert.equal(s.im('keineFolgeVorhanden()'), true, 'das Titelfenster zählt auch hinter einem anderen Dialog')
}

/** Aufgabe 4: Die Leiste nennt auf einer Filmseite nie eine Folgenliste. */
async function leiste() {
  const faelle = [
    [{ liste: listenFilm(), fenster: [ERINNERN] }, 'Film — nichts zu prüfen'],
    [{ fenster: [FILM] }, 'Film — nichts zu prüfen'],
    [{ liste: listenSerie(), fenster: [FILM] }, 'Film — nichts zu prüfen'],
    [{ fenster: [ERINNERN] }, 'Nichts zu prüfen'],
    [{ ziel: {}, fenster: [SERIE] }, 'Nichts zu prüfen'],
    [{ liste: listenSerie(), fenster: [SERIE] }, 'Keine Folgenliste — nichts zu prüfen'],
    [{ liste: { titel: 'Zwei', staffeln: [...listenFilm().staffeln, ...listenSerie().staffeln] }, fenster: [SERIE] }, 'Keine Folgenliste — nichts zu prüfen'],
  ]
  for (const [lage, soll] of faelle) assert.equal((await seite(lage)).leiste(), soll, JSON.stringify(lage))

  const s = await seite({ liste: listenSerie(), fenster: [FILM] })
  await s.takt(0)
  await s.takt(1000)
  assert.equal(s.text(), 'wartet auf den Titel, 1 s (Notausgang nach 20 s)', 'Serie laut Liste, Film laut Fenster: Text ohne Folgenliste')
  assert.equal(s.wartet().filmFrei, undefined, 'gemeldet wird weiter, was die Liste führt')
  await s.takt(20000)
  assert.equal(s.grund(), 'Film ohne Zuordnung zur Prüfliste in 20 s')
}

async function haupt() {
  await filmweg()
  await erinnern()
  await leiste()
  console.log('netflix-titelfenster.test: ok')
}
haupt().then(
  () => process.exit(0),
  (e) => {
    console.error(e)
    process.exit(1)
  },
)
