/**
 * Zusicherung: `extractInfo` liest die Sprachblöcke der aniSearch-Infobox in beiden Markups — Flaggenbild (`<img class="flag" alt="Deutsch">`) und das seit
 * dem Tiefendurchlauf vom 30.11.2026 gelieferte `<span class="langCode" title="Deutsch">DE</span>`. Ohne den Block fehlt der deutsche Titel (Mängelart titel-de).
 * Fixture: gekürzter Ausschnitt der Seite 4488 (Spice and Wolf) aus dem Archiv, beide Markups.
 *
 * Aufruf: npx tsx pipeline/check-anisearch-sprachbloecke.ts
 */
import { extractInfo } from './fetch-anisearch.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const kopf = '<div class="type"><span class="header">Typ:</span> TV-Serie, 12</div><div class="status"><span class="header">Status:</span> Abgeschlossen</div>'
const nachGruppe = (de: string) =>
  `<div class="status"><span class="header">Status:</span> Abgeschlossen <a href="anime/index/page-1?char=all&dubbed=de" rel="nofollow" class="dubbed dubbed-1"><span class="dubbed-1-text1">Synchronisiert</span></a></div>` +
  `<div class="released"><span class="header">Veröffentlicht:</span> ${de}</div>`

/** Das Markup bis 30.11.2026: Flaggenbild vor dem Titel. */
const alt = (code: string, name: string) => `<img src="https://cdn.anisearch.de/media/country/${code}.webp" class="flag" alt="${name}" title="${name}">&nbsp;&nbsp;`
/** Das Markup seit 30.11.2026: Kürzel im Span, `active` an der gewählten Sprache. */
const neu = (kuerzel: string, name: string, aktiv = false) => `<span class="langCode${aktiv ? ' active' : ''}" title="${name}">${kuerzel}</span>`

function seite(marke: (k: string, code: string, name: string, aktiv?: boolean) => string): string {
  return (
    '<section id="information"><ul><li><div class="title" lang="ja">' + marke('JA', 'ja', 'Japanisch') + '<strong class="f16">Ookami to Koushinryou</strong>' + kopf + '</div></li>' +
    '<li><div class="title" lang="en">' + marke('EN', 'en', 'Englisch') + '<strong class="f16">Spice and Wolf</strong></div>' +
    '<div class="released"><span class="header">Veröffentlicht:</span> 22.12.2009</div></li>' +
    '<li><div class="title" lang="de">' + marke('DE', 'de', 'Deutsch', true) + '<strong class="f16">Gewürze und Wolf</strong></div>' + nachGruppe('05.12.2019') + '</li>' +
    '</ul></section>'
  )
}

for (const [name, marke] of [
  ['Flaggenbild (bis 30.11.2026)', (_k: string, code: string, n: string) => alt(code, n)],
  ['langCode-Span (seit 30.11.2026)', (k: string, _c: string, n: string, a?: boolean) => neu(k, n, a)],
] as const) {
  console.log(`\n${name}:`)
  const info = extractInfo(seite(marke))
  const sprachen = (info?.languages ?? []).map((l) => l.language)
  pruefe('drei Sprachblöcke: Japanisch, Englisch, Deutsch', JSON.stringify(sprachen) === '["Japanisch","Englisch","Deutsch"]', sprachen)
  const de = info?.languages.find((l) => l.language === 'Deutsch')
  pruefe('deutscher Titel „Gewürze und Wolf“', de?.title === 'Gewürze und Wolf', de?.title)
  pruefe('deutsche Fassung synchronisiert, Zeitraum 05.12.2019', de?.dubbed === true && de?.released === '05.12.2019', de)
  const en = info?.languages.find((l) => l.language === 'Englisch')
  pruefe('englischer Block trägt nicht den Zeitraum des deutschen', en?.released === '22.12.2009', en?.released)
  pruefe('Kopf: Folgenzahl 12 aus dem japanischen Block', info?.episodes === 12, info?.episodes)
}

if (verletzt) {
  console.error(`\n${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('\nSprachblöcke: alle Prüfungen bestanden')
