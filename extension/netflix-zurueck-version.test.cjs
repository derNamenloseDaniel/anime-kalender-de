/**
 * Netflix-Durchgang: Ein Update hebt Fehlversuche der alten Version auf (29.12.2026).
 *
 * Anlass: Version 4.32.302 erkannte die Staffeln von Miraculous und Findus, der Durchgang übersprang beide trotzdem, weil die alte Version
 * sie für einen Tag zurückgestellt hatte. Geprüft an der echten Datei mit Speicher-Double und fester Uhr.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')
const { speicherNeu, stand, standSetzen } = require('./test-zurueck-speicher.cjs')

const kontext = {}
kontext.globalThis = kontext
vm.createContext(kontext)
for (const d of ['netflix-erinnern.js', 'netflix-durchgang-steuerung.js', 'netflix-zurueckgestellt.js']) vm.runInContext(readFileSync(resolve(__dirname, d), 'utf8'), kontext)

let rot = 0
const gleich = (name, ist, soll) => {
  const [i, s] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (i !== s) rot++
  console.log(i === s ? `  ✓ ${name}` : `  ✗ ${name}: ${i} statt ${s}`)
}
const ruhe = async () => {
  for (let i = 0; i < 5; i++) await new Promise((f) => setImmediate(f))
}
const TAG = 24 * 3600 * 1000
const JETZT = Date.UTC(2026, 11, 29, 1, 0)
const TITEL = { 1: {}, 2: {}, 3: {}, 4: {} }
const seite = async (speicher, version) => {
  const karte = kontext.akNetflixZurueckNeu(TITEL, () => false, { speicher, jetzt: () => JETZT, datum: () => null, version: () => version })
  await ruhe()
  return karte
}
const gesperrt = (karte) => Object.keys(TITEL).filter((k) => karte.zurueckgestellt(k)).join()

async function haupt() {
  console.log('Netflix: Zurückstellung und Version')
  const s = speicherNeu()
  const alt = await seite(s, '4.32.301')
  alt.set('1', 'nach 2 Versuchen noch offen')
  alt.set('2', 'Erinnern-Knopf ohne Datum')
  alt.set('3', kontext.AK_NETFLIX_STAFFEL_FEHLT)
  alt.dauerhaft('4', 'nicht bei Netflix')
  await ruhe()
  gleich('gleiche Version: alles bleibt', gesperrt(await seite(s, '4.32.301')), '1,2,4')
  gleich('Version unbekannt: alles bleibt', gesperrt(await seite(s, null)), '1,2,4')
  const neu = await seite(s, '4.32.303')
  gleich('neue Version: nur der Fehlversuch ist wieder offen', gesperrt(neu), '2,4')
  gleich('neue Version: der Durchgang nimmt ihn wieder', neu.has('1'), false)
  gleich('neue Version: „gibt es nicht“ bleibt', neu.staffelFehlt('3'), true)
  gleich('… und ist aus dem Speicher', Object.keys(stand(s)).sort(), ['2', '3', '4'])
  neu.set('1', 'nach 2 Versuchen noch offen')
  await ruhe()
  gleich('erneuter Fehlversuch der neuen Version hält', gesperrt(await seite(s, '4.32.303')), '1,2,4')

  const vorher = speicherNeu()
  standSetzen(vorher, { 1: { grund: 'nach 2 Versuchen noch offen', bis: JETZT + TAG, am: JETZT }, 2: { grund: 'Erinnern-Knopf ohne Datum', bis: JETZT + TAG, am: JETZT } })
  gleich('Einträge ohne Version (vor diesem Stand): Fehlversuch wieder offen, Ankündigung bleibt', gesperrt(await seite(vorher, '4.32.303')), '2')
  if (rot) process.exit(1)
  console.log('Alle Prüfungen bestanden')
}
haupt().catch((x) => {
  console.error(x)
  process.exit(1)
})
