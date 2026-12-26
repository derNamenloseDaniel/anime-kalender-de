/**
 * `akPrimeSeitenLage` (prime-seiten-lage.js) und seine Naht in `seitenLage()` (amazon.js).
 *
 * Das Modul wird wirklich ausgeführt; `seitenLage()` wird aus amazon.js geschnitten und mit
 * Attrappen für Seitentext, Quelltext, Region- und Folgenleser gespielt. Erwartete Werte stehen
 * als Literale da (aus dem Stand vor der Auslagerung, Umbau-Vergleich alt gegen neu).
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { amazonQuelltext } = require('./test-lader.cjs')

const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const kasten = {}
new Function('globalThis', readFileSync(resolve(__dirname, 'prime-seiten-lage.js'), 'utf8'))(kasten)
const lage = (sichtbar, html = '', region = null, folgen = 0) => kasten.akPrimeSeitenLage(sichtbar, html, region, folgen)

console.log('Prime-Seitenlage: Sätze, Staffelzahl, Durchreichen\n')

/* Sätze: sichtbarer Text und Quelltext sind verschiedene Quellen */
pruefe('Suche ohne Treffer nur aus dem sichtbaren Text', lage('Keine Ergebnisse für X').keineErgebnisse === true && lage('', 'keine ergebnisse').keineErgebnisse === false)
pruefe('Fehlerseite aus Text und Quelltext', lage('', 'Suchen Sie etwas?').fehlerseite === true && lage('Suchen Sie nichts').fehlerseite === false)
pruefe('Region weg aus Quelltext, ue-Schreibweise', lage('', 'In deiner Region nicht mehr auf Prime Video verfuegbar').regionWeg === true && lage('Region').regionWeg === false)
pruefe('„derzeit nicht verfügbar“ (Film) aus dem sichtbaren Text', lage('Dieses Video ist derzeit nicht verfügbar.').nichtAbrufbar === true && lage('Dieses Video ist verfügbar').nichtAbrufbar === false)
pruefe('Störung aus dem Quelltext', lage('', 'Bei der Verarbeitung deiner Anfrage ist ein Fehler aufgetreten').stoerung === true && lage('Fehler').stoerung === false)
pruefe('Folgen-Reiter nur als eigene Zeile', lage('a\nFolgen\nb').hatFolgenReiter === true && lage('Alle Folgen ansehen').hatFolgenReiter === false)
pruefe('Folgen-Reiter auch zwischen Tags, am Textanfang und -ende, nicht an Wortteilen', ['<b>Folgen</b>', 'Folgen', 'x\n  Folgen  ', 'a>  Folgen\u2028'].every((t) => lage(t).hatFolgenReiter === true) && ['xFolgen', 'Folgen2', 'a Folgen b'].every((t) => lage(t).hatFolgenReiter === false))
pruefe('Laufzeit in beiden Schreibweisen, nicht „5 Min.x“', lage('1 Std. 26 Min.').hatLaufzeit === true && lage('97 Min.').hatLaufzeit === true && lage('5 Min.x').hatLaufzeit === false)

pruefe('Sätze gelten aus jeder der beiden Quellen allein', ['Suchen Sie etwas?', 'In deiner Region nicht mehr auf Prime Video verfügbar', 'Dieses Video ist derzeit nicht verfügbar', 'Bei der Verarbeitung deiner Anfrage ist ein Fehler aufgetreten'].every((s, i) => { const f = ['fehlerseite', 'regionWeg', 'nichtAbrufbar', 'stoerung'][i]; return lage(s)[f] === true && lage('', s)[f] === true && lage('x', 'y')[f] === false }))

/* Staffelzahl: sichtbarer Text vor Quelltext vor 1 */
pruefe('Staffelzahl aus dem sichtbaren Text, Plural', lage('IMDb 8\n2 Staffeln\nStaffel 1', '9 Staffeln').staffelZahl === 2)
pruefe('Staffelzahl Singular', lage('2007\n1 Staffel\n', '9 Staffeln').staffelZahl === 1)
pruefe('Staffelzahl Rückfall auf den Quelltext', lage('nichts', '3 Staffeln').staffelZahl === 3)
pruefe('Staffelzahl ohne Angabe: 1; Altersfeld „18“ ist keine Anzahl', lage('x\n18\nStaffel 1').staffelZahl === 1)

/* Durchreichen: regionFolgen und folgenLautSeite kommen vom Aufrufer unverändert */
const region = { 3: true }
const l = lage('Folgen', '', region, 13)
pruefe('regionFolgen und folgenLautSeite werden durchgereicht', l.regionFolgen === region && l.folgenLautSeite === 13)
pruefe('Schlüsselreihenfolge unverändert', Object.keys(l).join(',') === 'keineErgebnisse,fehlerseite,regionWeg,nichtAbrufbar,stoerung,hatFolgenReiter,staffelZahl,regionFolgen,folgenLautSeite,hatLaufzeit', Object.keys(l))

