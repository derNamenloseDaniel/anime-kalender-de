/**
 * Lücken der Mutationsliste `tools/mutationen/pille-ab-datum.json` (Nacht 09./10.12.2026, N-1): 82 Mutanten überlebten, weil die fünf
 * Tests der Liste die Stellen nicht erreichten. Dieser Test deckt die echten Lücken am echten Aufrufer ab — Zeile der Termin-Pille
 * (Trenner, Fortschritt), Sprachzustand der Wege (Titel und Termine fließen ein), Abzeichen „ab …“ gegen Nur-Untertitel-Wege,
 * Staffelzählung mit Stichtag, Kopf des Kastens (Staffeln, Anbieterspanne) und Abdeckung durch Kaufwege.
 * Feste Uhr, keine Netzabfrage. Aufruf: npx tsx pipeline/check-pille-ab-luecken.ts (läuft in `check:logic`).
 */
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import type { StaffelZeile } from '../shared/staffel-folge.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { TerminZeile } from '../web/src/components/detail/termin-zeile.tsx'
import { alleOhneSprachbeleg } from '../web/src/components/detail/legende-zeilen.ts'
import { pilleAb } from '../web/src/components/detail/pille-unten.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { kastenKopfVon } from '../web/src/components/detail/antwort-kasten-zustand.tsx'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { translate } from '../web/src/lib/i18n.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const t = translate as never
const ohneTags = (html: string) => html.replace(/<[^>]+>/g, '')
const HEUTE = '2026-12-09'
const JETZT = '2026-12-09T11:00:00Z'
const zurueck = festeUhr(JETZT)

const termin = (extra: object = {}, schedule: object = {}): Release =>
  ({
    slug: 'probe-900501',
    titleId: 900501,
    name: 'Probe',
    platform: 'netflix',
    platformUrl: 'https://www.netflix.com/title/1',
    releaseType: 'batch',
    dateMeaning: 'available-from',
    sprache: 'offen',
    schedule: { firstEpisodeDate: '2026-12-10', episodeCount: 12, ...schedule },
    year: 2026,
    sources: ['https://example.org/probe'],
    ...extra,
  }) as unknown as Release

console.log('\nTermin-Zeile: Trenner und Fortschritt einer laufenden Wochenserie')
{
  const wochen = termin({ releaseType: 'weekly', publisher: 'Probe-Verlag' }, { firstEpisodeDate: '2026-11-05', episodeCount: 13 })
  const text = ohneTags(renderToStaticMarkup(createElement(TerminZeile, { release: wochen, today: HEUTE })))
  pruefe('Verlag · Fortschritt · seit: drei Teile mit „ · “ getrennt', text.includes('Probe-Verlag · Fg. 1–5 · seit 05.11.2026'), text)
  const eins = ohneTags(renderToStaticMarkup(createElement(TerminZeile, { release: termin({ releaseType: 'weekly' }, { firstEpisodeDate: '2026-12-03', episodeCount: 13 }), today: HEUTE })))
  pruefe('eine erschienene Folge: „Fg. 1 · seit 03.12.2026“', eins.includes('Fg. 1 · seit 03.12.2026'), eins)
}

console.log('\nLegende: Sprachzustand eines Kaufwegs kommt aus dem Titel')
{
  const URL = 'https://shop.example.org/probe'
  const titel = { id: 900502, streams: [{ platform: 'netflix', url: URL, dub: true }] } as unknown as Title
  const weg = (url: string) => [{ art: 'kauf', plattformen: [], streamWege: [{ shop: 'x', eintraege: [{ url }] }], shops: [] }] as never
  pruefe('Weg mit Adresse eines belegten Streams des Titels: Sprache belegt', alleOhneSprachbeleg(weg(URL), titel, []) === false)
  pruefe('Gegenfall, andere Adresse: ohne Sprachbeleg', alleOhneSprachbeleg(weg('https://shop.example.org/anders'), titel, []) === true)
}

console.log('\nAbzeichen „ab …“ nie an einem Nur-Untertitel-Weg')
{
  const s = { platform: 'netflix', url: 'https://www.netflix.com/title/1', kind: 'stream', zugang: 'abo' } as unknown as StreamLink
  const eingabe = (title: Title, releases: Release[]) => ({ title, s, releases, folgenAngabe: '', today: HEUTE, t })
  const frei = { id: 900501, streams: [s] } as unknown as Title
  pruefe('Gegenfall offen: Abzeichen „ab 10.12.“', pilleAb(eingabe(frei, [termin()]))?.text === 'ab 10.12.', pilleAb(eingabe(frei, [termin()])))
  const angekuendigt = { ...frei, ankuendigung: { platform: 'netflix', synchro: 'angekuendigt' } } as unknown as Title
  pruefe('Ankündigung des Anbieters ohne Synchro (nur Untertitel): kein Abzeichen', pilleAb(eingabe(angekuendigt, [termin()])) === undefined, pilleAb(eingabe(angekuendigt, [termin()])))
  pruefe('Termin nur im Originalton: kein Abzeichen', pilleAb(eingabe(frei, [termin({ sprache: 'omu' })])) === undefined, pilleAb(eingabe(frei, [termin({ sprache: 'omu' })])))
}

