/**
 * Bestandsteil von `check-namens-zusatz.ts`: **Zwei Teile einer Reihe zeigen im ausgelieferten Bestand nie denselben Namen**, weder in der Datenbank noch
 * im Kalender. Sind zwei Einträge ohne deutsche Fassung in allem gleich (Doppeleintrag im Katalog), gibt es nichts Belegtes zum Unterscheiden: Das ist eine
 * Warnung, keine Sperre. Ist ein Titel des Hauptbestands, ein Cartoon oder ein Film dabei, ist die Prüfung rot.
 */
import { readFileSync } from 'node:fs'
import { anzeigeName } from '../shared/titles.ts'
import type { ReleaseEvent, Title } from '../shared/types.ts'
import { TITEL_DATEIEN } from './bau/13-5-namens-zusatz.ts'
import { gleicheAnzeige, terminAnzeige } from './lib/namens-zusatz.ts'
import { melde } from './lib/quarantaene.ts'

const lies = <T>(datei: string): T => JSON.parse(readFileSync(`public/data/${datei}`, 'utf8')) as T
const titel = TITEL_DATEIEN.flatMap((d) => lies<Title[]>(d))
const nachId = new Map(titel.map((t) => [t.id, t]))
const nenne = (g: Title[]): string => `„${anzeigeName(g[0]!)}“ (${g.map((t) => t.id).join(', ')})`

const gleich = gleicheAnzeige(titel)
const sichtbar = gleich.filter((g) => g.some((t) => !t.ohneSynchro))
const nurKatalog = gleich.filter((g) => !sichtbar.includes(g))
const termine = lies<ReleaseEvent[]>('events.json').filter((e) => {
  const t = nachId.get(e.titleId)
  return t && terminAnzeige(e.name, t)
})
const mitZusatz = titel.filter((t) => t.namensZusatz).length

for (const g of sichtbar) for (const t of g) melde(t.id, 'namens-zusatz-bestand', 'heißt wie ein anderer Teil derselben Reihe')
for (const id of new Set(termine.map((e) => e.titleId))) melde(id, 'namens-zusatz-bestand', 'Termin nennt nicht, welcher Teil der Reihe gemeint ist')
if (nurKatalog.length) console.log(`⚠ WARNUNG: ${nurKatalog.length} Paar(e) ohne deutsche Fassung heißen gleich, ohne belegten Unterschied: ${nurKatalog.slice(0, 5).map(nenne).join('; ')}`)

const verstoesse = sichtbar.length + termine.length + (mitZusatz ? 0 : 1)
console.log(`Namen gleichnamiger Reihenteile: ${titel.length} Titel geprüft, ${mitZusatz} mit Zusatz`)
for (const g of sichtbar) console.error(`  ✖ gleicher Name in einer Reihe: ${nenne(g)}`)
for (const e of termine.slice(0, 5)) console.error(`  ✖ Termin ${e.id} heißt „${e.name}“, der Titel „${anzeigeName(nachId.get(e.titleId)!)}“`)
if (!mitZusatz) console.error('  ✖ kein Titel trägt einen Zusatz: Der Bauschritt `ergaenzeNamensZusatz` ist nicht gelaufen')
console.log(`VERSTÖSSE: ${verstoesse}`)
if (verstoesse) process.exit(1)
