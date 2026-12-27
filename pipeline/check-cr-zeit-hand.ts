/**
 * Wächter zu `lib/cr-zeit-hand.ts` (N169, 27.12.2026): Ein Handtermin folgt den Katalogstempeln, aber nur mit Beleg je
 * Folge, nicht um Minuten und nicht wegen einer einzelnen Verspätung. Nur Kulissen. Aufruf: npx tsx pipeline/check-cr-zeit-hand.ts
 */
import { expandEvents } from '../shared/logic.ts'
import type { Release, Schedule } from '../shared/types.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import { setzeHandZeit, stempelJeFolge } from './lib/cr-zeit-hand.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/* Freitage in der Winterzeit: 15:00Z = 16:00, 16:00Z = 17:00 Berlin. */
const TAGE = ['2026-11-06', '2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04']
const utc = (tag: string, zeit: string) => `${tag}T${String(Number(zeit.slice(0, 2)) - 1).padStart(2, '0')}:${zeit.slice(3)}:00Z`
const MELDUNG = 'https://www.anisearch.de/news/anime/1'
const SEITE = 'https://www.crunchyroll.com/de/series/GABC1/k'
type Folge = { nummer?: number; laufend?: number; verfuegbarAb?: string }
const block = (folgen: Folge[]) => ({ name: 'S', deutscheFolgen: folgen.map((f, i) => ({ guid: `g${i}`, ...f })) })
const serie = (folgen: Folge[], katalog = 'de', weitere: Folge[][] = []) =>
  ({ url: SEITE, geprueftAm: '2026-12-14', katalog, staffeln: [block(folgen), ...weitere.map(block)] }) as unknown as CrSerie
/** Folge i am Freitag i mit der Uhrzeit `zeiten[i]` (leer: ohne Stempel), gezählt ab 49 und nach Stelle. */
const folgen = (...zeiten: (string | undefined)[]): Folge[] => zeiten.map((z, i) => ({ nummer: 49 + i, laufend: i + 1, ...(z ? { verfuegbarAb: utc(TAGE[i]!, z) } : {}) }))
const termin = (schedule: Partial<Schedule> = {}, mehr: Partial<Release> = {}): Release =>
  ({ slug: 'hand', titleId: 900001, name: 'K', platform: 'crunchyroll', releaseType: 'weekly', sources: [MELDUNG], schedule: { firstEpisodeDate: TAGE[0]!, time: '17:00', episodeCount: 6, ...schedule }, ...mehr }) as Release
const zeitenDer = (r: Release) => expandEvents(r).map((e) => e.time)
function lauf(r: Release, s: CrSerie): [number, string[]] {
  return [setzeHandZeit(r, s), zeitenDer(r) as string[]]
}

