/**
 * Die Adressen, die ein Lauf von `pipeline/belege-lesen.ts` in die Warteschlange gibt: die Adressen der Termine und Meldungen (`normal`) und dazu die der Liste „Belege ohne Fundstelle".
 */
import type { BelegGedaechtnis } from './beleg-lesung.ts'
import { adressenOhneFundstelle } from './beleg-ohne-fundstelle.ts'
import type { Gruppe } from './beleg-suche.ts'

/** Diese Hosts holt die Liste nicht zurück (aniSearch-Seiten werden nie zusätzlich abgerufen, Kinoheld ist gesperrt-gefährdet); ihre Termin-Adressen liest die Schlange wie bisher (`normal`). */
export const OHNE_RUECKHOLEN = ['www.anisearch.de', 'www.kinoheld.de']

/** Eine Adresse, deren Host nicht zu bestimmen ist, holt die Liste nicht zurück. */
const holtZurueck = (url: string): boolean => URL.canParse(url) && !OHNE_RUECKHOLEN.includes(new URL(url).hostname)

export function leseAdressen(normal: string[], gedaechtnis: BelegGedaechtnis, gruppen: Map<string, Gruppe[]>): string[] {
  return [...new Set([...normal, ...adressenOhneFundstelle(gedaechtnis, gruppen).filter(holtZurueck)])]
}
