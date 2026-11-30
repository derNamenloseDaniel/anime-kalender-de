/**
 * `netflix-erledigt-ziel.js`: welche Staffel und Folge eine Meldung ohne Angabe meint
 * (aus `merkeErledigt()` herausgelöst). Dazu die Naht: `melder.js` ruft beide Funktionen so auf, wie sie
 * erwarten, und die Datei steht vor `melder.js` im Manifest.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')

const lies = (name) => readFileSync(resolve(__dirname, name), 'utf8')
const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const ctx = {}
ctx.globalThis = ctx
vm.createContext(ctx)
vm.runInContext(lies('netflix-erledigt-ziel.js'), ctx)
const { akNetflixFilmZiel: film, akNetflixStaffelZurFolge: staffelZu } = ctx

console.log('Film ohne Folgennummer')
pruefe('kein Titel in der Prüfliste → kein Ziel', film(undefined) === null)
pruefe('eine offene Staffel, Beginn 1 → Staffel und Folge 1', JSON.stringify(film({ staffeln: [{ nr: 2, offen: true }] })) === '{"staffel":2,"folge":1}')
pruefe('eine offene Staffel mit eigenem Beginn → dieser Beginn', film({ staffeln: [{ nr: 1, offen: true, erste: 14 }] })?.folge === 14)
pruefe('Anthologie-Film mit drei Episoden zählt wie ein Film', film({ staffeln: [{ nr: 1, offen: true, folgen: 3, film: true }] })?.staffel === 1)
pruefe('zwei offene Staffeln → kein Ziel', film({ staffeln: [{ nr: 1, offen: true }, { nr: 2, offen: true }] }) === null)
pruefe('keine offene Staffel → kein Ziel', film({ staffeln: [{ nr: 1, offen: false }] }) === null)
pruefe('geschlossene Staffel daneben zählt nicht mit', film({ staffeln: [{ nr: 1, offen: false }, { nr: 2, offen: true }] })?.staffel === 2)

console.log('Staffel zur Folgennummer')
const drei = { staffeln: [{ nr: 1, erste: 1, folgen: 12 }, { nr: 2, erste: 13, folgen: 12 }, { nr: 3, erste: 25, folgen: 12 }] }
pruefe('durchgezählt: Nummer im Bereich → diese Staffel', staffelZu(drei, 31, true)?.staffel === 3)
pruefe('durchgezählt: erste Folge einer Staffel gehört ihr', staffelZu(drei, 13, true)?.staffel === 2)
pruefe('durchgezählt: letzte Folge einer Staffel gehört ihr', staffelZu(drei, 12, true)?.staffel === 1)
pruefe('durchgezählt: Nummer hinter allen Bereichen, mehrere offen → kein Ziel', staffelZu({ staffeln: drei.staffeln.map((x) => ({ ...x, offen: true })) }, 99, true) === null)
pruefe('durchgezählt: Nummer hinter allen Bereichen, genau eine offen → diese', staffelZu({ staffeln: [{ nr: 1, erste: 1, folgen: 2 }, { nr: 2, erste: 3, folgen: 2, offen: true }] }, 99, true)?.staffel === 2)
pruefe('Bereich ohne `erste` beginnt bei 1', staffelZu({ staffeln: [{ nr: 4, folgen: 5 }] }, 3, true)?.staffel === 4)
pruefe('Bereich ohne `folgen` ist leer', staffelZu({ staffeln: [{ nr: 4, erste: 1 }] }, 1, true) === null)
const jojo = { staffeln: [{ nr: 1, erste: 1, folgen: 26 }, { nr: 2, erste: 1, folgen: 13, offen: true }] }
pruefe('nicht durchgezählt: die Nummer verrät nichts, genau eine offene Staffel gilt', staffelZu(jojo, 5, false)?.staffel === 2)
pruefe('nicht durchgezählt, zwei offene → kein Ziel', staffelZu({ staffeln: jojo.staffeln.map((x) => ({ ...x, offen: true })) }, 5, false) === null)
pruefe('nicht durchgezählt: derselbe Treffer wie durchgezählt wird nicht benutzt', staffelZu(jojo, 5, true)?.staffel === 1)
pruefe('kein Titel → kein Ziel', staffelZu(undefined, 1, true) === null)

console.log('Naht zu melder.js')
const melder = lies('melder.js')
const von = melder.indexOf('async function merkeErledigt(')
const rumpf = melder.slice(von, melder.indexOf('\n}\n', von))
pruefe('Film: Folge fehlt → akNetflixFilmZiel, `staffel` bleibt, wenn sie gegeben ist', /if \(!folge\) \{\n\s+const ziel = akNetflixFilmZiel\(offeneTitel\[String\(id\)\]\)\n\s+if \(!ziel\) return\n\s+staffel = staffel \|\| ziel\.staffel\n\s+folge = ziel\.folge/.test(rumpf))
pruefe('Staffel fehlt → akNetflixStaffelZurFolge mit der Durchzähl-Auskunft der Reihe', /akNetflixStaffelZurFolge\(offeneTitel\[String\(id\)\], folge, zaehltDurch\(id\)\)/.test(rumpf))
pruefe('die Kennung wird vor der Staffelwahl zugeordnet', rumpf.indexOf("offeneTitel[String(id)] === undefined") < rumpf.indexOf('akNetflixStaffelZurFolge('))
const manifest = JSON.parse(lies('manifest.json'))
const dateien = manifest.content_scripts.flatMap((c) => c.js ?? [])
pruefe('Manifest lädt das Modul vor melder.js', dateien.indexOf('netflix-erledigt-ziel.js') >= 0 && dateien.indexOf('netflix-erledigt-ziel.js') < dateien.indexOf('melder.js'), dateien.indexOf('netflix-erledigt-ziel.js'))

if (fehler.length) {
  console.log(`\n${fehler.length} Prüfung(en) fehlgeschlagen.`)
  process.exit(1)
}
console.log('\nAlle Prüfungen bestanden.')
