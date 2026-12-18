/**
 * Bestandswache: Kein vergangener Streaming-Termin steht bei einem Anbieter, zu dem der Titel keinen Weg hat und der Termin keine eigene
 * Adresse (`platformUrl`) trägt (DD-19 des Daten-Detektivs: das Panel nennt den Anbieter, aber keinen Link; Live-Funde 08.10.2026: 86 bei ADN,
 * Kamisama Kiss und Kotesashi-kun bei Prime, 11.12.2026 Cross Ange im Aniverse-Kanal). Der Detektiv kennt die Regel nur als weiche
 * Wochenwache mit Bekannt-Liste; diese Prüfung bricht rot. Dieselbe Funktion (`lib/termin-ohne-weg.ts`) liest auch der Detektiv.
 * Aniverse-Kanal-Termine mit belegter deutscher Fassung sind ausgenommen (aniSearch-Marke `d`/`c` aus `data/anisearch-dubs.json` und
 * `data/anisearch-dub-ids.json`, wie der Detektiv). Test mit Fixture und Wegwerf-Wurzel: `check-termin-ohne-weg-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-termin-ohne-weg-bestand.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import { todayIso } from '../shared/time.ts'
import { readJson, ROOT } from './lib/util.ts'
import { terminOhneWeg } from './lib/termin-ohne-weg.ts'
import { melde } from './lib/quarantaene.ts'

const lies = <T>(datei: string): T => JSON.parse(readFileSync(join(ROOT, 'public', 'data', datei), 'utf8')) as T
const titles = lies<Title[]>('titles.json')
const releases = lies<Release[]>('releases.json')
if (!titles.length || !releases.length) {
  console.error(`FEHLER: nichts zu prüfen (${titles.length} Titel, ${releases.length} Termine); eine leere Datei ist kein Beleg`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const nachTitel = readJson<Record<string, string>>('data/anisearch-dubs.json', {})
const nachAnisearch = readJson<Record<string, string>>('data/anisearch-dub-ids.json', {})
const marke = (t: Title): string | undefined => nachTitel[String(t.id)] ?? nachAnisearch[String(t.anisearchId ?? '')]
const { geprueft, treffer } = terminOhneWeg(titles, releases, todayIso(), marke)
if (!geprueft) {
  console.error('FEHLER: kein vergangener Streaming-Termin mit bekanntem Titel gefunden; die Prüfung wäre blind (Felder platform/schedule fehlen in releases.json?)')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
for (const t of treffer) {
  console.error(`✖ termin-ohne-weg: ${t.name} (${t.titleId}, ${t.platform}): Termin ${t.termin}, Titel hat dort keinen Weg und der Termin keine platformUrl${t.entferntAm ? ` (Weg entfernt am ${t.entferntAm})` : ''}`)
  melde(t.titleId, 'termin-ohne-weg', `Termin ${t.slug} (${t.termin}) nennt ${t.platform}, der Titel führt dort keinen Weg`)
}
if (treffer.length) {
  console.log(`VERSTÖSSE: ${treffer.length}`)
  process.exit(1)
}
console.log(`  ✓ Termin ohne Weg: ${geprueft} vergangene Streaming-Termine geprüft (von ${releases.length}), jeder hat einen Weg des Anbieters im Titel oder eine eigene Adresse`)
console.log('VERSTÖSSE: 0')
