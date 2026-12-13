/**
 * Disney+: der Endkasten ist nur bei einer Störung rot (Daniel, 13.12.2026: „rot nur wenn ein fehler passiert“).
 *
 * Ein regulär beendeter Durchgang mit Meldungen „nicht in deinem Gebiet verfügbar“, Zurückgestellten und einem Titel,
 * den Disney+ auf die Startseite umleitet, ist eine Auskunft, kein Fehler. Rot sind: keine Antwort, gescheiterte
 * Meldung, Zeitablauf. Geprüft werden die Regel (`akDisneyEndeRot`) und die echte `zeigeEnde` aus `disney.js`.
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

const kontext = { JSON, Math, Date, Intl, globalThis: {} }
kontext.globalThis = kontext
vm.runInNewContext(lies('disney-durchgang.js'), kontext)

const U = (grund) => ({ url: 'https://www.disneyplus.com/browse/entity-1', grund })
const info = (uebersprungen, extra = {}) => ({ grund: 'nichts mehr offen', erledigt: 13, uebersprungen, schon: [], gebiet: [], zurueck: [], ...extra })

console.log('Disney+: Farbe des Endkastens\n')
pruefe('Regel ist vorhanden', typeof kontext.akDisneyEndeRot === 'function')
const rot = (i) => kontext.akDisneyEndeRot?.(i)
/* Daniels Fall vom 13.12.2026: 5 als „nicht im Gebiet“ gemeldet, 1 zurückgestellt, 1 Startseiten-Umleitung. */
const daniel = info([U('nicht verfügbar (Startseite)')], { gebiet: ['a', 'b', 'c', 'd', 'e'], zurueck: ['f'] })
pruefe('Daniels Fall (Gebiet gemeldet, Startseite, zurückgestellt) ist nicht rot', rot(daniel) === false, rot(daniel))
pruefe('Nichts übersprungen: nicht rot', rot(info([])) === false, rot(info([])))
pruefe('Von Hand beendet: nicht rot', rot(info([], { grund: 'von Hand' })) === false)
pruefe('Tageslimit: nicht rot', rot(info([], { grund: 'Tageslimit erreicht' })) === false)
pruefe('Keine Antwort: rot', rot(info([U('keine Antwort (Zeitüberschreitung)')])) === true)
pruefe('Meldung kam nicht an: rot', rot(info([U('Meldung kam nicht an')])) === true)
pruefe('Gebiet-Meldung kam nicht an: rot', rot(info([U('nicht in deinem Gebiet verfügbar (Meldung kam nicht an)')])) === true)
pruefe('Kein Ergebnis nach 3 Minuten: rot', rot(info([U('kein Ergebnis nach 3 Minuten')])) === true)
pruefe('Auskunft und Störung zusammen: rot', rot(info([U('nicht verfügbar (Startseite)'), U('Meldung kam nicht an')])) === true)

/*
  Die echte zeigeEnde aus disney.js: seit dem gemeinsamen Endkasten (`durchgang-ende.js`, PR 6778) geht das Ende an
  `akDurchgangEndeZeigen`; welche Farbstufe bekommt der Kasten?
*/
vm.runInContext(lies('durchgang-ende.js'), kontext)
const quelle = lies('disney.js')
const von = quelle.indexOf('    zeigeEnde: (info) =>')
const bis = quelle.indexOf('\n  }\n', von)
const aufrufe = []
const echt = kontext.akDurchgangEndeModell
kontext.akDurchgangEndeZeigen = (box, daten) => aufrufe.push(echt(daten).stufe)
const seite = vm.createContext({ globalThis: kontext, liste: {}, disneyKasten: () => ({}) })
const aufruf = (i) => `AK.zeigeEnde(${JSON.stringify(i)})`
vm.runInContext(`const AK = {\n${quelle.slice(von, bis)}\n}\n${aufruf(daniel)}\n${aufruf(info([U('Meldung kam nicht an')]))}`, seite)
pruefe('zeigeEnde: Auskunft → grün (Stufe „gut“)', aufrufe[0] === 'gut', aufrufe[0])
pruefe('zeigeEnde: Störung → rot (Stufe „fehler“)', aufrufe[1] === 'fehler', aufrufe[1])
pruefe('Farbe des Endkastens und akDisneyEndeRot sagen dasselbe', [daniel, info([U('Meldung kam nicht an')]), info([])].every((i) => (echt(kontext.akDisneyEndeDaten(i, String)).stufe === 'fehler') === rot(i)))

console.log(fehler.length ? `\n${fehler.length} Prüfung(en) fehlgeschlagen.` : '\nAlle Prüfungen bestanden.')
process.exit(fehler.length ? 1 : 0)
