/**
 * Wikipedia-Tabellenleser mit Spalte „Laufnummer“ (N-68, 10.12.2026): `folgenAusTabellen` nimmt deren Wert als `nr` und die
 * Folgennummer der Staffel als `st`. Vorher stand bei Super Wings (10012621) die Nummer in der Staffel als `nr`: 144 Folgen,
 * 52 verschiedene Nummern, und eine Sendung „Jett, der Surfer“ zeigte „Fg. 12“ statt 116.
 *
 * Fixtures: Ausschnitte der echten Wikitexte (de.wikipedia, Abruf 10.12.2026) unter `pipeline/fixtures/wikipedia-tabelle-*.wikitext`.
 * Kein Netzabruf, kein `public/data`. Aufruf: `npx tsx pipeline/check-wikipedia-laufnummer.ts` (läuft in `check:logic`).
 *
 * T1 Super Wings: Laufnummer wird `nr`; T2 Conan und One Piece (ohne Laufnummer-Spalte) bleiben bit-gleich;
 * T3 Sichtungen zweier Staffeln mit gleicher Folgennummer bleiben getrennt; T4 die Sendung trägt die Laufnummer;
 * T5 ein doppelter Titel bleibt ohne Nummer.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Title } from '../shared/types.ts'
import { folgenAusTabellen, type WikiFolge } from './lib/wikipedia-folgen.ts'
import { releasesAusTvProgramm, sendungenAnhaengen, type WikiListen } from './lib/tv-termine.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${ist === undefined ? '' : ` — gefunden: ${JSON.stringify(ist)}`}`)
}

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..')
const fixture = (name: string): string => readFileSync(join(REPO, 'pipeline', 'fixtures', `wikipedia-tabelle-${name}.wikitext`), 'utf8')
const liste = (f: WikiFolge[], feld: 'nr' | 'st'): string => f.map((x) => x[feld]).join(',')

const SW = 10012621

console.log('T1 Super Wings: Laufnummer ist die Folgennummer')
const sw = folgenAusTabellen(fixture('superwings'))
pruefe('16 Folgen aus drei Staffel-Tabellen', sw.length === 16, sw.length)
pruefe('nr = Laufnummer der Seite, alle verschieden', liste(sw, 'nr') === '1,2,3,4,5,6,53,54,55,56,57,58,75,76,105,116' && new Set(sw.map((f) => f.nr)).size === 16, liste(sw, 'nr'))
pruefe('st = Folge in der Staffel (Staffel 1: 1-6, Staffel 2: 1-6 und 23/24, Staffel 3: 1 und 12)', liste(sw, 'st') === '1,2,3,4,5,6,1,2,3,4,5,6,23,24,1,12', liste(sw, 'st'))
pruefe('Staffel 2 Folge 1 „Chaos in Hong Kong“ ist 53, Staffel 3 Folge 1 ist 105, „Jett, der Surfer“ ist 116', sw.find((f) => f.dt === 'Chaos in Hong Kong')?.nr === 53 && sw.find((f) => f.dt === 'Auf den Spuren der Wildpferde')?.nr === 105 && sw.find((f) => f.dt === 'Jett, der Surfer')?.nr === 116, sw)
pruefe('nur ein Datum je Zeile: kein ead erfunden', sw.every((f) => f.ead === undefined), sw.filter((f) => f.ead))

console.log('T1b Kopfzeile: „Gesamt…“ zählt, Zelle ohne Zahl lässt die Zeile weg')
const gesamt = folgenAusTabellen(
  ['{| class="wikitable"', '! Folge !! Gesamtnummer !! Deutscher Titel', '|-', '| 1 || 7 || Titel A', '|-', '| 2 || 8 || Titel B', '|}'].join('\n'),
)
pruefe('Gesamtnummer hinter der Folge: nr = Gesamt, st = Folge', JSON.stringify(gesamt) === '[{"nr":7,"st":1,"dt":"Titel A"},{"nr":8,"st":2,"dt":"Titel B"}]', gesamt)
const ohneZahl = folgenAusTabellen(
  ['{| class="wikitable"', '! Folge !! Deutscher Titel !! Laufnummer', '|-', '| 1 || Titel A || 5', '|-', '| 2 || Titel B || –', '|-', '| 3 || Titel C || 7', '|}'].join('\n'),
)
pruefe('Laufnummer ohne Zahl: die Zeile fällt weg, nichts wird geraten', JSON.stringify(ohneZahl) === '[{"nr":5,"st":1,"dt":"Titel A"},{"nr":7,"st":3,"dt":"Titel C"}]', ohneZahl)

const mitUeberschrift = folgenAusTabellen(
  ['{| class="wikitable"', '|+ Staffel 1', '! Folge !! Deutscher Titel !! Laufnummer', '|-', '| 1 || Titel A || 9', '|}'].join('\n'),
)
pruefe('Tabellenüberschrift „|+“ verschiebt die Spalten nicht', JSON.stringify(mitUeberschrift) === '[{"nr":9,"st":1,"dt":"Titel A"}]', mitUeberschrift)
pruefe('Tabelle ohne Zelle (nur Überschrift): keine Folge', folgenAusTabellen(['{| class="wikitable"', '|+ Deutscher Titel', '|-', '|-', '|-', '|}'].join('\n')).length === 0)

console.log('T2 Conan und One Piece: ohne Laufnummer-Spalte unverändert')
const gesamtTitel = folgenAusTabellen(['{| class="wikitable"', '! Nr. !! Deutscher Titel', '|-', '| 4 || Gesamtkunstwerk', '|-', '| 5 || Titel B', '|}'].join('\n'))
pruefe('ein Titel „Gesamtkunstwerk“ in einer Datenzeile ist keine Laufnummer-Spalte', JSON.stringify(gesamtTitel) === '[{"nr":4,"dt":"Gesamtkunstwerk"},{"nr":5,"dt":"Titel B"}]', gesamtTitel)
const spanImText = folgenAusTabellen(['{| class="wikitable"', '! Nr. !! Deutscher Titel', '|-', '| 1 || style="x"| Titel A rowspan="2"', '|-', '| 2 || Titel B', '|}'].join('\n'))
pruefe('„rowspan“ im Zellinhalt (nicht im Attribut) spannt keine Zeile', JSON.stringify(spanImText) === '[{"nr":1,"dt":"Titel A rowspan=\\"2\\""},{"nr":2,"dt":"Titel B"}]', spanImText)
const conan = folgenAusTabellen(fixture('conan'))
pruefe(
  'Conan: japanische Nummer als nr, deutsche als st, rowspan trägt die Nummer 11 in die Folgezeile, Doppelnummer bleibt',
  JSON.stringify(conan) ===
    '[{"nr":9,"st":9,"dt":"Die Konkurrenz schläft nicht","ead":"2002-04-22"},{"nr":10,"st":10,"dt":"Fair Play","ead":"2002-04-23"},{"nr":11,"st":11,"dt":"Mord bei Mondschein – Teil 1","ead":"2002-04-24"},{"nr":11,"st":12,"dt":"Mord bei Mondschein – Teil 2","ead":"2002-04-25"},{"nr":12,"st":13,"dt":"Der Schein trügt","ead":"2002-04-26"}]',
  conan,
)
const op = folgenAusTabellen(fixture('onepiece'))
pruefe(
  'One Piece: Kopf „Nr. (ges.)“ ist keine Laufnummer-Spalte, nr und st unverändert',
  JSON.stringify(op) ===
    '[{"nr":1,"st":1,"dt":"Hier kommt Ruffy, der künftige König der Piraten!","ead":"2025-11-15"},{"nr":2,"st":2,"dt":"Piratenjäger Lorenor Zorro","ead":"2025-11-15"}]',
  op,
)

const titles = new Map<number, Title>([[SW, { id: SW, titleDe: 'Super Wings', episodes: 144 } as Title]])
const wiki: WikiListen = { [String(SW)]: { seite: 'Super Wings', folgen: sw } }
const sendung = (folge: string, tag: string) => ({ titleId: SW, titel: 'Super Wings', folge, sender: 'Super RTL', start: `${tag}T09:00:00+01:00`, ende: `${tag}T09:10:00+01:00`, gesehenAm: tag })
const s1 = sw.slice(0, 6).map((f, i) => sendung(f.dt, `2026-11-0${2 + i}`))
const s2 = sw.slice(6, 12).map((f, i) => sendung(f.dt, `2026-11-${9 + i}`.replace(/-(\d)$/, '-0$1')))

console.log('T3 Termin: Sichtungen zweier Staffeln mit gleicher Folgennummer bleiben getrennt')
const termin = releasesAusTvProgramm([...s1, ...s2, sendung('Drachenfliegen leicht gemacht', '2026-11-16')], titles, [], wiki)
const sc = termin[0]?.schedule
pruefe('ein Termin, mit Liste belegt', termin.length === 1 && termin[0]?.folgenBelegt === true, termin.map((t) => t.folgenBelegt))
pruefe(
  'observed: Staffel 1 unter 1-6, Staffel 2 unter 53-58 (vorher 6 Einträge, Staffel 2 fehlte)',
  JSON.stringify(sc?.observed) ===
    '{"1":"2026-11-02","2":"2026-11-03","3":"2026-11-04","4":"2026-11-05","5":"2026-11-06","6":"2026-11-07","53":"2026-11-09","54":"2026-11-10","55":"2026-11-11","56":"2026-11-12","57":"2026-11-13","58":"2026-11-14"}',
  sc?.observed,
)
pruefe('Wiederholung von Folge 1 am 16.11. ersetzt die erste Sichtung nicht', sc?.observed?.[1] === '2026-11-02', sc?.observed?.[1])
pruefe('episodeCount reicht bis zur höchsten gesichteten Folge (58)', sc?.episodeCount === 58, sc?.episodeCount)

/* Die echte Folgenzahl des Titels ist 52: Nummern über 52 gehören in eine spätere Staffel, ohne passende Folgestaffel wird gezählt statt geraten (`nummeriereGruppe`). */
const kurz = releasesAusTvProgramm([...s1, ...s2], new Map<number, Title>([[SW, { id: SW, titleDe: 'Super Wings', episodes: 52 } as Title]]), [], wiki)[0]
pruefe('T3b Titel mit 52 Folgen: Laufnummer 58 liegt darüber, die Liste gilt nicht, es wird gezählt (1-12)', kurz?.folgenBelegt !== true && Object.keys(kurz?.schedule.observed ?? {}).join(',') === '1,2,3,4,5,6,7,8,9,10,11,12', kurz?.schedule.observed)

