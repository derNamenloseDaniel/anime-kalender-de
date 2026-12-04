/**
 * Zusicherungen zum staffelgenauen Disney+-Nein (`istDisneyStaffelNein`, `lib/pruefungen-hilfen.ts`; Anlass 04.12.2026: Iruma-kun
 * Staffel 2 und My Hero Academia Staffel 3 fehlen auf Disney+, die Erweiterung meldet sie als Nein je Staffel). Als eigene Gruppe
 * trägt das Nein genau eine Kennung, und `wegGiltGanzerAdresse` lässt es für diesen einen Titel gelten. Läuft in `check:logic`.
 */
import { wegGiltGanzerAdresse } from './lib/weg-entwerten.ts'
import { gruppenSchluessel, istDisneyStaffelNein } from './lib/pruefungen-hilfen.ts'

let fehler = 0
let faelle = 0
function pruefe(text: string, ist: boolean, soll: boolean) {
  faelle++
  if (ist !== soll) {
    fehler++
    console.error(`FEHLER ${text}: ist ${ist}, soll ${soll}`)
  }
}

const nein = { plattform: 'disneyplus', befund: 'weg', staffel: 2, titel_id: 102 }
pruefe('Staffel-Nein mit Kennung: eigene Gruppe', istDisneyStaffelNein(nein), true)
pruefe('ganzer Titel („nichts da?“, ohne Staffel): bleibt bei den übrigen', istDisneyStaffelNein({ ...nein, staffel: null }), false)
pruefe('Nein ohne Kennung: bleibt bei den übrigen', istDisneyStaffelNein({ ...nein, titel_id: null }), false)
pruefe('Folgenmeldung (dub): keine eigene Gruppe', istDisneyStaffelNein({ ...nein, befund: 'dub', titel_id: 101 }), false)
pruefe('Netflix: eigener Weg (Gruppe je Staffel besteht ohnehin)', istDisneyStaffelNein({ ...nein, plattform: 'netflix' }), false)

/* Die Verdrahtung (`gruppenSchluessel`, von `fetch-pruefungen.ts` aufgerufen): ohne `istDisneyStaffelNein` im Schlüssel wären die ersten beiden Fälle gleich. */
const adresse = 'https://www.disneyplus.com/browse/entity-x'
const url = { url: adresse }
const folge = { ...url, plattform: 'disneyplus', befund: 'dub', staffel: 1, titel_id: 101 }
pruefe('Gruppe: Nein zu Staffel 2 liegt nicht bei den Folgen der Staffel 1', gruppenSchluessel({ ...url, ...nein }) !== gruppenSchluessel(folge), true)
pruefe('Gruppe: Nein ohne Staffel (ganzer Titel) bleibt bei den Folgen', gruppenSchluessel({ ...url, ...nein, staffel: null, titel_id: null }) === gruppenSchluessel({ ...folge, staffel: null }), true)
pruefe('Gruppe: Folgen verschiedener Staffeln derselben Adresse bleiben beisammen', gruppenSchluessel({ ...folge, staffel: 2 }) === gruppenSchluessel(folge), true)

/* Die Wirkung: In der eigenen Gruppe (eine Kennung) gilt das Nein, in der gemischten (zwei Kennungen, Staffel 1 gemeldet) nicht. */
const m = (befund: string, staffel: number) => ({ befund, staffel })
pruefe('eigene Gruppe, ein Titel: Nein gilt (available: false für Staffel 2)', wegGiltGanzerAdresse([m('weg', 2)], 1), true)
pruefe('gemischte Gruppe, zwei Titel: Nein zu Staffel 2 gilt nicht (der alte Fehler, offen bleibt)', wegGiltGanzerAdresse([m('dub', 1), m('weg', 2)], 2), false)

if (fehler) {
  console.error(`check-disney-staffel-nein: ${fehler} von ${faelle} Fällen falsch`)
  process.exit(1)
}
console.log(`check-disney-staffel-nein: ${faelle} Fälle grün — das Disney+-Nein einer Staffel ist eine eigene Gruppe und gilt für genau diesen Titel`)
