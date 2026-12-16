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
pruefe('Strich ohne Leerraum davor zählt nicht, der nächste schon', auswahl('<b>x-Staffel 3</b><i>Dandadan - Staffel 2</i>'), 'Dandadan')

/*
  **Linear statt quadratisch (E168, 16.12.2026):** Der alte Anker `/\s+[-–—]\s+(?:Staffel|Season)\s+\d+/i` startete an jedem
  Zeichen eines Leerraumblocks neu; ohne Treffer 20 000 Leerzeichen 303 ms, 50 000 1,9 s je Aufruf — im angemeldeten
  Prime-Tab 82 % der Rechenzeit (Trace 17:20, Devils' Crest ohne Staffel-Auswahlfeld), Tab über 100 % CPU.
  Die neue Suche muss dieselbe Stelle finden (Zufallsvergleich) und auf solchen Blöcken schnell bleiben.
*/
console.log('Prime-Seitentitel: gleiche Stelle wie der alte Ausdruck, in linearer Zeit')
const altAuswahl = (html) => {
  const anker = /\s+[-–—]\s+(?:Staffel|Season)\s+\d+/i.exec(html)
  if (!anker) return null
  const aus = /([^<>"]{3,120})$/.exec(html.slice(Math.max(0, anker.index - 120), anker.index))?.[1]
  return aus ? saeubern(aus) || null : null
}
const bausteine = [' ', '  ', '\n', '\t', '-', '–', '—', 'Staffel', 'season', ' 1', '2', 'Titel', '<', '>', '"', 'abc', 'Frieren', ' - ']
let zustand = 7
const zufall = (n) => (zustand = (zustand * 1103515245 + 12345) % 2147483648) % n
let abweichung = null
for (let i = 0; i < 20000 && !abweichung; i++) {
  let h = ''
  for (let k = zufall(30); k >= 0; k--) h += bausteine[zufall(bausteine.length)]
  if (auswahl(h) !== altAuswahl(h)) abweichung = { h, neu: auswahl(h), alt: altAuswahl(h) }
}
pruefe('20 000 Zufallstexte: gleiches Ergebnis wie der alte Ausdruck', abweichung, null)
for (const [name, html] of [
  ['50 000 Leerzeichen ohne Anker', `${'x'.repeat(500000)}${' '.repeat(50000)}y`],
  ['50 000 Leerzeichen, Anker dahinter', `${' '.repeat(50000)}<i>Devils Crest - Staffel 1</i>`],
  ['1 Mio Zeichen Seitentext ohne Anker', 'abc def <div>x</div> \n '.repeat(45000)],
]) {
  const t = performance.now() // laufzeit-echt: Tempo-Tor, quadratisch 1,8–1,9 s gegen linear unter 2 ms, Grenze 50 ms
  auswahl(html)
  const ms = performance.now() - t // laufzeit-echt: Tempo-Tor (siehe oben)
  pruefe(`${name}: unter 50 ms (gemessen ${ms.toFixed(1)} ms)`, ms < 50, true)
}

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
