/**
 * `prime-seitentitel.js`: Serientitel aus dem Quelltext (Auswahlfeld vor „– Staffel N“, `pageTitle`).
 * Feste Eingaben, feste Erwartungen; `saeubern` ist eine Attrappe, die nur „Chatverlauf“ ablehnt.
 */
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

let rot = 0
const pruefe = (name, ist, soll) => {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  if (!ok) rot++
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok ? '' : ` — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`}`)
}

vm.runInThisContext(fs.readFileSync(path.resolve(__dirname, 'prime-seitentitel.js'), 'utf8'))
const saeubern = (t) => (/^chatverlauf$/i.test(t.trim()) ? null : t.trim())
const auswahl = (html) => globalThis.akPrimeTitelAusAuswahlfeld(html, saeubern)
const daten = (html) => globalThis.akPrimeTitelAusPageTitle(html, saeubern)

console.log('Prime-Seitentitel: Auswahlfeld')
pruefe('Titel vor „- Staffel 1“', auswahl('<span class="a">[Oshi No Ko] - [Mein*Star] - Staffel 1</span>'), '[Oshi No Ko] - [Mein*Star]')
pruefe('Season statt Staffel, Gedankenstrich', auswahl('<b>Chaika – Season 2 rest'), 'Chaika')
pruefe('kein Anker: null', auswahl('<p>Nur Text ohne Nummer</p>'), null)
pruefe('drei Zeichen vor dem Anker genügen', auswahl('<i>Abc - Staffel 1'), 'Abc')
pruefe('Anker ohne Text davor: null', auswahl('- Staffel 1'), null)
pruefe('abgelehnter Text („Chatverlauf“): null', auswahl('>Chatverlauf - Staffel 4'), null)
pruefe('nur die 120 Zeichen vor dem Anker', auswahl(`${'z'.repeat(300)} - Staffel 9`), 'z'.repeat(120))
pruefe('Text vor dem Anker nur bis zur Tag-Grenze', auswahl('<i>Auswahl - Staffel 1'), 'Auswahl')

console.log('Prime-Seitentitel: pageTitle')
pruefe('gewöhnlich', daten('{"pageTitle":"Seitentitel Serie"}'), 'Seitentitel Serie')
pruefe('mit Backslash-Anführungszeichen', daten('{"pageTitle":\\"Escaped Serie\\"}'), 'Escaped Serie')
pruefe('zu kurz (2 Zeichen): null', daten('{"pageTitle":"ab"}'), null)
pruefe('drei Zeichen genügen', daten('{"pageTitle":"abc"}'), 'abc')
pruefe('abgelehnter Text: null', daten('{"pageTitle":"Chatverlauf"}'), null)
pruefe('kein pageTitle: null', daten('{"x":"y"}'), null)

if (rot > 0) {
  console.log(`${rot} Zusicherung(en) rot.`)
  process.exit(1)
}
console.log('Alle Zusicherungen erfüllt.')
