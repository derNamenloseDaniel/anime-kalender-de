/**
 * Bestandswache: Kein künftiger, nicht widerlegter Termin steht ohne Quelle der letzten 90 Tage da (DD-20 des Daten-Detektivs: eine
 * verschobene Ankündigung bleibt als Termin stehen, weil nichts sie mehr bestätigt). Als frisch zählt eine Quelle, deren jüngstes Datum
 * (`aktualisiertAm`, sonst `veroeffentlichtAm`, sonst `gesehenAm`) höchstens 90 Tage zurückliegt, oder eine mit `stand: 'aktuell'` und
 * frischem `gesehenAm`. Der Detektiv kennt die Regel nur als weiche Wochenwache mit Bekannt-Liste; diese Prüfung bricht rot, wenn ein Termin
 * neu ohne frische Quelle dasteht oder seine frischere Quelle verlor. Ist er seit dem ausgelieferten Stand (`lib/ausgelieferter-stand.ts`) nur gealtert, nennt sie ihn und
 * bleibt grün (25.12.2026): Die Wochenwache meldet ihn, ein Bau ohne jede Änderung darf nicht an einem Datum scheitern.
 * Dieselbe Funktion (`lib/ankuendigung-frische.ts`) liest auch der Detektiv. Test mit Fixture und Wegwerf-Wurzel:
 * `check-ankuendigung-frische-regel.ts`.
 *
 * Aufruf: npx tsx pipeline/check-ankuendigung-frische-bestand.ts [--heute JJJJ-MM-TT]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Release } from '../shared/types.ts'
import { todayIso } from '../shared/time.ts'
import { ROOT } from './lib/util.ts'
import { ankuendigungOhneFrischeQuelle, FRISCHE_TAGE, trenneGealtert } from './lib/ankuendigung-frische.ts'
import { ausgelieferterCommit } from './lib/ausgelieferter-stand.ts'
import { melde } from './lib/quarantaene.ts'

/** Die Termine des ausgelieferten Stands; ohne Git oder ohne die Datei keine, dann gilt jeder Treffer als Fehler. */
function ausgeliefert(): { commit: string; releases: Release[] } {
  const git = (...args: string[]): string => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
  try {
    const commit = ausgelieferterCommit(git, process.env)
    return { commit, releases: JSON.parse(git('show', `${commit}:public/data/releases.json`)) as Release[] }
  } catch {
    console.log('  · Ausgelieferter Stand nicht lesbar (kein Git oder keine releases.json darin): auch gealterte Termine zählen als Fehler')
    return { commit: '', releases: [] }
  }
}

const releases = JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'releases.json'), 'utf8')) as Release[]
if (!releases.length) {
  console.error('FEHLER: nichts zu prüfen (0 Termine); eine leere Datei ist kein Beleg')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const nachHeute = process.argv.indexOf('--heute')
const heute = nachHeute > 0 ? process.argv[nachHeute + 1] : todayIso()
if (!/^\d{4}-\d{2}-\d{2}$/.test(heute)) {
  console.error(`FEHLER: --heute braucht JJJJ-MM-TT, gefunden: ${heute}`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const { geprueft, treffer: alle } = ankuendigungOhneFrischeQuelle(releases, heute)
if (!geprueft) {
  console.error('FEHLER: kein künftiger Termin gefunden; die Prüfung wäre blind (Felder schedule/widerlegt fehlen in releases.json?)')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const vorher = alle.length ? ausgeliefert() : { commit: '', releases: [] }
const { gealtert, verloren: treffer } = trenneGealtert(alle, releases, vorher.releases)
if (gealtert.length) console.log(`  · Nur gealtert, gegen den ausgelieferten Stand (${vorher.commit.slice(0, 10)}) keine Quelle verloren (${gealtert.length}, meldet die Wochenwache als DD-20): ${gealtert.map((t) => t.slug).join(', ')}`)
for (const t of treffer) {
  console.error(`✖ ankuendigung-frische: ${t.name} (${t.platform}, ${t.slug}): Termin ${t.termin}, jüngste Quelle ${t.juengste ?? 'ohne Datum'} (${t.quellen} Quelle(n)), keine der letzten ${FRISCHE_TAGE} Tage`)
}
const titelIds = new Map(releases.map((r) => [r.slug, r.titleId]))
for (const t of treffer) {
  const id = titelIds.get(t.slug)
  if (id !== undefined) melde(id, 'ankuendigung-frische', `Termin ${t.slug} (${t.termin}): jüngste Quelle ${t.juengste ?? 'ohne Datum'}, älter als ${FRISCHE_TAGE} Tage`)
}
if (treffer.length) {
  console.log(`VERSTÖSSE: ${treffer.length}`)
  process.exit(1)
}
console.log(`  ✓ Ankündigung ohne frische Quelle: ${geprueft} künftige Termine geprüft (von ${releases.length}), ${gealtert.length ? 'jeder andere' : 'jeder'} hat eine Quelle der letzten ${FRISCHE_TAGE} Tage`)
console.log('VERSTÖSSE: 0')
