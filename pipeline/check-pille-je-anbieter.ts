/**
 * Zusicherung (Daniel, 22.12.2026, Berserk): je Bereich (Abo, Kauf/Leihe) steht **eine** Pille pro Anbieter, darin die Optionen.
 * - Abo: „Aniverse-Kanal“, Folgen 1–13 (nicht 25) und 14–25 ab 24.12.; nur diese Option trägt den Kalenderknopf.
 * - Kauf/Leihe: 1–13 und 14–25, ohne Kanal und ohne Kalenderknopf.
 * - Den Kanal bekommt ein Weg nur aus Handterminen, die eindeutig zu ihm gehören.
 * Feste Zeit, keine Uhr, eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { dubZeilenVon } from '../web/src/components/detail/dub-zeilen.ts'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { zeilenGruppen } from '../web/src/components/detail/legende-zeilen.ts'
import { gruppeVon } from '../web/src/components/detail/stream-pillen.ts'
import { titelMitTerminBereichen } from '../web/src/components/detail/stream-bereiche.ts'
import { ohneGleicheWege } from '../web/src/components/detail/gleiche-wege.ts'
import { termineDesWegs, termineOhneWeg } from '../web/src/components/detail/weg-termine.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import { kanalAusHandtermin } from './bau/kanal-aus-handtermin.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const seite = (asin: string): string => `https://www.amazon.de/gp/video/detail/${asin}`
const weg = (asin: string, rest: Partial<StreamLink>): StreamLink =>
  ({
    platform: 'primevideo',
    url: seite(asin),
    dub: true,
    zugang: 'abo',
    ...rest,
  }) as StreamLink
const termin = (slug: string, tag: string, von: number, anzahl: number, rest: Partial<Release> = {}): Release =>
  ({
    slug,
    titleId: 33,
    platform: 'primevideo',
    releaseType: 'batch',
    kanal: 'Aniverse',
    schedule: {
      firstEpisodeDate: tag,
      firstEpisodeNumber: von,
      episodeCount: anzahl,
    },
    sources: ['https://example.org/'],
    ...rest,
  }) as unknown as Release

const TERMINE = [termin('berserk-teil1', '2026-10-01', 1, 13), termin('berserk-teil2', '2026-12-24', 14, 12)]
const berserk = (): Title =>
  ({
    id: 33,
    titleRomaji: 'Berserk',
    titleDe: 'Berserk',
    format: 'TV',
    episodes: 25,
    streams: [
      weg('B0ABO', {}),
      weg('B0KAUF1', { zugang: 'kauf', dubRanges: [{ from: 1, to: 13, dub: true }] }),
      weg('B0KAUF2', { zugang: 'kauf', dubRanges: [{ from: 14, to: 25, dub: true }] }),
    ],
  }) as unknown as Title

function kasten(roh: Title, releases: Release[], jetzt: Date): string {
  const heute = jetzt.toISOString().slice(0, 10)
  const title = titelMitTerminBereichen(roh, releases, jetzt)!
  const sortiert = sortiereNachZugang({ title })
  const jePlattform = new Map(releases.map((r) => [r.platform as string, r]))
  const auskunft = folgenAuskunft({
    releases,
    title,
    t: translate,
    releaseJePlattform: jePlattform,
    today: heute,
    jetzt,
  })
  const pillen = streamZeilen({
    sortiertNachZugang: sortiert,
    title,
    t: translate,
    today: heute,
    folgenAngabeFuer: auskunft,
    dubZeilen: dubZeilenVon({ title, t: translate, releases, today: heute }),
    streamReleases: [],
    releases,
    tvVorbei: [],
  } as unknown as Parameters<typeof streamZeilen>[0])
  const gruppen = new Map(zeilenGruppen(sortiert, title, releases))
  return renderToStaticMarkup(createElement(KastenPillen, { pillen, mitBereichen: true, gruppeVon: (p: unknown) => gruppeVon(gruppen, p as never), T: translate } as never))
}

/** Jede Sammel-Pille als Liste ihrer Optionen (sichtbarer Text, Kalenderknopf als „[K]“); davor der Kopf. */
function sammelPillen(html: string): { kopf: string; optionen: string[] }[] {
  const text = (h: string): string => h.replace(/<button[^>]*>.*?<\/button>/gs, ' [K] ').replace(/<span[^>]*sr-only[^>]*>.*?<\/span>/gs, '').replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ' ').replace(/<[^>]*$/, '').replace(/\s+/g, ' ').trim()
  return html.split('data-sammel-pille').slice(1).map((teil) => {
    const [kopf, ...optionen] = teil.split('data-option')
    return { kopf: text(kopf!), optionen: optionen.map(text) }
  })
}

