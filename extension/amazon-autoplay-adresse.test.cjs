/**
 * Kein Zusatz an der Adresse darf die Antworten des Mitlesers entwerten.
 *
 * **`?tr=de` (24.12.2026, Durchgang mit acht Serien, keine gemeldet):** Amazon hängt den Parameter kurz nach dem Laden an.
 * Gemessen an Blood-C: Startadresse ohne, Adresszeile mit `?tr=de`, der Mitleser hatte alle zwölf Folgen, der Knopf sagte
 * „Tonspuren nicht gefunden“; nach dem Neuladen (Zusatz von Anfang an da) ging es. Der Durchgang öffnet jede Seite ohne ihn.
 *
 * **`?autoplay=0` (16.12.2026, Clip Devils' Crest):**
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

console.log('Zusicherungen für den Prime-Adressschlüssel aus Pfad und Staffel\n')

const lies = (datei) => readFileSync(join(__dirname, datei), 'utf8')
const kontext = vm.createContext({})
kontext.globalThis = kontext
vm.runInContext(lies('amazon-knopf-zeichnen.js').split('globalThis.AK_ZEICHNEN_WELT')[0], kontext, { filename: 'amazon-knopf-zeichnen.js' })
const schluessel = kontext.akPrimeAdressSchluessel

const pfad = '/gp/video/detail/B0HKLZZ54Y'
pruefe('Startadresse mit autoplay=0 = geräumte Adresse', schluessel(`${pfad}?autoplay=0`) === schluessel(pfad), schluessel(`${pfad}?autoplay=0`))
pruefe('Startadresse ohne Zusatz = Adresse mit angehängtem tr=de', schluessel(`${pfad}?tr=de`) === schluessel(pfad), schluessel(`${pfad}?tr=de`))
pruefe('ein unbekannter Zusatz zählt nicht', schluessel(`${pfad}?neu=1&qid=2`) === schluessel(pfad), schluessel(`${pfad}?neu=1&qid=2`))
pruefe('ein Verweis ohne Staffel zählt nicht', schluessel(`${pfad}?ref_=atv_dl_rdr`) === schluessel(pfad), schluessel(`${pfad}?ref_=atv_dl_rdr`))
pruefe('die Staffel bleibt, auch mit Zusatz davor und dahinter', schluessel(`${pfad}?tr=de&ref_=x_s2&qid=1`) === schluessel(`${pfad}?ref_=y_s2`), schluessel(`${pfad}?tr=de&ref_=x_s2&qid=1`))
pruefe('Staffel gewählt ist nicht die Seite ohne Staffel', schluessel(`${pfad}?ref_=a_s2`) !== schluessel(pfad))
pruefe('anderer Titel bleibt anders', schluessel('/gp/video/detail/B0ANDERS000?tr=de') !== schluessel(`${pfad}?tr=de`))
pruefe('/dp/ zählt als Titelseite', schluessel('/dp/B0HKLZZ54Y?tr=de') === schluessel('/dp/B0HKLZZ54Y'))
pruefe('Suchseite behält ihren Suchbegriff', schluessel('/s?k=a&tr=de') !== schluessel('/s?k=b&tr=de'), schluessel('/s?k=a&tr=de'))
pruefe('Staffelwechsel bleibt unterscheidbar', schluessel(`${pfad}?ref_=a_s1`) !== schluessel(`${pfad}?ref_=a_s2`))
pruefe('kein Text bleibt unverändert', schluessel(null) === null, schluessel(null))

vm.runInContext(lies('prime-stand.js'), kontext, { filename: 'prime-stand.js' })
const frisch = (fuer, search) => kontext.akPrimeFolgenStandFrisch({ fuerAdresse: schluessel(fuer) }, { pathname: pfad, search })
pruefe('Kasten: Stand bleibt frisch, solange ?autoplay=0 noch in der Adresse steht', frisch(pfad, '?autoplay=0') && frisch(pfad, ''))
pruefe('Kasten: Stand bleibt frisch, wenn tr=de dazukommt', frisch(pfad, '?tr=de'))
pruefe('Kasten: anderer Titel bleibt nicht frisch', !frisch('/gp/video/detail/B0ANDERS000', '?autoplay=0'))

/* Der Empfänger selbst, aus `amazon.js` geschnitten: der Fall Blood-C vom 24.12.2026. */
{
  const quelle = lies('amazon.js').replace(/\r\n/g, '\n')
  const ab = quelle.indexOf('  function antwortUeberholt(e) {')
  const rumpf = quelle.slice(ab, quelle.indexOf('\n  }\n', ab) + 4)
  const ueberholt = (fuerAdresse, search) => {
    kontext.location = { pathname: pfad, search }
    return vm.runInContext(`(() => {${rumpf}\nreturn antwortUeberholt({ data: { fuerAdresse: ${JSON.stringify(fuerAdresse)} } })})()`, kontext)
  }
  pruefe('Empfänger nimmt die Antwort an, obwohl tr=de dazukam', ueberholt(pfad, '?tr=de') === false)
  pruefe('Empfänger verwirft weiter die Antwort eines anderen Titels', ueberholt('/gp/video/detail/B0ANDERS000', '?tr=de') === true)
  pruefe('Empfänger verwirft weiter die Antwort einer anderen Staffel', ueberholt(`${pfad}?ref_=a_s1`, '?ref_=a_s2&tr=de') === true)
}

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
  alten rohen Vergleich: Rechenanteil 83 % → 10 %, `leerlauf: true` (PR-Text). Das Verhalten (30 s → 4 s, Adresswechsel → 500 ms)
  prüft `amazon-leerlauf-bremse.test.cjs` mit gedrehter Uhr; hier nur, dass der Diagnosebericht den Zustand nennt.
*/
pruefe('Leerlauf steht im Diagnosebericht', /leerlauf: sicher\(\(\) => leerlauf\)/.test(lies('amazon-bericht.js')))

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt.')