console.log('\nAnbieter-Pillen (streamZeilen): Sprachzustand, Beleg und Staffelstichtag kommen am Aufrufer an')
{
  const zeilen = (title: Title, releases: Release[], heute = HEUTE, staffeln?: StaffelZeile[]): string =>
    ohneTags(renderToStaticMarkup(createElement(Fragment, null, ...streamZeilen({
      sortiertNachZugang: sortiereNachZugang({ title }),
      title,
      t,
      today: heute,
      folgenAngabeFuer: () => '',
      dubZeilen: () => [],
      releaseJePlattform: new Map(),
      streamReleases: [],
      releases,
      tvVorbei: [],
      staffeln,
    }))))
  const basis = { platform: 'netflix', url: 'https://www.netflix.com/title/1', kind: 'stream', zugang: 'abo' }
  const titel = (s: object, extra: object = {}) => ({ id: 900503, slug: 'probe', format: 'TV', streams: [{ ...basis, ...s }], watchLinks: [], ...extra }) as unknown as Title
  pruefe('Gegenfall: Weg ohne Urteil zeigt „Sprache offen“', zeilen(titel({}), []).includes('Sprache offen'), zeilen(titel({}), []))
  const omuAnkuendigung = zeilen(titel({}, { ankuendigung: { platform: 'netflix', synchro: 'angekuendigt' } }), [])
  pruefe('Ankündigung ohne Synchro am Anbieter: Nur-Untertitel-Weg ohne Blase', omuAnkuendigung.includes('Netflix') && !omuAnkuendigung.includes('Sprache offen'), omuAnkuendigung)
  const omuTermin = zeilen(titel({}), [termin({ sprache: 'omu', schedule: { firstEpisodeDate: '2026-11-01', episodeCount: 12 } })])
  pruefe('Termin nur im Originalton: Nur-Untertitel-Weg ohne Blase', omuTermin.includes('Netflix') && !omuTermin.includes('Sprache offen'), omuTermin)
  /* Der Hinweis mit dem Datum steht erst beim Antippen im Tooltip; am Aufrufer sichtbar ist nur, was er der Blase mitgibt. */
  const belegVon = (title: Title): unknown => {
    const el = streamZeilen({ sortiertNachZugang: sortiereNachZugang({ title }), title, t, today: HEUTE, folgenAngabeFuer: () => '', dubZeilen: () => [], releaseJePlattform: new Map(), streamReleases: [], releases: [], tvVorbei: [] })[0] as unknown as { props: { status: { props: { beleg: unknown } } } }
    return el.props.status.props.beleg
  }
  const jw = belegVon(titel({ dubQuelle: 'justwatch', dubStand: '2026-11-20' }))
  pruefe('JustWatch-Ton: die Blase bekommt den Stand 2026-11-20', JSON.stringify(jw) === '{"stand":"2026-11-20"}', jw)
  const hand = belegVon(titel({ dub: true, dubBeleg: 'hand@2026-11-12' }))
  pruefe('Handbeleg am Weg: die Blase bekommt den Beleg, keinen Stand', JSON.stringify(hand) === '{"beleg":"hand@2026-11-12"}', hand)
  const gemessen = belegVon(titel({ dub: true, dubQuelle: 'meldung', dubStand: '2026-11-20' }))
  pruefe('Ein dubStand ohne Quelle JustWatch geht nicht an die Blase', JSON.stringify(gemessen) === '{}', gemessen)
  const rtl = { platform: 'rtlplus', url: 'https://plus.rtl.de/probe', kind: 'stream', zugang: 'abo', dub: true, dubRanges: [{ from: 1, to: 136, dub: true }] }
  const s4 = termin({ platform: 'rtlplus', releaseType: 'batch', sprache: undefined }, {firstEpisodeDate: '2026-11-20', firstEpisodeNumber: 137, episodeCount: 1 })
  const grenzen: StaffelZeile[] = [[1, 1, 45], [2, 46, 89], [3, 90, 136], [4, 137]]
  const rtlTitel = titel({ ...rtl }, { id: 900410 })
  const rtlSortiert = { ...rtlTitel, streams: [rtl] } as unknown as Title
  pruefe('Stichtag nach dem Start von Staffel 4: „Staffel 4“ steht da', zeilen(rtlSortiert, [s4], '2026-11-21', grenzen).includes('Staffel 4'), zeilen(rtlSortiert, [s4], '2026-11-21', grenzen))
  const davor = zeilen(rtlSortiert, [s4], '2026-11-19', grenzen)
  pruefe('Stichtag vor dem Start: nur „Staffel 1–3“, Staffel 4 steht noch nicht da', davor.includes('Staffel 1') && !davor.includes('Staffel 4'), davor)
}

