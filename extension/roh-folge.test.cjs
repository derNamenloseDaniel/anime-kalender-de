/**
 * Die gemeinsame Rohfolge (`roh-folge.js`): je Folge gemessen oder angenommen, nichts erfunden.
 * Gegenproben: ein behaupteter Messwert ohne Wert zählt nicht; `[]` (gelesen, leer) ist etwas anderes als `null` (nicht gelesen).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const k = vm.createContext({})
k.globalThis = k
vm.runInContext(readFileSync(__dirname + '/roh-folge.js', 'utf8'), k)
const { rohFolge, FELDER } = k.AK_ROH_FOLGE

console.log('Rohfolge')
const voll = rohFolge({
  gti: 'g1', nummer: 3, titel: 'Titel', staffelNr: 2, staffelText: 'Saga 2', sprachen: ['Deutsch'], untertitel: ['Deutsch'],
  gemessen: { staffel: true, nummer: true, titel: true, ton: true, untertitel: true }, roh: { x: 1 },
})
pruefe('alle Felder gemessen → Ton gemessen, nicht angenommen', voll.roh.gemessen === true && voll.roh.angenommen === false && FELDER.every((f) => voll.roh.felder[f]), voll.roh)
pruefe('Staffel als Kennung und Name getrennt', voll.staffelNr === 2 && voll.staffelText === 'Saga 2')
pruefe('Eigene Rohfelder des Aufrufers bleiben erhalten', voll.roh.x === 1)

const luecke = rohFolge({ nummer: 4, titel: null, sprachen: ['Deutsch'], untertitel: null, gemessen: { nummer: true, titel: true, ton: true, untertitel: true } })
pruefe('Gegenprobe: Titel behauptet, aber nicht gelesen → nicht gemessen', luecke.roh.felder.titel === false)
pruefe('Untertitel nicht gelesen bleibt null (nicht []) und ungemessen', luecke.untertitel === null && luecke.roh.felder.untertitel === false)
pruefe('Gegenprobe: gelesen, aber leer ist []', rohFolge({ untertitel: [], sprachen: [], gemessen: { ton: true, untertitel: true } }).untertitel.length === 0)

const angenommen = rohFolge({ nummer: 5, sprachen: ['Deutsch'], gemessen: { nummer: true } })
pruefe('Ton nicht gemessen → angenommen', angenommen.roh.gemessen === false && angenommen.roh.angenommen === true)
pruefe('Staffel weder Kennung noch Name → ungemessen, auch wenn behauptet', rohFolge({ gemessen: { staffel: true } }).roh.felder.staffel === false)
pruefe('Das Eingabefeld `gemessen` wandert nicht in die Rohfolge', !('gemessen' in voll))

if (fehler.length) {
  console.log(`\n${fehler.length} Zusicherung(en) rot`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen zur Rohfolge halten.')
