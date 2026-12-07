/**
 * Bestandsprüfung zu `check-ankuendigung-eigener-titel.ts` (Auftrag 06.12.2026, JoJo Steel Ball Run 4th–6th Stage, AniList 220622):
 * Der gebaute Datensatz führt 220622 als Titel im Hauptbestand (`public/data/titles.json`) mit Handtrailer und Ankündigungsdatum,
 * mit einem Termin am Starttag, und nicht zusätzlich als Katalogtitel (`public/data/ohne-synchro.json`).
 * Liest den gebauten Bestand, darum in check:bestand statt check:logic.
 * `--titles=<Datei>`, `--katalog=<Datei>` und `--releases=<Datei>` ersetzen die Dateien, nur für Prozesstests.
 * Aufruf: npx tsx pipeline/check-ankuendigung-eigener-titel-bestand.ts
 */
import { melde } from './lib/quarantaene.ts'
import { readJson } from './lib/util.ts'

const ID = 220622
const argument = (name: string, standard: string): string => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? standard

type TitelAusschnitt = { id: number; trailer?: { video?: string }; ankuendigung?: { omuAb?: string; synchro?: string } }
const titel = readJson<TitelAusschnitt[]>(argument('titles', 'public/data/titles.json'), [])
const katalog = readJson<{ id: number }[]>(argument('katalog', 'public/data/ohne-synchro.json'), [])
const releases = readJson<{ titleId: number; platform: string; schedule?: { firstEpisodeDate?: string } }[]>(argument('releases', 'public/data/releases.json'), [])

const t = titel.find((x) => x.id === ID)
const termine = releases.filter((r) => r.titleId === ID)
let verstoesse = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verstoesse++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

pruefe('220622 steht in titles.json', !!t)
pruefe('220622 trägt den Handtrailer 13wjnh_3gx8', t?.trailer?.video === '13wjnh_3gx8', t?.trailer)
pruefe('220622 trägt die Ankündigung mit Starttag 2027-06-25', t?.ankuendigung?.omuAb === '2027-06-25', t?.ankuendigung)
pruefe('220622 hat einen Netflix-Termin am 2027-06-25', termine.some((r) => r.platform === 'netflix' && r.schedule?.firstEpisodeDate === '2027-06-25'), termine)
pruefe('220622 steht nicht zusätzlich in ohne-synchro.json', !katalog.some((x) => x.id === ID))

/* Titelmarke (`tools/bestand-marken.test.mjs`): der Bau stellt den einen benannten Titel zurück, statt dass die Prüfung den ganzen Bestandsbau sperrt. */
if (verstoesse) melde(ID, 'ankuendigung-eigener-titel', 'angekündigter Titel fehlt im Hauptbestand oder steht doppelt als Katalogtitel')
console.log(`VERSTÖSSE: ${verstoesse}`)
process.exit(verstoesse ? 1 : 0)
