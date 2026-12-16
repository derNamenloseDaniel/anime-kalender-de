/**
 * Wächter: Die Joyn-Pille warnt vor Folgen, die bald herausfallen („Folge 1 nur noch bis 04.12.“), gerechnet gegen `jetzt`
 * (Yaiba, Joyn-Seite 01.12.2026: Folge 1 „Noch 3 Tage“, 2 „4“, 3 „7“; 04.12.2026: Folge 1 „Noch bis 23:59“). Fixtures und feste Uhr, kein Datensatz.
 * Aufruf: npx tsx pipeline/check-joyn-ablauf.ts
 */
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FolgenFenster, Title } from '../shared/types.ts'
import { joynAblauf } from '../web/src/lib/joyn.ts'
import { TEXTE_ZEILEN } from '../web/src/lib/i18n-zeilen.ts'
import { joynAblaufZeile } from '../web/src/components/detail/joyn-ablauf.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const f = (nr: number, ab: string, ende: string, geschaetzt?: true): FolgenFenster => ({ nr, ab, ende, ...(geschaetzt ? { geschaetzt } : {}) })
/* Die ersten vier Folgen der Yaiba-Seite (Beginn 18:50 + 25 min, Ende = Sendetag + 29, 23:59) und Folge 7 nach dem Wochenende. */
const YAIBA = [
  f(1, '2026-11-05T18:50', '2026-12-04T23:59'),
  f(2, '2026-11-06T18:50', '2026-12-05T23:59'),
  f(3, '2026-11-09T18:50', '2026-12-08T23:59'),
  f(4, '2026-11-10T18:50', '2026-12-09T23:59'),
]
const a = (fenster: FolgenFenster[] | undefined, jetzt: string) => joynAblauf(fenster, jetzt)

console.log('\nWelche Folgen laufen als Nächste aus:')
pruefe('01.12.: Folge 1 bis 04.12.', JSON.stringify(a(YAIBA, '2026-12-01T19:00')) === JSON.stringify({ bereich: '1', bis: '04.12.', mehrere: false }), a(YAIBA, '2026-12-01T19:00'))
pruefe('04.12. 23:58: Folge 1 läuft heute 23:59 aus', a(YAIBA, '2026-12-04T23:58')?.bis === 'heute 23:59' && a(YAIBA, '2026-12-04T23:58')?.bereich === '1', a(YAIBA, '2026-12-04T23:58'))
pruefe('04.12. 23:59: Folge 1 ist weg, Folge 2 ist die nächste', a(YAIBA, '2026-12-04T23:59')?.bereich === '2' && a(YAIBA, '2026-12-04T23:59')?.bis === '05.12. (morgen)', a(YAIBA, '2026-12-04T23:59'))
pruefe('03.12.: Folge 1 endet morgen → „04.12. (morgen)“', a(YAIBA, '2026-12-03T12:00')?.bis === '04.12. (morgen)', a(YAIBA, '2026-12-03T12:00'))
pruefe('02.12.: Folge 1 endet übermorgen → „04.12. (übermorgen)“', a(YAIBA, '2026-12-02T12:00')?.bis === '04.12. (übermorgen)', a(YAIBA, '2026-12-02T12:00'))
pruefe('01.12.: drei Tage → nur das Datum', a(YAIBA, '2026-12-01T12:00')?.bis === '04.12.', a(YAIBA, '2026-12-01T12:00'))
pruefe('Jahreswechsel: 31.12. → 01.01. (morgen)', a([f(20, '2026-12-04T18:50', '2027-01-01T23:59')], '2026-12-31T12:00')?.bis === '01.01. (morgen)', a([f(20, '2026-12-04T18:50', '2027-01-01T23:59')], '2026-12-31T12:00'))
pruefe('Jahreswechsel: 31.12. → 02.01. (übermorgen)', a([f(20, '2026-12-04T18:50', '2027-01-02T23:59')], '2026-12-31T12:00')?.bis === '02.01. (übermorgen)', a([f(20, '2026-12-04T18:50', '2027-01-02T23:59')], '2026-12-31T12:00'))
pruefe('05.12. 00:00: Folge 2, Ende morgen heißt „heute“ erst am Tag selbst', a(YAIBA, '2026-12-05T00:00')?.bis === 'heute 23:59', a(YAIBA, '2026-12-05T00:00'))
pruefe('Folge 3 läuft erst in 7 Tagen aus: noch keine Warnung am 30.11. für sie, aber Folge 1 (4 Tage)', a(YAIBA, '2026-11-30T12:00')?.bereich === '1', a(YAIBA, '2026-11-30T12:00'))
pruefe('genau 7 Tage vorher (27.11. → 04.12.): Warnung', a(YAIBA, '2026-11-27T12:00')?.bis === '04.12.', a(YAIBA, '2026-11-27T12:00'))
pruefe('8 Tage vorher (26.11.): keine Warnung', a(YAIBA, '2026-11-26T12:00') === undefined, a(YAIBA, '2026-11-26T12:00'))
pruefe('zwei Folgen mit gleichem Endtag: „1–2“, mehrere', JSON.stringify(a([f(1, '2026-11-05T18:50', '2026-12-04T23:59'), f(2, '2026-11-05T19:20', '2026-12-04T23:59'), f(3, '2026-11-06T18:50', '2026-12-05T23:59')], '2026-12-01T19:00')) === JSON.stringify({ bereich: '1–2', bis: '04.12.', mehrere: true }))
pruefe('Ende heute mit Uhrzeit (20er-Fenster): „heute 17:30“', a([f(108, '2026-09-03T17:30', '2026-09-22T17:30')], '2026-09-22T12:00')?.bis === 'heute 17:30', a([f(108, '2026-09-03T17:30', '2026-09-22T17:30')], '2026-09-22T12:00'))
pruefe('Jahreswechsel: 30.12. → Ende 02.01.', a([f(20, '2026-12-04T18:50', '2027-01-02T23:59')], '2026-12-30T12:00')?.bis === '02.01.', a([f(20, '2026-12-04T18:50', '2027-01-02T23:59')], '2026-12-30T12:00'))
pruefe('noch nicht online (ab liegt vor jetzt): keine Warnung', a([f(1, '2026-12-03T18:50', '2026-12-04T23:59')], '2026-12-01T19:00') === undefined)
pruefe('geschätztes Fenster (obere Grenze): keine Warnung', a([f(1, '2026-11-01T00:00', '2026-12-04T23:59', true)], '2026-12-01T19:00') === undefined)
pruefe('geschätztes zählt nicht, das belegte danach schon', a([f(1, '2026-11-01T00:00', '2026-12-02T23:59', true), f(2, '2026-11-05T18:50', '2026-12-04T23:59')], '2026-12-01T19:00')?.bereich === '2')
pruefe('leeres und fehlendes Fenster: keine Warnung', a([], '2026-12-01T19:00') === undefined && a(undefined, '2026-12-01T19:00') === undefined)
pruefe('alles abgelaufen: keine Warnung', a(YAIBA, '2026-12-20T12:00') === undefined)

