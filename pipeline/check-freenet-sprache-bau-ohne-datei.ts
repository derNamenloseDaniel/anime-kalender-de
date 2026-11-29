/**
 * Bauschritt `kennzeichneFreenetLautSchwester` ohne `data/freenet-sprache.json` (Wegwerf-Wurzel über AK_ROOT, F166 A, 29.11.2026): Der Rückfall von
 * `readJson` heißt „kein Befund“, der Bau bricht nicht ab, und „laut Schwester-Shop“ steht wie vor dem Sammler.
 */
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

process.env.AK_ROOT = mkdtempSync(join(tmpdir(), 'freenet-sprache-bau-leer-'))
const { kennzeichneFreenetLautSchwester } = await import('./bau/11-8-schwester-shop.ts')

const titel = { id: 900001, episodes: 3, watchLinks: [{ name: 'freenet meinVOD', url: 'https://freenet-video.meinvod.de/aura-mo43752638', kind: 'buy' }, { name: 'maxdome', url: 'https://x.example/m', kind: 'buy', dubRanges: [{ from: 1, to: 1, dub: true }] }] } as unknown as Title
kennzeichneFreenetLautSchwester(new Map([[900001, titel]]))
if (titel.watchLinks![0].dubAbgeleitet !== 'schwester-shop' || titel.watchLinks![0].dubRanges) {
  console.error('FEHLER: ohne Datei muss „laut Schwester-Shop“ stehen und kein dubRanges', JSON.stringify(titel.watchLinks![0]))
  process.exit(1)
}
console.log('check-freenet-sprache-bau-ohne-datei: ok')