console.log('T4/T5 Sendung: Nummer aus der Liste')
const gesamtSendungen = [sendung('Jett, der Surfer', '2026-11-20'), sendung('Chaos in Hong Kong', '2026-11-21'), sendung('Verschwunden im Bermuda-Dreieck', '2026-11-22')]
const rel = releasesAusTvProgramm(gesamtSendungen, titles, [], wiki)
sendungenAnhaengen(rel, gesamtSendungen, '2026-10-01', wiki)
const nr = (folge: string) => rel[0]?.sendungen?.find((x) => x.folge === folge)?.nr
pruefe('T4 „Jett, der Surfer“ trägt 116 (Staffel 3 Folge 12), nicht 12', nr('Jett, der Surfer') === 116, rel[0]?.sendungen)
pruefe('T4 „Chaos in Hong Kong“ trägt 53', nr('Chaos in Hong Kong') === 53, rel[0]?.sendungen)
pruefe('T5 „Verschwunden im Bermuda-Dreieck“ steht zweimal in der Liste und bekommt keine Nummer', rel[0]?.sendungen?.some((x) => x.folge === 'Verschwunden im Bermuda-Dreieck') === true && nr('Verschwunden im Bermuda-Dreieck') === undefined, rel[0]?.sendungen)

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('\nalle Prüfungen bestanden')
