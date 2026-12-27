/**
 * Zusicherungen zum Merken der Listenfilter des Kalenders (Nachtliste Q7g): Wer in Woche oder Monat Anbieter, Genre, Jahr, Wertung
 * oder die UND/ODER-Verknüpfung wählt, findet sie nach dem Neuladen wieder (wie `tvAus`, nur lokal). Ein kaputter oder fremd versionierter
 * Wert ergibt die Standardansicht, ein unbekannter Filter wird ignoriert, das Disc-Auge bleibt bei den Schnellfiltern. Gerendert wird
 * der echte Speicher-Haken `useKalenderFilter`; „Neuladen" ist ein frischer Render mit dem Speicher, den der erste hinterlassen hat.
 * Läuft in `check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { activeFilterCount, EMPTY_FILTERS, emptyLists, type FilterState } from '../web/src/lib/filters.ts'
import { useKalenderFilter } from '../web/src/lib/kalender-filter.ts'
import { LISTEN_SCHLUESSEL, listenfilterLesen } from '../web/src/lib/kalender-listen-speicher.ts'
import type { AppRoute } from '../web/src/lib/router.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${info === undefined ? '' : ` — gefunden: ${JSON.stringify(info)}`}`)
}

const speicher = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => speicher.get(k) ?? null,
    setItem: (k: string, v: string) => void speicher.set(k, v),
    removeItem: (k: string) => void speicher.delete(k),
  },
})

const route = { view: 'woche', date: '2026-12-04', filters: EMPTY_FILTERS } as AppRoute
const gesetzt: FilterState = {
  ...EMPTY_FILTERS,
  platforms: ['netflix', 'primevideo'],
  genres: ['Fantasy', 'Action'],
  years: [2025, 2026],
  fsk: [12, 16],
  excluded: { ...emptyLists(), genres: ['Ecchi', 'Horror'], releaseTypes: ['disc', 'weekly'] },
  minConfidence: 'high',
  minScore: 70,
  ohneWertungAus: true,
  modus: { genres: 'oder', platforms: 'und' },
  search: 'nicht merken',
}

/** Ein Besuch: rendert den Haken mit dem Speicher, wie er ist, und gibt die wirksamen Filter samt `navigate` zurück. */
function besuch() {
  const ergebnis: { filters?: FilterState; navigate?: (n: Partial<AppRoute>) => void } = {}
  const Probe = () => {
    const k = useKalenderFilter(route, () => undefined)
    ergebnis.filters = k.filters
    ergebnis.navigate = k.kalenderNavigate
    return null
  }
  renderToStaticMarkup(createElement(Probe))
  return ergebnis as { filters: FilterState; navigate: (n: Partial<AppRoute>) => void }
}

console.log('\nFilter gesetzt → neu laden → Filter noch da:')
speicher.clear()
besuch().navigate({ filters: gesetzt })
const neu = besuch().filters
pruefe('Anbieter', JSON.stringify(neu.platforms) === '["netflix","primevideo"]', neu.platforms)
pruefe('Genres', JSON.stringify(neu.genres) === '["Fantasy","Action"]', neu.genres)
pruefe('Jahre und FSK als Zahlen', JSON.stringify([neu.years, neu.fsk]) === '[[2025,2026],[12,16]]', [neu.years, neu.fsk])
pruefe('Ausschlüsse', JSON.stringify(neu.excluded.genres) === '["Ecchi","Horror"]', neu.excluded.genres)
pruefe('Wertung', neu.minScore === 70 && neu.ohneWertungAus, [neu.minScore, neu.ohneWertungAus])
pruefe('Belegstärke wirkt auf Termine nicht: weder gemerkt noch gezählt', neu.minConfidence === 'low' && !speicher.get(LISTEN_SCHLUESSEL)!.includes('high'), [neu.minConfidence, speicher.get(LISTEN_SCHLUESSEL)])
pruefe('UND/ODER-Verknüpfung', neu.modus.genres === 'oder' && neu.modus.platforms === 'und' && Object.keys(neu.modus).length === 2, neu.modus)
pruefe('Suche wird nicht gemerkt', neu.search === '')
pruefe('Disc-Auge gehört den Schnellfiltern, nicht diesem Speicher', !neu.excluded.releaseTypes.includes('disc') && JSON.stringify(neu.excluded.releaseTypes) === '["weekly"]', neu.excluded.releaseTypes)
pruefe('Nichts anderes als der eine Schlüssel wird geschrieben', [...speicher.keys()].join() === LISTEN_SCHLUESSEL, [...speicher.keys()])
const roh = JSON.parse(speicher.get(LISTEN_SCHLUESSEL) ?? '{}')
pruefe('Gespeichert ist das Disc-Auge nicht (liegt bei den Schnellfiltern)', JSON.stringify(roh.ausgeschlossen?.releaseTypes) === '["weekly"]', roh.ausgeschlossen)

console.log('\nLeerer Speicher und späteres Löschen:')
speicher.clear()
pruefe('Ohne Wert: Standardfilter', JSON.stringify(besuch().filters) === JSON.stringify({ ...EMPTY_FILTERS }), besuch().filters)
besuch().navigate({ filters: gesetzt })
besuch().navigate({ filters: EMPTY_FILTERS })
const leer = besuch().filters
pruefe('Alles wieder abgewählt: nach dem Neuladen wieder leer', leer.platforms.length === 0 && leer.minScore === 0 && leer.excluded.genres.length === 0, leer)

