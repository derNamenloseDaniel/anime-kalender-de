/**
 * Bestandsprüfung (`public/data`): drei Zähler über `titles.json` und `cartoons.json`, jeder mit Ratsche (`tools/daten-zaehler-grenzen.json`):
 * gleiche Adresse bei mehreren Pillen eines Titels, Suchadresse statt Titelseite, „deutsch“ nur angenommen (Regeln in `lib/daten-zaehler.ts`).
 * Eine Zahl über ihrer Grenze meldet alle Kennungen, eine darunter die neue Grenze; die Grenze wird nie von Hand angehoben.
 *
 * Nur Warnung (Exit 0): ein Sammler kann jederzeit einen neuen Fall liefern, Rot würde den Bestandsbau stoppen. Fehlt die Eingabe
 * oder die Grenzdatei, steht das als Warnzeile da, damit ein leerer Bestand nicht als „0 Fälle“ grün aussieht.
 * Aufruf: npx tsx pipeline/check-daten-zaehler-bestand.ts
 */
import { ROOT, readJson } from './lib/util.ts'
import { ZAEHLER, zaehlerZeilen, zaehleTitel, type GrenzenStand, type TitelKurz } from './lib/daten-zaehler.ts'

const titel = ['titles.json', 'cartoons.json'].flatMap((name) => readJson<TitelKurz[]>(`public/data/${name}`, []))
const grenzen = readJson<GrenzenStand | null>('tools/daten-zaehler-grenzen.json', null)

if (titel.length === 0) {
  console.log(`  ⚠ WARNUNG Daten-Zähler: keine Titel in ${ROOT}/public/data/titles.json und cartoons.json gelesen — nichts gezählt`)
} else if (!grenzen) {
  console.log('  ⚠ WARNUNG Daten-Zähler: tools/daten-zaehler-grenzen.json fehlt — nichts verglichen')
} else {
  const fund = zaehleTitel(titel)
  console.log(`Daten-Zähler (${titel.length} Titel, Stand ${grenzen.stand}): ${ZAEHLER.map((n) => `${n} ${fund[n].length}/${grenzen.hoechstens[n]}`).join(', ')}`)
  for (const zeile of zaehlerZeilen(fund, grenzen)) console.log(zeile)
}
console.log('VERSTÖSSE: 0')
