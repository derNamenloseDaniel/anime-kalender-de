/**
 * Bestandswache: Jede nicht abgelöste, nicht zurückgezogene Meldung in `news.json` zeigt auf ein Release, das in `releases.json` steht
 * (DD-17 des Daten-Detektivs, 08.10.2026: bei „86“ war eine Meldung fälschlich zurückgezogen, der Termin blieb; eine Meldung ohne ihr
 * Release verliert Beleg-Link und Termin-Verlauf). Der Detektiv kennt die Regel nur als weiche, nicht eingehängte Auswertung; diese
 * Prüfung bricht rot, wenn ein Verweis ins Leere geht. Test mit Fixture und Wegwerf-Wurzel: `check-news-verweise-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-news-verweise-bestand.ts
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { NewsEintrag, Release } from '../shared/types.ts'
import { ROOT } from './lib/util.ts'
import { meldungenOhneRelease } from './lib/news-verweise.ts'
import { melde } from './lib/quarantaene.ts'

const lies = <T>(datei: string): T => JSON.parse(readFileSync(join(ROOT, 'public', 'data', datei), 'utf8')) as T
const releases = lies<Release[]>('releases.json')
const news = lies<NewsEintrag[]>('news.json')
const meldungen = news.reduce((n, e) => n + e.meldungen.length, 0)
if (!releases.length || !meldungen) {
  console.error(`FEHLER: nichts zu prüfen (${releases.length} Termine, ${meldungen} Meldungen); eine leere Datei ist kein Beleg`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const treffer = meldungenOhneRelease(news, releases)
for (const t of treffer) {
  console.error(`✖ news-verweis: ${t.titel} (${t.titelId}), ${t.art}: Release ${t.release} steht nicht in releases.json`)
  melde(t.titelId, 'news-verweis', `Meldung „${t.art}“ zeigt auf Release ${t.release}, das nicht in releases.json steht`)
}
if (treffer.length) {
  console.log(`VERSTÖSSE: ${treffer.length}`)
  process.exit(1)
}
console.log(`  ✓ News-Verweise: alle Meldungen (${meldungen} in ${news.length} Einträgen) mit Release finden es unter den ${releases.length} Terminen oder sind abgelöst/zurückgezogen`)
console.log('VERSTÖSSE: 0')
