/**
 * Zusicherung (25.12.2026, Berserk): Ein Weg nennt als „seit“ den Tag des Termins, dessen Folgen er führt (14–25 ab 24.12., nicht
 * Teil 1 vom 01.10.), und trägt „Deutsch Fg. …“, wenn der Bereich nicht als Ganzes deutsch ist.
 * Feste Zeit, eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { dubZeilenVon } from '../web/src/components/detail/dub-zeilen.ts'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { zeilenGruppen } from '../web/src/components/detail/legende-zeilen.ts'
import { gruppeVon } from '../web/src/components/detail/stream-pillen.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { termineDerFolgen } from '../web/src/components/detail/chips-regeln.ts'
import { translate } from '../web/src/lib/i18n.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const weg = (asin: string, rest: Partial<StreamLink>): StreamLink =>
  ({ platform: 'primevideo', url: `https://www.amazon.de/gp/video/detail/${asin}`, zugang: 'abo', kanal: 'aniverse', ...rest }) as StreamLink
const termin = (slug: string, tag: string, von: number | undefined, anzahl: number | undefined): Release =>
  ({ slug, titleId: 900001, platform: 'primevideo', releaseType: 'batch', kanal: 'Aniverse', schedule: { firstEpisodeDate: tag, firstEpisodeNumber: von, episodeCount: anzahl }, sources: ['https://example.org/'] }) as unknown as Release
const titel = (folgen: number, streams: StreamLink[]): Title => ({ id: 900001, titleRomaji: 'X', titleDe: 'X', format: 'TV', episodes: folgen, jpEnd: '1998-03-31', streams }) as unknown as Title

function kasten(title: Title, releases: Release[]): string {
  const jetzt = new Date('2026-12-25T12:00:00Z')
  const heute = '2026-12-25'
  const sortiert = sortiereNachZugang({ title })
  const jePlattform = new Map(releases.map((r) => [r.platform as string, r]))
  const pillen = streamZeilen({
    sortiertNachZugang: sortiert,
    title,
    t: translate,
    today: heute,
    folgenAngabeFuer: folgenAuskunft({ releases, title, t: translate, releaseJePlattform: jePlattform, today: heute, jetzt }),
    dubZeilen: dubZeilenVon({ title, t: translate, releases, today: heute }),
    streamReleases: [],
    releases,
    tvVorbei: [],
  } as unknown as Parameters<typeof streamZeilen>[0])
  const gruppen = new Map(zeilenGruppen(sortiert, title, releases))
  return renderToStaticMarkup(createElement(KastenPillen, { pillen, mitBereichen: true, gruppeVon: (p: unknown) => gruppeVon(gruppen, p as never), T: translate } as never))
}
/** Sichtbarer Text je Option der Sammel-Pille. */
const optionen = (html: string): string[] =>
  html.split('data-option').slice(1).map((o) => o.replace(/<span[^>]*sr-only[^>]*>.*?<\/span>/gs, '').replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ' ').replace(/<[^>]*$/, '').replace(/\s+/g, ' ').trim())

const TERMINE = [termin('teil1', '2026-10-01', 1, 13), termin('teil2', '2026-12-24', 14, 12)]
const spaet = weg('B0SPAET', { dub: true, dubRanges: [{ from: 14, to: 25, dub: true }] })
const berserk = optionen(kasten(titel(25, [weg('B0OFFEN', {}), spaet]), TERMINE))
pruefe('zwei Zeilen: offen und 14–25', berserk.length === 2, berserk)
pruefe('Weg 14–25 nennt den 24.12.', Boolean(berserk[1]?.includes('seit 24.12.2026') && !berserk[1].includes('01.10.')), berserk[1])
pruefe('Weg 14–25 sagt „Deutsch“, weil der Bereich es nicht tut', Boolean(berserk[1]?.includes('Deutsch Fg. 14–25')), berserk[1])
pruefe('Weg ohne Bereiche behält den frühesten Tag', Boolean(berserk[0]?.includes('seit 01.10.2026')), berserk[0])