/* Naht: seitenLage() aus amazon.js */
const q = amazonQuelltext()
const von = q.indexOf('  let lage = null')
const bis = q.indexOf('\n  }\n', q.indexOf('function seitenLage()')) + 5
pruefe('seitenLage() ist im Quelltext auffindbar', von > 0 && bis > von)
if (von > 0 && bis > von) {
  const aufrufe = []
  let sichtbar = 'Folgen\n3 Staffeln'
  let quelltext = '<q>9 Staffeln</q>'
  const bauen = new Function(
    'seitenHtml', 'regionFolgenAusDom', 'folgenAusText', 'document', 'globalThis',
    `let htmlGelesenAm = 0\nlet ersatzQuelltext = null\n${q.slice(von, bis)}\nreturn { seitenLage, zeit: (n) => { htmlGelesenAm = n }, ersatz: (e) => { ersatzQuelltext = e } }`,
  )
  const r = bauen(
    () => (aufrufe.push('html'), quelltext),
    () => (aufrufe.push('region'), { 5: true }),
    (s) => (aufrufe.push('folgen:' + s), 42),
    { get body() { return { innerText: sichtbar } } },
    kasten,
  )
  r.zeit(1)
  const a = r.seitenLage()
  pruefe('Naht: Text, Region und Folgenzahl kommen an', a.staffelZahl === 3 && a.hatFolgenReiter === true && a.regionFolgen[5] === true && a.folgenLautSeite === 42, a)
  pruefe('Naht: Folgenleser bekommt den sichtbaren Text', aufrufe.includes('folgen:Folgen\n3 Staffeln'), aufrufe)
  pruefe('Naht: gleicher Zeitstempel gibt dasselbe Objekt ohne Neulesen', r.seitenLage() === a && aufrufe.filter((x) => x === 'region').length === 1)
  r.zeit(2)
  sichtbar = 'Keine Ergebnisse'
  const b = r.seitenLage()
  pruefe('Naht: neuer Zeitstempel liest neu, Quelltext erreicht die Staffelzahl', b !== a && b.keineErgebnisse === true && b.staffelZahl === 9)
  const regionen = () => aufrufe.filter((x) => x === 'region').length
  const vorher = regionen()
  r.zeit(3)
  pruefe('Naht: neuer Zeitstempel, Text und Quelltext gleich: Lage gilt weiter, kein XPath', r.seitenLage() === b && regionen() === vorher)
  r.zeit(4)
  quelltext = '<q>8 Staffeln</q>'
  const c = r.seitenLage()
  pruefe('Naht: nur der Quelltext anders: neu gerechnet', c !== b && c.staffelZahl === 8 && regionen() === vorher + 1)
  r.zeit(5)
  r.ersatz({})
  pruefe('Naht: mit nachgeholtem Quelltext wird der DOM immer neu gefragt', r.seitenLage() !== c && regionen() === vorher + 2)
}

/* Last-Umbau 16.12.2026: Ausdruck ohne Rückverfolgung gibt dieselben Treffer wie `/(?:^|\n)\s*(\d{1,3})\.\s+\S/` und bleibt auf feindlicher Eingabe schnell */
{
  const nr = kasten.akPrimeZeilenNummer
  const alt = (t) => /(?:^|\n)\s*(\d{1,3})\.\s+\S/.exec(t)?.[1]
  const faelle = ['  12. Folge', 'x 12. Folge', '1234. x', '{"a":"3. b"}', '12. ', '12. Folge', 'Titel\n3. Folge', 'Titel 3. Folge', '1234. x', 'x\n1234. y', '\n\n  7.  x', '1. 2. x', 'a\n9.\n', '5.', '  \n 8. y']
  pruefe('Zeilennummer: gleiche Treffer wie der Ausdruck auf allen Fällen', faelle.every((t) => nr(t) === alt(t)), faelle.filter((t) => nr(t) !== alt(t)))
  pruefe('Zeilennummer: Zeilenanfang zählt, Satzmitte nicht', nr('Titel\n3. Folge') === '3' && nr('Titel 3. Folge') === undefined)
  pruefe('Zeilennummer: vierstellige Zahl ist keine Nummer', nr('x\n1234. y') === undefined)
  const t0 = process.hrtime.bigint() // laufzeit-echt: Last-Tor, 50 000 Zeichen: alt 1,2–8,4 s, neu unter 1 ms, Grenze 50/100 ms
  const hart = nr('\n'.repeat(50000) + '!')
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 // laufzeit-echt: Last-Tor, 50 000 Zeichen: alt 1,2–8,4 s, neu unter 1 ms, Grenze 50/100 ms
  pruefe('Zeilennummer: 50 000 Umbrüche ohne Treffer unter 50 ms (alt: 1,2 s)', hart === undefined && ms < 50, ms)
  /* Folgen-Reiter, Staffelzahl und Laufzeit auf dem ganzen Seitentext: alt 1,2 s (Umbrüche) und 5,9 s (Ziffern) bei 50 000 Zeichen */
  for (const [name, text] of [['Umbrüche', '\n'.repeat(50000) + '!'], ['Ziffern', '1'.repeat(50000) + '!']]) {
    const s0 = process.hrtime.bigint() // laufzeit-echt: Last-Tor, 50 000 Zeichen: alt 1,2–8,4 s, neu unter 1 ms, Grenze 50/100 ms
    const l = lage(text, text)
    const dauer = Number(process.hrtime.bigint() - s0) / 1e6 // laufzeit-echt: Last-Tor, 50 000 Zeichen: alt 1,2–8,4 s, neu unter 1 ms, Grenze 50/100 ms
    pruefe(`Seitenlage: 50 000 ${name} ohne Treffer unter 100 ms`, l.hatFolgenReiter === false && l.hatLaufzeit === false && dauer < 100, dauer)
  }
}

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
