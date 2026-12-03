/**
 * Bestandsprüfung zur Handdatei `data/disc-verschiebungen-hand.json`: Sie lädt, und jede Zeile trifft einen Disc-Release
 * in `public/data/releases.json` — eine tote Zeile (Name geändert, Release weg) bliebe sonst unbemerkt.
 */
import { readFileSync } from 'node:fs'
import type { Release } from '../shared/types.ts'
import { discSchluessel } from './lib/disc-verschiebungen.ts'
import { verschiebungsArtikelVonHand } from './lib/disc-verschiebungen-hand.ts'

const echt = verschiebungsArtikelVonHand()
const discs = new Set((JSON.parse(readFileSync('public/data/releases.json', 'utf8')) as Release[]).filter((r) => r.releaseType === 'disc').map((r) => discSchluessel(r.name)))
const tot = echt.flatMap((a) => (a.verschiebungen ?? []).filter((v) => !discs.has(discSchluessel(v.titel))).map((v) => v.titel))
if (!echt.length || echt.some((a) => !a.articleUrl || !a.publishedAt || !a.verschiebungen?.length)) {
  console.error('✖ Handdatei leer oder Artikel ohne URL, Tag oder Zeilen')
  process.exit(1)
}
if (tot.length) {
  console.error(`✖ Handzeilen ohne Disc-Release (tot): ${tot.join(' | ')}`)
  process.exit(1)
}
console.log(`✓ Handdatei Disc-Verschiebungen: ${echt.length} Artikel, jede Zeile trifft einen Release`)
