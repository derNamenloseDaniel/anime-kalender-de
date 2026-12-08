/**
 * Kulisse für `check-prime-gleiche-gti.ts`: setzt `AK_ROOT` auf einen Temp-Ordner, dessen `data/amazon-gti-belegt.json` der eingefrorene
 * Auszug `fixtures/prime-gti-belegt-goblin-slayer.json` ist (Goblin Slayer 2, Stand 08.12.2026). So hängt der Abschluss-Lauf nicht an
 * der Sammler-Datei, die sich mit jedem Prime-Lauf ändert. Muss der erste Import der Prüfung sein (`ROOT` in `util.ts` wird beim ersten Laden gelesen).
 */
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const GTI_AUSZUG = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'prime-gti-belegt-goblin-slayer.json')

const wurzel = mkdtempSync(join(tmpdir(), 'prime-gti-abschluss-'))
/* `loadDubChecks` liest den Ordner der Handbelege; leer genügt. */
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
copyFileSync(GTI_AUSZUG, join(wurzel, 'data', 'amazon-gti-belegt.json'))
/* Handlisten, die der Abschluss ohne Rückfallwert liest (`bau/grundlagen.ts` beim Laden, `lib/kapitel-shop-wege.ts`); leer genügt. */
for (const datei of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml']) writeFileSync(join(wurzel, 'data', datei), '[]\n')
process.env.AK_ROOT = wurzel
process.on('exit', () => rmSync(wurzel, { recursive: true, force: true }))
