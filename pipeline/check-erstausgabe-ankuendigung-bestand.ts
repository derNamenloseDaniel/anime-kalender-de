/**
 * Erstausgabe nur aus Ankündigung gegen `data/erstausgabe-von-hand.yaml` (N-246, 12.12.2026, Anlass Kubo): Ein „von“-Tag nach dem Abruftag
 * des Eintrags ist rot, denn eine Quelle von vor dem Tag belegt kein Erscheinen. Einträge ohne erkennbaren Abruftag im Kommentar
 * darüber sind „nicht prüfbar“ (Zahl, nicht rot); Ankündigungswörter im Kommentar oder Zitat ergeben eine Warnzeile (Exit 0).
 * Regel und Zerlegung: `lib/erstausgabe-ankuendigung.ts`; Test mit Kulisse: `check-erstausgabe-ankuendigung.ts`.
 *
 * Aufruf: npx tsx pipeline/check-erstausgabe-ankuendigung-bestand.ts [yaml-pfad]
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROOT } from './lib/util.ts'
import { melde } from './lib/quarantaene.ts'
import { bestandWarnzeile } from './lib/bestand-warnzeile.ts'
import { ERSTAUSGABE_VON_HAND } from './lib/erstausgabe-von-hand.ts'
import { bewerteAnkuendigung } from './lib/erstausgabe-ankuendigung.ts'

const pfad = process.argv[2] ?? resolve(ROOT, ERSTAUSGABE_VON_HAND)
const b = bewerteAnkuendigung(existsSync(pfad) ? readFileSync(pfad, 'utf8') : '')

if (b.hinweise.length) console.log(bestandWarnzeile('Erstausgabe von Hand', 'Einträge mit Ankündigungswort im Kommentar oder Zitat (Beleg nach dem Tag prüfen)', b.hinweise.map((h) => Number.parseInt(h, 10))))
console.log(`Erstausgabe nur aus Ankündigung: ${b.eintraege} Einträge, ${b.geprueft} mit Abruftag geprüft, ${b.nichtPruefbar.length} nicht prüfbar (kein Abruftag im Kommentar), ${b.rot.length} rot.`)
if (b.rot.length) {
  for (const z of b.rot) melde(Number.parseInt(z, 10), 'erstausgabe-ankuendigung', z.slice(z.indexOf(':') + 2))
  console.error(`FEHLER: ${b.rot.length} Einträge in ${ERSTAUSGABE_VON_HAND} mit „von“ nach dem Abruftag der Quelle — Beleg nach dem Tag suchen oder Datum streichen:\n${b.rot.join('\n')}`)
  console.log(`VERSTÖSSE: ${b.rot.length}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