/* Alle Wege deutsch: der Kopf sagt es, die Zeile nennt nur die Folgen. */
const beide = kasten(titel(25, [weg('B0A', { dub: true, dubRanges: [{ from: 1, to: 13, dub: true }] }), spaet]), TERMINE)
pruefe('alles deutsch: „Fg.“ ohne eigenes „Deutsch“', optionen(beide).length === 2 && optionen(beide).every((o) => !o.includes('Deutsch') && o.includes('Fg.')), optionen(beide))
pruefe('Weg 1–13 nennt den 01.10., Weg 14–25 den 24.12.', Boolean(optionen(beide)[0]?.includes('01.10.2026') && optionen(beide)[1]?.includes('24.12.2026')), optionen(beide))
pruefe('die Zeilen nennen ihre Folgen', Boolean(optionen(beide)[0]?.includes('Fg. 1–13') && optionen(beide)[1]?.includes('Fg. 14–25')), optionen(beide))

/* Ein ganz deutscher Weg neben einem offenen: auch er sagt „Deutsch“ selbst. */
const ganz = optionen(kasten(titel(25, [weg('B0OFFEN', {}), weg('B0GANZ', { dub: true })]), []))
pruefe('ganz deutsch neben offen: „Deutsch“ an der Zeile', ganz.length === 2 && ganz[1]!.includes('Deutsch'), ganz)

/* Der echte Aufrufer reicht die Folgenzahl durch: Der Anbieter zählt durch (ab 13), der Titel hat 12 Folgen. */
const durch = optionen(kasten(titel(12, [weg('B0OFFEN', {}), weg('B0S2', { dub: true, dubRanges: [{ from: 1, to: 12, dub: true }] })]), [termin('s2', '2026-05-03', 13, 12)]))
pruefe('durchgezählte Reihe: die Zeile behält ihr „seit“', Boolean(durch[1]?.includes('seit 03.05.2026')), durch)

const namen = (folgen: number | undefined, von: number, bis: number, termine = TERMINE): string =>
  termineDerFolgen([{ from: von, to: bis, dub: true }], termine, folgen).map((r) => r.slug).join(',')
pruefe('Bereich 1–13 trifft nur Teil 1', namen(25, 1, 13) === 'teil1', namen(25, 1, 13))
pruefe('Folge 13 gehört zu Teil 1', namen(25, 13, 13) === 'teil1', namen(25, 13, 13))
pruefe('Folge 14 gehört zu Teil 2', namen(25, 14, 14) === 'teil2', namen(25, 14, 14))
pruefe('Folge 25 gehört zu Teil 2', namen(25, 25, 25) === 'teil2', namen(25, 25, 25))
pruefe('Folge 26 gehört zu keinem', namen(30, 26, 30) === '', namen(30, 26, 30))
pruefe('ohne Folgennummer ab 1', namen(25, 1, 1, [termin('a', '2026-10-01', undefined, 13)]) === 'a')
pruefe('ohne Folgennummer bis zur Folgenzahl', namen(25, 13, 13, [termin('a', '2026-10-01', undefined, 13)]) === 'a')
pruefe('ohne Folgenzahl nach oben offen', namen(25, 20, 25, [termin('a', '2026-10-01', 14, undefined)]) === 'a')
pruefe('ohne Bereiche alle', termineDerFolgen(undefined, TERMINE).length === 2 && termineDerFolgen([], TERMINE).length === 2)
/* Wistoria Staffel 2: der Anbieter zählt durch (13–24), der Titel 1–12. */
pruefe('durchgezählte Reihe bleibt', namen(12, 1, 12, [termin('s2', '2026-05-03', 13, 12)]) === 's2')
pruefe('Folge genau bei der Folgenzahl ist vergleichbar', namen(12, 1, 11, [termin('l', '2026-05-03', 12, 1)]) === '')
pruefe('ohne Folgenzahl des Titels wird verglichen', namen(undefined, 1, 61, [termin('op', '2026-09-17', 93, 114)]) === '')

if (verletzt) {
  console.error(`check-weg-folgen-seit: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-weg-folgen-seit: in Ordnung')
