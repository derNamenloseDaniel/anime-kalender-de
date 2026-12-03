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
const leer = !echt.length || echt.some((a) => !a.articleUrl || !a.publishedAt || !a.verschiebungen?.length)
if (leer) console.log('✖ Handdatei leer oder Artikel ohne URL, Tag oder Zeilen')
if (tot.length) console.log(`✖ Handzeilen ohne Disc-Release (tot): ${tot.join(' | ')}`)
const verstoesse = (leer ? 1 : 0) + tot.length
if (!verstoesse) console.log(`✓ Handdatei Disc-Verschiebungen: ${echt.length} Artikel, jede Zeile trifft einen Release`)
console.log(`VERSTÖSSE: ${verstoesse}`)
process.exit(verstoesse ? 1 : 0)
