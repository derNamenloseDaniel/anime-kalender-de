/**
 * Bestandsprüfung für `tools/check-bestand-liste.txt` (Q9aa, 05.12.2026): fährt `pipeline/check-invarianten.ts --bestand` (Invarianten des Baus,
 * Auslieferungs-Regeln und die Kanal-Wege-Fälle gegen `public/data`). Der Lauf stand bis dahin in keinem Workflow und keinem npm-Skript; deshalb
 * blieben die Kanal-Fehler 4155 und 100010 unbemerkt. Die Liste ruft Dateien ohne Argumente auf, daher dieser Aufruf mit gesetztem `--bestand`.
 * Die Ausgabe des Kindes wird durchgereicht; dazu die Schlusszeile `VERSTÖSSE: <n>` (Zahl der verletzten Zusicherungen, `tools/pr-bestand-zaehlen.mjs`)
 * und je genanntem „Titel <n>“ eine Marke (`melde`, Quarantäne). Exit 1 bei Verstoß, bei Absturz und bei Zeitüberschreitung des Kindes.
 * `AK_ROOT` wählt die Wurzel der Daten (Prozess-Test `pipeline/check-invarianten-bestand-lauf.ts`); im Betrieb ungesetzt.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { melde } from './lib/quarantaene.ts'

const REPO = join(import.meta.dirname, '..')
const TSX = createRequire(join(REPO, 'package.json')).resolve('tsx/cli')

const r = spawnSync(process.execPath, [TSX, join(REPO, 'pipeline', 'check-invarianten.ts'), '--bestand'], { cwd: REPO, encoding: 'utf8', timeout: 280_000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
process.stdout.write(r.stdout ?? '')
process.stderr.write(r.stderr ?? '')

const verletzt = /^(\d+) Zusicherung\(en\) verletzt\.$/m.exec(r.stdout ?? '')
const zahl = verletzt ? Number(verletzt[1]) : r.status === 0 ? 0 : 1
if (!verletzt && r.status !== 0) console.error(`  ✖ check-invarianten.ts --bestand endete ohne Schlusszeile (Exit ${r.status}, ${r.error?.message ?? r.signal ?? 'Absturz'})`)

const titel = new Set<number>()
for (const zeile of `${r.stdout ?? ''}\n${r.stderr ?? ''}`.split('\n')) {
  for (const m of zeile.matchAll(/\bTitel (\d+)\b/g)) titel.add(Number(m[1]))
}
if (zahl > 0) for (const id of titel) melde(id, 'check-invarianten-bestand', 'Invarianten-Bestandslauf nennt den Titel')
console.log(`VERSTÖSSE: ${zahl}`)
process.exit(zahl > 0 ? 1 : 0)
