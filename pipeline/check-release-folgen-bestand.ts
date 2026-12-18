/**
 * Bestandswache: Kein ausgelieferter Termin nennt mehr Folgen als sein Titel hat (DD-02 des Daten-Detektivs, 08.10.2026: 86 bei ADN
 * hängte 23 Folgen an den 11-Folgen-Titel; Wolf’s Rain 30/26, Clannad 25/23, Sankarea 13/12). Der Detektiv kennt die Regel nur als
 * weiche Wochenwache; diese Prüfung bricht für jeden NEUEN Fund rot. Dieselbe Funktion (`lib/release-folgen.ts`) liest auch der Detektiv.
 * Ratsche: die heutigen Funde stehen mit Grund in `tools/release-folgen-bekannt.json` (nur Schlüssel dieser Liste bleiben still);
 * ein Eintrag, den der Bestand nicht mehr trifft, wird als Warnung gemeldet und gehört gestrichen, die Liste darf nur sinken.
 * Test mit Fixture und Wegwerf-Wurzel: `check-release-folgen-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-release-folgen-bestand.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { ROOT } from './lib/util.ts'
import { ratsche, releaseFolgenUeberTitel } from './lib/release-folgen.ts'
import { melde } from './lib/quarantaene.ts'

const lies = <T>(pfad: string): T => JSON.parse(readFileSync(join(ROOT, pfad), 'utf8')) as T
const titles = lies<Title[]>('public/data/titles.json')
const releases = lies<Release[]>('public/data/releases.json')
const bekannt = lies<Record<string, string>>('tools/release-folgen-bekannt.json')
if (!titles.length || !releases.length) {
  console.error(`FEHLER: nichts zu prüfen (${titles.length} Titel, ${releases.length} Termine); eine leere Datei ist kein Beleg`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const { geprueft, treffer } = releaseFolgenUeberTitel(titles, releases)
if (!geprueft) {
  console.error('FEHLER: kein Termin mit Folgenzahl an einem Titel mit Folgenzahl gefunden; die Prüfung wäre blind (episodeCount oder episodes fehlt in den Dateien?)')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const { neu, veraltet } = ratsche(treffer, bekannt)
for (const t of neu) {
  console.error(`✖ release-folgen: ${t.name} (${t.titleId}, ${t.platform}, ${t.slug}): ${t.folgen} Folgen, der Titel hat ${t.titelFolgen}${t.angenommen ? ' (Folgenzahl angenommen)' : ''}`)
  melde(t.titleId, 'release-folgen', `Termin ${t.slug} nennt ${t.folgen} Folgen, der Titel hat ${t.titelFolgen}`)
}
if (veraltet.length) console.log(`⚠ WARNUNG Release-Folgen: ${veraltet.length} Einträge in tools/release-folgen-bekannt.json treffen den Bestand nicht mehr, bitte streichen: ${veraltet.join(', ')}`)
if (neu.length) {
  console.log(`VERSTÖSSE: ${neu.length}`)
  process.exit(1)
}
console.log(`  ✓ Release-Folgen: ${geprueft} Termine mit Folgenzahl an Titeln mit Folgenzahl geprüft (von ${releases.length}), ${treffer.length} über der Titelzahl, alle in der Ratsche (${Object.keys(bekannt).length} Einträge)`)
console.log('VERSTÖSSE: 0')
