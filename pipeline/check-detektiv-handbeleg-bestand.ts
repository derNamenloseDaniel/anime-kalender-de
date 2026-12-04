/**
 * DD-24, Verdrahtung (Q6y): `ladeBestand` füllt `Bestand.synchroVonHand` aus `data/synchro-von-hand.yaml`, mit allen Kennungen, die der Bau
 * (`loadSynchroVonHand`) liest. Liest den gebauten Bestand (`public/data`), gehört deshalb in `tools/check-bestand-liste.txt`.
 * Die Auswahlregel selbst prüft `pipeline/check-detektiv-funde.ts` (check:logic).
 */
import { loadSynchroVonHand } from './lib/curated.ts'
import { ladeBestand } from '../tools/daten-detektiv/laden.ts'

const imBau = new Set(loadSynchroVonHand().map((e) => e.anilistId))
const geladen = ladeBestand().synchroVonHand
const ok = imBau.size > 0 && geladen.size === imBau.size && [...imBau].every((id) => geladen.has(id))
if (!ok) {
  console.error(`✖ DD-24: ladeBestand().synchroVonHand (${geladen.size}) weicht vom Bau (${imBau.size}) ab`)
  process.exit(1)
}
console.log(`  ✓ DD-24: ladeBestand liest synchro-von-hand.yaml wie der Bau (${geladen.size} Kennungen)`)
