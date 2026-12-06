/**
 * Bestandsprüfung (`public/data`): Wochenreihe mit Status „läuft“, aber seit über 60 Tagen keine beobachtete Folge (Regel DD-10 des Daten-Detektivs,
 * `lib/lebenszeichen-warnung.ts`). Nur eine Warnung (Exit 0): eine solche Reihe kann wirklich laufen, nur ohne Abruf; kein Titel wird zurückgestellt.
 * Läuft in `check:bestand`, nicht in `check:logic` (liest `public/data`); die Regel prüft `check-lebenszeichen-warnung.ts` mit Kulisse.
 */
import type { Release } from '../shared/types.ts'
import { todayIso } from '../shared/time.ts'
import { lebenszeichenStand } from './lib/lebenszeichen-warnung.ts'
import { readJson } from './lib/util.ts'

const stand = lebenszeichenStand(readJson<Release[]>('public/data/releases.json', []), todayIso())

console.log(`Läuft ohne Lebenszeichen (Wochenreihen, ${stand.geprueft} geprüft): ${stand.slugs.length}`)
if (stand.zeile) console.log(`  ${stand.zeile}`)
console.log('VERSTÖSSE: 0')
