/**
 * Bestandswache: Kein Werk steht zweimal im Bestand (DD-07 des Daten-Detektivs): gleiche MAL- oder aniSearch-Kennung mit gleichem Format, gleicher Folgenzahl
 * und gleichem Jahr, gleicher Name und gleiches Jahr (je aus mindestens zwei verschiedenen Reihen: Staffeln einer Reihe teilen Kennungen und sind kein Doppel),
 * oder derselbe Titel zugleich im Hauptbestand und hinter dem Toggle (`ohne-synchro.json`). Folge: zwei Karten für ein Werk, die Termine stehen auf der falschen
 * (Gantz 384 und 395, 08.10.2026). Schon geprüft war nur der aniSearch-Zeilen-Teil (`check-anisearch-dubletten-bestand.ts`: aniSearch-Zeile neben AniList-Titel);
 * Titel gegen Titel nach MAL, Name und Jahr und „beides“ prüfte nur der wöchentliche Detektiv. Stand 18.12.2026: 0 Funde bei 20.753 Einheiten.
 * Bekannt ist, was `detektiv-bekannt.json` unter DD-07 führt (Schlüssel = Fundschlüssel, heute nichts); jeder weitere Fund ist rot und heißt nur „prüfen“.
 * Derselbe Fund steht im Detektiv (`lib/doppelte-werke.ts`). Test mit Fixture und Wegwerf-Wurzel: `check-doppelte-werke-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-doppelte-werke-bestand.ts
 */
import type { Title } from '../shared/types.ts'
import { readJson } from './lib/util.ts'
import { doppelNeuGegenBekannt, doppelteWerke } from './lib/doppelte-werke.ts'
import { melde } from './lib/quarantaene.ts'

const titles = readJson<Title[]>('public/data/titles.json', [])
const ohneSynchro = readJson<Title[]>('public/data/ohne-synchro.json', [])
if (!titles.length) {
  console.error('FEHLER: nichts zu prüfen (0 Titel); eine leere Datei ist kein Beleg')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
if (!titles.some((t) => t.malId || t.anisearchId || (t.titleRomaji && t.jpYear))) {
  console.error('FEHLER: kein Titel trägt malId, anisearchId oder Romaji-Name mit Jahr; die Prüfung wäre blind (Felder umbenannt?)')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const { geprueft, treffer } = doppelteWerke(titles, ohneSynchro)
const bekannt = readJson<Record<string, Record<string, unknown>>>('data/detektiv-bekannt.json', {})['DD-07'] ?? {}
const urteil = doppelNeuGegenBekannt(treffer, new Set(Object.keys(bekannt)))

for (const f of urteil.neu) {
  console.error(`✖ doppelte-werke: ${f.text}; prüfen, nicht in der Bekannt-Liste des Detektivs (DD-07)`)
  melde(f.marke, 'doppelte-werke', `Werk doppelt im Bestand (${f.schluessel})`)
}
if (urteil.neu.length) {
  console.log(`VERSTÖSSE: ${urteil.neu.length}`)
  process.exit(1)
}
console.log(`  ✓ Doppelte Werke: ${treffer.length} Funde bei ${geprueft} Einheiten, alle bekannt (${urteil.vomDetektiv} beim Detektiv), keiner neu`)
console.log('VERSTÖSSE: 0')
