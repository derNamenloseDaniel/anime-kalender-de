/**
 * Netflix: Titel, die nur der Stand des Workers kennt, stehen in der Prüfliste (27.12.2026).
 *
 * Daniel: Laufstatus „Netflix 2“, Prüfliste „Alles geprüft“. Die echte `melder.js` läuft im Sandkasten gegen einen Worker, der
 * einen Titel nennt, den das Paket nicht hat; dazu die reine Funktion und die Staffel einer Meldung aus einem Platzhalter.
 */
const assert = require('node:assert/strict')
const vm = require('node:vm')
const { ladeSkripte, skripteBis } = require('./test-lader.cjs')
const { baueUmgebung } = require('./test-melder-sandkasten.cjs')

const url = (id) => `https://www.netflix.com/title/${id}`
const tick = async (n = 20) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r))
}

async function seite(ziele) {
  const { umgebung } = baueUmgebung('/browse', '', {})
  umgebung.AbortController = AbortController
  umgebung.history = { pushState() {}, replaceState() {} }
  umgebung.PopStateEvent = class {}
  umgebung.fetch = async (adresse) => ({
    ok: true,
    status: 200,
    json: async () => (String(adresse).includes('stand=1') ? { anbieter: [{ plattform: 'netflix', offen: ziele.length, ziele }] } : { paare: [], nummern: [] }),
    text: async () => '',
  })
  const kontext = vm.createContext(umgebung)
  ladeSkripte(kontext, skripteBis('melder.js'))
  await tick()
  await vm.runInContext('standHolen()', kontext)
  await tick()
  return (code) => vm.runInContext(code, kontext)
}

async function haupt() {
  const NEU = 990000001
  const im = await seite([{ url: url(NEU), titel: 'Nur im Stand' }])
  assert.equal(im(`offeneTitel['${NEU}']?.titel`), 'Nur im Stand', 'Titel aus dem Stand steht in der Liste')
  assert.equal(im(`fertig('${NEU}', offeneTitel['${NEU}'])`), false, 'und gilt als offen')
  assert.equal(im('offeneTitelZahl()'), 1, 'der Knopf zählt ihn, wie der Laufstatus')
  assert.equal(im('naechsterAuftrag()'), String(NEU), '„alle durchgehen“ steuert ihn an')
  im('standHolen()')
  await tick()
  assert.equal(im('offeneTitelZahl()'), 1, 'ein zweiter Abruf verdoppelt nichts')

  const leer = await seite([])
  assert.equal(leer('offeneTitelZahl()'), 0, 'ohne Ziel ist nichts offen')

  /* Die reine Funktion. */
  const ein = im('akNetflixStandEinarbeiten')
  const paket = { 5: { titel: 'Paket', asId: 7, staffeln: [{ nr: 1, folgen: 12, offen: true }] } }
  const vorher = JSON.stringify(paket[5])
  const adressen = ein(paket, [
    { url: url(5), titel: 'Anderer Name', staffeln: [2] },
    { url: url(6), titel: 'Zwei Staffeln', staffeln: [3, 4], seit: '2026-11-07' },
    { url: url(7), titel: '' },
    { url: 'https://www.netflix.com/search?q=x', titel: 'Suche' },
    { url: url(8), titel: 'Ohne Staffel' },
  ])
  assert.deepEqual([...adressen], [url(5), url(6), url(7), 'https://www.netflix.com/search?q=x', url(8)], 'die Adressen aller Ziele, daran misst `fertig()`')
  assert.equal(JSON.stringify(paket[5]), vorher, 'ein Paket-Eintrag bleibt, wie er ist')
  assert.deepEqual(Object.keys(paket), ['5', '6', '8'], 'ohne Titel und ohne Titelseite kommt nichts dazu')
  assert.deepEqual(JSON.parse(JSON.stringify(paket[6].staffeln.map((s) => [s.nr, s.zustand, s.seit, s.nurStand ?? null]))), [[3, 'erneut', '2026-11-07', null], [4, 'erneut', '2026-11-07', null]])
  assert.equal(paket[8].staffeln[0].nurStand, true, 'Platzhalter ohne belegte Staffel')
  assert.equal(paket[8].staffeln[0].zustand, 'melden')

  /* Eine Meldung aus dem Platzhalter behauptet keine Staffel und keine Kennung. */
  const folge = { seasonId: 's', nummer: 1, videoId: 11 }
  const ziel = (staffeln) =>
    im('akNetflixMeldeZiel')(folge, { eintrag: { staffeln }, durchlauf: {}, gruppen: new Map([['s', [folge]]]), menue: [], jeFolge: new Map() })
  assert.equal(ziel(paket[8].staffeln).staffel, null, 'Platzhalter: Staffel offen')
  assert.equal(ziel(paket[8].staffeln).titelId, null)
  assert.equal(ziel([{ nr: 1, folgen: 12, offen: true }]).staffel, 1, 'eine belegte einzige Staffel gilt weiter')
  console.log('netflix-stand-ziele.test: ok')
}
haupt().then(
  () => process.exit(0),
  (e) => {
    console.error(e)
    process.exit(1)
  },
)
