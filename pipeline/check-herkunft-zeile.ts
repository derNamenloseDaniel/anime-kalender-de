/**
 * Zeile „Herkunft“ und Kopfzeile im Panel (26.12.2026, Cartoons): Die Zeile trug bei jedem Land außerhalb Asiens die US-Flagge
 * (-244537 Deutschland, -346408 Mexiko), und die Metazeile endete ohne weitere Titel mit einem losen „·“.
 * Die Flagge gehört zum belegten Land; ein Land ohne Zeichnung bekommt keine.
 *
 * Aufruf: npx tsx pipeline/check-herkunft-zeile.ts
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Title } from '../shared/types.ts'
import { HerkunftZeile } from '../web/src/components/detail/herkunft-zeile.tsx'
import { KopfText } from '../web/src/components/detail/kopf-text.tsx'
import { translate } from '../web/src/lib/i18n.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (mehr: object): Title => ({ id: -900001, titleEn: 'Fixture', format: 'TV', genres: [], streams: [], westlich: true, ...mehr }) as unknown as Title
const t = translate as never
const zeile = (land: string) => renderToStaticMarkup(h(HerkunftZeile, { title: titel({ land }), t }))
/* Das Blau im Sternenfeld gibt es nur in der US-Flagge. */
const US_BLAU = '#3c3b6e'

console.log('\nFlagge zum belegten Land:')
for (const [land, name, farbe] of [['DE', 'Deutschland', '#ffce00'], ['MX', 'Mexiko', '#006847']] as const) {
  const html = zeile(land)
  pruefe(`${name}: eigene Flagge statt der US-Flagge`, html.includes(`data-land="${land}"`) && html.includes(farbe) && !html.includes(US_BLAU) && html.includes(name), html)
}
pruefe('USA: US-Flagge', zeile('US').includes(US_BLAU), zeile('US'))
const unbekannt = zeile('XG')
pruefe('Land ohne Zeichnung: keine Flagge, der Name bleibt', !unbekannt.includes('<svg') && unbekannt.includes('XG'), unbekannt)
pruefe('Südkorea behält die Flagge der Filtergruppe', zeile('KR').includes('#cd2e3a'), zeile('KR'))

console.log('\nMetazeile:')
const kopf = (mehr: object, meta: string) =>
  renderToStaticMarkup(h(KopfText, { title: titel(mehr), name: 'Fixture', unter: '', fsk: undefined, meta, unterzeileKommt: false }))
const sichtbar = (html: string) => /<div class="mt-1 text-t4 text-ak-leise">(.*?)<\/div>/.exec(html)?.[1]?.replace(/<!-- -->/g, '') ?? '?'
const ohne = sichtbar(kopf({}, '25 Min. · DE 2021'))
pruefe('ohne weitere Titel kein Trenner am Ende', ohne === '25 Min. · DE 2021', ohne)
const mit = sichtbar(kopf({ titleNative: 'Fixtura' }, '25 Min.'))
pruefe('mit weiteren Titeln steht der Trenner davor', mit.startsWith('25 Min. · <button'), mit)
const leer = sichtbar(kopf({ titleNative: 'Fixtura' }, ''))
pruefe('ohne Metaangaben kein Trenner am Anfang', leer.startsWith('<button'), leer)

/* Ein Name aus einem Wort („Grotesqqque“) war bei 320 px mit Rollbalken rechts abgeschnitten (N117). Gemessen im Browser, hier nur die Klasse. */
const ueberschrift = /<h2 class="([^"]*)"/.exec(kopf({}, ''))?.[1]?.split(' ') ?? []
pruefe('die Überschrift bricht ein langes Wort um, statt es abzuschneiden', ueberschrift.includes('break-words') && ueberschrift.includes('line-clamp-2'), ueberschrift)

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
