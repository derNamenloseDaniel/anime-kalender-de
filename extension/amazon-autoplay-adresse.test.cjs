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

for (const datei of ['amazon.js', 'amazon-knopf-zeichnen.js']) {
  const roh = lies(datei)
    .split('\n')
    .filter((z) => /fuerAdresse/.test(z) && /location\.pathname \+ location\.search/.test(z.replace(/akPrimeAdressSchluessel\([^)]*\)/g, '')))
  pruefe(`${datei}: kein roher Adressvergleich an fuerAdresse`, roh.length === 0, roh)
}

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt.')
