/**
 * `anbieterAus()` (pipeline/lib/aussagen.ts): Nachschlagen eines Anbieternamens im Artikeltext.
 * Eigene Schlüssel des Objekts zählen, nie die des Prototyps: „constructor“ oder „toString“ im Text ist kein Anbieter
 * (die Funktion lieferte dafür die Objekt-Funktion statt `undefined`). Aufruf: `npx tsx pipeline/check-anbieter-aus.ts`.
 */
import assert from 'node:assert/strict'
import { anbieterAus } from './lib/aussagen.ts'

for (const wort of ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf']) {
  assert.equal(anbieterAus(wort), undefined, `anbieterAus('${wort}') ist kein Anbieter`)
}
assert.equal(anbieterAus('  Constructor '), undefined, 'auch mit Rand und Großschreibung kein Anbieter')
assert.equal(anbieterAus('unbekannt'), undefined, 'ein unbekannter Name bleibt undefined')

assert.deepEqual(anbieterAus('Netflix'), { platform: 'netflix' }, 'echter Anbieter, Groß-/Kleinschreibung egal')
assert.deepEqual(anbieterAus(' Aniverse '), { platform: 'primevideo', kanal: 'aniverse' }, 'Kanal bleibt, Rand wird abgeschnitten')
assert.deepEqual(anbieterAus('Disney+'), { platform: 'disneyplus' }, 'Sonderzeichen im Schlüssel')

console.log('check-anbieter-aus: ok')
