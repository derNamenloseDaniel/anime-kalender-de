/**
 * **Kein „seit undefined“ im Wiedervorlage-Satz** (04.12.2026).
 *
 * Call of the Night stand in der Prüfliste mit „Eine zweite Quelle nannte hier seit undefined deutschen Ton“:
 * `ausTonspurVerdacht()` gab `vorherSeit` aus `data/tonspur-verdacht.json` nicht weiter, `verdachtHinweis()` las es.
 * Geprüft mit einer echten Datei im eigenen Ordner und mit dem Satz selbst.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { verdachtsfaelle, verdachtHinweis } from './verdacht.mjs'

const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const w = mkdtempSync(join(tmpdir(), 'verdacht-vorher-'))
mkdirSync(join(w, 'data'), { recursive: true })
writeFileSync(
  join(w, 'data', 'tonspur-verdacht.json'),
  JSON.stringify([
    { titleId: 141391, name: 'Call of the Night', platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0B6FVJXST', von: 1, bis: 13, vorherSeit: '2026-08-31', seit: '2026-10-23', zuletzt: '2026-10-23' },
  ]),
)

const fall = verdachtsfaelle(w, 'primevideo').get(141391)
pruefe('der Fall trägt vorherSeit aus der Datei', fall?.vorherSeit === '2026-08-31', fall)
const satz = verdachtHinweis(fall ?? {})
pruefe('der Satz nennt beide Daten', satz.includes('seit 2026-08-31') && satz.includes('seit 2026-10-23'), satz)
pruefe('im Satz steht nie „undefined“', !satz.includes('undefined'), satz)

if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('verdacht-vorher-seit: ok')
