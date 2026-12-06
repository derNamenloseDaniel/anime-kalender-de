/**
 * Bestandsprüfung (`public/data`, `data/`): Weg mit „DE ✓“, dem MotN (ganze Staffel) oder der Crunchyroll-Katalog widerspricht, ohne Handbeleg oder
 * gemessenes Urteil darüber (Regel DD-12 des Daten-Detektivs, `lib/dub-widerspruch-warnung.ts`). Nur eine Warnung (Exit 0): die Zweitquellen
 * irren (Sicherheit der Regel 0,5), eine Marke stellte den Titel zurück. Läuft in `check:bestand`, nicht in `check:logic` (liest den Bestand);
 * die Regel prüft `check-dub-widerspruch-warnung.ts` mit Fixture.
 */
import { ladeBestand } from '../tools/daten-detektiv/laden.ts'
import { dubWiderspruchZeilen } from './lib/dub-widerspruch-warnung.ts'

for (const zeile of dubWiderspruchZeilen(ladeBestand())) console.log(zeile)
console.log('VERSTÖSSE: 0')