const heute = new Date('2026-12-22T12:00:00Z')
const mitKanal = berserk()
pruefe('Handtermine geben dem einzigen Abo-Weg den Kanal', kanalAusHandtermin([mitKanal], TERMINE).length === 1 && mitKanal.streams![0]!.kanal === 'Aniverse', mitKanal.streams![0])
pruefe('Kauf-Wege bekommen keinen Kanal', !mitKanal.streams!.slice(1).some((s) => s.kanal))

const [abo, kauf, ...mehr] = sammelPillen(kasten(mitKanal, TERMINE, heute))
pruefe('genau eine Prime-Pille je Bereich', Boolean(abo && kauf) && mehr.length === 0, mehr)
pruefe('Abo: jede Zeile nennt den Aniverse-Kanal, keine „In Prime enthalten“', Boolean(abo?.optionen.length && abo.optionen.every((o) => o.startsWith('Aniverse-Kanal')) && !JSON.stringify(abo).includes('In Prime')), abo)
pruefe('Abo: zwei Optionen', abo?.optionen.length === 2, abo?.optionen)
pruefe('Abo Option 1: Folgen 1–13, kein Kalenderknopf', Boolean(abo?.optionen[0]?.includes('1–13') && !abo.optionen[0].includes('[K]')), abo?.optionen[0])
pruefe('Abo Option 2: Folgen 14–25 ab 24.12. mit Kalenderknopf', Boolean(/14–25.*24\.12\..*\[K\]/.test(abo?.optionen[1] ?? '')), abo?.optionen[1])
pruefe('Abo nennt nirgends 25 Folgen als erhältlich', !abo?.optionen.some((o) => /(^|[^–\d])25 Fg/.test(o)), abo?.optionen)
pruefe('Kauf: 1–13 und 14–25', kauf?.optionen.length === 2 && kauf.optionen[0]!.includes('1–13') && kauf.optionen[1]!.includes('14–25'), kauf?.optionen)
pruefe('Kauf: kein Kanal, kein Kalenderknopf', !JSON.stringify(kauf).includes('Aniverse') && !JSON.stringify(kauf).includes('[K]'), kauf)

const danach = kasten(mitKanal, TERMINE, new Date('2026-12-25T12:00:00Z'))
pruefe('ab dem 24.12. steht nichts mehr aus: kein Kalenderknopf', !danach.includes('<button'))
pruefe('ab dem 24.12. ist das Abo eine einzelne Pille mit Aniverse-Kanal', sammelPillen(danach).length === 1 && danach.includes('Aniverse'))

const bereiche = (jetzt: string): unknown => titelMitTerminBereichen(mitKanal, TERMINE, new Date(jetzt))!.streams![0]!.dubRanges
pruefe('vor dem 24.12. gilt für den Abo-Weg nur 1–13', JSON.stringify(bereiche('2026-12-22T12:00:00Z')) === JSON.stringify([{ from: 1, to: 13, dub: true }]), bereiche('2026-12-22T12:00:00Z'))
pruefe('ab dem 24.12. fällt die Einschränkung weg', bereiche('2026-12-25T12:00:00Z') === undefined, bereiche('2026-12-25T12:00:00Z'))

/* Dieselbe Seite, verschiedene Folgen: ein Link, zwei Zeilen; gleiche Folgen: die kompakte Pille mit allen Zugängen. */
const linksIn = (html: string): number => html.split('<a href="').length - 1
const gleicheSeite = (bis: number): string =>
  kasten({ ...berserk(), streams: [weg('B0ABO', { kanal: 'Aniverse', dubRanges: [{ from: 1, to: 13, dub: true }] }), weg('B0ABO', { imPrimeAbo: true, dubRanges: [{ from: 1, to: bis, dub: true }] })] } as Title, [], heute)
