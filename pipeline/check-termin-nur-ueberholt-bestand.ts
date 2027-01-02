/**
 * Bestandsprüfung (`public/data`): Kein Termin steht als belegt da, wenn jede seiner Quellen nach unseren eigenen Daten einen anderen Tag nennt
 * (02.01.2027, sechs Disc-Termine, `lib/termin-nur-ueberholt.ts`). Der Bau übernimmt den neuen Tag oder setzt „≈“; rot heißt, ein Bauschritt danach hat Tag oder Marke geändert.
 *
 * Alle Arten außer Fernsehen. Ohne Ausnahmeliste und ohne Uhr: Verglichen werden nur Tag des Termins und Tag der Quelle, ein verstrichenes Datum allein ändert nichts.
 * Läuft in `check:bestand`; anderer Bestand: `check-termin-nur-ueberholt-bestand.ts <releases.json>`.
 */
import { readFileSync } from 'node:fs'
import type { Release } from '../shared/types.ts'
import { bestandWarnzeile } from './lib/bestand-warnzeile.ts'
import { melde } from './lib/quarantaene.ts'
import { nurUeberholt } from './lib/termin-nur-ueberholt.ts'

const pfad = process.argv[2] ?? 'public/data/releases.json'
const releases = JSON.parse(readFileSync(pfad, 'utf8')) as Release[]
if (!releases.some((r) => r.quellen?.length)) {
  console.error(`FEHLER: ${pfad} führt keinen Termin mit Quellen`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}

const ohneTraeger = releases.filter(nurUeberholt)
const offen = ohneTraeger.filter((r) => r.schedule.estimated)
const rot = ohneTraeger.filter((r) => !r.schedule.estimated)
if (offen.length) console.log(bestandWarnzeile('Termin mit „≈“, dessen Quellen alle einen anderen Tag nennen (neuen Tag suchen oder streichen)', 'Titel', [...new Set(offen.map((r) => r.titleId))]))
for (const r of rot) {
  melde(r.titleId, 'termin-nur-ueberholt', `${r.slug}: keine Quelle nennt den ${r.schedule.firstEpisodeDate}`)
  console.error(`FEHLER: „${r.name}" (${r.slug}) steht auf ${r.schedule.firstEpisodeDate}, aber jede Quelle nennt einen anderen Tag: ${r.sources.join(', ')}`)
}
console.log(`Termine ohne tragende Quelle: ${rot.length} von ${releases.length}, dazu ${offen.length} mit „≈“`)
console.log(`VERSTÖSSE: ${rot.length}`)
if (rot.length) process.exit(1)
