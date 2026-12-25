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
import { ergaenzeErstausgabeAusWikiUndHand, uebernehmeAnisearchErstausgabe } from './bau/09-5-0-erstausgabe.ts'
import { deutscheAngabe } from './bau/saison-deutsch.ts'
import { neuJahre } from './lib/news-neu-zeile.ts'
import { roheHandbelege } from './lib/dub-confirmed.ts'
import { datumFehler, echterStartGehtVor, handErstausgabe, ladeErstausgabeVonHand, type ErstausgabeVonHand } from './lib/erstausgabe-von-hand.ts'
import { istErstausgabe } from './bau/erstausgabe-markieren.ts'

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
/* Den Disc-Tag hat die Übernahme schon gestrichen (`entfalleneDiscTage`). */
const gestrichen = (tag: string, o: Record<string, unknown> = { deErstausgabe: { synchro: true } }, p = [ja()]) => {
  const t = titel(o)
  setzeSpaetestensSeit([t], p, new Map([[900001, tag]]))
  return t.deErstausgabe
}
fall('gestrichener Disc-Tag, Beleg davor: „spätestens“', () => gestrichen(DISC), spaetestens('2026-08-12'))
fall('gestrichener Disc-Tag am Tag des Belegs: nichts', () => gestrichen('2026-08-12'), { synchro: true })
fall('gestrichener Disc-Tag in der Zukunft: nichts', () => gestrichen('2999-01-01'), { synchro: true })
fall('ein eigener Tag geht dem gestrichenen vor', () => gestrichen(DISC, { deErstausgabe: { von: '2026-08-01', synchro: true } }), { von: '2026-08-01', synchro: true })
fall('ein Zeitraum geht dem gestrichenen Tag vor', () => gestrichen(DISC, { deErstausgabe: { zeitraum: '1986' } }), { zeitraum: '1986' })
fall('ohne Erstausgabe entsteht keine', () => gestrichen(DISC, { deErstausgabe: undefined }), undefined)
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

/* `spaetestens: true` in der Handdatei (25.12.2026): dieselbe Form wie der automatische Beleg. */
const hand: ErstausgabeVonHand = { anilistId: 131681, von: '2022-04-27', spaetestens: true, sources: ['https://x.invalid/a'] }
const alsHand = spaetestens('2022-04-27') as Title['deErstausgabe']
fall('Handeintrag: „spätestens“ mit Synchro und Quelle „beleg“', () => handErstausgabe(hand, titel()), alsHand)
fall('Handeintrag ohne „spätestens“ bleibt ein Starttag', () => handErstausgabe({ ...hand, spaetestens: undefined }, titel()), { von: '2022-04-27', synchro: true })
fall('Prüfung: gültig, zwei Einträge', () => datumFehler([hand, { ...hand, anilistId: 2 }]).length, 0)
fall('Prüfung: mit Verlag, mit Zeitraum statt Tag und mit „false“ je ein Fehler', () => [{ publisher: 'VOX' }, { von: undefined, zeitraum: '2022' }, { spaetestens: false }].map((o) => datumFehler([{ ...hand, ...o } as unknown as ErstausgabeVonHand]).length), [1, 1, 1])

/* Der echte Bauschritt mit den echten Einträgen: ein echter Start bis zum Prüftag bleibt, alles andere weicht. */
const bau = (erst: Title['deErstausgabe']) => {
  const t = titel({ id: 131681, deErstausgabe: erst })
  ergaenzeErstausgabeAusWikiUndHand({ titles: new Map([[131681, t]]) })
  return t.deErstausgabe
}
fall('späterer Disc-Tag weicht', () => bau({ von: '2023-03-24', synchro: true, publisher: 'Kazé' }), alsHand)
fall('ohne Angabe gilt der Handeintrag', () => bau(undefined), alsHand)
fall('früherer echter Start bleibt', () => bau({ von: '2022-01-09', synchro: true }), { von: '2022-01-09', synchro: true })
fall('echter Start am selben Tag bleibt', () => bau({ von: '2022-04-27', synchro: true }), { von: '2022-04-27', synchro: true })
fall('früherer Wikipedia-Tag bleibt', () => bau({ von: '2022-01-09', quelle: 'wikipedia' }), { von: '2022-01-09', quelle: 'wikipedia' })
fall('früherer Tag ohne Synchro-Marke (OmU möglich) weicht', () => bau({ von: '2022-01-09' }), alsHand)
fall('Zeitraum ohne Tag weicht', () => bau({ zeitraum: '01.2022', synchro: true }), alsHand)
fall('ein Handeintrag ohne „spätestens“ ersetzt auch einen früheren Tag', () => echterStartGehtVor({ ...hand, spaetestens: undefined }, { von: '2022-01-09', synchro: true }), false)
fall('ein früheres „spätestens“ gilt nicht als echter Start', () => echterStartGehtVor(hand, spaetestens('2022-01-09') as Title['deErstausgabe']), false)

fall('früherer automatischer Beleg gewinnt', () => nach(titel({ deErstausgabe: alsHand }), [ja({ checkedAt: '2022-02-01' })]), spaetestens('2022-02-01'))
fall('späterer automatischer Beleg ändert nichts', () => nach(titel({ deErstausgabe: alsHand }), [ja()]), alsHand)

const NEUN = [108632, 120697, 131681, 139518, 153152, 172019, 173694, 173780, 179344]
fall('die neun Einträge der Datei sind „spätestens“', () => ladeErstausgabeVonHand().filter((e) => e.spaetestens && NEUN.includes(e.anilistId!)).map((e) => e.anilistId!).sort((a, b) => a - b), NEUN)

/* Ein Katalogtermin am „spätestens“-Tag ist keine Erstveröffentlichung. */
const angebot = { titleId: 900001, platform: 'netflix', netflixOriginal: true, dateMeaning: 'available-from', schedule: { firstEpisodeDate: '2022-04-27' } } as unknown as Release
fall('keine Marke „Erstveröffentlichung“ aus „spätestens“', () => [alsHand, { von: '2022-04-27', synchro: true }].map((e) => istErstausgabe(angebot, titel({ deErstausgabe: e }), [], new Set())), [false, true])

console.log(fehler ? `${fehler} Fälle rot` : 'Erstausgabe „spätestens seit“: alle Fälle grün')
process.exit(fehler ? 1 : 0)
