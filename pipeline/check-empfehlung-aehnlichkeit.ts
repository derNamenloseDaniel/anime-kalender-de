/**
 * Zusicherungen zur Ähnlichkeitsmatrix der Empfehlung (`shared/empfehlung-vektor.ts`, `rechneAehnlichkeit`, `nichtNullStellen`):
 * Soll-Werte von Hand gerechnet, Bit-Gleichheit mit der Summe über alle Dimensionen (so rechnete der Kern vorher) und die Zahl der
 * Lesezugriffe (die Matrix liest nur die Stellen, an denen ein Vektor nicht 0 ist, nicht alle Dimensionen). Aufruf: `npm run check:logic`.
 */
import { nichtNullStellen, rechneAehnlichkeit, zufall } from '../shared/empfehlung-vektor.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const vektor = (...werte: number[]): Float64Array => Float64Array.from(werte)
const nah = (a: number, b: number): boolean => Math.abs(a - b) < 1e-12

/** So rechnete der Kern vorher: Summe über alle Dimensionen, aufsteigend. */
function dichteMatrix(v: Float64Array[], laenge: number): Float64Array {
  const n = v.length
  const a = new Float64Array(n * n)
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      let s = 0
      for (let m = 0; m < laenge; m++) s += v[i][m] * v[j][m]
      a[i * n + j] = s
      a[j * n + i] = s
    }
  }
  return a
}

{
  pruefe('Stellen: nur die Einträge ungleich 0, aufsteigend', JSON.stringify(nichtNullStellen(vektor(0, 0.5, 0, 1, 0))) === '[1,3]')
  pruefe('Stellen: Nullvektor hat keine', nichtNullStellen(vektor(0, 0, 0)).length === 0)
  pruefe('Stellen: leerer Vektor hat keine', nichtNullStellen(vektor()).length === 0)
  pruefe('Stellen: erste und letzte Dimension zählen', JSON.stringify(nichtNullStellen(vektor(2, 0, 3))) === '[0,2]')
}

{
  const a = rechneAehnlichkeit([vektor(1, 0, 0, 0), vektor(0.6, 0.8, 0, 0), vektor(0, 0, 0, 1)], 4)
  const soll = [1, 0.6, 0, 0.6, 1, 0, 0, 0, 1]
  pruefe('3 Vektoren: Matrix 3 × 3 (Zeile i, Spalte j bei i·3+j)', a.length === 9 && soll.every((s, i) => nah(a[i], s)), Array.from(a))
  pruefe('Symmetrisch, bitgleich: (0,1) und (1,0)', a[1] === a[3] && a[2] === a[6] && a[5] === a[7])
  pruefe('Gleiche Richtung ergibt 1, rechter Winkel 0 (Vektor 0 gegen 2)', nah(a[0], 1) && a[2] === 0)
  const z = rechneAehnlichkeit([vektor(0, 0), vektor(1, 0)], 2)
  pruefe('Nullvektor: Ähnlichkeit 0 zu allen, auch zu sich selbst', z[0] === 0 && z[1] === 0 && z[2] === 0 && nah(z[3], 1), Array.from(z))
  pruefe('Ohne Vektoren: leere Matrix', rechneAehnlichkeit([], 5).length === 0)
  const eins = rechneAehnlichkeit([vektor(3, 4)], 2)
  pruefe('Ein Vektor: Matrix 1 × 1 mit dem Quadrat der Länge (25)', eins.length === 1 && nah(eins[0], 25), Array.from(eins))
}

{
  const r = zufall(7)
  const laenge = 40
  const v: Float64Array[] = []
  for (let i = 0; i < 60; i++) {
    const w = new Float64Array(laenge)
    for (let m = 0; m < laenge; m++) if (r() < 0.2) w[m] = r() < 0.5 ? 1 : 0.5
    const norm = Math.sqrt(w.reduce((s, x) => s + x * x, 0)) || 1
    v.push(w.map((x) => x / norm))
  }
  const neu = rechneAehnlichkeit(v, laenge)
  const alt = dichteMatrix(v, laenge)
  const abweichung = Array.from(neu).findIndex((x, i) => !Object.is(x, alt[i]))
  pruefe('60 zufällige dünne Vektoren: jeder Eintrag bitgleich zur Summe über alle Dimensionen', neu.length === alt.length && abweichung === -1, abweichung)
}

{
  /** Lesezugriffe auf die Vektoren zählen: ein Proxy um jeden Vektor (`set` und Indexzugriff lesen beide über ihn). */
  let lesen = 0
  const laenge = 300
  const v = Array.from({ length: 20 }, (_, i) => {
    const w = new Float64Array(laenge)
    w[i] = 0.6
    w[100 + i] = 0.8
    return new Proxy(w, { get: (ziel, name) => (typeof name === 'string' && /^\d+$/.test(name) ? (lesen++, ziel[Number(name)]) : Reflect.get(ziel, name, ziel)) })
  })
  const a = rechneAehnlichkeit(v, laenge)
  pruefe('Zwei Stellen je Vektor: Matrix stimmt (Diagonale 1, Paar ohne gemeinsame Stelle 0)', nah(a[0], 1) && a[1] === 0 && nah(a[21], 1), [a[0], a[1], a[21]])
  /* Stellen suchen (20 × 300) + Zeile setzen (20 × 300) + Paare (210 × 2 × 2) ≈ 13 000; über alle Dimensionen wären es über 120 000. */
  pruefe('Lesezugriffe: unter 20 000 (nicht 20·21/2 Paare × 300 Dimensionen × 2)', lesen < 20000, lesen)
}

if (verletzt > 0) {
  console.error(`\nEmpfehlung (Ähnlichkeit): ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nEmpfehlung (Ähnlichkeit): Soll-Werte, Bitgleichheit mit der dichten Summe und Lesezugriffe in Ordnung')