console.log('\nKaputter oder fremder Wert → Standard:')
const standard = JSON.stringify(EMPTY_FILTERS)
for (const [name, wert] of [
  ['kein JSON', '{kaputt'],
  ['JSON, aber kein Objekt', '[1,2]'],
  ['Zahl statt Objekt', '7'],
  ['andere Version', JSON.stringify({ v: 2, eingeschlossen: { platforms: ['netflix'] } })],
  ['Version fehlt', JSON.stringify({ eingeschlossen: { platforms: ['netflix'] } })],
] as const) {
  speicher.set(LISTEN_SCHLUESSEL, wert)
  pruefe(`${name}: Standardfilter`, JSON.stringify(listenfilterLesen()) === standard, listenfilterLesen())
}
speicher.set(LISTEN_SCHLUESSEL, '{kaputt')
pruefe('Kaputter Wert: der Haken rendert ohne Fehler mit Standard', JSON.stringify(besuch().filters) === JSON.stringify({ ...EMPTY_FILTERS }))

console.log('\nUnbekannter Filter und schlechte Einzelwerte → ignoriert:')
speicher.set(
  LISTEN_SCHLUESSEL,
  JSON.stringify({
    v: 1,
    eingeschlossen: { platforms: ['netflix', 7, null, ''], genres: 'Fantasy', years: [2025, '2026', null], fsk: [12, 16, 'x'], zauberfilter: ['x'] },
    ausgeschlossen: { genres: ['Ecchi'], releaseTypes: ['disc', 'weekly'], unbekannt: ['y'] },
    minConfidence: 'mittelprächtig',
    minScore: 250,
    ohneWertungAus: 'ja',
    modus: { genres: 'oder', keywords: 'vielleicht', zauber: 'und' },
    zusatz: 1,
  }),
)
const teilweise = listenfilterLesen()
pruefe('Gute Einträge bleiben, schlechte entfallen', JSON.stringify([teilweise.platforms, teilweise.genres, teilweise.years, teilweise.fsk]) === '[["netflix"],[],[2025],[12,16]]', [teilweise.platforms, teilweise.genres, teilweise.years, teilweise.fsk])
pruefe('Der unbekannte Filter taucht nirgends auf', !('zauberfilter' in teilweise) && !('unbekannt' in teilweise.excluded) && !('zusatz' in teilweise))
pruefe('Gültiger Ausschluss bleibt, Disc daraus nicht', JSON.stringify([teilweise.excluded.genres, teilweise.excluded.releaseTypes]) === '[["Ecchi"],["weekly"]]', teilweise.excluded)
for (const schlecht of ['50', -5, null, true]) {
  speicher.set(LISTEN_SCHLUESSEL, JSON.stringify({ v: 1, minScore: schlecht }))
  pruefe(`Wertung ${JSON.stringify(schlecht)} (keine Zahl von 0 bis 100): Standard 0`, listenfilterLesen().minScore === 0, listenfilterLesen().minScore)
}
pruefe('Ungültige Wertung: Standard', teilweise.minScore === 0 && !teilweise.ohneWertungAus, teilweise.minScore)
/* Wer sie bis zum 27.12.2026 im Kalender gewählt hatte, behielte sonst „Filter (1)" ohne einen Schalter dazu. */
speicher.set(LISTEN_SCHLUESSEL, JSON.stringify({ v: 1, eingeschlossen: { platforms: ['netflix'] }, minConfidence: 'high' }))
pruefe('Gespeicherte Belegstärke aus alten Besuchen zählt nicht mehr mit, der Anbieter bleibt', activeFilterCount(besuch().filters) === 1 && besuch().filters.platforms.join() === 'netflix', activeFilterCount(besuch().filters))
pruefe('Verknüpfung: nur bekannte Felder und Werte', JSON.stringify(teilweise.modus) === '{"genres":"oder"}', teilweise.modus)

console.log('\nGespeicherte Bezugsquelle aus alten Besuchen (bis 27.12.2026 im Kalender wählbar, ohne Wirkung):')
speicher.clear()
speicher.set(LISTEN_SCHLUESSEL, JSON.stringify({ v: 1, eingeschlossen: { providers: ['Apple TV', 'RTL+'], genres: ['Drama'] }, ausgeschlossen: { providers: ['WOW'], fsk: [18] } }))
const altWahl = besuch().filters
pruefe('sie zählt nicht mehr mit, auch nicht als Ausschluss', altWahl.providers.length === 0 && altWahl.excluded.providers.length === 0 && activeFilterCount(altWahl) === 2, [altWahl.providers, altWahl.excluded.providers, activeFilterCount(altWahl)])
pruefe('Andere Listen bleiben unberührt', JSON.stringify([altWahl.genres, altWahl.excluded.fsk]) === '[["Drama"],[18]]', altWahl)
besuch().navigate({ filters: { ...altWahl, genres: ['Action'] } })
pruefe('die nächste Wahl räumt sie aus dem Gerät', !speicher.get(LISTEN_SCHLUESSEL)!.includes('Apple TV') && besuch().filters.genres.join() === 'Action', speicher.get(LISTEN_SCHLUESSEL))

console.log('\nGesperrter Speicher:')
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: () => {
      throw new Error('gesperrt')
    },
    setItem: () => {
      throw new Error('gesperrt')
    },
  },
})
pruefe('Lesen wirft nicht, Standardfilter', JSON.stringify(listenfilterLesen()) === standard)
let geworfen = false
try {
  besuch().navigate({ filters: gesetzt })
} catch {
  geworfen = true
}
pruefe('Schreiben wirft nicht', !geworfen)

if (fehler) {
  console.error(`\ncheck-kalender-listen-speicher: ${fehler} Verletzung(en)`)
  process.exit(1)
}
console.log('\ncheck-kalender-listen-speicher: alle Zusicherungen grün')