console.log('\nDie Pille im Panel:')
const t = ((k: keyof typeof TEXTE_ZEILEN, p?: Record<string, string>) => String(TEXTE_ZEILEN[k] ?? k).replace(/\{(\w+)\}/g, (_m, n) => p?.[n] ?? '')) as never
const title = { id: 900001, slug: 'x', format: 'TV', episodes: 24, streams: [], watchLinks: [] } as unknown as Title
function pille(platform: string, fenster: FolgenFenster[], jetzt: string): string {
  const s = { platform, url: `https://x.test/${platform}`, dub: true, zugang: 'kostenlos', fenster }
  const zeilen = streamZeilen({
    sortiertNachZugang: [{ plattformen: [s], streamWege: [] }] as never,
    title,
    t,
    today: jetzt.slice(0, 10),
    folgenAngabeFuer: () => 'Fg. 1–20',
    dubZeilen: () => [],
    releaseJePlattform: new Map(),
    streamReleases: [],
    releases: [],
    tvVorbei: [],
    jetzt,
  })
  return renderToStaticMarkup(createElement(Fragment, null, ...zeilen))
}
const joyn = pille('joyn', YAIBA, '2026-12-01T19:00')
pruefe('Joyn-Pille nennt „Folge 1 nur noch bis 04.12.“ ohne ≈', joyn.includes('data-joyn-ablauf') && joyn.includes('Folge 1 nur noch bis 04.12.'), joyn.slice(0, 400))
pruefe('die Folgenangabe bleibt daneben stehen (nicht doppelt ersetzt)', joyn.includes('Fg. 1–20'), joyn.slice(0, 400))
const tooltip = joynAblaufZeile({ platform: 'joyn', fenster: YAIBA }, t, '2026-12-01T19:00')?.titel ?? ''
pruefe('Tooltip nennt beide Regeln: Folge +20 und spätestens der 29. Tag', tooltip.includes('20 Nummern') && tooltip.includes('29. Tag'), tooltip)
/* Dragon Ball Super, Messpunkt 22.09.2026: 108 fällt mit dem Sendeende von 128 heraus (17:30), lange vor dem 29. Tag. */
const DBS = [f(108, '2026-09-03T17:30', '2026-09-22T17:30'), f(109, '2026-09-04T17:30', '2026-09-23T17:30')]
pruefe('+20-Fall (DBS): Pille nennt das Sendeende von Folge +20, nicht den 29. Tag', pille('joyn', DBS, '2026-09-22T12:00').includes('Folge 108 nur noch bis heute 17:30'), pille('joyn', DBS, '2026-09-22T12:00').slice(0, 400))
pruefe('+20-Fall (DBS): ab 17:30 ist 109 dran', pille('joyn', DBS, '2026-09-22T17:30').includes('Folge 109 nur noch bis 23.09. (morgen)'), pille('joyn', DBS, '2026-09-22T17:30').slice(0, 400))
pruefe('Zeile ohne Joyn-Plattform: leer', joynAblaufZeile({ platform: 'netflix', fenster: YAIBA }, t, '2026-12-01T19:00') === undefined)
pruefe('Folgen-Mehrzahl in der Pille', pille('joyn', [f(1, '2026-11-05T18:50', '2026-12-04T23:59'), f(2, '2026-11-05T19:20', '2026-12-04T23:59')], '2026-12-01T19:00').includes('Folgen 1–2 nur noch bis 04.12.'))
pruefe('am 05.12. 00:00 steht Folge 2 da, nicht mehr Folge 1', pille('joyn', YAIBA, '2026-12-05T00:00').includes('Folge 2 nur noch bis heute 23:59'))
pruefe('anderer Anbieter mit Fenster: keine Warnung', !pille('netflix', YAIBA, '2026-12-01T19:00').includes('data-joyn-ablauf'))
pruefe('Joyn ohne ablaufende Folge: keine Warnung', !pille('joyn', YAIBA, '2026-11-20T19:00').includes('data-joyn-ablauf'))

if (verletzt) {
  console.error(`\n${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('check-joyn-ablauf: ok')
