/**
 * Bestandswache: Kein Titel ohne Weg und Termin, bei dem JustWatch einen Anbieter mit deutschem Ton nennt (DD-08 des Daten-Detektivs: kein `streams`,
 * kein `watchLinks`, kein Termin, kein `angebotSeit`). Stand 18.12.2026: 0 Funde bei 189 Titeln ohne Weg und Termin; die Wochenwache führte DD-08 nur
 * weich. Bekannt ist, was `detektiv-bekannt.json` unter DD-08 führt (heute nichts); jeder weitere Fund ist rot und heißt nur „prüfen“: JustWatch ist
 * nie ein Beleg der deutschen Tonspur, die Prüfung trägt nichts ein. Derselbe Fund steht im Detektiv (`lib/jw-ton-ohne-weg.ts`).
 * Test mit Fixture und Wegwerf-Wurzel: `check-jw-ton-ohne-weg-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-jw-ton-ohne-weg-bestand.ts
 */
import type { Release, Title } from '../shared/types.ts'
import { readJson } from './lib/util.ts'
import { jwTonNeuGegenBekannt, jwTonOhneWeg, type JwAngebote } from './lib/jw-ton-ohne-weg.ts'
import { melde } from './lib/quarantaene.ts'

const titles = readJson<Title[]>('public/data/titles.json', [])
const releases = readJson<Release[]>('public/data/releases.json', [])
const justwatch = readJson<JwAngebote>('data/justwatch-audio.json', {})
if (!titles.length || !Object.keys(justwatch).length) {
  console.error(`FEHLER: nichts zu prüfen (${titles.length} Titel, ${Object.keys(justwatch).length} JustWatch-Befunde); eine leere Datei ist kein Beleg`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const { geprueft, treffer } = jwTonOhneWeg(titles, releases, justwatch)
if (!geprueft) {
  console.error('FEHLER: kein Titel ohne Weg und Termin gefunden; die Prüfung wäre blind (Felder streams, watchLinks oder angebotSeit umbenannt?)')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const detektiv = readJson<Record<string, Record<string, unknown>>>('data/detektiv-bekannt.json', {})['DD-08'] ?? {}
const urteil = jwTonNeuGegenBekannt(treffer, new Set(Object.keys(detektiv)))

for (const t of urteil.neu) {
  console.error(`✖ jw-ton-ohne-weg: ${t.name} (${t.slug}): kein Weg und kein Termin, JustWatch nennt deutschen Ton bei ${t.anbieter.join(', ')}; prüfen, nicht in der Bekannt-Liste des Detektivs (DD-08)`)
  melde(t.id, 'jw-ton-ohne-weg', `kein Weg, JustWatch nennt deutschen Ton bei ${t.anbieter.join(', ')}`)
}
if (urteil.neu.length) {
  console.log(`VERSTÖSSE: ${urteil.neu.length}`)
  process.exit(1)
}
console.log(`  ✓ JustWatch-Ton ohne Weg: ${treffer.length} von ${geprueft} Titeln ohne Weg und Termin, alle bekannt (${urteil.vomDetektiv} beim Detektiv), keiner neu`)
console.log('VERSTÖSSE: 0')
