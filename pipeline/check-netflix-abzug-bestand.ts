/**
 * Bestandsprüfung (`data/`): die offenen Netflix-Staffeln aus den Abzügen, je Staffel mit Grund (`data/netflix-abzug-zuordnung.json`, Issue 8582),
 * und ob jede gespeicherte Staffel (`data/netflix-abzug.json`) genau einmal in der Liste steht.
 *
 * Nur Warnung (Exit 0): Offene Staffeln sind erwartet, und eine neue Meldung darf den Bestandsbau nicht anhalten.
 * Die Zeilen `⚠ WARNUNG …` zeigt `commit-data.sh` im Lauf-Log.
 */
import { listenMaengel, type AbzugDatei, type AbzugListe } from './lib/netflix-abzug-ertrag.ts'
import { readJson } from './lib/util.ts'

const abzuege = readJson<AbzugDatei>('data/netflix-abzug.json', {})
const liste = readJson<AbzugListe>('data/netflix-abzug-zuordnung.json', { zugeordnet: [], offen: [] })

console.log(`Netflix-Abzüge: ${Object.keys(abzuege).length} Titel, ${liste.zugeordnet.length} Staffeln zugeordnet, ${liste.offen.length} offen`)
for (const o of liste.offen) console.log(`  ⚠ WARNUNG Netflix-Staffel offen: ${o.serientitel ?? o.reihe}, ${o.ueberschrift ?? `Staffel ${o.seasonId}`} (${o.folgen} Folgen, ${o.reihe}): ${o.grund}`)
for (const z of liste.zugeordnet) if (z.ohneBeleg) console.log(`  ⚠ WARNUNG Netflix-Staffel ohne Beleg: ${z.serientitel ?? z.reihe}, ${z.ueberschrift ?? `Staffel ${z.seasonId}`} (${z.reihe}): ${z.ohneBeleg}`)
for (const m of listenMaengel(abzuege, liste)) console.log(`  ⚠ WARNUNG ${m}`)
console.log('VERSTÖSSE: 0')
