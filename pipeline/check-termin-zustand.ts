/**
 * Umbau „Zustand eines Termins“ (15.11.2026): `istErschienen` ruft `terminZustand` auf und darf sein Ergebnis nicht ändern.
 * Referenz ist die alte Fassung, wörtlich als Kopie; sie läuft gegen ein Raster aus Terminen, Uhren und Schaltern.
 * Dazu die Stufentabelle `shared/ausbleiben-plan.ts` (Takt, Wortstufen, Fälligkeit) mit festen Zahlen und Grenzen.
 * Läuft in `check:logic`. Die Uhr steht fest, die Systemuhr spielt keine Rolle.
 */
import { istAusgeblieben, istErschienen, istKatalogstartOhneUhrzeit } from '../shared/logic.ts'
import { abstandSeitTermin, markiereOhneSichtung, terminVerlaesslich, terminZustand, zaehltAlsDa, type TerminFelder } from '../shared/termin-zustand.ts'
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { berlinToUtc } from '../shared/time.ts'
import {
  faelligeArten,
  naechstePruefung,
  pruefungFaellig,
  RECHERCHE_AB_MS,
  RECHERCHE_BIS_MS,
  RECHERCHE_SPAET_AB_MS,
  RECHERCHE_TAKT_FRUEH_MS,
  RECHERCHE_TAKT_SPAET_MS,
  AUSBLEIBEN_NACH_MS,
  STUFEN,
  taktFuer,
} from '../shared/ausbleiben-plan.ts'
import { abgleichFaellig, hinweiseAnhaengen, terminFrist } from './lib/ausgeblieben.ts'
import * as altRecherche from '../shared/recherche-plan.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  faelle++
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${info}`)
}

/** Die Fassung von `istErschienen` vor dem Umbau (shared/logic.ts, Stand 5bd708a86). */
function istErschienenAlt(e: TerminFelder, jetzt: Date, katalogAmTagesbeginn: boolean): boolean {
  if (istAusgeblieben(e) || e.nachLuecke) return false
  const grenze = e.time ?? (katalogAmTagesbeginn && istKatalogstartOhneUhrzeit(e) ? '00:00' : '23:59')
  return berlinToUtc(e.date, grenze).getTime() <= jetzt.getTime()
}

const MIN = 6e4
const H = 36e5
const T = 24 * H

// Raster: Tag/Zeit/Art/Vermerke/Lücke gegen Uhren rund um die Grenze (Berlin im November UTC+1, im Sommer UTC+2).
const tage = ['2026-03-28', '2026-03-29', '2026-07-01', '2026-10-25', '2026-11-15']
const zeiten = [undefined, '00:00', '15:00', '23:59']
const arten = [{}, { releaseType: 'batch' }, { releaseType: 'batch', platform: 'tv' }, { releaseType: 'weekly', platform: 'crunchyroll' }]
const vermerke = [undefined, {}, { erschienenAm: '2026-11-15' }]
let raster = 0
for (const date of tage) {
  for (const time of zeiten) {
    for (const art of arten) {
      for (const verpasst of vermerke) {
        for (const nachLuecke of [false, true]) {
          const e: TerminFelder = { date, time, ...art, verpasst, nachLuecke }
          const mitte = berlinToUtc(date, time ?? '23:59').getTime()
          for (const versatz of [-T, -MIN, -1, 0, 1, MIN, T]) {
            for (const katalog of [true, false]) {
              const jetzt = new Date(mitte + versatz)
              raster++
              pruefe('istErschienen wie vorher', istErschienen(e, jetzt, katalog) === istErschienenAlt(e, jetzt, katalog), JSON.stringify({ e, jetzt, katalog }))
            }
          }
        }
      }
    }
  }
}
pruefe('Raster hat Umfang', raster === 5 * 4 * 4 * 3 * 2 * 7 * 2, String(raster))

// Zustände: eine Zeile je Zweig.
const slot = { date: '2026-11-15', time: '15:00' }
const vor = new Date('2026-11-15T13:59:59Z')
const genau = new Date('2026-11-15T14:00:00Z')
const nach = new Date('2026-11-15T14:19:00Z')
pruefe('zukünftig: angekündigt', terminZustand(slot, vor) === 'angekuendigt')
pruefe('genau zur Zeit: erschienen', terminZustand(slot, genau) === 'erschienen')
pruefe('ohne Sichtung vorher: angekündigt', terminZustand({ ...slot, ohneSichtung: true }, vor) === 'angekuendigt')
pruefe('ohne Sichtung genau zur Zeit: fällig', terminZustand({ ...slot, ohneSichtung: true }, genau) === 'faellig')
pruefe('ohne Sichtung später: fällig', terminZustand({ ...slot, ohneSichtung: true }, nach) === 'faellig')
pruefe('ohne Sichtung genau 24 h danach: noch fällig', terminZustand({ ...slot, ohneSichtung: true }, new Date('2026-11-16T14:00:00Z')) === 'faellig')
pruefe('ohne Sichtung 24 h und 1 ms danach: erschienen (Deckel)', terminZustand({ ...slot, ohneSichtung: true }, new Date('2026-11-16T14:00:00.001Z')) === 'erschienen')
pruefe('fällig ist nicht erschienen', !istErschienen({ ...slot, ohneSichtung: true }, nach))
pruefe('Vermerk schlägt fällig', terminZustand({ ...slot, ohneSichtung: true, verpasst: {} }, nach) === 'ausgeblieben')
pruefe('nachgeholt, ohne Sichtung: fällig', terminZustand({ ...slot, ohneSichtung: true, verpasst: { erschienenAm: '2026-11-15' } }, nach) === 'faellig')
pruefe('hinter Lücke: angekündigt', terminZustand({ ...slot, nachLuecke: true }, nach) === 'angekuendigt')
pruefe('ohne Uhrzeit, am Tag: angekündigt', terminZustand({ date: '2026-11-15' }, nach) === 'angekuendigt')
pruefe('Katalogstart ohne Uhrzeit ab 00:00', terminZustand({ date: '2026-11-15', releaseType: 'batch' }, new Date('2026-11-14T23:00:00Z')) === 'erschienen')
pruefe('Katalogstart im Push erst 23:59', terminZustand({ date: '2026-11-15', releaseType: 'batch' }, new Date('2026-11-14T23:00:00Z'), false) === 'angekuendigt')

// Stufentabelle: feste Werte, Grenzen genau, eins davor, eins danach.
const stufen: [number, number | null][] = [
  [-1, null], [0, 5 * MIN], [15 * MIN - 1, 5 * MIN], [15 * MIN, 15 * MIN], [H - 1, 15 * MIN], [H, 30 * MIN],
  [2 * H - 1, 30 * MIN], [2 * H, H], [T - 1, H], [T, 2 * H], [2 * T - 1, 2 * H], [2 * T, T], [60 * T - 1, T], [60 * T, null],
]
for (const [abstand, takt] of stufen) pruefe(`Sichtung Takt bei ${abstand}`, taktFuer('sichtung', abstand) === takt, String(taktFuer('sichtung', abstand)))
const rech: [number, number | null][] = [
  [6 * H - 1, null], [6 * H, 20 * H], [14 * T - 1, 20 * H], [14 * T, 6.5 * T], [60 * T - 1, 6.5 * T], [60 * T, null],
]
for (const [abstand, takt] of rech) pruefe(`Recherche Takt bei ${abstand}`, taktFuer('recherche', abstand) === takt)

// Die Tabellen selbst: lückenlos und mit festen Zahlen (eine Zeile mit falscher Grenze würde `taktFuer` nur durch die Reihenfolge verdecken).
const tabelle = (art: 'sichtung' | 'recherche') => STUFEN[art].map((s) => [s.vonMs, s.bisMs, s.taktMs].join(':')).join(' ')
pruefe('Tabelle Sichtung', tabelle('sichtung') === [`0:${15 * MIN}:${5 * MIN}`, `${15 * MIN}:${H}:${15 * MIN}`, `${H}:${2 * H}:${30 * MIN}`, `${2 * H}:${T}:${H}`, `${T}:${2 * T}:${2 * H}`, `${2 * T}:${60 * T}:${T}`].join(' '), tabelle('sichtung'))
pruefe('Tabelle Recherche', tabelle('recherche') === [`${6 * H}:${14 * T}:${20 * H}`, `${14 * T}:${60 * T}:${6.5 * T}`].join(' '), tabelle('recherche'))


// Fälligkeit und nächste Prüfung (Termin = 0).
pruefe('ohne frühere Prüfung sofort fällig', pruefungFaellig('sichtung', 0, undefined, 0))
pruefe('vor dem Termin nie fällig', !pruefungFaellig('sichtung', 0, undefined, -1))
pruefe('Takt 5 min: nach 4:59 nicht fällig', !pruefungFaellig('sichtung', 0, 0, 5 * MIN - 1))
pruefe('Takt 5 min: nach 5:00 fällig', pruefungFaellig('sichtung', 0, 0, 5 * MIN))
pruefe('Takt 15 min bei 20 min Abstand', !pruefungFaellig('sichtung', 0, 10 * MIN, 24 * MIN) && pruefungFaellig('sichtung', 0, 10 * MIN, 25 * MIN))
pruefe('Recherche vor 6 h nie fällig', !pruefungFaellig('recherche', 0, undefined, 6 * H - 1))
pruefe('Recherche ab 6 h fällig', pruefungFaellig('recherche', 0, undefined, 6 * H))
pruefe('naechstePruefung ohne Letzte', naechstePruefung('sichtung', 100 * MIN, undefined, 90 * MIN) === 100 * MIN)
pruefe('naechstePruefung nie in der Vergangenheit', naechstePruefung('sichtung', 0, undefined, 7 * MIN) === 7 * MIN)
pruefe('naechstePruefung Letzte + Takt', naechstePruefung('sichtung', 0, 20 * MIN, 21 * MIN) === 35 * MIN)
pruefe('naechstePruefung Recherche: Letzte vor dem Beginn zählt den ersten Takt', naechstePruefung('recherche', 0, H, 0) === 21 * H)
pruefe('naechstePruefung Recherche: ohne Letzte erst ab 6 h', naechstePruefung('recherche', 0, undefined, 0) === 6 * H)
pruefe('naechstePruefung: Letzte hinter der letzten Stufe: keine', naechstePruefung('sichtung', 0, 61 * T, 61 * T) === null)
pruefe('naechstePruefung nach der letzten Stufe: keine', naechstePruefung('sichtung', 0, undefined, 60 * T) === null)
const gemeinsam = faelligeArten(0, { sichtung: 6 * H - 10 * MIN }, 6 * H)
pruefe('faelligeArten: Sichtung nicht, Recherche und Abgleich ja', gemeinsam.join() === 'recherche,abgleich-anime2you', gemeinsam.join())
pruefe('faelligeArten: nur Sichtung in den ersten Minuten', faelligeArten(0, {}, 6 * MIN).join() === 'sichtung')
pruefe('faelligeArten: Termin in der Zukunft: keine Art', faelligeArten(0, {}, -1).length === 0)
pruefe('faelligeArten: Abgleich ab 15 min, davor nicht', faelligeArten(0, {}, AUSBLEIBEN_NACH_MS - 1).join() === 'sichtung' && faelligeArten(0, {}, AUSBLEIBEN_NACH_MS).join() === 'sichtung,abgleich-anime2you')
pruefe('faelligeArten: Abgleich bei jedem Lauf, auch direkt nach dem letzten', faelligeArten(0, { 'abgleich-anime2you': 20 * MIN }, 20 * MIN).includes('abgleich-anime2you'))
pruefe('faelligeArten: Abgleich ohne Altersgrenze (61 Tage)', faelligeArten(0, {}, 61 * T).join() === 'abgleich-anime2you')
pruefe('faelligeArten: Recherche vor 60 Tagen ja, ab 60 Tagen nein', faelligeArten(0, {}, 60 * T - 1).includes('recherche') && !faelligeArten(0, {}, 60 * T).includes('recherche'))
// Kulisse für das Gate in termine-pruefen.ts: derselbe Vorschlag, ein Vermerk jünger, einer älter als 15 min.
const vorschlag = { articleTitle: 'Testserie Eins pausiert', articleUrl: 'https://a2y.example/1', publishedAt: '2026-11-15T10:00:00Z', category: 'streaming', platforms: ['crunchyroll'], pause: 'Pause' }
const neuerVermerk = () => ({ erwartetAm: '2026-11-15T14:00:00Z', platform: 'crunchyroll' as string, hinweise: undefined as { quelle: string; titel: string; url: string; datum: string }[] | undefined })
const jung = neuerVermerk()
const alt = neuerVermerk()
pruefe('hinweiseAnhaengen: jünger als 15 min kein Hinweis', hinweiseAnhaengen(jung, [vorschlag], ['Testserie Eins'], new Date('2026-11-15T14:14:59Z')) === 0 && !jung.hinweise)
pruefe('hinweiseAnhaengen: ab 15 min ein Hinweis', hinweiseAnhaengen(alt, [vorschlag], ['Testserie Eins'], new Date('2026-11-15T14:15:00Z')) === 1 && alt.hinweise?.[0]?.url === vorschlag.articleUrl)
pruefe('hinweiseAnhaengen: bekannte URL nicht doppelt', hinweiseAnhaengen(alt, [vorschlag], ['Testserie Eins'], new Date('2026-11-16T14:00:00Z')) === 0 && alt.hinweise?.length === 1)
pruefe('hinweiseAnhaengen: ungültiges erwartetAm ergibt keinen Hinweis und keinen Absturz', hinweiseAnhaengen({ ...neuerVermerk(), erwartetAm: 'x' }, [vorschlag], ['Testserie Eins'], new Date('2026-11-16T14:00:00Z')) === 0)
pruefe('AUSBLEIBEN_NACH_MS', AUSBLEIBEN_NACH_MS === 15 * MIN)
pruefe('abgleichFaellig: ab 15 min, ohne Altersgrenze', !abgleichFaellig('2026-11-15T14:00:00Z', new Date('2026-11-15T14:14:59Z')) && abgleichFaellig('2026-11-15T14:00:00Z', new Date('2026-11-15T14:15:00Z')) && abgleichFaellig('2026-11-15T14:00:00Z', new Date('2027-02-01T00:00:00Z')))
pruefe('terminFrist: Uhrzeit + 15 min, ohne Uhrzeit Tagesschluss', terminFrist('2026-11-15', '20:00').toISOString() === '2026-11-15T19:15:00.000Z' && terminFrist('2026-11-15').toISOString() === '2026-11-15T22:59:59.000Z')
pruefe('Tabelle Abgleich', STUFEN['abgleich-anime2you'].map((x) => [x.vonMs, x.bisMs, x.taktMs].join(':')).join(' ') === `${15 * MIN}:Infinity:0`)

// Recherche-Konstanten: feste Zahlen, und das alte Modul liefert dieselben Werte.
pruefe('RECHERCHE_AB_MS', RECHERCHE_AB_MS === 21600000)
pruefe('RECHERCHE_TAKT_FRUEH_MS', RECHERCHE_TAKT_FRUEH_MS === 72000000)
pruefe('RECHERCHE_TAKT_SPAET_MS', RECHERCHE_TAKT_SPAET_MS === 561600000)
pruefe('RECHERCHE_SPAET_AB_MS', RECHERCHE_SPAET_AB_MS === 1209600000)
pruefe('RECHERCHE_BIS_MS', RECHERCHE_BIS_MS === 5184000000)
pruefe('recherche-plan liefert dieselben Konstanten', altRecherche.RECHERCHE_AB_MS === RECHERCHE_AB_MS && altRecherche.RECHERCHE_TAKT_FRUEH_MS === RECHERCHE_TAKT_FRUEH_MS && altRecherche.RECHERCHE_TAKT_SPAET_MS === RECHERCHE_TAKT_SPAET_MS && altRecherche.RECHERCHE_SPAET_AB_MS === RECHERCHE_SPAET_AB_MS && altRecherche.RECHERCHE_BIS_MS === RECHERCHE_BIS_MS)
const vermerk = { erwartetAm: '2026-11-15T14:00:00Z' }
// Grenzen über rechercheFaellig (Lauf): Die Grenze selbst gehört zur neuen Stufe (halboffen, wie die Tabelle).
const ab = (ms: number) => new Date(Date.parse(vermerk.erwartetAm) + ms)
const lt = (ms: number) => ab(ms).toISOString()
pruefe('rechercheFaellig ab 6 h', altRecherche.rechercheFaellig(vermerk, ab(6 * H)))
pruefe('rechercheFaellig bei 14 d: spät, 6 d nach der Letzten nicht', !altRecherche.rechercheFaellig({ ...vermerk, rechercheAm: lt(8 * T) }, ab(14 * T)))
pruefe('rechercheFaellig bei 14 d - 1 ms: früh, 6 d nach der Letzten ja', altRecherche.rechercheFaellig({ ...vermerk, rechercheAm: lt(8 * T) }, ab(14 * T - 1)))
pruefe('rechercheFaellig bei 60 d - 1 ms ja, bei 60 d nein', altRecherche.rechercheFaellig(vermerk, ab(60 * T - 1)) && !altRecherche.rechercheFaellig(vermerk, ab(60 * T)))
pruefe('rechercheFaellig erschienen nie', !altRecherche.rechercheFaellig({ ...vermerk, erschienenAm: '2026-11-16' }, ab(7 * T)))
pruefe('rechercheFaellig ungültiges Datum nie', !altRecherche.rechercheFaellig({ erwartetAm: 'x' }, ab(7 * T)))
pruefe('rechercheFaellig vor 6 h nein', !altRecherche.rechercheFaellig(vermerk, new Date('2026-11-15T19:59:59Z')))
pruefe('naechsteRecherche: nächster Tageslauf 11:17 UTC', altRecherche.naechsteRecherche(vermerk, new Date('2026-11-15T20:00:00Z'))?.toISOString() === '2026-11-16T11:17:00.000Z')
pruefe('naechsteRecherche: frühestens 6 h nach dem Termin, Lauf am Folgetag', altRecherche.naechsteRecherche(vermerk, new Date('2026-11-15T10:00:00Z'))?.toISOString() === '2026-11-16T11:17:00.000Z')
pruefe('naechsteRecherche: Lauf noch am selben Tag', altRecherche.naechsteRecherche({ erwartetAm: '2026-11-14T02:00:00Z' }, new Date('2026-11-15T10:00:00Z'))?.toISOString() === '2026-11-15T11:17:00.000Z')
pruefe('rechercheFaellig ab 6 h ja', altRecherche.rechercheFaellig(vermerk, new Date('2026-11-15T20:00:00Z')))

// abstandSeitTermin: Abstand in ms, Soll als Literale (Berlin: November UTC+1, Juli UTC+2, 29.03.2026 Umstellung auf Sommerzeit).
const abst = (date: string, time: string | undefined, jetzt: string) => abstandSeitTermin({ date, time }, new Date(jetzt))
pruefe('abstand: genau zur Uhrzeit 0', abst('2026-11-15', '15:00', '2026-11-15T14:00:00Z') === 0)
pruefe('abstand: 1 s danach', abst('2026-11-15', '15:00', '2026-11-15T14:00:01Z') === 1000)
pruefe('abstand: 1 min davor negativ', abst('2026-11-15', '15:00', '2026-11-15T13:59:00Z') === -60000)
pruefe('abstand: Sommerzeit UTC+2', abst('2026-07-01', '15:00', '2026-07-01T13:30:00Z') === 30 * 60000)
pruefe('abstand: 00:00 Berlin ist 23:00 UTC des Vortags', abst('2026-11-15', '00:00', '2026-11-15T00:00:00Z') === 3600000)
pruefe('abstand: ohne Uhrzeit Tagesschluss 23:59 (22:59 UTC)', abst('2026-11-15', undefined, '2026-11-15T23:00:00Z') === 60000)
pruefe('abstand: ohne Uhrzeit vor Tagesschluss negativ', abst('2026-11-15', undefined, '2026-11-15T22:00:00Z') === -3540000)
pruefe('abstand: ohne Uhrzeit im Sommer (21:59 UTC)', abst('2026-07-01', undefined, '2026-07-01T22:00:00Z') === 60000)
pruefe('abstand: Umstellungstag, 23:59 Berlin ist schon UTC+2', abst('2026-03-29', undefined, '2026-03-29T22:00:00Z') === 60000)
pruefe('abstand: Tag vor der Umstellung noch UTC+1', abst('2026-03-28', undefined, '2026-03-28T23:00:00Z') === 60000)
pruefe('abstand: Tag der Umstellung auf Winterzeit (25.10.) 23:59 ist UTC+1', abst('2026-10-25', undefined, '2026-10-25T23:00:00Z') === 60000)
pruefe('abstand: Uhrzeit schlägt Tagesschluss', abst('2026-11-15', '20:00', '2026-11-15T19:00:00Z') === 0)

// markiereOhneSichtung: Wochenplan eines Crunchyroll-Titels, Folgen 1 bis 4 geplant.
const cr = (schedule: Record<string, unknown> | undefined, extra: Record<string, unknown> = {}) => ({ platform: 'crunchyroll', releaseType: 'weekly', schedule, ...extra }) as unknown as Release
const ter = (episode: number | undefined, extra: Record<string, unknown> = {}) => ({ date: '2026-11-15', episode, estimated: true, ...extra }) as unknown as ReleaseEvent
const flags = (r: Release, ts: ReleaseEvent[]) => markiereOhneSichtung(r, ts).map((x) => Boolean(x.ohneSichtung)).join()
const vier = [ter(1), ter(2), ter(3), ter(4)]
pruefe('markiere: ohne schedule dieselbe Liste', markiereOhneSichtung(cr(undefined), vier) === vier)
pruefe('markiere: ohne Beobachtung alle markiert', flags(cr({}), vier) === 'true,true,true,true')
pruefe('markiere: Beobachtung Folge 2, 1 und 2 frei, 3 und 4 ohne', flags(cr({ observed: { 2: 'x' } }), vier) === 'false,false,true,true')
pruefe('markiere: spätere Beobachtung (4) überholt 1 bis 3', flags(cr({ observed: { 4: 'x' } }), vier) === 'false,false,false,false')
pruefe('markiere: Beobachtung nur Folge 1', flags(cr({ observed: { 1: 'x' } }), vier) === 'false,true,true,true')
pruefe('markiere: belegtBis 2 deckt 1 und 2, nicht 3', flags(cr({ belegtBis: { folge: 2, am: '2026-11-14' } }), vier) === 'false,false,true,true')
pruefe('markiere: belegtBis 3 deckt 3 (Grenze gehört dazu)', flags(cr({ belegtBis: { folge: 3, am: '2026-11-14' } }), vier) === 'false,false,false,true')
pruefe('markiere: andere Plattform nie', flags(cr({}, { platform: 'netflix' }), vier) === 'false,false,false,false')
pruefe('markiere: Batch nie', flags(cr({}, { releaseType: 'batch' }), vier) === 'false,false,false,false')
pruefe('markiere: tvLetzteSichtung nie', flags(cr({}, { tvLetzteSichtung: '2026-11-10' }), vier) === 'false,false,false,false')
pruefe('markiere: nicht geschätzter Termin bleibt', flags(cr({}), [ter(1, { estimated: false }), ter(2, { estimated: undefined }), ter(3)]) === 'false,false,true')
pruefe('markiere: Termin ohne Folgennummer bleibt, Nummer 0 zählt', flags(cr({}), [ter(undefined), ter(0), ter(1)]) === 'false,true,true')
pruefe('markiere: Vermerk (auch nachgeholt) bleibt unberührt', flags(cr({}), [ter(1, { verpasst: {} }), ter(2, { verpasst: { erschienenAm: '2026-11-16' } }), ter(3)]) === 'false,false,true')
const vorher = JSON.stringify(vier)
const ergebnis = markiereOhneSichtung(cr({}), vier)
pruefe('markiere: Eingabe unverändert, Länge und Reihenfolge gleich', JSON.stringify(vier) === vorher && ergebnis.length === 4 && ergebnis.map((x) => x.episode).join() === '1,2,3,4' && ergebnis[0] !== vier[0] && ergebnis[0].date === '2026-11-15')

// zaehltAlsDa (13.12.2026): erschienen zählt immer, fällig nur bei verlässlichem Takt (`verlaesslich`), angekündigt und ausgeblieben nie.
const SLOT = { date: '2026-12-13', time: '15:30', ohneSichtung: true }
const NACH = new Date('2026-12-13T15:00:00Z')
pruefe('zaehltAlsDa: fällig ohne Verlässlichkeit zählt nicht', !zaehltAlsDa(SLOT, NACH))
pruefe('zaehltAlsDa: fällig mit Verlässlichkeit zählt', zaehltAlsDa({ ...SLOT, verlaesslich: true }, NACH))
pruefe('zaehltAlsDa: vor dem Termin zählt auch ein verlässlicher nicht', !zaehltAlsDa({ ...SLOT, verlaesslich: true }, new Date('2026-12-13T14:29:00Z')))
pruefe('zaehltAlsDa: nach FAELLIG_HOECHSTENS_MS zählt er als erschienen', zaehltAlsDa(SLOT, new Date('2026-12-14T16:00:00Z')))
pruefe('zaehltAlsDa: ausgeblieben zählt nie', !zaehltAlsDa({ ...SLOT, verlaesslich: true, verpasst: {} }, NACH))
pruefe('zaehltAlsDa: erschienen (Sichtung) zählt', zaehltAlsDa({ date: '2026-12-13', time: '15:30' }, NACH))

// terminVerlaesslich: Folge 12 am 13.12., Folgen 9 bis 11 je sieben Tage nach der Vorgängerin.
type Plan = NonNullable<Release['schedule']>
const takt = (extra: Record<string, unknown> = {}) => ({ estimated: false, episodeCountAssumed: false, observed: { 9: '2026-11-22', 10: '2026-11-29', 11: '2026-12-06' }, ...extra }) as unknown as Plan
pruefe('terminVerlaesslich: drei pünktliche Folgen', terminVerlaesslich(takt(), 12, '2026-12-13'))
pruefe('terminVerlaesslich: Plan geschätzt', !terminVerlaesslich(takt({ estimated: true }), 12, '2026-12-13'))
pruefe('terminVerlaesslich: Folgenzahl angenommen', !terminVerlaesslich(takt({ episodeCountAssumed: true }), 12, '2026-12-13'))
pruefe('terminVerlaesslich: nur zwei Beobachtungen', !terminVerlaesslich(takt({ observed: { 10: '2026-11-29', 11: '2026-12-06' } }), 12, '2026-12-13'))
pruefe('terminVerlaesslich: eine Verspätung unter den letzten dreien', !terminVerlaesslich(takt({ observed: { 9: '2026-11-22', 10: '2026-11-30', 11: '2026-12-06' } }), 12, '2026-12-13'))
pruefe('terminVerlaesslich: Folge selbst auf anderem Tag (Pause)', !terminVerlaesslich(takt(), 12, '2026-12-20'))
pruefe('terminVerlaesslich: Folge nicht direkt hinter der letzten beobachteten', !terminVerlaesslich(takt(), 13, '2026-12-20'))
pruefe('terminVerlaesslich: kaputter Beobachtungstag macht es unverlässlich', !terminVerlaesslich(takt({ observed: { 9: 'x', 10: 'x', 11: 'x' } }), 12, '2026-12-13'))
pruefe('terminVerlaesslich: ohne Beobachtung nie', !terminVerlaesslich(takt({ observed: undefined }), 1, '2026-12-13'))
pruefe('markiere: verlässlicher Takt setzt `verlaesslich` an der fälligen Folge, nicht an der übernächsten', (() => {
  const r = cr(takt() as unknown as Record<string, unknown>)
  const [a, b] = markiereOhneSichtung(r, [ter(12, { date: '2026-12-13' }), ter(13, { date: '2026-12-20' })])
  return a!.verlaesslich === true && b!.verlaesslich === undefined
})())

console.log(`check-termin-zustand: ${faelle} Fälle (Raster ${raster}), ${fehler} Fehler`)
if (fehler) process.exit(1)