console.log('\nKopf des Kastens (kastenKopfVon): Staffelgrenzen und Spanne des Anbieters werden durchgereicht')
{
  const rtlTitel = { id: 900510, slug: 'probe', format: 'TV', jpYear: 2026, streams: [{ platform: 'rtlplus', url: 'https://plus.rtl.de/probe', dub: true }], watchLinks: [] } as unknown as Title
  const grenzen: StaffelZeile[] = [[1, 1, 45], [2, 46, 89], [3, 90, 136], [4, 137]]
  const fertig = (staffeln?: StaffelZeile[]) => kastenKopfVon({ antwort: { art: 'fertig' } as never, title: rtlTitel, today: HEUTE, T: t, releases: [], ohneSprachbeleg: false, folgenZahl: [137, 137, 1], staffeln })
  const ueberschrift = (x: unknown): string => ohneTags(renderToStaticMarkup(createElement(Fragment, null, x as never)))
  pruefe('mit Staffelgrenzen: „Staffel 1–3: 136 Folgen auf Deutsch · Staffel 4: 1 Folge (läuft)“', ueberschrift(fertig(grenzen).haupt) === 'Staffel 1–3: 136 Folgen auf Deutsch · Staffel 4: 1 Folge (läuft)', ueberschrift(fertig(grenzen).haupt))
  pruefe('ohne Staffelgrenzen: „137 Folgen auf Deutsch“', ueberschrift(fertig().haupt) === '137 Folgen auf Deutsch', ueberschrift(fertig().haupt))

  const wochen = termin({ releaseType: 'weekly', slug: 'probe-900510', titleId: 900510 }, { firstEpisodeDate: '2026-11-05', episodeCount: 24 })
  const laeuft = berechneAntwort({ title: rtlTitel, releases: [wochen], today: HEUTE, jetzt: new Date(JETZT) })
  const zaehl = (anbieterSpanne?: { von: number; bis: number }) => ueberschrift(kastenKopfVon({ antwort: laeuft as never, title: rtlTitel, today: HEUTE, T: t, releases: [wochen], ohneSprachbeleg: false, folgenZahl: undefined, staffeln: undefined, anbieterSpanne }).zaehl)
  pruefe('laufend, Teil 2 beim Anbieter (Folge 13–36): „Folge 13–17 von 36 erschienen“', zaehl({ von: 13, bis: 36 }) === 'Folge 13–17 von 36 erschienen', zaehl({ von: 13, bis: 36 }))
  pruefe('laufend ohne Spanne: „5 von 24 Folgen erschienen“', zaehl() === '5 von 24 Folgen erschienen', zaehl())
}

console.log('\nAbdeckung durch einen Kaufweg: die Zählung der belegten Folgen gegen die Gesamtzahl')
{
  /* 12 Folgen laut Liste, ein Kaufweg mit deutschem Bereich 5–16: zwölf Folgen belegt = vollständig, auch wenn 1–4 darin nicht liegen. */
  const kauf = { id: 900511, slug: 'probe', format: 'TV', jpYear: 2026, episodes: 12, hasVoices: true, streams: [], watchLinks: [{ name: 'Shop', url: 'https://shop.example.org/p', kind: 'stream', zugang: 'kauf', dub: true, dubRanges: [{ from: 5, to: 16, dub: true }] }] } as unknown as Title
  const antwort = berechneAntwort({ title: kauf, releases: [], today: HEUTE, jetzt: new Date(JETZT) })
  pruefe('zwölf belegte Folgen bei zwölf insgesamt: „fertig“, nicht „teilweise“', antwort?.art === 'fertig', antwort)
  const kurz = { ...kauf, watchLinks: [{ ...(kauf.watchLinks![0]!), dubRanges: [{ from: 5, to: 15, dub: true }] }] } as unknown as Title
  const kurzAntwort = berechneAntwort({ title: kurz, releases: [], today: HEUTE, jetzt: new Date(JETZT) })
  pruefe('Gegenfall, elf belegte Folgen bei zwölf: „teilweise“', kurzAntwort?.art === 'teilweise', kurzAntwort)
}

zurueck()
if (verletzt) {
  console.error(`\n✖ ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\n✓ Lücken der Mutationsliste „ab …“ geschlossen')
