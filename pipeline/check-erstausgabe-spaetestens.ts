/**
 * „Auf Deutsch seit“ nimmt weder den Tag einer Disc nach belegtem Stream noch das japanische Sendedatum (Issue 8049 D). Ohne Netz.
 *
 *   npx tsx pipeline/check-erstausgabe-spaetestens.ts
 */
import assert from 'node:assert/strict'
import type { Release, Title } from '../shared/types.ts'
import { deSeitZeile } from '../web/src/components/detail/antwort-kopf.tsx'
import { deSeitQuelleSchluessel, erstausgabeAlsNeuigkeit } from '../web/src/components/detail/antwort-regeln.ts'
import { setzeSpaetestensSeit, type Pruefung } from './bau/erstausgabe-spaetestens.ts'
import { uebernehmeAnisearchErstausgabe } from './bau/09-5-0-erstausgabe.ts'
import { deutscheAngabe } from './bau/saison-deutsch.ts'
import { neuJahre } from './lib/news-neu-zeile.ts'
import { roheHandbelege } from './lib/dub-confirmed.ts'

const DISC = '2026-09-04'
const titel = (o: Record<string, unknown> = {}): Title =>
  ({
    id: 900001,
    deErstausgabe: { von: DISC, publisher: 'Kazé Deutschland', synchro: true },
    streams: [{ platform: 'crunchyroll', url: 'x', dub: true }],
    ...o,
  }) as unknown as Title
const ja = (o: Partial<Pruefung> = {}): Pruefung => ({ anilistId: 900001, platform: 'crunchyroll', dub: true, checkedAt: '2026-08-12', ...o })
const nach = (t: Title, p: Pruefung[]) => (setzeSpaetestensSeit([t], p), t.deErstausgabe)
const unveraendert = { von: DISC, publisher: 'Kazé Deutschland', synchro: true }
const spaetestens = (von: string) => ({ von, spaetestens: true, quelle: 'beleg', synchro: true })

let fehler = 0
function fall(name: string, ist: () => unknown, soll: unknown): void {
  try {
    assert.deepEqual(ist(), soll)
    console.log(`ok   ${name}`)
  } catch (e) {
    fehler++
    console.log(`FEHL ${name}: ${(e as Error).message}`)
  }
}

fall('Handprüfung vor der Disc: „spätestens“, der Verlag der Disc entfällt', () => nach(titel(), [ja()]), spaetestens('2026-08-12'))
fall('der früheste Beleg gilt', () => nach(titel(), [ja({ checkedAt: '2026-09-01' }), ja({ checkedAt: new Date('2026-08-01') })]), spaetestens('2026-08-01'))
fall('Katalogbeleg am Weg zählt auch', () => nach(titel({ streams: [{ platform: 'crunchyroll', dub: true, dubBeleg: 'katalog@2026-08-20' }] }), []), spaetestens('2026-08-20'))
fall('die Marke „Teil“ bleibt', () => nach(titel({ deErstausgabe: { von: DISC, teil: true } }), [ja()]), { von: '2026-08-12', spaetestens: true, quelle: 'beleg', teil: true })
fall('Beleg am selben Tag: kein Widerspruch', () => nach(titel(), [ja({ checkedAt: DISC })]), unveraendert)
fall('Beleg erst nach der Disc: unverändert', () => nach(titel(), [ja({ checkedAt: '2026-10-01' })]), unveraendert)
fall('ein Nein ist kein Beleg', () => nach(titel(), [ja({ dub: false })]), unveraendert)
fall('Prüfung eines anderen Titels', () => nach(titel(), [ja({ anilistId: 900002 })]), unveraendert)
fall('Prüfung eines Anbieters ohne deutschen Weg', () => nach(titel(), [ja({ platform: 'netflix' })]), unveraendert)
fall('der Weg ohne Deutsch zählt nicht', () => nach(titel({ streams: [{ platform: 'crunchyroll', dub: false, dubBeleg: 'hand@2026-08-12' }] }), [ja()]), unveraendert)
fall('ein abgeleitetes Ja zählt nicht', () => nach(titel({ streams: [{ platform: 'crunchyroll', dub: true, dubAbgeleitet: true }] }), [ja()]), unveraendert)
fall('ein Zeitraum ohne Tag bleibt', () => nach(titel({ deErstausgabe: { zeitraum: '2027' } }), [ja()]), { zeitraum: '2027' })
fall('ohne Prüftag zählt nichts', () => nach(titel(), [ja({ checkedAt: undefined })]), unveraendert)

/* Der echte Fall: I’m Standing on a Million Lives mit den echten Handbelegen. */
fall('116242 mit den Belegen aus dem Repo: spätestens seit 12.08.2026', () => nach(titel({ id: 116242 }), roheHandbelege()), spaetestens('2026-08-12'))

/* Akashic Records: aniSearch führt am deutschen Block das japanische Datum 04.04.2017. */
const akashic = titel({ id: 21700, format: 'TV', jpYear: 2017, deErstausgabe: undefined })
uebernehmeAnisearchErstausgabe({ releases: [] as Release[], titles: new Map([[21700, akashic]]) })
fall('21700: das japanische Sendedatum ist kein deutscher Tag', () => akashic.deErstausgabe, { publisher: 'Hardball Films', synchro: true })

const s = titel({ deErstausgabe: spaetestens('2026-08-12') })
const T = (k: string, v?: Record<string, string | number>) => `${k} ${v?.datum ?? ''}`
fall('Kasten: „spätestens seit“', () => deSeitZeile(s, T), 'antwort.deSpaetestens 12.08.2026')
fall('Tooltip nennt die eigene Prüfung', () => deSeitQuelleSchluessel(s.deErstausgabe!.quelle), 'antwort.deSeitBeleg')
fall('keine Neuigkeit aus „spätestens“', () => [erstausgabeAlsNeuigkeit(s, '2026-12-24'), erstausgabeAlsNeuigkeit(titel(), '2026-12-24')], [false, true])
fall('Saison-Datei nennt keinen Beginn daraus', () => [deutscheAngabe(s, []).deVon, deutscheAngabe(titel(), []).deVon], [undefined, DISC])
fall('„endlich im Stream“ rechnet nicht damit', () => [neuJahre({ jpYear: 2010, ...s }, '2027-01-01').discSeitText, neuJahre({ jpYear: 2010, ...titel() }, '2027-01-01').discSeitText !== undefined], [undefined, true])

console.log(fehler ? `${fehler} Fälle rot` : 'Erstausgabe „spätestens seit“: alle Fälle grün')
process.exit(fehler ? 1 : 0)