pruefe('zwei jüngste Stempel 16:00: alle gestempelten und kommenden Folgen', lauf(termin(), serie(folgen('16:00', '16:00', '16:00'))), [6, ['16:00', '16:00', '16:00', '16:00', '16:00', '16:00']])
pruefe('nur die jüngste weicht ab (Verspätung): nur diese Folge', lauf(termin(), serie(folgen('17:00', '17:00', '17:40'))), [1, ['17:00', '17:00', '17:40', '17:00', '17:00', '17:00']])
pruefe('die zwei jüngsten uneins: kommende bleiben', lauf(termin(), serie(folgen('16:00', '16:00', '18:00'))), [3, ['16:00', '16:00', '18:00', '17:00', '17:00', '17:00']])
pruefe('15 Minuten: nichts springt', lauf(termin(), serie(folgen('17:15', '17:15', '16:45'))), [0, ['17:00', '17:00', '17:00', '17:00', '17:00', '17:00']])
pruefe('genau 30 Minuten zählt', lauf(termin(), serie(folgen('17:30', '17:30')))[0], 6)
pruefe('29 Minuten zählt nicht', lauf(termin(), serie(folgen('17:29', '17:29')))[0], 0)
pruefe(
  'Folge ohne Stempel behält ihre Zeit',
  lauf(termin(), serie(folgen(undefined, '16:00', '16:00'))),
  [5, ['17:00', '16:00', '16:00', '16:00', '16:00', '16:00']],
)
const hand = termin({ zeiten: { 1: '12:00', 6: '20:15' } })
pruefe('Handzeiten ohne Stempel bleiben, auch für eine kommende Folge', lauf(hand, serie(folgen(undefined, '16:00', '16:00'))), [4, ['12:00', '16:00', '16:00', '16:00', '16:00', '20:15']])
pruefe('… und stehen weiter in zeiten', hand.schedule.zeiten, { 1: '12:00', 6: '20:15' })
const nah = termin({ time: '16:00', zeiten: { 1: '17:00' } })
pruefe('schon richtig: nichts geändert', [setzeHandZeit(nah, serie(folgen('17:00', '16:00', '16:10'))), nah.schedule.time, nah.schedule.zeiten], [0, '16:00', { 1: '17:00' }])
const fertig = termin()
setzeHandZeit(fertig, serie(folgen('16:00', '16:00')))
pruefe('keine abweichende Folge: kein Feld zeiten', 'zeiten' in fertig.schedule, false)
pruefe('zweiter Lauf ändert nichts', setzeHandZeit(fertig, serie(folgen('16:00', '16:00'))), 0)

const unberuehrt: [string, Release, CrSerie][] = [
  ['geschätzte Zeit', termin({ timeEstimated: true }), serie(folgen('16:00', '16:00'))],
  ['keine Zeit', termin({ time: undefined }), serie(folgen('16:00', '16:00'))],
  ['nur OmU', termin({}, { sprache: 'offen' }), serie(folgen('16:00', '16:00'))],
  ['Katalog nicht deutsch', termin(), serie(folgen('16:00', '16:00'), 'us')],
  ['nur ein Treffer', termin(), serie(folgen('16:00'))],
  ['Tag passt nicht', termin({ firstEpisodeDate: '2026-11-07' }), serie(folgen('16:00', '16:00'))],
  ['Stempel nur aus der Umstellungswoche', termin({ firstEpisodeDate: '2026-10-26' }), serie([{ laufend: 1, verfuegbarAb: '2026-10-26T15:00:00Z' }, { laufend: 2, verfuegbarAb: '2026-11-02T15:00:00Z' }].slice(0, 1))],
]
for (const [name, r, s] of unberuehrt) {
  const vorher = JSON.stringify(r)
  pruefe(`unberührt: ${name}`, [setzeHandZeit(r, s), JSON.stringify(r)], [0, vorher])
}
/* Montage ab dem 26.10. (Umstellungswoche): Der erste Stempel dort zählt nicht, die beiden danach schon. */
const montag = termin({ firstEpisodeDate: '2026-10-26' })
const montage = ['2026-10-26', '2026-11-02', '2026-11-09'].map((t, i) => ({ laufend: i + 1, verfuegbarAb: `${t}T15:00:00Z` }))
pruefe('Stempel aus der Umstellungswoche: Folge 1 behält ihre Zeit', lauf(montag, serie(montage)), [5, ['17:00', '16:00', '16:00', '16:00', '16:00', '16:00']])

const sichtung = { notSeen: '16:10', seen: '17:00', date: TAGE[0]!, source: 'x' }
const mitSichtung = termin({ timeSighting: sichtung })
setzeHandZeit(mitSichtung, serie(folgen('17:00', '16:00', '16:00')))
pruefe('zwei Stempel nach der Sichtung: neue Zeit, die Sichtung entfällt', [mitSichtung.schedule.time, mitSichtung.schedule.timeSighting], ['16:00', undefined])
const juengereSichtung = termin({ timeSighting: { ...sichtung, date: TAGE[1]! } })
setzeHandZeit(juengereSichtung, serie(folgen('16:00', '16:00', '16:00')))
pruefe('nur ein Stempel nach der Sichtung: sie hält die kommende Zeit', [juengereSichtung.schedule.time, !!juengereSichtung.schedule.timeSighting], ['17:00', true])

