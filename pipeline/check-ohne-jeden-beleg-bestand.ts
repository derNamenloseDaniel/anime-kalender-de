/**
 * Bestandswache: Kein neuer Titel im Hauptbestand ohne jeden Beleg einer deutschen Synchro (DD-24 des Daten-Detektivs, B-01: kein Stream
 * mit `dub: true`, kein Termin, keine Erstausgabe, kein Weg, keine Ankündigung, keine westliche Herkunft, kein Handbeleg, aniSearch weder
 * `d` noch `c`). Heute gibt es solche Titel (Stand 18.12.2026: 19 von 2941, fast nur Specials und OVAs älterer Serien), die Wochenwache führt
 * sie weich mit Bekannt-Liste; diese Prüfung ist eine Ratsche: bekannt ist, was `detektiv-bekannt.json` unter DD-24 führt oder die offene
 * Liste `tools/ohne-jeden-beleg-offen.json` (Titel-Kennung → Grund); jeder weitere Fund ist rot, ein erledigter Eintrag der offenen Liste
 * eine Zeile „⚠ WARNUNG“ (Exit 0) und gehört gestrichen. Die Zahl aller Funde kann so nur sinken.
 * Keine Titelmarke: der Titel bleibt im Bestand (Projektziel: Unsicheres kennzeichnen statt weglassen); die Prüfung hält nur den Bau an.
 * Dieselbe Funktion (`lib/ohne-jeden-beleg.ts`) liest auch der Detektiv. Test mit Fixture und Wegwerf-Wurzel: `check-ohne-jeden-beleg-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-ohne-jeden-beleg-bestand.ts
 */
import type { Release, Title } from '../shared/types.ts'
import { readJson } from './lib/util.ts'
import { loadSynchroVonHand } from './lib/curated.ts'
import { belegNeuGegenBekannt, ohneJedenBeleg } from './lib/ohne-jeden-beleg.ts'

function abbruch(text: string): never {
  console.error(`FEHLER: ${text}`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}

const titles = readJson<Title[]>('public/data/titles.json', [])
if (!titles.length) abbruch('nichts zu prüfen (0 Titel); eine leere Datei ist kein Beleg')
const anisearchDubs = readJson<Record<string, string>>('data/anisearch-dubs.json', {})
const anisearchDubIds = readJson<Record<string, string>>('data/anisearch-dub-ids.json', {})
if (!Object.keys(anisearchDubs).length && !Object.keys(anisearchDubIds).length)
  abbruch('keine aniSearch-Dub-Marken gelesen; ohne sie zählt jeder Titel als ohne Beleg und die Prüfung wäre blind')

const { geprueft, treffer } = ohneJedenBeleg({
  titles,
  releases: readJson<Release[]>('public/data/releases.json', []),
  anisearchDubs,
  anisearchDubIds,
  synchroVonHand: new Set(loadSynchroVonHand().map((e) => e.anilistId)),
})
const detektiv = readJson<Record<string, Record<string, unknown>>>('data/detektiv-bekannt.json', {})['DD-24'] ?? {}
const offen = readJson<Record<string, string>>('tools/ohne-jeden-beleg-offen.json', {})
const urteil = belegNeuGegenBekannt(treffer, new Set(Object.keys(detektiv)), offen)

for (const t of urteil.neu) {
  const nur = t.marke === 'p' ? ' (aniSearch führt Deutsch nur als geplant)' : ''
  console.error(`✖ ohne-jeden-beleg: ${t.titel.titleDe ?? t.titel.titleEn ?? t.titel.titleRomaji ?? t.titel.slug} (${t.titel.id}): im Hauptbestand ohne jeden Beleg einer deutschen Synchro${nur}, nicht in der Bekannt-Liste des Detektivs (DD-24) und nicht in der offenen Liste`)
}
if (urteil.veraltet.length)
  console.log(`  ⚠ WARNUNG Ohne jeden Beleg: ${urteil.veraltet.length} Einträge der offenen Liste sind keine Funde mehr — streichen (Ratsche): ${urteil.veraltet.join(', ')}`)
if (urteil.neu.length) {
  console.log(`VERSTÖSSE: ${urteil.neu.length}`)
  process.exit(1)
}
console.log(`  ✓ Ohne jeden Beleg: ${treffer.length} von ${geprueft} Titeln, alle bekannt (${urteil.vomDetektiv} beim Detektiv, ${urteil.offen} offen), keiner neu`)
console.log('VERSTÖSSE: 0')