const zweiZeilen = sammelPillen(gleicheSeite(6))[0]
pruefe('gleiche Seite, verschiedene Folgen: ein Link, zwei Zeilen', linksIn(gleicheSeite(6)) === 1 && Boolean(zweiZeilen?.optionen[0]?.includes('Aniverse-Kanal') && zweiZeilen.optionen[1]?.includes('In Prime enthalten') && zweiZeilen.optionen[1].includes('1–6')), zweiZeilen)
pruefe('gleiche Seite, gleiche Folgen: eine kompakte Pille nennt beide Zugänge', linksIn(gleicheSeite(13)) === 1 && !gleicheSeite(13).includes('data-sammel-pille') && gleicheSeite(13).includes('In Prime enthalten') && gleicheSeite(13).includes('Aniverse-Kanal'))

const einzeln = { ...berserk(), streams: [weg('B0ABO', {})] } as Title
pruefe('ein einzelner Weg bleibt die kompakte Pille', !kasten(einzeln, [], heute).includes('data-sammel-pille'))

const kaufWeg = berserk().streams![1]!
pruefe('ein Kanal-Termin gehört nie zum Kauf-Weg, auch auf derselben Seite', termineDesWegs(kaufWeg, [termin('x', '2026-12-24', 14, 12, { platformUrl: kaufWeg.url })]).length === 0)

const imAbo = weg('B0PAN', {})
const kanalKommt = termin('peter-pan-aniverse', '2026-12-24', 1, 41)
const eigene = (termine: Release[], wege: StreamLink[], tag: string): number => termineOhneWeg(termine, wege, tag).length
pruefe('kommender Kanal-Termin neben dem Prime-Abo bekommt eine eigene Angabe', eigene([kanalKommt], [imAbo], '2026-12-22') === 1)
pruefe('erschienener Kanal-Termin ohne eigenen Weg bekommt keine', eigene([kanalKommt], [imAbo], '2027-01-05') === 0)
pruefe('Termin, der zum Weg gehört, steht nicht doppelt', eigene([kanalKommt], [weg('B0PAN', { kanal: 'Aniverse' })], '2026-12-22') === 0)
pruefe('Termin ohne Weg bei dem Anbieter bleibt', eigene([kanalKommt], [], '2027-01-05') === 1)

const alle167 = { dubRanges: [{ from: 1, to: 167, dub: true }] }
const bleiben = (...wege: StreamLink[]): string => ohneGleicheWege(wege, 167).map((s) => s.url.slice(-2)).join(',')
pruefe('„Fg. 1–167“ und „167 Fg.“ sind ein Weg, der belegte bleibt', bleiben(weg('A1', { ...alle167, dubAbgeleitet: 'kanal-erbt' }), weg('A2', {})) === 'A2')
pruefe('gleicher Beleg: der erste bleibt', bleiben(weg('A1', {}), weg('A2', alle167)) === 'A1')
pruefe('verschiedene Kanäle bleiben beide', bleiben(weg('A1', {}), weg('A2', { kanal: 'Aniverse' })) === 'A1,A2')
pruefe('verschiedene Folgen bleiben beide', bleiben(weg('A1', { dubRanges: [{ from: 1, to: 49, dub: true }] }), weg('A2', {})) === 'A1,A2')
pruefe('Lücke in der Mitte ist nicht „alle Folgen“', bleiben(weg('A1', { dubRanges: [{ from: 1, to: 9, dub: true }, { from: 12, to: 167, dub: true }] }), weg('A2', {})) === 'A1,A2')

function ohneSetzen(releases: Release[]): boolean {
  const t = berserk()
  return kanalAusHandtermin([t], releases).length === 0 && !t.streams![0]!.kanal
}
pruefe('automatischer Termin setzt keinen Kanal', ohneSetzen([termin('auto-33-primevideo', '2026-10-01', 1, 13)]))
pruefe('Termin auf einer anderen Prime-Seite setzt keinen Kanal', ohneSetzen([termin('a', '2026-10-01', 1, 13, { platformUrl: seite('B0ANDERE') })]))
pruefe('zwei verschiedene Kanäle setzen keinen Kanal', ohneSetzen([TERMINE[0]!, termin('b', '2026-12-24', 14, 12, { kanal: 'Crunchyroll' })]))

if (verletzt) {
  console.error(`check-pille-je-anbieter: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-pille-je-anbieter: in Ordnung')
