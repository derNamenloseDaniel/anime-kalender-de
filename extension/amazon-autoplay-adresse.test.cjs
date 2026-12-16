/**
 * `autoplay=0` darf die Antworten des Mitlesers nicht entwerten (Daniel, 16.12.2026, Clip Devils' Crest).
 *
 * Die Webseite öffnet Prime-Titel seit F177 (13.12.2026) mit `?autoplay=0`; Amazon räumt den Parameter nach dem
 * Laden weg. Der Mitleser stempelt mit der Startadresse, `amazon.js` verglich roh mit der geräumten Adresse und
 * verwarf jede Antwort: 0 von 7 Folgen, nie Sparmodus, Takt 412 ms je 500 ms. Geprüft wird der Schlüssel selbst
 * und dass keine Vergleichsstelle mehr roh `pathname + search` nimmt.
 */
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('Zusicherungen für den Prime-Adressschlüssel ohne autoplay\n')

const lies = (datei) => readFileSync(join(__dirname, datei), 'utf8')
const kontext = vm.createContext({})
kontext.globalThis = kontext
vm.runInContext(lies('amazon-knopf-zeichnen.js').split('globalThis.AK_ZEICHNEN_WELT')[0], kontext, { filename: 'amazon-knopf-zeichnen.js' })
const schluessel = kontext.akPrimeAdressSchluessel

const pfad = '/gp/video/detail/B0HKLZZ54Y'
pruefe('Startadresse mit autoplay=0 = geräumte Adresse', schluessel(`${pfad}?autoplay=0`) === schluessel(pfad), schluessel(`${pfad}?autoplay=0`))
pruefe('andere Parameter bleiben, Reihenfolge auch', schluessel(`${pfad}?ref_=x_s2&autoplay=0&qid=1`) === `${pfad}?ref_=x_s2&qid=1`, schluessel(`${pfad}?ref_=x_s2&autoplay=0&qid=1`))
pruefe('autoplay ohne Wert fällt ebenfalls weg', schluessel(`${pfad}?autoplay`) === pfad, schluessel(`${pfad}?autoplay`))
pruefe('ähnlicher Name bleibt (autoplayX)', schluessel(`${pfad}?autoplayX=1`) === `${pfad}?autoplayX=1`, schluessel(`${pfad}?autoplayX=1`))
pruefe('Staffelwechsel bleibt unterscheidbar', schluessel(`${pfad}?ref_=a_s1`) !== schluessel(`${pfad}?ref_=a_s2`))
pruefe('kein Text bleibt unverändert', schluessel(null) === null, schluessel(null))

vm.runInContext(lies('prime-stand.js'), kontext, { filename: 'prime-stand.js' })
const frisch = (fuer, search) => kontext.akPrimeFolgenStandFrisch({ fuerAdresse: fuer }, { pathname: pfad, search })
pruefe('Kasten: Stand bleibt frisch, solange ?autoplay=0 noch in der Adresse steht', frisch(pfad, '?autoplay=0') && frisch(pfad, ''))
pruefe('Kasten: anderer Titel bleibt nicht frisch', !frisch('/gp/video/detail/B0ANDERS000', '?autoplay=0'))

/* Jede Datei der Erweiterung: keine Zeile mit `fuerAdresse` und rohem `<ort>.pathname + <ort>.search` (Prüfer 7023: prime-stand.js nahm `ort.`). */
const quellen = require('node:fs').readdirSync(__dirname).filter((n) => n.endsWith('.js') && !n.includes('.test.'))
for (const datei of quellen) {
  const roh = lies(datei)
    .split('\n')
    .filter((z) => /fuerAdresse/.test(z) && /\b\w+\.pathname \+ \w+\.search\b/.test(z.replace(/akPrimeAdressSchluessel\([^)]*\)/g, '')))
  pruefe(`${datei}: kein roher Adressvergleich an fuerAdresse`, roh.length === 0, roh)
}

/*
  Leerlauf-Bremse: Liest der Takt 30 s nichts Neues, spart er auch ungelesen (4 s statt 500 ms). Headless belegt am Mutanten mit dem
  alten rohen Vergleich: Rechenanteil 83 % → 10 %, `leerlauf: true` (PR-Text). Hier nur, dass die Bremse an `taktBremse` hängt.
*/
const bremse = /function taktBremse\(\)[\s\S]{0,700}leerlauf = !fertig && Date\.now\(\) - letzterFortschritt > LEERLAUF_MS[\s\S]{0,80}\(fertig \|\| leerlauf\) !== langsam/
pruefe('taktBremse spart auch bei Leerlauf ohne Fortschritt', bremse.test(lies('amazon.js')))
pruefe('Leerlauf steht im Diagnosebericht', /leerlauf: sicher\(\(\) => leerlauf\)/.test(lies('amazon.js')))

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt.')
