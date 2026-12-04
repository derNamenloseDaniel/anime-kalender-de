/**
 * Zusicherung für `anbieterDesKanals` (Q6ax, 04.12.2026): nur die Kanäle der Tabelle `KANAL_ANBIETER`
 * (crunchyroll, adn) ergeben einen Anbieter. Namen, die ein normales Objekt von seinem Prototyp erbt
 * (`constructor`, `toString`, `__proto__`, `hasOwnProperty` …), sind kein Kanal und ergeben `undefined`,
 * nie eine eingebaute Funktion. Echte Kanäle bleiben in jeder Schreibweise gleich. Sollwerte sind eigene Literale.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-kanal-anbieter-eigen-0412.ts`
 */
import { anbieterDesKanals, anbieterBelegtKanal } from '../shared/kanal-anbieter.ts'
import type { StreamLink } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${String(gefunden)}`}`)
}

console.log('\nPrototyp-Namen sind kein Kanal:')
for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'isPrototypeOf', 'CONSTRUCTOR', 'ToString', '__PROTO__', 'HASOWNPROPERTY']) {
  const r = anbieterDesKanals(name)
  pruefe(`„${name}“ → undefined`, r === undefined, typeof r)
}

console.log('\nechte Kanäle:')
pruefe('crunchyroll → crunchyroll', anbieterDesKanals('crunchyroll') === 'crunchyroll', anbieterDesKanals('crunchyroll'))
pruefe('Crunchyroll (Großschreibung) → crunchyroll', anbieterDesKanals('Crunchyroll') === 'crunchyroll', anbieterDesKanals('Crunchyroll'))
pruefe('adn → adn', anbieterDesKanals('adn') === 'adn', anbieterDesKanals('adn'))
pruefe('ADN → adn', anbieterDesKanals('ADN') === 'adn', anbieterDesKanals('ADN'))

console.log('\nkein Anbieter:')
pruefe('Aniverse → undefined', anbieterDesKanals('Aniverse') === undefined)
pruefe('RTL+ → undefined', anbieterDesKanals('RTL+') === undefined)
pruefe('leerer Text → undefined', anbieterDesKanals('') === undefined)
pruefe('undefined → undefined', anbieterDesKanals(undefined) === undefined)

console.log('\nAufrufer anbieterBelegtKanal (Prime-Weg mit Prototyp-Kanal):')
{
  const weg = (platform: string, kanal?: string, dub?: boolean): StreamLink => ({ platform, url: `https://example.org/${platform}`, ...(kanal === undefined ? {} : { kanal }), ...(dub ? { dub: true } : {}) }) as unknown as StreamLink
  const anbieterWege = [weg('crunchyroll', undefined, true), weg('adn', undefined, true)]
  pruefe('Kanal „constructor“ → kein Anbieter belegt', anbieterBelegtKanal({ platform: 'primevideo', kanal: 'constructor' }, anbieterWege) === false)
  pruefe('Kanal „toString“ → kein Anbieter belegt', anbieterBelegtKanal({ platform: 'primevideo', kanal: 'toString' }, anbieterWege) === false)
  pruefe('Kanal „Crunchyroll“ → belegt', anbieterBelegtKanal({ platform: 'primevideo', kanal: 'Crunchyroll' }, anbieterWege) === true)
  pruefe('Kanal „adn“ → belegt', anbieterBelegtKanal({ platform: 'primevideo', kanal: 'adn' }, anbieterWege) === true)
}

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nalle Zusicherungen erfüllt.')
