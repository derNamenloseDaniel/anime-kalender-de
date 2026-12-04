/**
 * Zusicherungen zu `einstiegsIndizes` (`shared/empfehlung-kern.ts`): Kennungen beliebiger Teile einer Reihe werden zu den
 * Indizes ihrer Einstiege (aufsteigend, ohne Doppelte); Unbekanntes fällt weg. Daran hängt, welche Reihen die Empfehlung
 * ausschließt (gesehen, verworfen, Favoriten). Erfundene Pool-Datei, Soll-Werte als eigene Literale. Aufruf: `npm run check:logic`.
 */
import type { EmpfehlungsDatei, Kandidat } from '../shared/empfehlung-pool.ts'
import { einstiegsIndizes } from '../shared/empfehlung-kern.ts'
import { baueKontext } from '../shared/empfehlung-vektor.ts'

let verletzt = 0
function pruefe(name: string, ist: number[], soll: number[]): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

/** 12 Einstiege mit den Kennungen 100…111 (Index = Kennung − 100, also auch zweistellige Indizes). */
const einstiege: Kandidat[] = []
for (let i = 0; i < 12; i++) {
  einstiege.push({ id: 100 + i, n: `Titel ${i}`, f: 'TV', y: 2000 + i, e: 12, g: [i % 4], k: [i % 3], v: 70, p: [['netflix']], duell: true })
}
/** Teile → Einstieg: zwei Teile auf 103, zwei auf 110, einer auf 105; 9009 zeigt auf einen Einstieg, den es nicht gibt. */
const datei: EmpfehlungsDatei = {
  pool: 40,
  genres: ['A', 'B', 'C', 'D'],
  keywords: ['x', 'y', 'z'],
  einstiege,
  reihe: { '9001': 103, '9002': 103, '9003': 110, '9004': 110, '9005': 105, '9009': 999 },
}
const k = baueKontext(datei)

console.log('\nEmpfehlung, einstiegsIndizes:')
pruefe('Einstiegskennungen direkt (zwei Glieder)', einstiegsIndizes(k, [101, 104]), [1, 4])
pruefe('Teil-Kennung zeigt über die Reihe auf den Einstieg', einstiegsIndizes(k, [9005]), [5])
pruefe('zwei Teil-Kennungen auf verschiedene Einstiege', einstiegsIndizes(k, [9001, 9003]), [3, 10])
pruefe('zwei Teile derselben Reihe: nur ein Index', einstiegsIndizes(k, [9001, 9002]), [3])
pruefe('Einstieg und sein Teil: nur ein Index', einstiegsIndizes(k, [103, 9001]), [3])
pruefe('dieselbe Kennung zweimal: ein Index', einstiegsIndizes(k, [102, 102]), [2])
pruefe('unbekannte Kennung fällt weg', einstiegsIndizes(k, [777777]), [])
pruefe('zwei unbekannte Kennungen: leer', einstiegsIndizes(k, [555555, 777777]), [])
pruefe('Unbekanntes zwischen Bekanntem fällt weg', einstiegsIndizes(k, [777777, 101, 555555, 9005]), [1, 5])
pruefe('Teil zeigt auf fehlenden Einstieg: fällt weg', einstiegsIndizes(k, [9009]), [])
pruefe('Eingabe absteigend: Ausgabe aufsteigend', einstiegsIndizes(k, [9005, 103, 101]), [1, 3, 5])
pruefe('Ausgabe numerisch statt als Text sortiert (2 vor 10)', einstiegsIndizes(k, [110, 102]), [2, 10])
pruefe('Reihenfolge der Eingabe ändert das Ergebnis nicht', einstiegsIndizes(k, [9003, 9005, 100]), [0, 5, 10])
pruefe('leere Eingabe: leer', einstiegsIndizes(k, []), [])
{
  const eingabe = [9005, 101]
  einstiegsIndizes(k, eingabe)
  pruefe('Eingabe bleibt unverändert', eingabe, [9005, 101])
}

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nEmpfehlung, einstiegsIndizes: alle Zusicherungen halten.')
