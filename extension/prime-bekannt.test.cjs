/**
 * Eine Prime-Seite außerhalb der Prüfliste hat genau einen Zustand (`prime-bekannt.js`): neu, schon bei uns, schon gemeldet, leer oder abweichend.
 * „Kennen wir nicht“ steht nur da, wenn Bestand, Worker und Leser geantwortet haben.
 * Den Weg bis zum Knopf fährt `meldekasten.test.cjs`, die Kopfzeile aus `amazon.js` `prime-kasten-unbekannt.test.cjs`.
 *
 * Aufruf: `node extension/prime-bekannt.test.cjs`
 */
const assert = require('node:assert/strict')
const vm = require('node:vm')
const { lies } = require('./melde-geruest.cjs')

const GTI = 'amzn1.dv.gti.aaaaaaaa-1111-2222-3333-444444444444'
const DATEN = {
  titel: ['Naruto', 'Monster'],
  seiten: { B0DEUTSCH1: [0, 1], B0KEIN0001: [0, 0], B0OFFEN001: [0, null], B0WEG00001: [0, 'weg'], B0LIEGT001: [-1, 'liegt'], [GTI]: [1, 1] },
}
const UNBEKANNT = { titel: null, unbekannt: true }
const VOLL = { deutsch: true, geladen: 12, vollstaendig: true }
const OHNE = { deutsch: false, geladen: 12, vollstaendig: true }
const LEER = { deutsch: false, geladen: 0, vollstaendig: false }
const ruhe = async () => { for (let i = 0; i < 20; i++) await null }

const KERN = Object.fromEntries([Object, Array, Map, Set, Boolean, String, encodeURIComponent].map((f) => [f.name, f]))

/** Ein Browser: `netz(url)` liefert `{ ok, json }` oder wirft; `speicher` ist chrome.storage. */
function browser({ netz = () => ({ ok: false }), speicher = {}, name = '', jetzt = 1e12 } = {}) {
  const abrufe = []
  const k = vm.createContext({
    ...KERN,
    Date: { now: () => jetzt },
    fetch: async (url) => {
      abrufe.push(url)
      const a = netz(url)
      return { ok: a.ok !== false, json: async () => a.json }
    },
  })
  k.globalThis = k
  k.window = { name }
  k.AK_ZEICHNEN_WELT = { letzterStand: 'alt' }
  k.akKontext = { lesen: async () => speicher, schreiben: async (w) => Object.assign(speicher, w) }
  vm.runInContext(lies('prime-region.js'), k)
  vm.runInContext(lies('prime-bekannt.js'), k)
  const einordnen = (kennungen, mehr = {}) => ({ ...k.akPrimeSeiteEinordnen({ eintrag: UNBEKANNT, kennungen, seiteGelesen: true, gemeldet: false, lesung: VOLL, ...mehr }) })
  return { k, abrufe, speicher, einordnen }
}
/** Bestand da, Worker antwortet je Kennung mit `gemeldet[kennung]`; fehlt sie, antwortet er 403 wie ein Worker ohne `?seite=`. */
const netzMit = (gemeldet = {}) => (url) => {
  if (url.endsWith('/prime-bekannt.json')) return { json: DATEN }
  const kennung = decodeURIComponent(url.split('?seite=')[1])
  return kennung in gemeldet ? { json: { seite: kennung, gemeldet: gemeldet[kennung] } } : { ok: false, json: { error: 'Nicht erlaubt' } }
}
const gleich = (ist, soll, text) => assert.deepEqual(JSON.parse(JSON.stringify(ist)), soll, text)

