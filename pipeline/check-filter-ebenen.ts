/**
 * Wächter zur Filterebene (Filterkonzept 22.11.2026): Jedes Listenfeld der Filter hat eine Ebene (`web/src/lib/filter-ebenen.ts`),
 * die Weg-Logik (Wege eines Titels, Plattform-Menge, Release-Art je Titel) steht nur in `wege-filter.ts`, nicht mehr in `filters.ts`
 * (dort lag der Fehler „⊘ Disc wirft den Titel heraus": `releases.some` entschied über den ganzen Titel), und die Schnellchips
 * kennen „bestätigt" nur im Kalender, „verfügbar" (verfuegbar) nur in der Datenbank. Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import { act, createElement as h, type ReactElement } from 'react'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, type MiniKnoten } from '../tools/mini-dom.ts'
import { EMPTY_FILTERS, LIST_KEYS } from '../web/src/lib/filters.ts'
import { FILTER_EBENEN } from '../web/src/lib/filter-ebenen.ts'
import { schnellListe } from '../web/src/components/schnellfilter.tsx'

ignoriereCss()
let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('\nEbenen der Listenfelder:')
const ohne = LIST_KEYS.filter((k) => !(k in FILTER_EBENEN))
const zuviel = Object.keys(FILTER_EBENEN).filter((k) => !(k in EMPTY_FILTERS))
pruefe('jedes Listenfeld hat eine Ebene', ohne.length === 0, ohne)
pruefe('keine Ebene ohne Feld', zuviel.length === 0, zuviel)

console.log('\nWeg-Logik nur im Weg-Modul:')
const quelle = readFileSync('web/src/lib/filters.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
pruefe('filters.ts entscheidet nicht über Release-Arten (`releases.some`)', !/releases\.some\(/.test(quelle))
pruefe('filters.ts baut keine Plattform-Menge (`platformsOf`)', !/platformsOf/.test(quelle))
pruefe('filters.ts ruft die Weg-Prüfung', /passtWege\(/.test(quelle))

console.log('\nSchnellchips je Ansicht:')
const t = ((k: string) => k) as never
const ids = (mitTv: boolean, konfidenz: boolean) => schnellListe(t, konfidenz, mitTv).map((e) => e.id)
pruefe('Datenbank (ohne TV): kein „bestätigt"', !ids(false, true).includes('bestaetigt'), ids(false, true))
pruefe('Datenbank: „verfügbar" (verfuegbar) bleibt', ids(false, true).includes('verfuegbar'))
pruefe('Kalender (mit TV): „bestätigt" und TV bleiben', ids(true, false).includes('bestaetigt') && ids(true, false).includes('tv'))
pruefe('Kalender: kein „verfügbar"', !ids(true, false).includes('verfuegbar'))

/*
  Der echte Aufrufer (27.12.2026): Bis dahin prüfte die Zeile darüber den Kalender mit einer Angabe, die `FilterFeld` nicht machte,
  und „Streambar" und „Belegstärke" standen trotzdem im Fenster. Beide filtern Titel, keine Termine.
*/
console.log('\nIm echten Fenster:')
installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
const { createRoot } = await import('react-dom/client')
const { FilterFeld } = await import('../web/src/components/kalender/FilterFeld.tsx')
const { FilterDetailsFeld } = await import('../web/src/components/FilterDetails.tsx')
const meta = { genres: ['Action'], platforms: ['netflix', 'tv'], keywords: ['Magie'], years: [2024], providers: ['maxdome'] }
/** Die Schnellfilter des Fensters und ob hinter „mehr Filter" „Belegstärke", „Bezugsquelle" und Keywords stehen. */
async function gezeigt(fenster: ReactElement): Promise<{ schnell: string; beleg: boolean; anbieter: boolean; keyword: boolean }> {
  const behaelter = document.createElement('div') as unknown as MiniKnoten
  const wurzel = createRoot(behaelter as unknown as Element)
  const knoepfe = () => behaelter.finde((k) => k.tagName === 'BUTTON')
  await act(async () => wurzel.render(fenster))
  await act(async () => klicke(behaelter, knoepfe().find((k) => k.textContent.includes('mehr Filter'))!))
  const schnell = knoepfe().flatMap((k) => /^([^:]+): nicht gewählt/.exec(k.getAttribute('aria-label') ?? '')?.[1] ?? []).join()
  const text = behaelter.textContent
  await act(async () => wurzel.unmount())
  return { schnell, beleg: text.includes('Belegstärke'), anbieter: text.includes('maxdome'), keyword: text.includes('Magie') }
}
const nichts = () => undefined
const kalender = await gezeigt(h(FilterFeld, { data: { meta, titleById: new Map() } as never, filters: EMPTY_FILTERS, onChange: nichts, tvAn: true, setTvAn: nichts, favoriteCount: 0, zeitraum: [], treffer: 0, zeitraumWort: 'in dieser Woche', schliessen: nichts }))
pruefe('Kalenderfenster: alle Schnellfilter außer „Streambar"', kalender.schnell === 'Favoriten,Cartoon,kostenlos,TV,Disc,bestätigt,Zweitanbieter', kalender)
pruefe('Kalenderfenster: weder „Belegstärke" noch „Bezugsquelle", die Keywords daneben bleiben', !kalender.beleg && !kalender.anbieter && kalender.keyword, kalender)
const datenbank = await gezeigt(h(FilterDetailsFeld, { meta: meta as never, filters: EMPTY_FILTERS, onChange: nichts, showConfidence: true, favoriteCount: 0 }))
pruefe('Datenbankfenster: „Streambar", „Belegstärke" und „Bezugsquelle" bleiben', datenbank.schnell === 'Favoriten,Cartoon,kostenlos,Disc,Streambar' && datenbank.beleg && datenbank.anbieter, datenbank)

if (verletzt) {
  console.error(`\ncheck-filter-ebenen: ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\ncheck-filter-ebenen: alle Zusicherungen grün')