/* Paarung: die Zählung und der Block mit den meisten Treffern. */
const ev = expandEvents(termin())
const bild = (s: CrSerie) => [...stempelJeFolge(s, ev)].map(([n, t]) => `${n} ${t.zeit}`)
pruefe('Zählung nach Stelle im Block (Folge 49 = 1)', bild(serie(folgen('16:00', '16:00'))), ['1 16:00', '2 16:00'])
pruefe('Zählung nach Crunchyroll-Nummer', bild(serie([{ nummer: 1, verfuegbarAb: utc(TAGE[0]!, '16:00') }, { nummer: 2, verfuegbarAb: utc(TAGE[1]!, '16:00') }])), ['1 16:00', '2 16:00'])
pruefe('der Block mit mehr Treffern gewinnt', bild(serie(folgen('18:00', '18:00'), 'de', [folgen('16:00', '16:00', '16:00')])), ['1 16:00', '2 16:00', '3 16:00'])
pruefe('zwei gleich gute Blöcke mit verschiedenen Zeiten: keine Aussage', bild(serie(folgen('18:00', '18:00'), 'de', [folgen('16:00', '16:00')])), [])
pruefe('zwei gleiche Blöcke: eine Aussage', bild(serie(folgen('16:00', '16:00'), 'de', [folgen('16:00', '16:00')])), ['1 16:00', '2 16:00'])
/* Nachholfolge: zwei Folgen am selben Tag zu verschiedenen Zeiten, jede behält ihre. */
const doppel = termin({ time: '16:00', observed: { 1: TAGE[0]!, 2: TAGE[0]!, 3: TAGE[1]! } })
const nachholer = [{ laufend: 1, verfuegbarAb: utc(TAGE[0]!, '12:00') }, { laufend: 2, verfuegbarAb: utc(TAGE[0]!, '16:00') }, { laufend: 3, verfuegbarAb: utc(TAGE[1]!, '16:00') }]
pruefe('Nachholfolge am selben Tag: nur ihre Zeit', [setzeHandZeit(doppel, serie(nachholer)), doppel.schedule.time, doppel.schedule.zeiten], [1, '16:00', { 1: '12:00' }])

