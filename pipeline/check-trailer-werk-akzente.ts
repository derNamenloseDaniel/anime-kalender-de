/**
 * Werk-Prüfung: Akzente und Makrons zerlegen das erste Wort nicht mehr (04.12.2026: „Pokémon“ wurde „pok“ + „mon“, beide unter
 * MIN_WORT, also ohne erstes Wort; „Shōnen“ wurde „sh“ + „nen“). ä/ö/ü/ß bleiben.
 */
import { allgemeineWoerter, erstesWort, MIN_WORT, videosMitFremdemWerk, werkAnzahl, type WerkTitel } from './lib/trailer-werk.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (name: string, eingabe: string, soll: string | null) => pruefe(`${name}: ${JSON.stringify(eingabe)} -> ${JSON.stringify(soll)}`, erstesWort(eingabe) === soll, erstesWort(eingabe))

console.log('\nerstesWort: Akzente und Makrons auf Grundbuchstaben')
gleich('Akut', 'Pokémon', 'pokemon')
gleich('Makron', 'Shōnen Jump', 'shonen')
gleich('Makron am Anfang', 'Ōkami Den', 'okami')
gleich('Zirkumflex', 'Tokkô Special', 'tokko')
gleich('Gravis', 'Pòrco Rósso', 'porco')
gleich('Akzent in der Wortmitte, danach ein zweites Wort', 'Pokémon: The First Movie', 'pokemon')
gleich('zerlegt in Grundbuchstabe und Kombinationszeichen', 'Poke\u0301mon', 'pokemon')

console.log('\nerstesWort: unverändert')
gleich('Umlaut bleibt', 'Mini-Göttinnen', 'göttinnen')
gleich('ä bleibt', 'Nausicaä aus dem Tal der Winde', 'nausicaä')
gleich('ü bleibt', 'Mücke Abenteuer', 'mücke')
gleich('Trema auf e fällt auf e (kein deutscher Umlaut)', 'Frëyja Saga', 'freyja')
gleich('ß bleibt', 'Großes Abenteuer', 'großes')
gleich('reines ASCII', 'Lupin the Third', 'lupin')
gleich('Satzzeichen trennt weiter', 'Dragon-Ball Z', 'dragon')
gleich('kurzes Wort unter MIN_WORT', 'Ōni no ko', null)
gleich('kurzes Wort mit Akzent unter MIN_WORT', 'Émil', null)
gleich('CJK hat kein erstes Wort', '迷宮のしおり', null)
pruefe(`MIN_WORT bleibt ${MIN_WORT}`, MIN_WORT === 5)

console.log('\nWerk: gleiches Werk trotz Akzent')
const t = (id: number, franchiseId: number, titleDe: string, titleEn?: string): WerkTitel => ({ id, franchiseId, titleDe, titleEn })
const pokemon = [t(900001, 1, 'Pokémon'), t(900002, 2, 'Pokémon: Der Film')]
const shonen = [t(900003, 3, 'Shōnen Abenteuer'), t(900004, 4, 'Shōnen Reise')]
const fremd = [t(900005, 5, 'Pokémon'), t(900006, 6, 'Lupin Film')]
pruefe('Pokémon-Titel verschiedener Franchises sind ein Werk', werkAnzahl(pokemon) === 1, werkAnzahl(pokemon))
pruefe('Shōnen-Titel verschiedener Franchises sind ein Werk', werkAnzahl(shonen) === 1, werkAnzahl(shonen))
pruefe('Pokémon und Lupin bleiben zwei Werke', werkAnzahl(fremd) === 2, werkAnzahl(fremd))
const mitVideo = new Map([...pokemon, ...fremd].map((x) => [String(x.id), x]))
const trailer = { 900001: { video: 'AAAA' }, 900002: { video: 'AAAA' }, 900005: { video: 'BBBB' }, 900006: { video: 'BBBB' } }
const verstoesse = videosMitFremdemWerk(trailer, mitVideo)
pruefe('nur das Video über zwei Werke ist ein Verstoß', verstoesse.length === 1 && verstoesse[0].video === 'BBBB', verstoesse)

console.log('\nallgemeineWoerter: ein akzentuiertes Wort zählt unter seinem Grundwort')
const viele = Array.from({ length: 6 }, (_, i) => t(900010 + i, 900010 + i, `Pokémon ${i}`))
const wort = allgemeineWoerter(viele)
pruefe('sechs Franchises mit „Pokémon“ machen „pokemon“ zum Allerweltswort', wort.has('pokemon'), [...wort])
pruefe('fünf Franchises noch nicht', !allgemeineWoerter(viele.slice(0, 5)).has('pokemon'))

console.log(`Trailer-Werk-Akzente: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
