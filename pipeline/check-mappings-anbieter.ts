/**
 * Zusicherung: die Anbieter-Angleichung in `shared/mappings-anbieter.ts` (`canonicalProvider`,
 * `anisearchPlatform`, `providerKind`) macht aus den verschiedenen Schreibweisen derselben
 * Quelle (aniSearch, TMDB, JustWatch) genau eine Normalform, ordnet sie der richtigen
 * Plattform zu und trennt Kauf- von Streamdiensten. Soll-Werte sind eigene Literale.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-mappings-anbieter.ts`
 */
import { anisearchPlatform, canonicalProvider, providerKind } from '../shared/mappings-anbieter.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
function gleich<T>(name: string, ist: T, soll: T): void {
  pruefe(name, ist === soll, ist)
}

console.log('\ncanonicalProvider:')
const kanon: Array<[string, string]> = [
  ['Amazon-(DE)', 'amazon'], // Klammern, Großschreibung, Länderendung
  ['amazon-de', 'amazon'],
  ['amazon', 'amazon'],
  ['Primevideo Channel Crunchyroll', 'primevideo-channel-crunchyroll'], // TMDB: Leerzeichen
  ['primevideo-channel-crunchyroll', 'primevideo-channel-crunchyroll'], // aniSearch: schon Bindestriche
  ['Sky_Store', 'sky-store'], // Unterstrich
  ['a - b', 'a-b'], // mehrere Trenner zu einem
  ['netflix-deutschland', 'netflix'], // lange Länderendung
  ['Sky Store DE', 'sky-store'], // Endung nach Leerzeichen
  ['de', 'de'], // ohne Bindestrich keine Länderendung
  ['wide', 'wide'], // endet auf „de“, aber nicht auf „-de“
  ['de-amazon', 'de-amazon'], // „-de“ nur am Ende
  ['rtl+', 'rtl+'], // Sonderzeichen bleiben
  ['-netflix-', 'netflix'], // Randstriche fallen
  ['', ''],
]
for (const [roh, soll] of kanon) gleich(`canonicalProvider(${JSON.stringify(roh)}) == ${JSON.stringify(soll)}`, canonicalProvider(roh), soll)

console.log('\nanisearchPlatform:')
const plattform: Array<[string, string | undefined]> = [
  ['crunchyroll', 'crunchyroll'],
  ['Netflix-DE', 'netflix'], // Länderendung wird vorher gestrichen
  ['disneyplus', 'disneyplus'],
  ['Disney Plus', 'disneyplus'], // zwei Schreibweisen, eine Plattform
  ['rtl-plus', 'rtlplus'],
  ['RTL+', 'rtlplus'],
  ['Animation Digital Network', 'adn'],
  ['amazon-(de)', 'primevideo'], // 419 Verweise, siehe Kommentar an der Tabelle
  ['Amazon', 'primevideo'],
  ['maxdome', undefined], // kein eigener Filter: bleibt schlichter Verweis
  ['Völlig Unbekannt', undefined],
  ['', undefined],
]
for (const [roh, soll] of plattform) {
  gleich(`anisearchPlatform(${JSON.stringify(roh)}) == ${String(soll)}`, anisearchPlatform(roh), soll as never)
}

console.log('\nproviderKind:')
const art: Array<[string, 'buy' | 'stream']> = [
  ['maxdome', 'buy'],
  ['Sky Store', 'buy'],
  ['sky-store-de', 'buy'], // Länderendung
  ['Apple TV', 'buy'],
  ['iTunes', 'buy'], // Großschreibung
  ['Google Play', 'buy'],
  ['Microsoft Store', 'buy'],
  ['Rakuten TV', 'buy'],
  ['Videobuster', 'buy'],
  ['Videoload (DE)', 'buy'], // Klammern
  ['Netflix', 'stream'],
  ['Crunchyroll', 'stream'],
  ['amazon', 'stream'], // Amazon ausdrücklich kein reiner Kaufdienst
  ['Amazon-(DE)', 'stream'],
  ['Völlig Unbekannt', 'stream'], // Standard ist Stream
  ['', 'stream'],
]
for (const [roh, soll] of art) gleich(`providerKind(${JSON.stringify(roh)}) == ${soll}`, providerKind(roh), soll)

console.log(`\nMappings-Anbieter: ${verletzt === 0 ? 'ok' : `${verletzt} Verstöße`}`)
if (verletzt) process.exit(1)
