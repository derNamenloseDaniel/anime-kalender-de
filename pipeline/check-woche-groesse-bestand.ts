/**
 * Bestandsprüfung: Aus der Wochen-Datei entsteht an jedem Wochentag eine Startdatei unter ihrer Grenze, und Start und Rest ergeben zusammen die Woche
 * (`lib/woche-groesse.ts`; Deploys am 23.10. und 27.12.2026 rot, weil die Woche als Ganzes im Start-Budget stand). Läuft in `check:bestand`, also im Bestandsbau vor dem Commit auf main. Einheitenfälle: `check-woche-groesse.ts`.
 * Aufruf: `tsx pipeline/check-woche-groesse-bestand.ts [woche-kacheln.json]` (Vorgabe `public/data/woche-kacheln.json`).
 */
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bewerteWocheGroesse } from './lib/woche-groesse.ts'

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const pfad = process.argv[2] ?? fileURLToPath(new URL('../public/data/woche-kacheln.json', import.meta.url))
  const { code, text } = bewerteWocheGroesse(pfad)
  if (code) console.error(`check-woche-groesse-bestand: ${text}`)
  else if (text.startsWith('⚠ WARNUNG')) console.log(`  ${text}`)
  else console.log(`check-woche-groesse-bestand: ok – ${text}`)
  console.log(`VERSTÖSSE: ${code}`)
  process.exit(code)
}