/** Jeder Stand des Bestands gegen das, was die Seite zeigt. */
async function pruefeBekannte() {
  const b = browser({ netz: netzMit() })
  b.einordnen(['B0DEUTSCH1'])
  await ruhe()
  for (const [kennung, lesung, art, melden] of [
    ['B0DEUTSCH1', VOLL, 'deutsch', false],
    ['B0DEUTSCH1', { ...OHNE, vollstaendig: false }, 'deutsch', false],
    ['B0DEUTSCH1', OHNE, 'nicht-mehr-deutsch', true],
    ['B0DEUTSCH1', LEER, 'offen', true],
    ['B0KEIN0001', OHNE, 'kein-deutsch', false],
    ['B0KEIN0001', { ...VOLL, vollstaendig: false }, 'jetzt-deutsch', true],
    ['B0OFFEN001', VOLL, 'ton-offen', true],
    ['B0WEG00001', LEER, 'leer', false],
    ['B0WEG00001', OHNE, 'wieder-da', true],
  ]) gleich(b.einordnen([kennung], { lesung }), { titel: 'Naruto', art, melden }, `${kennung} ${JSON.stringify(lesung)}`)
  gleich(b.einordnen(['B0LIEGT001']), { titel: null, art: 'gemeldet', melden: false })
  gleich(b.einordnen([null, 'B0FREMD001', GTI]), { titel: 'Monster', art: 'deutsch', melden: false }, 'eine von drei Kennungen genügt')
  assert.equal(b.abrufe.length, 1, 'bekannte Seiten fragen den Worker nie')
  assert.equal(b.k.AK_ZEICHNEN_WELT.letzterStand, '', 'nach der Antwort zeichnet der Knopf neu')
}

/** „Kennen wir nicht“ braucht alle drei Antworten. */
async function pruefeNeu() {
  const n = browser({ netz: netzMit({ B0NEU00001: false, B0NEU00002: false, B0ALT00001: true }) })
  gleich(n.einordnen(['B0NEU00001']), { art: 'offen', melden: true }, 'Bestand noch nicht geladen')
  await ruhe()
  gleich(n.einordnen(['B0NEU00001'], { seiteGelesen: false }), { art: 'offen', melden: true }, 'Leser hat die gti noch nicht geliefert')
  assert.equal(n.abrufe.length, 1, 'vorher keine Frage an den Worker')
  gleich(n.einordnen(['B0NEU00001']), { art: 'offen', melden: true }, 'Worker noch ohne Antwort')
  n.k.AK_ZEICHNEN_WELT.letzterStand = 'alt'
  await ruhe()
  assert.equal(n.k.AK_ZEICHNEN_WELT.letzterStand, '')
  gleich(n.einordnen(['B0NEU00001']), { art: 'neu', melden: true })
  n.einordnen(['B0NEU00001', 'B0NEU00001', undefined])
  assert.equal(n.abrufe.length, 2, 'je Kennung eine Frage')
  n.einordnen(['B0NEU00002', 'B0ALT00001'])
  await ruhe()
  gleich(n.einordnen(['B0NEU00002', 'B0ALT00001']), { art: 'gemeldet', melden: false }, 'unter einer der Kennungen je gemeldet')
  n.einordnen(['B0NEU00001', 'B0STUMM001'])
  await ruhe()
  gleich(n.einordnen(['B0NEU00001', 'B0STUMM001']), { art: 'offen', melden: true }, 'ein Worker ohne ?seite= sagt nichts')
  gleich(n.einordnen(['B0NEU00001'], { gemeldet: true }), { art: 'gemeldet', melden: false }, 'eben gemeldet, auch wenn der Worker noch „nie“ sagt')
  gleich(n.einordnen([]), { art: 'offen', melden: true }, 'ohne Kennung kein Urteil')

  return n
}

/** Ohne Datei (vor dem ersten Bau, ohne Netz, leer) bleibt alles wie bisher. */
async function pruefeOhneDatei() {
  for (const netz of [() => ({ ok: false, json: DATEN }), () => ({ json: { titel: [], seiten: {} } }), () => { throw new Error('kein Netz') }]) {
    const o = browser({ netz })
    o.einordnen(['B0NEU00001'])
    await ruhe()
    gleich(o.einordnen(['B0NEU00001']), { art: 'offen', melden: true })
    assert.equal(o.abrufe.length, 1)
    assert.equal(o.k.akPrimeSeitenZeile(true, 'X', 'B0NEU00001'), 'Nicht auf der Prüfliste: X · B0NEU00001')
  }
}

