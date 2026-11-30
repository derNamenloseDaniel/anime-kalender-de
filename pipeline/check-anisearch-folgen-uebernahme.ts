/** Zusicherungen zu `pipeline/lib/anisearch-folgen-uebernahme.ts`: eine leere Liste überschreibt nie eine vorhandene (Lehre aus PR 5504, 30.11.2026). Läuft in `check:logic`. */
import { LEER_IN_FOLGE_ABBRUCH, ersetztBestand } from './lib/anisearch-folgen-uebernahme.ts'

let fehler = 0
function pruefe(text: string, ist: unknown, soll: unknown) {
  if (ist !== soll) {
    fehler++
    console.error(`FEHLER ${text}: ist ${ist}, soll ${soll}`)
  }
}

pruefe('leer über vorhandener Liste: bleibt alt', ersetztBestand({ folgen: [{ nr: 1 }] }, []), false)
pruefe('nicht leer über vorhandener Liste: ersetzt', ersetztBestand({ folgen: [{ nr: 1 }] }, [{ nr: 1 }, { nr: 2 }]), true)
pruefe('leer ohne Eintrag: wird gemerkt (Titel ohne Folgen)', ersetztBestand(undefined, []), true)
pruefe('leer über leerer Liste: wird gemerkt', ersetztBestand({ folgen: [] }, []), true)
pruefe('nicht leer ohne Eintrag: neu', ersetztBestand(undefined, [{ nr: 1 }]), true)
pruefe('Abbruch nach mindestens zwei Fehlgriffen', LEER_IN_FOLGE_ABBRUCH >= 2, true)

console.log(`VERSTÖSSE: ${fehler}`)
if (fehler) process.exit(1)
console.log('check-anisearch-folgen-uebernahme: ok')
