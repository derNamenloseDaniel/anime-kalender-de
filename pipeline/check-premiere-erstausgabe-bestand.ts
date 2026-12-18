/**
 * Bestandswache: Kein ausgelieferter Termin nennt sich Start der deutschen Fassung („Premiere“), wenn aniSearch die deutsche Erstausgabe
 * des Titels mindestens zwei Jahre früher führt (DD-11 des Daten-Detektivs, SAO-Fehlerklasse, 08.10.2026: 13 Disney+-Katalogaufnahmen
 * ohne `dateMeaning: available-from` standen als „Start“, die Fassung lief seit 2003–2023; Yu-Gi-Oh! Staffel 4 am 20.10.2026 noch einmal).
 * Der Detektiv kennt die Regel nur als weiche, nicht eingehängte Auswertung; diese Prüfung bricht rot. Dieselbe Funktion
 * (`lib/premiere-erstausgabe.ts`) liest auch der Detektiv. Test mit Fixture und Wegwerf-Wurzel: `check-premiere-erstausgabe-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-premiere-erstausgabe-bestand.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { ROOT } from './lib/util.ts'
import { premiereGegenErstausgabe } from './lib/premiere-erstausgabe.ts'
import { melde } from './lib/quarantaene.ts'

const lies = <T>(datei: string): T => JSON.parse(readFileSync(join(ROOT, 'public', 'data', datei), 'utf8')) as T
const titles = lies<Title[]>('titles.json')
const releases = lies<Release[]>('releases.json')
if (!titles.length || !releases.length) {
  console.error(`FEHLER: nichts zu prüfen (${titles.length} Titel, ${releases.length} Termine); eine leere Datei ist kein Beleg`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const { geprueft, treffer } = premiereGegenErstausgabe(titles, releases)
const mitErstausgabe = titles.filter((t) => t.deErstausgabe?.synchro).length
if (!mitErstausgabe) {
  console.error('FEHLER: kein Titel mit belegter deutscher Erstausgabe gefunden; die Prüfung wäre blind (Feld deErstausgabe fehlt in titles.json?)')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
for (const t of treffer) {
  console.error(`✖ premiere-erstausgabe: ${t.name} (${t.titleId}, ${t.platform}): Termin ${t.termin} ohne dateMeaning available-from, deutsche Erstausgabe ${t.erstausgabe}`)
  melde(t.titleId, 'premiere-erstausgabe', `Termin ${t.slug} (${t.termin}) gilt als Start, die deutsche Fassung begann ${t.erstausgabe}`)
}
if (treffer.length) {
  console.log(`VERSTÖSSE: ${treffer.length}`)
  process.exit(1)
}
console.log(`  ✓ Premiere gegen Erstausgabe: ${mitErstausgabe} Titel mit belegter deutscher Erstausgabe, ${geprueft} Termine ohne Katalogtag, Kino, TV und Disc geprüft (von ${releases.length}), keiner nennt sich Start einer seit Jahren laufenden Fassung`)
console.log('VERSTÖSSE: 0')
