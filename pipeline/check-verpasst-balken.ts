/**
 * Balken der Karte „Verpasst?“: Die Spur ist in jeder Karte gleich breit, egal wie lang der Text daneben ist (25.12.2026: 5 bis 84 px
 * bei je 100 %). Dafür füllt die Textspalte die Karte, und die Spur steht in eigener Zeile. Die Pixelbreite selbst misst nur ein Browser.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { VerpasstKarte } from '../web/src/components/verpasst/VerpasstKarte.tsx'

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`FEHLER: ${name} ${String(info)}`)
}

const karte = (episodes: number | undefined, erschienen: number): string => {
  const e = { titelId: 1, tage: [{ date: '2026-12-01', name: 'Probe', platform: 'adn' }], anzahl: erschienen, allesGesehen: erschienen, wo: [] }
  const data = { titleById: new Map([[1, { id: 1, titleDe: 'Probe', episodes }]]) }
  return renderToStaticMarkup(h(VerpasstKarte, { e, data, jahr: '2026', oeffne: () => {}, gesehen: () => {} } as never))
}

/** Die Klassen des Elements unmittelbar um die Füllung (`data-anteil`) und das Element davor. */
const spurKlassen = (html: string): string => /class="([^"]*)"><span data-anteil=/.exec(html)?.[1] ?? ''

for (const [name, html] of [['kurzer Bezug („von 12“)', karte(12, 12)], ['langer Bezug („von 1088 erschienenen“)', karte(undefined, 1088)]] as const) {
  const spur = spurKlassen(html).split(' ')
  pruefe(`${name}: die Spur nimmt die ganze Spaltenbreite`, spur.includes('w-full') && !spur.includes('flex-1'), spur.join(' '))
  pruefe(`${name}: Spur und Bezug stehen untereinander`, /<span class="flex flex-col[^"]*" aria-hidden="true"><span class="[^"]*w-full/.test(html), html)
  pruefe(`${name}: die Textspalte füllt die Karte`, /<span class="flex min-w-0 flex-1 flex-col gap-1.5"><b class="line-clamp-2/.test(html), html)
}
if (fehler > 0) process.exit(1)