/** Speicher: sechs Stunden ohne Abruf, danach neu; fällt das Netz aus, gilt der alte Stand. */
async function pruefeSpeicher() {
  const alter = (std) => ({ primeBekannt: { stand: 1e12 - std * 3_600_000, daten: DATEN } })
  for (const [std, netz, abrufe] of [[5, netzMit(), 0], [7, netzMit(), 1], [7, () => { throw new Error('kein Netz') }, 1]]) {
    const s = browser({ netz, speicher: alter(std) })
    s.einordnen(['B0DEUTSCH1'])
    await ruhe()
    gleich(s.einordnen(['B0DEUTSCH1']), { titel: 'Naruto', art: 'deutsch', melden: false })
    assert.equal(s.abrufe.length, abrufe, `Stand ${std} h alt`)
  }
  const frisch = browser({ netz: netzMit() })
  frisch.einordnen(['B0DEUTSCH1'])
  await ruhe()
  gleich(frisch.speicher.primeBekannt, { stand: 1e12, daten: DATEN })
}

/** Die Prüfliste und der Durchgang gehen vor. */
async function pruefeVorrang() {
  const l = browser({ netz: netzMit() })
  gleich(l.einordnen(['B0DEUTSCH1'], { eintrag: { titel: 'Naruto' } }), { art: 'liste', melden: true })
  const d = browser({ netz: netzMit(), name: 'ak-durchgang' })
  gleich(d.einordnen(['B0DEUTSCH1']), { art: 'liste', melden: true })
  await ruhe()
  assert.deepEqual([l.abrufe, d.abrufe], [[], []], 'dort wird nichts geholt')
}

/** Kopfzeile, Farbe und Marke gehören zum Urteil genau dieser Kennung. */
function pruefeAnzeige(n) {
  const { akPrimeSeitenZeile: zeile, akPrimeSeitenArt: art, akPrimeSeitenMarke: marke } = n.k
  n.einordnen(['B0NEU00001'])
  assert.equal(zeile(true, "Devils' Crest", 'B0NEU00001'), "Kennen wir nicht. Anime oder Cartoon? Dann melden: Devils' Crest · B0NEU00001")
  assert.equal(zeile(true, null, 'B0NEU00001'), 'Kennen wir nicht. Anime oder Cartoon? Dann melden: B0NEU00001')
  assert.equal(art('B0NEU00001'), 'neu')
  assert.deepEqual([zeile(true, 'X', 'B0ANDERE01'), art('B0ANDERE01'), art(null)], ['Nicht auf der Prüfliste: X · B0ANDERE01', '', ''], 'nach dem Seitenwechsel gilt das alte Urteil nicht')
  n.einordnen(['B0OFFEN001'])
  assert.equal(zeile(true, 'NARUTO (dt./OV)', 'B0OFFEN001'), 'Bei uns fehlt noch die Sprache, bitte melden: Naruto · B0OFFEN001', 'unser Name vor dem der Seite')
  assert.equal(zeile(false, 'X', 'B0OFFEN001'), 'meldet: X · B0OFFEN001')
  n.einordnen(['B0OFFEN001'], { eintrag: { titel: 'Naruto' } })
  assert.equal(art('B0OFFEN001'), '', 'auf der Liste kein Urteil')
  assert.equal(marke({ art: 'deutsch', titel: 'Naruto' }), '✓ schon bei uns, deutsch: Naruto')
  assert.equal(marke({ art: 'gemeldet' }), '✓ schon gemeldet, wird noch zugeordnet')
  for (const a of ['deutsch', 'kein-deutsch', 'gemeldet', 'leer']) assert.match(marke({ art: a }), /^✓ /)
  for (const [k, lesung] of [['B0DEUTSCH1', OHNE], ['B0KEIN0001', VOLL], ['B0WEG00001', VOLL]]) {
    n.einordnen([k], { lesung })
    assert.match(zeile(true, 'X', k), /^Bei uns steht „.+“, bitte neu melden: Naruto · /)
  }
}

async function pruefen() {
  await pruefeBekannte()
  const n = await pruefeNeu()
  await pruefeOhneDatei()
  await pruefeSpeicher()
  await pruefeVorrang()
  pruefeAnzeige(n)
}
pruefen().then(
  () => console.log('Seiten außerhalb der Prüfliste: ein Zustand je Seite, „kennen wir nicht“ nur mit allen drei Antworten.'),
  (e) => {
    console.error(e)
    process.exit(1)
  },
)
