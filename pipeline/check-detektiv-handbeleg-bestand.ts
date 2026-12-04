/**
 * DD-24, Verdrahtung (Q6y): `ladeBestand` füllt `Bestand.synchroVonHand` aus `data/synchro-von-hand.yaml`, mit allen Kennungen, die der Bau
 * (`loadSynchroVonHand`) liest. Liest den gebauten Bestand (`public/data`), gehört deshalb in `tools/check-bestand-liste.txt`.
 * Die Auswahlregel selbst prüft `pipeline/check-detektiv-funde.ts` (check:logic).
 * Ein Titel des Bestands, den der Bau als Handbeleg führt, den der Lader aber nicht kennt, wird mit Marke gemeldet.
 */
import { loadSynchroVonHand } from './lib/curated.ts'
import { meldeVerletzte } from './lib/quarantaene.ts'
import { ladeBestand } from '../tools/daten-detektiv/laden.ts'

const imBau = new Set(loadSynchroVonHand().map((e) => e.anilistId))
const bestand = ladeBestand()
const geladen = bestand.synchroVonHand
const fehlen = meldeVerletzte(bestand.titles, 'detektiv-handbeleg-bestand', 'Handbeleg in synchro-von-hand.yaml, vom Daten-Detektiv nicht geladen', (t) => imBau.has(t.id) && !geladen.has(t.id))
const ok = imBau.size > 0 && geladen.size === imBau.size && [...imBau].every((id) => geladen.has(id)) && fehlen.length === 0
console.log(`VERSTÖSSE: ${ok ? 0 : Math.max(1, fehlen.length)}`)
if (!ok) {
  console.error(`✖ DD-24: ladeBestand().synchroVonHand (${geladen.size}) weicht vom Bau (${imBau.size}) ab`)
  process.exit(1)
}
console.log(`  ✓ DD-24: ladeBestand liest synchro-von-hand.yaml wie der Bau (${geladen.size} Kennungen)`)
