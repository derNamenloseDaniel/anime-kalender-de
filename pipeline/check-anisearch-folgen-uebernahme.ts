/** Zusicherungen zu `pipeline/lib/anisearch-folgen-uebernahme.ts`: eine leere Liste überschreibt nie eine vorhandene (Lehre aus PR 5504, 30.11.2026). Läuft in `check:logic`. */
import { LEER_IN_FOLGE_ABBRUCH, ersetztBestand, urteilFolgenliste } from './lib/anisearch-folgen-uebernahme.ts'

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

// Schleifenurteil: drei behaltene in Folge brechen ab, eine gefüllte dazwischen setzt zurück (Soll-Wert 3 hier fest, nicht aus dem Prüfling).
const alt = { folgen: [{ nr: 1 }] }
const l1 = urteilFolgenliste(alt, [], 0)
pruefe('erste leere: behält, kein Abbruch', JSON.stringify(l1), JSON.stringify({ uebernehmen: false, leerInFolge: 1, abbruch: false }))
const l2 = urteilFolgenliste(alt, [], l1.leerInFolge)
pruefe('zweite leere: behält, kein Abbruch', JSON.stringify(l2), JSON.stringify({ uebernehmen: false, leerInFolge: 2, abbruch: false }))
pruefe('dritte leere: Abbruch', JSON.stringify(urteilFolgenliste(alt, [], l2.leerInFolge)), JSON.stringify({ uebernehmen: false, leerInFolge: 3, abbruch: true }))
pruefe('gefüllte dazwischen setzt zurück', JSON.stringify(urteilFolgenliste(alt, [{ nr: 1 }], l2.leerInFolge)), JSON.stringify({ uebernehmen: true, leerInFolge: 0, abbruch: false }))
pruefe('leere ohne Bestand zählt nicht', JSON.stringify(urteilFolgenliste(undefined, [], 2)), JSON.stringify({ uebernehmen: true, leerInFolge: 0, abbruch: false }))
pruefe('Schwelle ist 3', LEER_IN_FOLGE_ABBRUCH, 3)

console.log(`VERSTÖSSE: ${fehler}`)
if (fehler) process.exit(1)
console.log('check-anisearch-folgen-uebernahme: ok')
