/**
 * Bestandswache: `sharedWith` an jedem Weg stimmt (DD-18 des Daten-Detektivs, Teil „geteilte Seite“): es ist die Zahl der Titel im Hauptbestand mit
 * derselben Plattform und Adresse und fehlt, wenn niemand teilt (`lib/geteilt-vermerk.ts`, dieselbe Zählung wie `bau/geteilte-adressen.ts`).
 * Anlass: Iruma-kun 107693/184492 (Disney+, 16.11.2026) und Café Terrace (zwei Staffeln auf einer Crunchyroll-Seite) standen live mit falschem oder
 * fehlendem Vermerk, ohne dass ein Wächter am Bestand anschlug; schon geprüft war nur der Bau (`check-geteilte-adressen.ts`, Fixtures) und der
 * Bereichs-Teil von DD-18 (`check-bereich-folgenzahl-bestand.ts`). Stand 20.12.2026: 0 Abweichungen bei allen Wegen mit Adresse, daher harte
 * Regel ohne Bekannt-Liste. Der Detektiv (DD-18) liest seit N-847 dieselbe Messung (`geteiltVermerkAbweichungen`); vorher zählte er Titel hinter dem Toggle und leere Adressen mit und meldete 51 Fehlfunde.
 * Keine Titelmarke: der Vermerk ist eine Zusatzangabe, der Titel bleibt im Bestand; die Prüfung hält nur den Bau an.
 * Test mit Fixture und Wegwerf-Wurzel: `check-geteilt-vermerk-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-geteilt-vermerk-bestand.ts
 */
import type { Title } from '../shared/types.ts'
import { readJson } from './lib/util.ts'
import { geteiltVermerkAbweichungen } from './lib/geteilt-vermerk.ts'

function abbruch(text: string): never {
  console.error(`FEHLER: ${text}`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}

const titles = readJson<Title[]>('public/data/titles.json', [])
if (!titles.length) abbruch('nichts zu prüfen (0 Titel); eine leere Datei ist kein Beleg')
if (!titles.some((t) => (t.streams ?? []).some((s) => s.sharedWith)))
  abbruch('kein Weg trägt sharedWith; die Prüfung wäre blind (Feld umbenannt oder Bau ohne Vermerk?)')

const { geprueft, abweichungen } = geteiltVermerkAbweichungen(titles)
for (const a of abweichungen)
  console.error(`✖ geteilt-vermerk: Titel ${a.titleId}, ${a.platform}-Adresse ${a.url}: ${a.ist} Titel im Bestand teilen sie, sharedWith sagt ${a.steht ?? 'nichts'}`)
if (abweichungen.length) {
  console.log(`VERSTÖSSE: ${abweichungen.length}`)
  process.exit(1)
}
console.log(`  ✓ Geteilte Adressen: sharedWith stimmt an ${geprueft} Wegen mit Adresse (0 Abweichungen)`)
console.log('VERSTÖSSE: 0')