/* Stunden zählen zweistellig: 19:50 gegen 20:10 sind 20 Minuten. */
pruefe('20 Minuten über die volle Zehnerstunde: nichts springt', setzeHandZeit(termin({ time: '19:50' }), serie(folgen('20:10', '20:10'))), 0)
pruefe('nur der jüngste Stempel liegt 40 Minuten daneben: kommende bleiben', lauf(termin(), serie(folgen('17:20', '17:40'))), [1, ['17:00', '17:40', '17:00', '17:00', '17:00', '17:00']])
pruefe('unbelegte Folge zwischen zwei Stempeln behält ihre Zeit', lauf(termin(), serie(folgen('16:00', '16:00', undefined, '16:00', '16:00')))[1], ['16:00', '16:00', '17:00', '16:00', '16:00', '16:00'])
const weit = termin({ zeiten: { 9: '20:00' } })
setzeHandZeit(weit, serie(folgen('16:00', '16:00')))
pruefe('Handzeit einer Folge ohne Termin bleibt stehen', weit.schedule.zeiten, { 9: '20:00' })
pruefe('zwei gleiche Blöcke in umgekehrter Reihenfolge: eine Aussage', bild(serie(folgen('16:00', '16:00'), 'de', [folgen('16:00', '16:00').reverse()])), ['1 16:00', '2 16:00'])
/* Zwei Folgen am jüngsten Tag, die höhere steht zuerst im Katalog: Sie gibt die Zeit, die frühere am selben Tag ist die Nachholfolge. */
const hoehere = termin({ observed: { 1: TAGE[0]!, 2: TAGE[1]!, 3: TAGE[1]! } })
const gemischt = [{ laufend: 3, verfuegbarAb: utc(TAGE[1]!, '16:00') }, { laufend: 2, verfuegbarAb: utc(TAGE[1]!, '12:00') }, { laufend: 1, verfuegbarAb: utc(TAGE[0]!, '16:00') }]
setzeHandZeit(hoehere, serie(gemischt))
pruefe('höchste Folge des Tages gibt die Regelzeit', [hoehere.schedule.time, hoehere.schedule.zeiten], ['16:00', { 2: '12:00' }])
/* Folge 1 erschien erst nach Folge 2 und 3: Geordnet wird nach Tag, nicht nach Nummer. */
const verdreht = termin({ observed: { 1: TAGE[2]!, 2: TAGE[0]!, 3: TAGE[1]! } })
setzeHandZeit(verdreht, serie([{ laufend: 1, verfuegbarAb: utc(TAGE[2]!, '16:00') }, { laufend: 2, verfuegbarAb: utc(TAGE[0]!, '18:00') }, { laufend: 3, verfuegbarAb: utc(TAGE[1]!, '16:00') }]))
pruefe('jüngste Tage, nicht höchste Nummern', verdreht.schedule.time, '16:00')
/* Am jüngsten Stempeltag ohne eigenen Stempel: Die Folge behält ihre Zeit. */
const halb = termin({ observed: { 1: TAGE[0]!, 2: TAGE[1]!, 3: TAGE[1]! } })
setzeHandZeit(halb, serie(folgen('16:00', '16:00')))
pruefe('zweite Folge des jüngsten Tages ohne Stempel bleibt', expandEvents(halb).find((e) => e.episode === 3)?.time, '17:00')

/* Die Quelle der neuen Zeit: Die Serienseite steht danach am Termin, einmal und nur bei einer Änderung. */
const quellenNach = (mehr: Partial<Release>, zeit = '16:00') => {
  const r = termin({}, mehr)
  setzeHandZeit(r, serie(folgen(zeit, zeit)))
  return [r.sources, r.quellen]
}
const alt = { url: MELDUNG, name: 'anisearch.de', gesehenAm: '2026-10-01', stand: 'aktuell' as const }
const neueSeite = { url: SEITE, name: 'crunchyroll.com', gesehenAm: '2026-12-14', stand: 'aktuell' as const }
pruefe('geänderte Zeit: die Serienseite kommt zu den Quellen', quellenNach({}), [[MELDUNG, SEITE], undefined])
pruefe('… auch in die Herkunftsangaben, mit dem Tag der Katalogprüfung', quellenNach({ quellen: [alt] }), [[MELDUNG, SEITE], [alt, neueSeite]])
pruefe('… und löst dort ihren überholten Eintrag ab', quellenNach({ quellen: [{ ...neueSeite, stand: 'vermutlich-ueberholt' }, alt] }), [[MELDUNG, SEITE], [alt, neueSeite]])
const kurz = 'https://www.crunchyroll.com/de/series/GABC1'
pruefe('dieselbe Serie in anderer Schreibweise: keine zweite Adresse', quellenNach({ sources: [kurz], quellen: [alt] }), [[kurz], [alt]])
pruefe('andere Serie desselben Anbieters zählt nicht', quellenNach({ sources: [`${kurz}2`] })[0], [`${kurz}2`, SEITE])
pruefe('ohne Änderung keine neue Quelle', quellenNach({}, '17:00'), [[MELDUNG], undefined])

if (fehler) {
  console.error(`✖ check-cr-zeit-hand: ${fehler} von ${faelle} Fällen verletzt`)
  process.exit(1)
}
console.log(`✓ check-cr-zeit-hand: ${faelle} Fälle`)
