/** Zähler und Ausgabe der Zusicherungen von `pipeline/check-crunchyroll-zuordnung.ts`. */
let fehler = 0

export function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) {
    console.log(`  ✓ ${name}`)
    return
  }
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

export const fehlerZahl = (): number => fehler
