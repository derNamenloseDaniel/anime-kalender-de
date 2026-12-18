/**
 * Bestandswache: Keine neue Disc ohne Produktseite als Kaufweg (DD-16 des Daten-Detektivs: kein `buyUrl` oder eine Amazon-Namenssuche; die
 * EAN-Suche und die Produktseite zählen nicht). Heute gibt es solche Discs (Stand 18.12.2026: 63 von 271), die Wochenwache führt sie weich
 * mit Bekannt-Liste; diese Prüfung ist eine Ratsche: bekannt ist, was `detektiv-bekannt.json` unter DD-16 führt oder die offene Liste
 * `tools/disc-ohne-produktseite-offen.json` (Slug → Grund); jeder weitere Fund ist rot, ein erledigter Eintrag der offenen Liste eine
 * Zeile „⚠ WARNUNG“ (Exit 0) und gehört gestrichen. Die Zahl aller Funde kann so nur sinken.
 * Dieselbe Funktion (`lib/disc-ohne-produktseite.ts`) liest auch der Detektiv. Test mit Fixture und Wegwerf-Wurzel:
 * `check-disc-ohne-produktseite-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-disc-ohne-produktseite-bestand.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Release } from '../shared/types.ts'
import { ROOT, readJson } from './lib/util.ts'
import { discNeuGegenBekannt, discOhneProduktseite } from './lib/disc-ohne-produktseite.ts'
import { melde } from './lib/quarantaene.ts'

const releases = JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'releases.json'), 'utf8')) as Release[]
if (!releases.length) {
  console.error('FEHLER: nichts zu prüfen (0 Termine); eine leere Datei ist kein Beleg')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const { geprueft, treffer } = discOhneProduktseite(releases)
if (!geprueft) {
  console.error('FEHLER: keine Disc gefunden; die Prüfung wäre blind (Feld releaseType fehlt in releases.json?)')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const detektiv = readJson<Record<string, Record<string, unknown>>>('data/detektiv-bekannt.json', {})['DD-16'] ?? {}
const offen = readJson<Record<string, string>>('tools/disc-ohne-produktseite-offen.json', {})
const urteil = discNeuGegenBekannt(treffer, new Set(Object.keys(detektiv)), offen)

for (const t of urteil.neu) {
  const art = t.art === 'suche' ? 'Kaufweg ist eine Amazon-Namenssuche' : 'kein Kaufweg'
  console.error(`✖ disc-ohne-produktseite: ${t.name} (${t.slug}): ${art}, nicht in der Bekannt-Liste des Detektivs (DD-16) und nicht in der offenen Liste`)
}
const titelIds = new Map(releases.map((r) => [r.slug, r.titleId]))
for (const t of urteil.neu) {
  const id = titelIds.get(t.slug)
  if (id !== undefined) melde(id, 'disc-ohne-produktseite', `Disc ${t.slug}: ${t.art === 'suche' ? 'Amazon-Namenssuche' : 'kein Kaufweg'} statt Produktseite`)
}
if (urteil.veraltet.length)
  console.log(`  ⚠ WARNUNG Disc ohne Produktseite: ${urteil.veraltet.length} Einträge der offenen Liste sind keine Funde mehr — streichen (Ratsche): ${urteil.veraltet.join(', ')}`)
if (urteil.neu.length) {
  console.log(`VERSTÖSSE: ${urteil.neu.length}`)
  process.exit(1)
}
console.log(`  ✓ Disc ohne Produktseite: ${treffer.length} von ${geprueft} Discs, alle bekannt (${urteil.vomDetektiv} beim Detektiv, ${urteil.offen} offen), keine neue`)
console.log('VERSTÖSSE: 0')
