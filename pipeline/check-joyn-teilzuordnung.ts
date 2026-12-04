/**
 * Wächter: Teilzuordnung der TV-Folgen und ihr Weg zum Joyn-Fenster (04.12.2026; Dragon Ball: 18 von 154 MAXX-Sendungen ohne Folgentitel
 * hielten den ganzen Termin ohne Folgen). Fixtures, kein Datensatz, keine Uhr. Aufruf: npx tsx pipeline/check-joyn-teilzuordnung.ts
 */
import { releasesAusTvProgramm, type WikiListen } from './lib/tv-termine.ts'
import { setzeJoynFenster, fensterDerSichtungen, vereineFenster } from './bau/13-1-joyn-fenster.ts'
import type { FolgenFenster, Release, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ID = 900101
const WORTE = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliett', 'Kilo', 'Lima', 'Mike', 'November', 'Oscar', 'Papa', 'Quebec', 'Romeo', 'Sierra', 'Tango', 'Uniform', 'Victor', 'Whiskey', 'Xray', 'Yankee', 'Zulu']
const FOLGEN = WORTE.map((w, i) => ({ nr: i + 1, st: i + 1, dt: `Das Geheimnis von ${w}-${w}burg` }))
const titel = (): Title => ({ id: ID, titleDe: 'Testserie', streams: [{ platform: 'joyn', url: 'https://www.joyn.de/serien/testserie' }] }) as unknown as Title
const liste: WikiListen = { [String(ID)]: { seite: 'Testserie', folgen: FOLGEN } }
const sendung = (tag: string, folge: string | undefined, zeit = '18:50') => ({
  titleId: ID,
  titel: 'Testserie',
  ...(folge ? { folge } : {}),
  sender: 'ProSieben MAXX',
  start: `${tag}T${zeit}:00+01:00`,
  ende: `${tag}T${zeit}:00+01:00`,
  gesehenAm: tag,
})
const folgeNr = (nr: number) => FOLGEN[nr - 1]!.dt
const bau = (s: ReturnType<typeof sendung>[]): Release => releasesAusTvProgramm(s, new Map([[ID, titel()]]), [], liste)[0]!

/* --- Teilzuordnung: nur die Treffer bekommen eine Folge, nichts wird erschlossen --- */
const teil = bau([sendung('2026-11-05', folgeNr(5)), sendung('2026-11-06', 'Ein Titel, den keine Liste kennt'), sendung('2026-11-09', folgeNr(7)), sendung('2026-11-10', undefined)])
pruefe('Teilzuordnung: nur Folge 5 und 7 stehen in observed, 6 und 8 werden nicht aus der Reihenfolge erschlossen', JSON.stringify(teil.schedule.observed) === '{"5":"2026-11-05","7":"2026-11-09"}', teil.schedule.observed)
pruefe('Teilzuordnung: Termin gilt als folgenBelegt, der Herkunftstext nennt die zwei Sendungen ohne Nummer', teil.folgenBelegt === true && /2 davon ohne Treffer/.test(teil.herkunft ?? ''), teil.herkunft)

const drittel = bau([sendung('2026-11-05', folgeNr(5)), sendung('2026-11-06', 'Unbekannt A'), sendung('2026-11-09', 'Unbekannt B')])
pruefe('Grenze: nur 1 von 3 Sendungen trifft (unter der Hälfte) — keine Teilzuordnung, Zählung wie bisher', drittel.folgenBelegt === undefined && Object.keys(drittel.schedule.observed ?? {}).length === 3, drittel.schedule.observed)
pruefe('Grenze: genau die Hälfte (2 von 4) trifft — Teilzuordnung', teil.folgenBelegt === true)
const handSperre = releasesAusTvProgramm([sendung('2026-11-05', folgeNr(5)), sendung('2026-11-06', 'Unbekannt A')], new Map([[ID, titel()]]), [], liste, true)[0]!
pruefe('Handtermin-Weg (`nurVollstaendig`): eine Sendung ohne Treffer sperrt weiter alles', handSperre.folgenBelegt === undefined, handSperre.schedule.observed)

const nurOhne = bau([sendung('2026-11-05', 'Unbekannt A'), sendung('2026-11-06', 'Unbekannt B')])
pruefe('Kontrolle: findet die Liste keine einzige Sendung, bleibt der Termin ohne Folgen (Zählung wie bisher)', nurOhne.folgenBelegt === undefined && nurOhne.schedule.observed?.[1] === '2026-11-05', nurOhne)
const alle = bau([sendung('2026-11-05', folgeNr(5)), sendung('2026-11-06', folgeNr(6))])
pruefe('Kontrolle: findet die Liste jede Sendung, bleibt der Herkunftstext wie bisher (kein „ohne Treffer“)', alle.folgenBelegt === true && !/ohne Treffer/.test(alle.herkunft ?? ''), alle.herkunft)

/* --- Weg zum Fenster mit dem echten Aufrufer (`setzeJoynFenster`) --- */
const tvTermin = (r: Release): Release[] => [r]
const mitFenster = (r: Release): FolgenFenster[] => {
  const t = titel()
  setzeJoynFenster([t], tvTermin(r))
  return t.streams![0]!.fenster ?? []
}
const fTeil = mitFenster(teil).filter((f) => !f.geschaetzt)
pruefe('Fenster aus der Teilzuordnung: genau Folge 5 und 7 (sicher), Folge 6 ohne Treffer bekommt keines', fTeil.map((f) => f.nr).join() === '5,7', fTeil)
const ohneFenster = mitFenster(nurOhne)
pruefe('Kontrolle: ohne belegte Folgen kein Fenster (wie bisher)', ohneFenster.length === 0, ohneFenster)

/* --- Lücke in der Reihe und die Regel „Folge +20 oder Tag 29“ --- */
const start = (paare: [number, string][]) => new Map<number, string>(paare)
const lueckenlos = fensterDerSichtungen(start([[1, '2026-11-05T18:50'], [21, '2026-11-12T18:50']])).find((f) => f.nr === 1)!
pruefe('ohne Lücke: Fenster 1 endet mit dem Sendeende von Folge 21, sicher', lueckenlos.ende === '2026-11-12T19:15' && !lueckenlos.geschaetzt, lueckenlos)
const mitLuecke = fensterDerSichtungen(start([[1, '2026-11-05T18:50'], [22, '2026-11-13T18:50']])).find((f) => f.nr === 1)!
pruefe('Lücke bei Folge 21 (22 gesehen): Ende ist nur die obere Grenze Tag 29, Fenster „geschätzt“', mitLuecke.ende === '2026-12-04T23:59' && mitLuecke.geschaetzt === true, mitLuecke)
const amEnde = fensterDerSichtungen(start([[1, '2026-11-05T18:50'], [20, '2026-11-12T18:50']])).find((f) => f.nr === 1)!
pruefe('Grenze: Folge 21 fehlt, aber nichts Späteres gesehen — kein Lückenschluss, Fenster bleibt wie bisher', amEnde.geschaetzt === undefined && amEnde.ende === '2026-12-04T23:59', amEnde)
const nachLetzter = fensterDerSichtungen(start([[22, '2026-11-13T18:50'], [30, '2026-11-20T18:50']])).find((f) => f.nr === 30)!
pruefe('Grenze: die letzte gesichtete Folge ist nie Lücke', nachLetzter.geschaetzt === undefined, nachLetzter)
const genau = fensterDerSichtungen(start([[1, '2026-11-05T18:50'], [21, '2026-12-10T18:50']])).find((f) => f.nr === 1)!
pruefe('Folge +20 später als Tag 29: Ende bleibt Tag 29, sicher (kein Lückenfall)', genau.ende === '2026-12-04T23:59' && !genau.geschaetzt, genau)

/* --- Mehrere Termine desselben Titels: der spätere überschreibt nicht --- */
const f = (nr: number, ab: string, geschaetzt?: true): FolgenFenster => ({ nr, ab, ende: '2026-12-04T23:59', ...(geschaetzt ? { geschaetzt } : {}) })
const vereint = vereineFenster([f(780, '2026-11-05T19:15'), f(770, '2026-11-04T00:00', true)], [f(1, '2026-10-29T18:45'), f(770, '2026-09-21T19:15'), f(780, '2026-11-09T19:15')])
pruefe('Vereinen: alle Folgen beider Termine bleiben, sortiert', vereint.map((x) => x.nr).join() === '1,770,780', vereint)
pruefe('Vereinen: sicher schlägt geschätzt (770), bei gleicher Art zählt das frühere ab (780)', vereint.find((x) => x.nr === 770)?.geschaetzt === undefined && vereint.find((x) => x.nr === 780)?.ab === '2026-11-05T19:15', vereint)
const zwei = titel()
setzeJoynFenster([zwei], [teil, { ...teil, slug: 'zweiter', folgenBelegt: true, schedule: { ...teil.schedule, observed: { 40: '2026-11-20' }, zeiten: undefined, time: '18:50' } }])
pruefe('Zwei MAXX-Termine desselben Titels: Fenster beider Termine stehen im Weg (kein „der Letzte gewinnt“)', [5, 7, 40].every((nr) => zwei.streams![0]!.fenster!.some((x) => x.nr === nr && !x.geschaetzt)), zwei.streams![0]!.fenster)

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'check-joyn-teilzuordnung: OK')
process.exit(verletzt ? 1 : 0)
