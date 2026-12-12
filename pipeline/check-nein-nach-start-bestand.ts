/**
 * Bestandswache: Kein ausgelieferter automatischer Termin mit offener Sprache steht unwiderlegt da, obwohl ein Handbeleg „nur
 * Originalton“ am oder nach dem Starttag gemessen ist (The Most Heretical Last Boss Queen, 26.11.2026: der Kalender zeigte am Starttag
 * weiter „Im Angebot“, Daniel meldete es; die Regel kam mit #5191, ein Wächter am Bestand fehlte). Die Prüfung ruft die Regel des Baus
 * (`widerlegeNeinNachStart`) auf dem ausgelieferten `releases.json` auf; Stichtag ist der Tag des Baus (`meta.generatedAt`).
 * Test der Regel mit Fixture: `check-nein-nach-start-bestand-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-nein-nach-start-bestand.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Release } from '../shared/types.ts'
import { ROOT } from './lib/util.ts'
import { ladeHandbelege } from './lib/dub-confirmed.ts'
import { melde } from './lib/quarantaene.ts'
import { neinNachStartUnwiderlegt } from './lib/nein-nach-start-bestand.ts'

const lies = <T>(datei: string): T => JSON.parse(readFileSync(join(ROOT, 'public', 'data', datei), 'utf8')) as T
const releases = lies<Release[]>('releases.json')
const stichtag = lies<{ generatedAt: string }>('meta.json').generatedAt.slice(0, 10)
const treffer = neinNachStartUnwiderlegt(releases, ladeHandbelege(), stichtag)
for (const t of treffer) {
  melde(t.titleId, 'nein-nach-start-bestand', 'Termin ohne Widerlegung trotz Handbeleg „nur Originalton“ nach dem Start')
  console.error(`FEHLER: ${t.name} (${t.slug}): Handbeleg „nur Originalton“ nach dem Starttag, der Termin steht unwiderlegt im Bestand`)
}
if (treffer.length) {
  console.log(`VERSTÖSSE: ${treffer.length}`)
  process.exit(1)
}
console.log(`  ✓ Nein nach Start: keiner der ${releases.length} Termine (Stichtag ${stichtag}) steht unwiderlegt trotz Handbeleg „nur Originalton“`)
console.log('VERSTÖSSE: 0')
