/**
 * Die Adressen, die ein Lauf von `pipeline/belege-lesen.ts` in die Warteschlange gibt: die Adressen der Termine und Meldungen (`normal`) und dazu die der Liste „Belege ohne Fundstelle".
 */
import type { BelegGedaechtnis } from './beleg-lesung.ts'
import { adressenOhneFundstelle } from './beleg-ohne-fundstelle.ts'
import type { Gruppe } from './beleg-suche.ts'

export function leseAdressen(normal: string[], gedaechtnis: BelegGedaechtnis, gruppen: Map<string, Gruppe[]>): string[] {
  return [...normal, ...adressenOhneFundstelle(gedaechtnis, gruppen)]
}
